const test = require('node:test');
const assert = require('node:assert/strict');
const { validateUpdateTask, validateCreateTask } = require('../src/modules/tasks/tasks.validator');
const { diffInDays, shiftDateTimeByDays } = require('../src/utils/dates');
const { getNextDate } = require('../src/utils/recurrence');

// Corre el validador como middleware y devuelve el error que pasó a next (o null) y el body final.
function run(validator, body) {
	const req = { body };
	let received;
	validator(req, {}, (error) => {
		received = error ?? null;
	});
	return { error: received, body: req.body };
}

test('validateUpdateTask: acepta duration válida y null para quitarla', () => {
	assert.deepEqual(run(validateUpdateTask, { duration: 90 }), { error: null, body: { duration: 90 } });
	assert.deepEqual(run(validateUpdateTask, { duration: 1440 }), { error: null, body: { duration: 1440 } });
	assert.deepEqual(run(validateUpdateTask, { duration: null }), { error: null, body: { duration: null } });
});

test('validateUpdateTask: rechaza duration fuera de 1–1440 o no entera', () => {
	for (const duration of [0, -5, 1441, 30.5, '30']) {
		const { error } = run(validateUpdateTask, { duration });
		assert.equal(error?.statusCode, 400, `duration ${JSON.stringify(duration)}`);
		assert.match(error.message, /entre 1 y 1440/);
	}
});

test('validateCreateTask: mantiene la misma regla de duración', () => {
	const base = { title: 'Leer', description: '', date: '2026-12-04' };
	assert.equal(run(validateCreateTask, { ...base, duration: 45 }).error, null);
	assert.equal(run(validateCreateTask, { ...base, duration: 1441 }).error?.statusCode, 400);
});

test('shiftDateTimeByDays: corre la fecha y conserva la hora', () => {
	assert.equal(shiftDateTimeByDays('2026-12-04 08:30:00', 7), '2026-12-11 08:30:00');
	assert.equal(shiftDateTimeByDays('2026-12-31 23:00:00', 1), '2027-01-01 23:00:00');
	assert.equal(shiftDateTimeByDays('2026-12-04T08:30', 1), '2026-12-05 08:30:00');
	assert.equal(shiftDateTimeByDays(null, 3), null);
	assert.equal(shiftDateTimeByDays('', 3), null);
});

test('recurrencia: la siguiente tarea mensual conserva inicio y fin', () => {
	const dueDate = '2026-01-31';
	const nextDate = getNextDate(dueDate, 'monthly', 31, 1);
	const days = diffInDays(dueDate, nextDate);
	assert.equal(shiftDateTimeByDays('2026-01-31 18:00:00', days), `${nextDate} 18:00:00`);
	assert.equal(shiftDateTimeByDays('2026-01-31 19:15:00', days), `${nextDate} 19:15:00`);
});
