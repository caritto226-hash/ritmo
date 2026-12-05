const tasksRepository = require('./tasks.repository');
const categoriesRepository = require('../categories/categories.repository');
const { getNowInBogota, getTodayInBogota } = require('../../utils/dates');
const { getDateRangeError, isDateInRange, shiftEndDate } = require('../../utils/date-ranges');

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function badRequest(message) {
	const error = new Error(message);
	error.statusCode = 400;
	return error;
}

// end_date >= due_date y, con repetición, el rango no pasa del intervalo.
function assertValidRange(dueDate, endDate, recurrenceFrequency) {
	const message = getDateRangeError(dueDate, endDate, recurrenceFrequency);

	if (message) {
		throw badRequest(message);
	}
}

async function create(userId, taskData) {
	if (!Number.isInteger(userId) || userId <= 0) {
		const error = new Error('El usuario autenticado no es válido');
		error.statusCode = 401;
		throw error;
	}

	const {
		title,
		description,
		date,
		start_at: startAt,
		end_at: endAt,
		duration,
		priority,
		categoryId,
		recurrenceFrequency,
		end_date: endDate,
		completionMode,
	} = taskData;

	assertValidRange(date, endDate ?? null, recurrenceFrequency ?? null);

	if ((categoryId !== undefined && categoryId !== null) || recurrenceFrequency) {
		await validateTaskCategory(categoryId, userId, Boolean(recurrenceFrequency));
	}

	if (startAt && endAt && new Date(endAt) < new Date(startAt)) {
		const error = new Error('La fecha de finalización no puede ser anterior a la fecha de inicio');
		error.statusCode = 400;
		throw error;
	}

	return tasksRepository.create({
		userId,
		title,
		description,
		dueDate: date,
		endDate: endDate ?? null,
		completionMode: completionMode ?? 'once',
		duration: duration ?? null,
		startAt: startAt ?? null,
		endAt: endAt ?? null,
		priority: priority || 'media',
		status: 'pendiente',
		categoryId: categoryId ?? null,
		recurrenceFrequency: recurrenceFrequency ?? null,
		recurrenceAnchorDay: recurrenceFrequency ? Number(date.split('-')[2]) : null,
		recurrenceAnchorMonth: recurrenceFrequency ? Number(date.split('-')[1]) : null,
	});
}

async function getTasks(userId) {
	if (!Number.isInteger(userId) || userId <= 0) {
		const error = new Error('El usuario autenticado no es válido');
		error.statusCode = 401;
		throw error;
	}

	return tasksRepository.findAllByUser(userId);
}

async function getTaskById(taskId, userId) {
	if (!Number.isInteger(taskId) || taskId <= 0 || !Number.isInteger(userId) || userId <= 0) {
		const error = new Error('Los identificadores de tarea y usuario no son válidos');
		error.statusCode = 400;
		throw error;
	}

	const task = await tasksRepository.findByIdAndUser(taskId, userId);

	if (!task) {
		const error = new Error('Tarea no encontrada');
		error.statusCode = 404;
		throw error;
	}

	return task;
}

