const { pool } = require('../../config/mysql');
const { getNextDate } = require('../../utils/recurrence');
const { addDaysToDate, diffInDays, shiftDateTimeByDays } = require('../../utils/dates');
const { getRangeLength } = require('../../utils/date-ranges');

const statusToDatabase = {
	pendiente: 'Pendiente',
	en_proceso: 'En proceso',
	completada: 'Completada',
};

const statusToApplication = {
	Pendiente: 'pendiente',
	'En proceso': 'en_proceso',
	Completada: 'completada',
};

const priorityToDatabase = {
	alta: 'Alta',
	media: 'Media',
	baja: 'Baja',
};

const priorityToApplication = {
	Alta: 'alta',
	Media: 'media',
	Baja: 'baja',
};

const taskSelect = `SELECT
	task.id,
	task.user_id AS userId,
	task.category_id AS categoryId,
	task.recurrence_frequency AS recurrenceFrequency,
	task.recurrence_anchor_day AS recurrenceAnchorDay,
	task.recurrence_anchor_month AS recurrenceAnchorMonth,
	task.title,
	task.description,
	task.due_date AS dueDate,
	task.end_date AS endDate,
	task.completion_mode AS completionMode,
	task.duration,
	task.start_at AS startAt,
	task.end_at AS endAt,
	task.priority,
	task.status,
	task.completed_at AS completedAt,
	task.creation_date AS creationDate,
	category.name AS categoryName,
	category.description AS categoryDescription,
	category.icon AS categoryIcon,
	category.color AS categoryColor
FROM tasks AS task
LEFT JOIN categories AS category
	ON category.id = task.category_id AND category.user_id = task.user_id`;

// Días marcados que cuentan: de una tarea no borrada, en modo 'daily' y dentro de su rango actual.
// Las filas de una tarea borrada (soft delete) o de días que quedaron fuera del rango se conservan
// pero no se leen.
const countedDaysJoin = `FROM task_day_completions AS day
JOIN tasks AS task
	ON task.id = day.task_id AND task.user_id = day.user_id AND task.deleted_at IS NULL
WHERE task.completion_mode = 'daily'
	AND day.completion_date BETWEEN task.due_date AND COALESCE(task.end_date, task.due_date)`;

function mapTaskFromDatabase(task) {
	if (!task) {
		return task;
	}

	const {
		categoryName,
		categoryDescription,
		categoryIcon,
		categoryColor,
		...taskData
	} = task;

	return {
		...taskData,
		priority: priorityToApplication[taskData.priority] ?? taskData.priority,
		status: statusToApplication[taskData.status] ?? taskData.status,
		completedDays: [],
		category: taskData.categoryId === null ? null : {
			id: taskData.categoryId,
			module: 'tasks',
			name: categoryName,
			description: categoryDescription,
			icon: categoryIcon,
			color: categoryColor,
		},
	};
}

// Agrega completedDays (fechas YYYY-MM-DD marcadas, en orden) a las tareas en modo 'daily'.
async function attachCompletedDays(tasks, userId) {
	const dailyIds = tasks.filter((task) => task.completionMode === 'daily').map((task) => task.id);

	if (dailyIds.length === 0) {
		return tasks;
	}

	const [rows] = await pool.query(
		`SELECT day.task_id AS taskId, DATE_FORMAT(day.completion_date, '%Y-%m-%d') AS completionDate
		${countedDaysJoin}
			AND day.user_id = ? AND day.task_id IN (?)
		ORDER BY day.completion_date ASC`,
		[userId, dailyIds],
	);
	const byTask = new Map();

	for (const row of rows) {
		if (!byTask.has(row.taskId)) {
			byTask.set(row.taskId, []);
		}
		byTask.get(row.taskId).push(row.completionDate);
	}

	return tasks.map((task) => (byTask.has(task.id) ? { ...task, completedDays: byTask.get(task.id) } : task));
}

async function mapTasksWithDays(rows, userId) {
	return attachCompletedDays(rows.map(mapTaskFromDatabase), userId);
}

