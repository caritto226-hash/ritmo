// CP-TAR-010 · Siguiente fecha de una recurrencia mensual (getNextDate).
// El tercer argumento es el día original (recurrence_anchor_day): la función lo recuerda
// aunque el mes anterior se haya recortado por ser más corto.
const test = require('node:test');
const assert = require('node:assert/strict');
const { getNextDate } = require('../src/utils/recurrence');

test('mensual desde el 31 de enero: febrero se recorta al 28', () => {
	assert.equal(getNextDate('2026-01-31', 'monthly', 31), '2026-02-28');
});

test('mensual después del 28 de febrero: vuelve al día 31 de marzo', () => {
	assert.equal(getNextDate('2026-02-28', 'monthly', 31), '2026-03-31');
});

test('mensual en un día que existe en todos los meses (caso normal)', () => {
	assert.equal(getNextDate('2026-01-15', 'monthly', 15), '2026-02-15');
});

test('mensual desde el 31 de enero en año bisiesto: febrero llega al 29', () => {
	assert.equal(getNextDate('2028-01-31', 'monthly', 31), '2028-02-29');
});
