// Fase 1 · Parte 4: rangos de fechas, modo de cumplimiento y checks diarios.
// Los servicios se prueban con el repositorio reemplazado: ninguna prueba escribe en la base.
const test = require('node:test');
const assert = require('node:assert/strict');
const {
	getDateRangeError,
	getMaxEventDuration,
	getRangeLength,
	isDateInRange,
	listRangeDates,
	shiftEndDate,
} = require('../src/utils/date-ranges');
const { getNowInBogota, getTodayInBogota, addDaysToDate } = require('../src/utils/dates');
const { validateCreateTask, validateUpdateTask, validateTaskDayParam } = require('../src/modules/tasks/tasks.validator');
const { validateCreateEvent, validateUpdateEvent } = require('../src/modules/events/events.validator');
const tasksRepository = require('../src/modules/tasks/tasks.repository');
const tasksService = require('../src/modules/tasks/tasks.service');
const eventsRepository = require('../src/modules/events/events.repository');
const eventsService = require('../src/modules/events/events.service');

function run(validator, body, params = {}) {
	const req = { body, params };
	let received;
	validator(req, {}, (error) => {
		received = error ?? null;
	});
	return { error: received, body: req.body };
}

// Reemplaza funciones del repositorio durante una prueba y las restaura al final.
function stub(repository, overrides, t) {
	const originals = {};
	for (const [name, fn] of Object.entries(overrides)) {
		originals[name] = repository[name];
		repository[name] = fn;
	}
	t.after(() => Object.assign(repository, originals));
}

async function assertBadRequest(promise, pattern) {
	await assert.rejects(promise, (error) => error.statusCode === 400 && pattern.test(error.message));
}

