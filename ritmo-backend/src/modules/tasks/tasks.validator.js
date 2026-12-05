const allowedPriorities = new Set(['alta', 'media', 'baja']);
// Coincide con tasks.title VARCHAR(45); el mismo límite aplica al crear y al editar.
const MAX_TITLE_LENGTH = 45;
const MAX_DESCRIPTION_LENGTH = 2000;
// Duración en minutos: la misma regla al crear y al editar (null la quita al editar).
const MAX_DURATION_MINUTES = 1440;
const DURATION_ERROR = `La duración debe ser un entero entre 1 y ${MAX_DURATION_MINUTES} minutos`;
// 'once' = se marca una vez para todo el rango; 'daily' = se marca cada día del rango.
const allowedCompletionModes = new Set(['once', 'daily']);
const END_DATE_ERROR = 'La fecha final debe tener formato YYYY-MM-DD y ser válida';
const COMPLETION_MODE_ERROR = 'El modo de cumplimiento debe ser once o daily';

function validateCreateTask(req, res, next) {
	const {
		title,
		description,
		date,
		duration,
		priority,
		categoryId,
		recurrenceFrequency,
		start_at: startAt,
		end_at: endAt,
		end_date: endDate,
		completionMode,
	} = req.body || {};

	if (typeof title !== 'string' || title.trim() === '') {
		const error = new Error('El título es obligatorio');
		error.statusCode = 400;
		return next(error);
	}

	if (title.trim().length > MAX_TITLE_LENGTH) {
		const error = new Error(`El título no puede superar los ${MAX_TITLE_LENGTH} caracteres`);
		error.statusCode = 400;
		return next(error);
	}

	if (typeof description !== 'string') {
		const error = new Error('La descripción es obligatoria');
		error.statusCode = 400;
		return next(error);
	}

	if (description.length > MAX_DESCRIPTION_LENGTH) {
		const error = new Error(`La descripción no puede superar los ${MAX_DESCRIPTION_LENGTH} caracteres`);
		error.statusCode = 400;
		return next(error);
	}

	if (typeof date !== 'string' || !isValidDateOnly(date)) {
		const error = new Error('La fecha es obligatoria y debe tener formato YYYY-MM-DD');
		error.statusCode = 400;
		return next(error);
	}

	if (duration !== undefined && duration !== null && !isValidDuration(duration)) {
		const error = new Error(DURATION_ERROR);
		error.statusCode = 400;
		return next(error);
	}

	const normalizedPriority = typeof priority === 'string' ? priority.trim().toLowerCase() : '';
	if (priority !== undefined && !allowedPriorities.has(normalizedPriority)) {
		const error = new Error('La prioridad debe ser alta, media o baja');
		error.statusCode = 400;
		return next(error);
	}

	if (startAt !== undefined && startAt !== null && !isValidDateTime(startAt)) {
		const error = new Error('La fecha de inicio debe tener una fecha y hora válidas');
		error.statusCode = 400;
		return next(error);
	}

	if (endAt !== undefined && endAt !== null && !isValidDateTime(endAt)) {
		const error = new Error('La fecha de finalización debe tener una fecha y hora válidas');
		error.statusCode = 400;
		return next(error);
	}

	if (categoryId !== undefined && categoryId !== null && !isValidCategoryId(categoryId)) {
		const error = new Error('categoryId debe ser un entero positivo');
		error.statusCode = 400;
		return next(error);
	}
	if (recurrenceFrequency !== undefined && recurrenceFrequency !== null
		&& !isValidRecurrenceFrequency(recurrenceFrequency)) {
		const error = new Error('La frecuencia debe ser daily, weekly, monthly o yearly');
		error.statusCode = 400;
		return next(error);
	}

	if (endDate !== undefined && endDate !== null && !isValidDateOnly(endDate)) {
		const error = new Error(END_DATE_ERROR);
		error.statusCode = 400;
		return next(error);
	}

	if (completionMode !== undefined && completionMode !== null && !allowedCompletionModes.has(completionMode)) {
		const error = new Error(COMPLETION_MODE_ERROR);
		error.statusCode = 400;
		return next(error);
	}

	req.body.title = title.trim();
	req.body.description = description.trim();
	req.body.date = date.trim();
	req.body.duration = duration === undefined || duration === null ? null : duration;
	req.body.priority = normalizedPriority || 'media';
	req.body.start_at = startAt === undefined || startAt === null ? null : startAt;
	req.body.end_at = endAt === undefined || endAt === null ? null : endAt;
	req.body.categoryId = categoryId ?? null;
	req.body.recurrenceFrequency = recurrenceFrequency ?? null;
	req.body.end_date = endDate ?? null;
	req.body.completionMode = completionMode ?? 'once';

	return next();
}

