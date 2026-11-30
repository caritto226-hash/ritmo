// CP-NF-007 · Zona horaria: "hoy" se calcula en Bogotá (UTC-5), no en la zona del servidor.
// getTodayInBogota() lee el reloj del sistema (new Date()), así que se fija la hora con
// mock.timers de node:test. Cada caso da un instante en UTC y la fecha esperada en Bogotá.
const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { getTodayInBogota } = require('../src/utils/dates');

function setNow(isoUtc) {
	mock.timers.setTime(Date.parse(isoUtc));
}

beforeEach(() => {
	mock.timers.enable({ apis: ['Date'], now: 0 });
});

afterEach(() => {
	mock.timers.reset();
});

test('2 nov 02:30 UTC es 1 nov 21:30 en Bogotá: todavía es el 1', () => {
	setNow('2026-11-02T02:30:00Z');
	assert.equal(getTodayInBogota(), '2026-11-01');
});

test('2 nov 04:59:59 UTC es 1 nov 23:59:59 en Bogotá: último segundo del 1', () => {
	setNow('2026-11-02T04:59:59Z');
	assert.equal(getTodayInBogota(), '2026-11-01');
});

test('2 nov 05:00 UTC es 2 nov 00:00 en Bogotá: ya cambió al 2', () => {
	setNow('2026-11-02T05:00:00Z');
	assert.equal(getTodayInBogota(), '2026-11-02');
});

test('1 nov 15:00 UTC es 1 nov 10:00 en Bogotá: mismo día en ambas zonas', () => {
	setNow('2026-11-01T15:00:00Z');
	assert.equal(getTodayInBogota(), '2026-11-01');
});