async function create(taskData) {
	const {
		userId,
		title,
		description,
		dueDate,
		endDate,
		completionMode,
		duration,
		startAt,
		endAt,
		priority,
		status,
		categoryId,
		recurrenceFrequency,
		recurrenceAnchorDay,
		recurrenceAnchorMonth,
	} = taskData;

	const [result] = await pool.query(
		`INSERT INTO tasks (
			user_id, category_id, recurrence_frequency, recurrence_anchor_day,
			recurrence_anchor_month, title, description, due_date, end_date, completion_mode,
			duration, start_at, end_at, priority, status, creation_date
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
		[
			userId,
			categoryId,
			recurrenceFrequency,
			recurrenceAnchorDay,
			recurrenceAnchorMonth,
			title,
			description,
			dueDate,
			endDate,
			completionMode,
			duration,
			startAt,
			endAt,
			priorityToDatabase[priority] ?? priority,
			statusToDatabase[status] ?? status,
		],
	);

	return findByIdAndUser(result.insertId, userId);
}

async function findAllByUser(userId) {
	const [rows] = await pool.query(
		`${taskSelect}
		WHERE task.user_id = ? AND task.deleted_at IS NULL
		ORDER BY COALESCE(task.start_at, task.creation_date) ASC`,
		[userId],
	);

	return mapTasksWithDays(rows, userId);
}

// Tareas de hoy: las que tienen hoy dentro de su rango (de due_date a end_date).
async function findTodayStatsByUser(userId, today) {
	const [rows] = await pool.query(
		`SELECT COUNT(*) AS total, COALESCE(SUM(LOWER(TRIM(status)) = 'completada'), 0) AS completed
		FROM tasks
		WHERE user_id = ? AND due_date <= ? AND COALESCE(end_date, due_date) >= ? AND deleted_at IS NULL`,
		[userId, today, today],
	);

	return {
		completed: Number(rows[0].completed),
		total: Number(rows[0].total),
	};
}

// Pendientes que no han terminado: también las que empezaron antes y siguen en curso hoy.
async function findUpcomingByUser(userId, today) {
	const [rows] = await pool.query(
		`${taskSelect}
		WHERE task.user_id = ? AND COALESCE(task.end_date, task.due_date) >= ?
			AND LOWER(TRIM(task.status)) != 'completada' AND task.deleted_at IS NULL
		ORDER BY task.due_date ASC`,
		[userId, today],
	);

	return mapTasksWithDays(rows, userId);
}

async function findByIdAndUser(taskId, userId) {
	const [rows] = await pool.query(
		`${taskSelect}
		WHERE task.id = ? AND task.user_id = ? AND task.deleted_at IS NULL LIMIT 1`,
		[taskId, userId],
	);

	if (!rows[0]) {
		return null;
	}

	const [task] = await mapTasksWithDays([rows[0]], userId);
	return task;
}

async function update(taskId, userId, fields) {
	const columnMap = {
		title: 'title',
		description: 'description',
		due_date: 'due_date',
		end_date: 'end_date',
		completionMode: 'completion_mode',
		priority: 'priority',
		categoryId: 'category_id',
		recurrenceFrequency: 'recurrence_frequency',
		recurrenceAnchorDay: 'recurrence_anchor_day',
		recurrenceAnchorMonth: 'recurrence_anchor_month',
		start_at: 'start_at',
		end_at: 'end_at',
		duration: 'duration',
	};
	const assignments = [];
	const values = [];

	for (const [field, value] of Object.entries(fields)) {
		const column = columnMap[field];

		if (column) {
			assignments.push(`${column} = ?`);
			values.push(field === 'priority' ? priorityToDatabase[value] ?? value : value);
		}
	}

	if (assignments.length > 0) {
		values.push(taskId, userId);

		await pool.query(
			`UPDATE tasks SET ${assignments.join(', ')} WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
			values,
		);
	}

	return findByIdAndUser(taskId, userId);
}

// Bloquea la tarea (no borrada) dentro de la transacción; 404 unificado si no existe.
async function lockTask(connection, taskId, userId) {
	const [rows] = await connection.query(
		`SELECT id, category_id AS categoryId, recurrence_frequency AS recurrenceFrequency,
			recurrence_anchor_day AS recurrenceAnchorDay,
			recurrence_anchor_month AS recurrenceAnchorMonth,
			recurrence_advanced AS recurrenceAdvanced, title, description,
			DATE_FORMAT(due_date, '%Y-%m-%d') AS dueDate,
			DATE_FORMAT(end_date, '%Y-%m-%d') AS endDate,
			completion_mode AS completionMode, duration, priority, status,
			DATE_FORMAT(start_at, '%Y-%m-%d %H:%i:%s') AS startAt,
			DATE_FORMAT(end_at, '%Y-%m-%d %H:%i:%s') AS endAt
		FROM tasks
		WHERE id = ? AND user_id = ? AND deleted_at IS NULL
		FOR UPDATE`,
		[taskId, userId],
	);

	if (!rows[0]) {
		const error = new Error('Tarea no encontrada');
		error.statusCode = 404;
		throw error;
	}

	return rows[0];
}

/**
 * Cambia el estado dentro de una transacción ya abierta, con la tarea bloqueada.
 * completed_at: se llena (hora de Bogotá, now) al pasar a completada y se borra al reabrir.
 * Completar una tarea con repetición crea la siguiente: fecha, fin del rango, inicio y fin se corren
 * los mismos días; el modo de cumplimiento se copia y los días marcados no.
 */
