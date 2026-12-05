// Rangos de fechas de Tareas y Eventos: del día de inicio (due_date / DATE(event_date)) a end_date.
// end_date null = un solo día.
const { addDaysToDate, diffInDays } = require('./dates');

// Largo máximo del rango (en días) según la repetición: no puede pasar de una repetición a la
// siguiente. Mensual usa 28 (el mes más corto).
const RECURRENCE_SPAN_DAYS = {
	daily: 1,
	weekly: 7,
	monthly: 28,
	yearly: 365,
};

const MINUTES_PER_DAY = 1440;

// Días del rango, contando el primero y el último (1 si no hay end_date).
function getRangeLength(startDate, endDate) {
	return diffInDays(startDate, endDate || startDate) + 1;
}

// Mensaje de error del rango, o null si es válido.
function getDateRangeError(startDate, endDate, recurrenceFrequency) {
	if (!endDate) {
		return null;
	}

	if (endDate < startDate) {
		return 'La fecha final no puede ser anterior a la fecha de inicio';
	}

	const maxDays = RECURRENCE_SPAN_DAYS[recurrenceFrequency];
	if (maxDays && getRangeLength(startDate, endDate) > maxDays) {
		return 'El rango no puede ser más largo que la repetición';
	}

	return null;
}

function isDateInRange(dateKey, startDate, endDate) {
	return dateKey >= startDate && dateKey <= (endDate || startDate);
}

// Todas las fechas YYYY-MM-DD del rango, en orden.
function listRangeDates(startDate, endDate) {
	return Array.from({ length: getRangeLength(startDate, endDate) }, (_, index) => addDaysToDate(startDate, index));
}

// Duración máxima (minutos) de un evento con hora: sin rango, un día (regla de siempre); con rango,
// hasta el final de end_date.
function getMaxEventDuration(startDate, endDate, eventTime) {
	if (!endDate) {
		return MINUTES_PER_DAY;
	}

	const [hours, minutes] = String(eventTime || '00:00').split(':').map(Number);

	return getRangeLength(startDate, endDate) * MINUTES_PER_DAY - (hours * 60 + minutes);
}

// Al mover el día de inicio sin mandar end_date, el rango se corre los mismos días y conserva su largo.
function shiftEndDate(endDate, previousStart, nextStart) {
	if (!endDate || previousStart === nextStart) {
		return endDate || null;
	}

	return addDaysToDate(endDate, diffInDays(previousStart, nextStart));
}

module.exports = {
	RECURRENCE_SPAN_DAYS,
	MINUTES_PER_DAY,
	getRangeLength,
	getDateRangeError,
	isDateInRange,
	listRangeDates,
	getMaxEventDuration,
	shiftEndDate,
};