// ── Utilidades ───────────────────────────────────────────────────────────
test('rango: largo, pertenencia y lista de días', () => {
	assert.equal(getRangeLength('2026-12-01', null), 1);
	assert.equal(getRangeLength('2026-12-01', '2026-12-05'), 5);
	assert.equal(isDateInRange('2026-12-03', '2026-12-01', '2026-12-05'), true);
	assert.equal(isDateInRange('2026-12-06', '2026-12-01', '2026-12-05'), false);
	assert.equal(isDateInRange('2026-12-01', '2026-12-01', null), true);
	assert.deepEqual(listRangeDates('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
});

test('rango: end_date >= inicio y no más largo que la repetición', () => {
	assert.equal(getDateRangeError('2026-12-01', null, 'daily'), null);
	assert.equal(getDateRangeError('2026-12-01', '2026-12-01', 'daily'), null);
	assert.match(getDateRangeError('2026-12-05', '2026-12-01', null), /anterior/);
	assert.match(getDateRangeError('2026-12-01', '2026-12-02', 'daily'), /más largo que la repetición/);
	assert.equal(getDateRangeError('2026-12-01', '2026-12-07', 'weekly'), null);
	assert.match(getDateRangeError('2026-12-01', '2026-12-08', 'weekly'), /repetición/);
	assert.equal(getDateRangeError('2026-02-01', '2026-02-28', 'monthly'), null);
	assert.match(getDateRangeError('2026-02-01', '2026-03-01', 'monthly'), /repetición/);
	assert.equal(getDateRangeError('2026-01-01', '2026-12-31', 'yearly'), null);
	assert.equal(getDateRangeError('2026-12-01', '2027-06-01', null), null); // sin repetición no hay tope
});

test('evento: duración máxima según el rango', () => {
	assert.equal(getMaxEventDuration('2026-12-01', null, '23:00:00'), 1440);
	assert.equal(getMaxEventDuration('2026-12-01', '2026-12-03', '00:00:00'), 3 * 1440);
	assert.equal(getMaxEventDuration('2026-12-01', '2026-12-03', '22:30'), 3 * 1440 - 1350);
});

test('shiftEndDate corre el rango y conserva su largo', () => {
	assert.equal(shiftEndDate('2026-12-05', '2026-12-01', '2026-12-10'), '2026-12-14');
	assert.equal(shiftEndDate('2026-12-05', '2026-12-01', '2026-12-01'), '2026-12-05');
	assert.equal(shiftEndDate(null, '2026-12-01', '2026-12-10'), null);
});

test('getNowInBogota: hora de Bogotá (UTC-5) en formato MySQL', () => {
	assert.equal(getNowInBogota(new Date('2026-12-05T03:04:05Z')), '2026-12-04 22:04:05');
	assert.equal(getNowInBogota(new Date('2026-12-05T17:00:00Z')), '2026-12-05 12:00:00');
});

// ── Validadores ──────────────────────────────────────────────────────────
test('validateCreateTask: end_date y completionMode', () => {
	const base = { title: 'Viaje', description: '', date: '2026-12-01' };
	const ok = run(validateCreateTask, { ...base, end_date: '2026-12-05', completionMode: 'daily' });
	assert.equal(ok.error, null);
	assert.equal(ok.body.end_date, '2026-12-05');
	assert.equal(ok.body.completionMode, 'daily');
	const defaults = run(validateCreateTask, { ...base });
	assert.equal(defaults.body.end_date, null);
	assert.equal(defaults.body.completionMode, 'once');
	assert.equal(run(validateCreateTask, { ...base, end_date: '2026-02-30' }).error?.statusCode, 400);
	assert.equal(run(validateCreateTask, { ...base, completionMode: 'weekly' }).error?.statusCode, 400);
});

test('validateUpdateTask: end_date (null lo quita) y completionMode', () => {
	assert.deepEqual(run(validateUpdateTask, { end_date: null }).body, { end_date: null });
	assert.deepEqual(run(validateUpdateTask, { completionMode: 'once' }).body, { completionMode: 'once' });
	assert.equal(run(validateUpdateTask, { completionMode: null }).error?.statusCode, 400);
	assert.equal(run(validateUpdateTask, { end_date: '5/12/2026' }).error?.statusCode, 400);
});

test('validateTaskDayParam', () => {
	assert.equal(run(validateTaskDayParam, {}, { date: '2026-12-05' }).error, null);
	assert.equal(run(validateTaskDayParam, {}, { date: '2026-13-01' }).error?.statusCode, 400);
});

test('eventos: sin rango la duración sigue hasta 1440; con rango puede pasar de 1440', () => {
	const base = { title: 'Congreso', event_date: '2026-12-01', event_time: '09:00' };
	assert.equal(run(validateCreateEvent, { ...base, duration: 1441 }).error?.statusCode, 400);
	const ranged = run(validateCreateEvent, { ...base, end_date: '2026-12-03', duration: 3000 });
	assert.equal(ranged.error, null);
	assert.equal(ranged.body.end_date, '2026-12-03');
	assert.equal(run(validateUpdateEvent, { duration: 3000 }).error, null); // el servicio revisa el tope
	assert.equal(run(validateUpdateEvent, { end_date: '2026-02-30' }).error?.statusCode, 400);
});

// ── Servicio de tareas (repositorio reemplazado) ─────────────────────────
const today = getTodayInBogota();
const yesterday = addDaysToDate(today, -1);
const tomorrow = addDaysToDate(today, 1);

function dailyTask(overrides = {}) {
	return {
		id: 7,
		dueDate: yesterday,
		endDate: tomorrow,
		completionMode: 'daily',
		recurrenceFrequency: null,
		categoryId: null,
		status: 'pendiente',
		completedDays: [],
		...overrides,
	};
}

test('tareas: crear valida el rango y la repetición', async (t) => {
	const created = [];
	stub(tasksRepository, { create: async (data) => { created.push(data); return data; } }, t);
	const base = { title: 'Viaje', description: '', date: '2026-12-01', priority: 'media' };
	await assertBadRequest(tasksService.create(1, { ...base, end_date: '2026-11-30' }), /anterior/);
	await tasksService.create(1, { ...base, end_date: '2026-12-04', completionMode: 'daily' });
	assert.equal(created[0].endDate, '2026-12-04');
	assert.equal(created[0].completionMode, 'daily');
});

test('tareas: editar la fecha corre el rango; acortar end_date antes del inicio falla', async (t) => {
	const updates = [];
	stub(tasksRepository, {
		findByIdAndUser: async () => dailyTask({ dueDate: '2026-12-01', endDate: '2026-12-03' }),
		update: async (id, userId, fields) => { updates.push(fields); return fields; },
	}, t);
	await tasksService.updateTask(7, 1, { due_date: '2026-12-10' });
	assert.equal(updates[0].end_date, '2026-12-12');
	await assertBadRequest(tasksService.updateTask(7, 1, { end_date: '2026-11-30' }), /anterior/);
});

test('tareas: completar manda la hora de Bogotá', async (t) => {
	const calls = [];
	stub(tasksRepository, {
		findByIdAndUser: async () => dailyTask(),
		updateStatus: async (...args) => { calls.push(args); },
	}, t);
	await tasksService.changeStatus(7, 1, 'completada');
	assert.equal(calls[0][2], 'completada');
	assert.match(calls[0][3], /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
	assert.equal(calls[0][3].slice(0, 10), today);
});

test('tareas: marcar un día valida modo, rango y que no sea futuro', async (t) => {
	const calls = [];
	let task = dailyTask();
	stub(tasksRepository, {
		findByIdAndUser: async () => task,
		setDayCompletion: async (...args) => { calls.push(args); },
	}, t);

	await tasksService.setTaskDay(7, 1, yesterday, true);
	await tasksService.setTaskDay(7, 1, today, false);
	assert.deepEqual(calls.map((call) => [call[2], call[3]]), [[yesterday, true], [today, false]]);

	await assertBadRequest(tasksService.setTaskDay(7, 1, tomorrow, true), /aún no llega/);
	await assertBadRequest(tasksService.setTaskDay(7, 1, addDaysToDate(yesterday, -1), true), /fuera del rango/);
	task = dailyTask({ completionMode: 'once' });
	await assertBadRequest(tasksService.setTaskDay(7, 1, today, true), /una sola vez/);
	assert.equal(calls.length, 2);
});

test('tareas: un día de una tarea borrada o ajena da el 404 unificado', async (t) => {
	stub(tasksRepository, { findByIdAndUser: async () => null, setDayCompletion: async () => assert.fail('no debe escribir') }, t);
	await assert.rejects(tasksService.setTaskDay(7, 1, today, true), (error) => error.statusCode === 404 && error.message === 'Tarea no encontrada');
});

// ── Servicio de eventos (repositorio reemplazado) ────────────────────────
test('eventos: con rango la duración llega hasta el final de end_date', async (t) => {
	const created = [];
	stub(eventsRepository, { create: async (data) => { created.push(data); return data; } }, t);
	const base = { title: 'Congreso', event_date: '2026-12-01', event_time: '09:00' };
	await eventsService.createEvent(1, { ...base, end_date: '2026-12-03', duration: 3 * 1440 - 540 });
	assert.equal(created[0].endDate, '2026-12-03');
	await assertBadRequest(
		eventsService.createEvent(1, { ...base, end_date: '2026-12-03', duration: 3 * 1440 - 539 }),
		/final del último día/,
	);
	await assertBadRequest(eventsService.createEvent(1, { ...base, duration: 1441 }), /1440/);
	await assertBadRequest(eventsService.createEvent(1, { ...base, end_date: '2026-11-30' }), /anterior/);
});

test('eventos: editar la fecha corre el rango; la repetición limita el rango', async (t) => {
	const updates = [];
	const current = {
		id: 3, eventDate: '2026-12-01 00:00:00', endDate: '2026-12-02', eventTime: '10:00:00', duration: 60,
		recurrenceFrequency: 'weekly', categoryId: null,
	};
	stub(eventsRepository, {
		findByIdAndUser: async () => current,
		update: async (id, userId, fields) => { updates.push(fields); return 1; },
	}, t);
	await eventsService.updateEvent(3, 1, { event_date: '2026-12-08' });
	assert.equal(updates[0].endDate, '2026-12-09');
	await assertBadRequest(eventsService.updateEvent(3, 1, { end_date: '2026-12-08' }), /repetición/);
});