function validateUpdateTask(req, res, next) {
	const body = req.body || {};
	const {
		title, description, priority, categoryId, recurrenceFrequency, duration,
		start_at: startAt, end_at: endAt,
	} = body;
	// Se acepta "date" (el nombre que usa el POST) además de "due_date".
	const dueDate = body.due_date !== undefined ? body.due_date : body.date;
	const updateData = {};

	if (title !== undefined) {
		if (typeof title !== 'string' || title.trim() === '') {
			const error = new Error('El título debe ser un texto no vacío');
			error.statusCode = 400;
			return next(error);
		}

		if (title.trim().length > MAX_TITLE_LENGTH) {
			const error = new Error(`El título no puede superar los ${MAX_TITLE_LENGTH} caracteres`);
			error.statusCode = 400;
			return next(error);
		}

		updateData.title = title.trim();
	}

	if (description !== undefined) {
		if (typeof description !== 'string') {
			const error = new Error('La descripción debe ser un texto');
			error.statusCode = 400;
			return next(error);
		}

		if (description.length > MAX_DESCRIPTION_LENGTH) {
			const error = new Error(`La descripción no puede superar los ${MAX_DESCRIPTION_LENGTH} caracteres`);
			error.statusCode = 400;
			return next(error);
		}

		updateData.description = description.trim();
	}

	if (dueDate !== undefined) {
		if (!isValidDateOnly(dueDate)) {
			const error = new Error('La fecha límite debe tener formato YYYY-MM-DD y ser válida');
			error.statusCode = 400;
			return next(error);
		}

		updateData.due_date = dueDate.trim();
	}

	if (priority !== undefined) {
		const normalizedPriority = typeof priority === 'string' ? priority.trim().toLowerCase() : '';
		const allowedUpdatePriorities = new Set(['baja', 'media', 'alta']);

		if (!allowedUpdatePriorities.has(normalizedPriority)) {
			const error = new Error('La prioridad debe ser baja, media o alta');
			error.statusCode = 400;
			return next(error);
		}

		updateData.priority = normalizedPriority;
	}

	if (categoryId !== undefined) {
		if (categoryId !== null && !isValidCategoryId(categoryId)) {
			const error = new Error('categoryId debe ser un entero positivo');
			error.statusCode = 400;
			return next(error);
		}

		updateData.categoryId = categoryId;
	}

	// Cada campo se valida por separado: la recurrencia ya no depende de que llegue categoryId.
	if (recurrenceFrequency !== undefined) {
		if (recurrenceFrequency !== null && !isValidRecurrenceFrequency(recurrenceFrequency)) {
			const error = new Error('La frecuencia debe ser daily, weekly, monthly o yearly');
			error.statusCode = 400;
			return next(error);
		}

		updateData.recurrenceFrequency = recurrenceFrequency;
	}

	if (startAt !== undefined) {
		if (startAt !== null && !isValidDateTime(startAt)) {
			const error = new Error('La fecha de inicio debe tener una fecha y hora válidas');
			error.statusCode = 400;
			return next(error);
		}

		updateData.start_at = startAt;
	}

	if (endAt !== undefined) {
		if (endAt !== null && !isValidDateTime(endAt)) {
			const error = new Error('La fecha de finalización debe tener una fecha y hora válidas');
			error.statusCode = 400;
			return next(error);
		}

		updateData.end_at = endAt;
	}

	if (duration !== undefined) {
		if (duration !== null && !isValidDuration(duration)) {
			const error = new Error(DURATION_ERROR);
			error.statusCode = 400;
			return next(error);
		}

		updateData.duration = duration;
	}

	// null quita el rango (la tarea vuelve a ser de un solo día).
	if (body.end_date !== undefined) {
		if (body.end_date !== null && !isValidDateOnly(body.end_date)) {
			const error = new Error(END_DATE_ERROR);
			error.statusCode = 400;
			return next(error);
		}

		updateData.end_date = body.end_date;
	}

	if (body.completionMode !== undefined) {
		if (!allowedCompletionModes.has(body.completionMode)) {
			const error = new Error(COMPLETION_MODE_ERROR);
			error.statusCode = 400;
			return next(error);
		}

		updateData.completionMode = body.completionMode;
	}

	if (Object.keys(updateData).length === 0) {
		const error = new Error('Debe proporcionar al menos un campo válido para actualizar');
		error.statusCode = 400;
		return next(error);
	}

	req.body = updateData;
	return next();
}

function validateTaskStatus(req, res, next) {
	const allowedStatuses = new Set(['pendiente', 'en_proceso', 'completada']);
	const { status } = req.body || {};

	const normalizedStatus = typeof status === 'string' ? status.trim().toLowerCase() : '';
	if (!allowedStatuses.has(normalizedStatus)) {
		const error = new Error('El estado debe ser pendiente, en_proceso o completada');
		error.statusCode = 400;
		return next(error);
	}

	req.body.status = normalizedStatus;
	return next();
}

// :date de PUT/DELETE /tasks/:id/days/:date.
function validateTaskDayParam(req, res, next) {
	if (!isValidDateOnly(req.params.date)) {
		const error = new Error('El día debe tener formato YYYY-MM-DD y ser válido');
		error.statusCode = 400;
		return next(error);
	}

	return next();
}

function isValidDateOnly(value) {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
		return false;
	}

	const [year, month, day] = value.slice(0, 10).split('-').map(Number);
	const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

	return month >= 1 && month <= 12 && day >= 1 && day <= lastDayOfMonth;
}

function isValidDateTime(value) {
	const dateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/;

	if (typeof value !== 'string' || !dateTimePattern.test(value) || !isValidDateOnly(value.slice(0, 10))) {
		return false;
	}

	const date = new Date(`${value}Z`);
	return !Number.isNaN(date.getTime());
}

function isValidDuration(value) {
	return Number.isInteger(value) && value > 0 && value <= MAX_DURATION_MINUTES;
}

function isValidCategoryId(value) {
	return Number.isInteger(value) && value > 0;
}

function isValidRecurrenceFrequency(value) {
	return ['daily', 'weekly', 'monthly', 'yearly'].includes(value);
}

module.exports = {
	validateCreateTask,
	validateUpdateTask,
	validateTaskStatus,
	validateTaskDayParam,
};