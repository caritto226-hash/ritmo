const eventsRepository = require('./events.repository');
const categoriesRepository = require('../categories/categories.repository');
const { getDateRangeError, getMaxEventDuration, shiftEndDate } = require('../../utils/date-ranges');

/**
 * Rango y duración finales del evento:
 * - end_date >= DATE(event_date) y, con repetición, el rango no pasa del intervalo.
 * - Sin rango, la duración llega hasta 1440 minutos (regla de siempre); con rango, el evento debe
 *   terminar a más tardar al final de end_date.
 */
function assertValidRangeAndDuration({ eventDate, endDate, recurrenceFrequency, eventTime, duration }) {
	const rangeError = getDateRangeError(eventDate, endDate, recurrenceFrequency);
	if (rangeError) {
		throw badRequestError(rangeError);
	}

	if (eventTime && duration !== undefined && duration !== null
		&& duration > getMaxEventDuration(eventDate, endDate, eventTime)) {
		throw badRequestError(endDate
			? 'La duración no puede pasar del final del último día del rango'
			: 'La duración debe ser un entero entre 1 y 1440 minutos');
	}
}

async function createEvent(userId, eventData) {
	validateUserId(userId);

	const {
		title,
		description,
		event_date: eventDate,
		location,
		event_time: eventTime,
		duration,
		categoryId,
		recurrenceFrequency,
		end_date: endDate,
	} = eventData || {};

	validateTitle(title, true);
	validateDate(eventDate, true);
	validateOptionalTime(eventTime);
	validateOptionalDuration(duration);
	if (endDate !== undefined && endDate !== null) {
		validateDate(endDate, false);
	}
	assertValidRangeAndDuration({
		eventDate: eventDate.trim(),
		endDate: endDate ?? null,
		recurrenceFrequency: recurrenceFrequency ?? null,
		eventTime,
		duration,
	});
	validateOptionalText(description, 'La descripción');
	validateOptionalText(location, 'La ubicación');
	if (categoryId !== undefined && categoryId !== null) {
		await validateEventCategory(categoryId, userId, Boolean(recurrenceFrequency));
	}
	if (recurrenceFrequency && (categoryId === undefined || categoryId === null)) {
		throw badRequestError('Selecciona una categoría habilitada para recurrencias');
	}

	return eventsRepository.create({
		userId,
		title: title.trim(),
		description: description ?? null,
		eventDate: eventDate.trim(),
		endDate: endDate ?? null,
		location: location ?? null,
		status: 'programado',
		eventTime: eventTime ? eventTime.trim() : null,
		// Un evento de todo el día (sin hora) no tiene duración.
		duration: eventTime ? duration ?? null : null,
		categoryId: categoryId ?? null,
		recurrenceFrequency: recurrenceFrequency ?? null,
	});
}

async function getEvents(userId) {
	validateUserId(userId);

	return eventsRepository.findAllByUser(userId);
}

async function getEventById(eventId, userId) {
	validateIds(eventId, userId);

	const event = await eventsRepository.findByIdAndUser(eventId, userId);

	if (!event) {
		throw notFoundError();
	}

	return event;
}

async function updateEvent(eventId, userId, eventData) {
	validateIds(eventId, userId);
	const currentEvent = await getEventById(eventId, userId);

	const data = eventData || {};
	const fields = {};

	if (Object.prototype.hasOwnProperty.call(data, 'title')) {
		validateTitle(data.title, false);
		fields.title = data.title.trim();
	}

	if (Object.prototype.hasOwnProperty.call(data, 'description')) {
		validateOptionalText(data.description, 'La descripción');
		fields.description = data.description;
	}

	if (Object.prototype.hasOwnProperty.call(data, 'event_date')) {
		validateDate(data.event_date, false);
		fields.eventDate = data.event_date.trim();
	}

	if (Object.prototype.hasOwnProperty.call(data, 'event_time')) {
		validateOptionalTime(data.event_time);
		fields.eventTime = data.event_time === null ? null : data.event_time.trim();
	}

	if (Object.prototype.hasOwnProperty.call(data, 'location')) {
		validateOptionalText(data.location, 'La ubicación');
		fields.location = data.location;
	}

	if (Object.prototype.hasOwnProperty.call(data, 'duration')) {
		validateOptionalDuration(data.duration);
		fields.duration = data.duration;
	}

	// Si el evento queda sin hora (todo el día), se borra la duración.
	const nextEventTime = Object.prototype.hasOwnProperty.call(fields, 'eventTime') ? fields.eventTime : currentEvent.eventTime;
	if (!nextEventTime) {
		fields.duration = null;
	}
	if (Object.prototype.hasOwnProperty.call(data, 'categoryId')) {
		const nextFrequency = Object.prototype.hasOwnProperty.call(data, 'recurrenceFrequency')
			? data.recurrenceFrequency
			: currentEvent.recurrenceFrequency;
		if (data.categoryId !== currentEvent.categoryId && data.categoryId !== null) {
			await validateEventCategory(data.categoryId, userId, Boolean(nextFrequency));
		}
		fields.categoryId = data.categoryId;
	}
	if (Object.prototype.hasOwnProperty.call(data, 'recurrenceFrequency')) {
		if (data.recurrenceFrequency) {
			const categoryId = data.categoryId ?? currentEvent.categoryId;
			if (data.recurrenceFrequency !== currentEvent.recurrenceFrequency
				|| categoryId !== currentEvent.categoryId) {
				await validateEventCategory(categoryId, userId, true);
			}
			const recurrenceStartDate = data.event_date ?? String(currentEvent.eventDate).slice(0, 10);
			fields.recurrenceAnchorDay = Number(recurrenceStartDate.slice(8, 10));
			fields.recurrenceAnchorMonth = Number(recurrenceStartDate.slice(5, 7));
		}
		fields.recurrenceFrequency = data.recurrenceFrequency;
	}

	// Rango final: si cambia la fecha y no llega end_date, el rango se corre y conserva su largo.
	const currentDate = String(currentEvent.eventDate).slice(0, 10);
	const nextDate = fields.eventDate ?? currentDate;
	const currentEndDate = currentEvent.endDate ? String(currentEvent.endDate).slice(0, 10) : null;
	if (Object.prototype.hasOwnProperty.call(data, 'end_date')) {
		if (data.end_date !== null) {
			validateDate(data.end_date, false);
		}
		fields.endDate = data.end_date;
	} else if (currentEndDate && nextDate !== currentDate) {
		fields.endDate = shiftEndDate(currentEndDate, currentDate, nextDate);
	}
	const has = (key) => Object.prototype.hasOwnProperty.call(fields, key);
	assertValidRangeAndDuration({
		eventDate: nextDate,
		endDate: has('endDate') ? fields.endDate : currentEndDate,
		recurrenceFrequency: has('recurrenceFrequency') ? fields.recurrenceFrequency : currentEvent.recurrenceFrequency,
		eventTime: has('eventTime') ? fields.eventTime : currentEvent.eventTime,
		duration: has('duration') ? fields.duration : currentEvent.duration,
	});

	await eventsRepository.update(eventId, userId, fields);

	return getEventById(eventId, userId);
}