async function applyStatus(connection, task, userId, status, now) {
	const wasCompleted = statusToApplication[task.status] === 'completada';
	const isCompleted = status === 'completada';
	let completedAtSql = '';
	const completedAtValues = [];

	if (isCompleted && !wasCompleted) {
		completedAtSql = ', completed_at = ?';
		completedAtValues.push(now);
	} else if (!isCompleted) {
		completedAtSql = ', completed_at = NULL';
	}

	await connection.query(
		`UPDATE tasks SET status = ?${completedAtSql} WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
		[statusToDatabase[status] ?? status, ...completedAtValues, task.id, userId],
	);

	if (isCompleted && !wasCompleted && !Boolean(task.recurrenceAdvanced) && task.recurrenceFrequency) {
		const nextDate = getNextDate(
			task.dueDate,
			task.recurrenceFrequency,
			Number(task.recurrenceAnchorDay),
			Number(task.recurrenceAnchorMonth),
		);
		const shiftDays = diffInDays(task.dueDate, nextDate);
		await connection.query(
			`INSERT INTO tasks (
				user_id, category_id, recurrence_frequency, recurrence_anchor_day,
				recurrence_anchor_month, title, description, due_date, end_date, completion_mode,
				duration, start_at, end_at, priority, status, creation_date
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente', NOW())`,
			[
				userId,
				task.categoryId,
				task.recurrenceFrequency,
				task.recurrenceAnchorDay,
				task.recurrenceAnchorMonth,
				task.title,
				task.description,
				nextDate,
				task.endDate ? addDaysToDate(task.endDate, shiftDays) : null,
				task.completionMode,
				task.duration,
				shiftDateTimeByDays(task.startAt, shiftDays),
				shiftDateTimeByDays(task.endAt, shiftDays),
				task.priority,
			],
		);
		await connection.query(
			'UPDATE tasks SET recurrence_advanced = 1 WHERE id = ? AND user_id = ?',
			[task.id, userId],
		);
	}
}

async function withTransaction(work) {
	const connection = await pool.getConnection();

	try {
		await connection.beginTransaction();
		const result = await work(connection);
		await connection.commit();
		return result;
	} catch (error) {
		await connection.rollback();
		throw error;
	} finally {
		connection.release();
	}
}

async function updateStatus(taskId, userId, status, now) {
	await withTransaction(async (connection) => {
		const task = await lockTask(connection, taskId, userId);
		await applyStatus(connection, task, userId, status, now);
	});
}

async function countCheckedDays(connection, taskId, userId) {
	const [rows] = await connection.query(
		`SELECT COUNT(*) AS total ${countedDaysJoin} AND day.task_id = ? AND day.user_id = ?`,
		[taskId, userId],
	);

	return Number(rows[0].total);
}

/**
 * Marca (done = true) o desmarca un día de una tarea en modo 'daily'. El servicio ya validó el
 * modo, el rango y que el día no sea futuro.
 * - Al marcar el último día que faltaba, la tarea queda completada (completed_at = now).
 * - Al desmarcar un día de una tarea completada que tenía todos los días marcados, se reabre.
 *   Si se completó de una vez con días sin marcar, desmarcar no cambia su estado.
 */
async function setDayCompletion(taskId, userId, dateKey, done, now) {
	await withTransaction(async (connection) => {
		const task = await lockTask(connection, taskId, userId);
		const totalDays = getRangeLength(task.dueDate, task.endDate);
		const isCompleted = statusToApplication[task.status] === 'completada';

		if (done) {
			// Si ya estaba marcado, conserva su hora original.
			await connection.query(
				`INSERT INTO task_day_completions (task_id, user_id, completion_date, completed_at)
				VALUES (?, ?, ?, ?)
				ON DUPLICATE KEY UPDATE completed_at = completed_at`,
				[taskId, userId, dateKey, now],
			);

			if (!isCompleted && await countCheckedDays(connection, taskId, userId) === totalDays) {
				await applyStatus(connection, task, userId, 'completada', now);
			}
			return;
		}

		const checkedBefore = await countCheckedDays(connection, taskId, userId);
		const [result] = await connection.query(
			'DELETE FROM task_day_completions WHERE task_id = ? AND user_id = ? AND completion_date = ?',
			[taskId, userId, dateKey],
		);

		if (isCompleted && result.affectedRows > 0 && checkedBefore === totalDays) {
			await applyStatus(connection, task, userId, 'pendiente', now);
		}
	});
}

async function softDelete(taskId, userId) {
	await pool.query(
		'UPDATE tasks SET deleted_at = NOW() WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
		[taskId, userId],
	);
}

module.exports = {
	create,
	findAllByUser,
	findTodayStatsByUser,
	findUpcomingByUser,
	findByIdAndUser,
	update,
	updateStatus,
	setDayCompletion,
	softDelete,
};