async function updateTask(taskId, userId, data) {
	const task = await getTaskById(taskId, userId);

	const dataFiltrada = {};
	const allowedFields = [
		'title', 'description', 'due_date', 'priority', 'categoryId', 'recurrenceFrequency', 'start_at', 'end_at',
		'duration', 'end_date', 'completionMode',
	];

	for (const field of allowedFields) {
		if (Object.prototype.hasOwnProperty.call(data, field)) {
			dataFiltrada[field] = data[field];
		}
	}

	// Rango final: si cambia la fecha y no llega end_date, el rango se corre y conserva su largo.
	const currentDueDate = String(task.dueDate).slice(0, 10);
	const nextDueDate = dataFiltrada.due_date ?? currentDueDate;
	if (!has(dataFiltrada, 'end_date') && task.endDate && nextDueDate !== currentDueDate) {
		dataFiltrada.end_date = shiftEndDate(String(task.endDate).slice(0, 10), currentDueDate, nextDueDate);
	}
	const nextEndDate = has(dataFiltrada, 'end_date') ? dataFiltrada.end_date : task.endDate;
	const nextFrequency = has(dataFiltrada, 'recurrenceFrequency') ? dataFiltrada.recurrenceFrequency : task.recurrenceFrequency;
	assertValidRange(nextDueDate, nextEndDate ? String(nextEndDate).slice(0, 10) : null, nextFrequency);

	const nextStartAt = Object.prototype.hasOwnProperty.call(dataFiltrada, 'start_at') ? dataFiltrada.start_at : task.startAt;
	const nextEndAt = Object.prototype.hasOwnProperty.call(dataFiltrada, 'end_at') ? dataFiltrada.end_at : task.endAt;

	if (nextStartAt && nextEndAt && toTimestamp(nextEndAt) < toTimestamp(nextStartAt)) {
		const error = new Error('La fecha de finalización no puede ser anterior a la fecha de inicio');
		error.statusCode = 400;
		throw error;
	}

	if (Object.prototype.hasOwnProperty.call(dataFiltrada, 'categoryId')
		&& dataFiltrada.categoryId !== null
		&& dataFiltrada.categoryId !== task.categoryId) {
		await validateTaskCategory(dataFiltrada.categoryId, userId);
	}
	if (dataFiltrada.recurrenceFrequency
		&& (dataFiltrada.recurrenceFrequency !== task.recurrenceFrequency
			|| (dataFiltrada.categoryId !== undefined && dataFiltrada.categoryId !== task.categoryId))) {
		await validateTaskCategory(dataFiltrada.categoryId ?? task.categoryId, userId, true);
	}
	if (dataFiltrada.recurrenceFrequency) {
		const recurrenceStartDate = dataFiltrada.due_date ?? String(task.dueDate).slice(0, 10);
		dataFiltrada.recurrenceAnchorDay = Number(recurrenceStartDate.slice(8, 10));
		dataFiltrada.recurrenceAnchorMonth = Number(recurrenceStartDate.slice(5, 7));
	}

	return tasksRepository.update(taskId, userId, dataFiltrada);
}

async function changeStatus(taskId, userId, status) {
	await getTaskById(taskId, userId);

	// En modo 'daily' también se puede completar de una vez: completed_at es este momento y los días
	// sin marcar quedan como están.
	await tasksRepository.updateStatus(taskId, userId, status, getNowInBogota());

	return getTaskById(taskId, userId);
}

// PUT (done = true) / DELETE (done = false) /tasks/:id/days/:date.
async function setTaskDay(taskId, userId, dateKey, done) {
	const task = await getTaskById(taskId, userId);
	const dueDate = String(task.dueDate).slice(0, 10);
	const endDate = task.endDate ? String(task.endDate).slice(0, 10) : null;

	if (task.completionMode !== 'daily') {
		throw badRequest('Esta tarea se marca una sola vez, no por días');
	}

	if (!isDateInRange(dateKey, dueDate, endDate)) {
		throw badRequest('El día está fuera del rango de la tarea');
	}

	if (dateKey > getTodayInBogota()) {
		throw badRequest('No puedes marcar un día que aún no llega');
	}

	await tasksRepository.setDayCompletion(taskId, userId, dateKey, done, getNowInBogota());

	return getTaskById(taskId, userId);
}

async function deleteTask(taskId, userId) {
	await getTaskById(taskId, userId);

	await tasksRepository.softDelete(taskId, userId);
}

// Acepta "YYYY-MM-DDTHH:mm" (cliente) y "YYYY-MM-DD HH:mm:ss" (MySQL) en la misma zona horaria.
function toTimestamp(value) {
	return new Date(String(value).replace(' ', 'T')).getTime();
}

async function validateTaskCategory(categoryId, userId, requireRecurrence = false) {
	if (!Number.isInteger(categoryId) || categoryId <= 0) {
		const error = new Error('Selecciona una categoría habilitada para recurrencias');
		error.statusCode = 400;
		throw error;
	}
	const category = await categoriesRepository.findByIdAndUser(categoryId, userId);
	if (!category || category.module !== 'tasks') {
		const error = new Error('Categoría de tarea no encontrada');
		error.statusCode = 404;
		throw error;
	}
	if (requireRecurrence && !category.isRecurring) {
		const error = new Error('La categoría seleccionada no permite recurrencias');
		error.statusCode = 400;
		throw error;
	}
	return category;
}

module.exports = {
	create,
	getTasks,
	getTaskById,
	updateTask,
	changeStatus,
	setTaskDay,
	deleteTask,
};