async function deleteEvent(eventId, userId) {
	validateIds(eventId, userId);

	const affectedRows = await eventsRepository.softDelete(eventId, userId);

	if (affectedRows === 0) {
		throw notFoundError();
	}
}

async function changeStatus(eventId, userId, status) {
	validateIds(eventId, userId);
	if (!['programado', 'completado', 'cancelado'].includes(status)) {
		throw badRequestError('El estado del evento no es válido');
	}
	await eventsRepository.updateStatus(eventId, userId, status);
	return getEventById(eventId, userId);
}

async function validateEventCategory(categoryId, userId, requireRecurrence = false) {
	if (!Number.isInteger(categoryId) || categoryId <= 0) {
		throw badRequestError('Selecciona una categoría válida');
	}
	const category = await categoriesRepository.findByIdAndUser(categoryId, userId);
	if (!category || category.module !== 'events') {
		const error = new Error('Categoría de evento no encontrada');
		error.statusCode = 404;
		throw error;
	}
	if (requireRecurrence && !category.isRecurring) {
		throw badRequestError('La categoría seleccionada no permite recurrencias');
	}
}

function validateUserId(userId) {
	if (!Number.isInteger(userId) || userId <= 0) {
		const error = new Error('El usuario autenticado no es válido');
		error.statusCode = 401;
		throw error;
	}
}

function validateIds(eventId, userId) {
	if (!Number.isInteger(eventId) || eventId <= 0 || !Number.isInteger(userId) || userId <= 0) {
		const error = new Error('Los identificadores de evento y usuario no son válidos');
		error.statusCode = 400;
		throw error;
	}
}

function validateTitle(value, required) {
	if (typeof value !== 'string' || value.trim() === '') {
		if (required) {
			throw badRequestError('El título es obligatorio');
		}

		throw badRequestError('El título debe ser un texto no vacío');
	}
}

function validateDate(value, required) {
	if (typeof value !== 'string' || !isValidDateOnly(value)) {
		const message = required
			? 'La fecha del evento es obligatoria y debe tener formato YYYY-MM-DD'
			: 'La fecha del evento debe tener formato YYYY-MM-DD y ser válida';
		throw badRequestError(message);
	}
}

// null o ausente = evento de todo el día.
function validateOptionalTime(value) {
	if (value !== undefined && value !== null && (typeof value !== 'string' || !isValidTime(value))) {
		throw badRequestError('La hora del evento debe tener formato HH:mm o HH:mm:ss y ser válida');
	}
}

// El tope (1440 sin rango, hasta el final de end_date con rango) lo revisa assertValidRangeAndDuration.
function validateOptionalDuration(value) {
	if (value !== undefined && value !== null && (!Number.isInteger(value) || value <= 0)) {
		throw badRequestError('La duración debe ser un entero positivo de minutos');
	}
}

function validateOptionalText(value, fieldName) {
	if (value !== undefined && value !== null && typeof value !== 'string') {
		throw badRequestError(`${fieldName} debe ser un texto`);
	}
}

function isValidDateOnly(value) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
		return false;
	}

	const [year, month, day] = value.split('-').map(Number);
	const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

	return month >= 1 && month <= 12 && day >= 1 && day <= lastDayOfMonth;
}

function isValidTime(value) {
	if (!/^\d{2}:\d{2}(?::\d{2})?$/.test(value)) {
		return false;
	}

	const [hours, minutes, seconds = 0] = value.split(':').map(Number);

	return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59 && seconds >= 0 && seconds <= 59;
}

function badRequestError(message) {
	const error = new Error(message);
	error.statusCode = 400;
	return error;
}

function notFoundError() {
	const error = new Error('Evento no encontrado');
	error.statusCode = 404;
	return error;
}

module.exports = {
	createEvent,
	getEvents,
	getEventById,
	updateEvent,
	deleteEvent,
	changeStatus,
};
