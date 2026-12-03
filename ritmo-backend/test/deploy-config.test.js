const test = require('node:test');
const assert = require('node:assert/strict');
const { REQUIRED_ENV, validateEnv } = require('../src/config/env');
const { parseConnectionLimit } = require('../src/config/mysql');

test('validateEnv: con todas las variables no falla', () => {
	const env = Object.fromEntries(REQUIRED_ENV.map((key) => [key, 'x']));
	assert.doesNotThrow(() => validateEnv(env));
});

test('validateEnv: nombra las variables que faltan, sin sus valores', () => {
	assert.throws(
		() => validateEnv({ DB_HOST: 'h', DB_USER: 'u', DB_PASSWORD: 'secreto', DB_NAME: 'n' }),
		(error) => error.message === 'Faltan variables de entorno: JWT_SECRET, JWT_EXPIRES_IN',
	);
});

test('parseConnectionLimit: entero positivo o 10 por defecto', () => {
	assert.equal(parseConnectionLimit('3'), 3);
	assert.equal(parseConnectionLimit(undefined), 10);
	assert.equal(parseConnectionLimit(''), 10);
	assert.equal(parseConnectionLimit('0'), 10);
	assert.equal(parseConnectionLimit('-2'), 10);
	assert.equal(parseConnectionLimit('2.5'), 10);
	assert.equal(parseConnectionLimit('abc'), 10);
});
