const test = require('node:test');
const assert = require('node:assert/strict');
// No se conecta a MySQL: el pool solo abre conexiones al consultar, y aquí su query se reemplaza.
const { pool, buildSslConfig } = require('../src/config/mysql');
const app = require('../src/app');

test('buildSslConfig: DB_SSL=true activa TLS con verificación del certificado', () => {
	const expected = { minVersion: 'TLSv1.2', rejectUnauthorized: true };
	assert.deepEqual(buildSslConfig({ DB_SSL: 'true' }), expected);
	assert.deepEqual(buildSslConfig({ DB_SSL: ' TRUE ' }), expected);
});

test('buildSslConfig: sin DB_SSL o con otro valor, sin TLS', () => {
	assert.equal(buildSslConfig({}), undefined);
	assert.equal(buildSslConfig({ DB_SSL: 'false' }), undefined);
	assert.equal(buildSslConfig({ DB_SSL: '' }), undefined);
	assert.equal(buildSslConfig({ DB_SSL: '1' }), undefined);
});

async function getHealth(queryImpl) {
	const original = pool.query;
	pool.query = queryImpl;
	const server = app.listen(0);
	try {
		const { port } = server.address();
		const response = await fetch(`http://127.0.0.1:${port}/health`);
		return { status: response.status, body: await response.json() };
	} finally {
		server.close();
		pool.query = original;
	}
}

test('GET /health: base disponible', async () => {
	let sql;
	const { status, body } = await getHealth(async (query) => {
		sql = query;
		return [[{ 1: 1 }]];
	});
	assert.equal(sql, 'SELECT 1');
	assert.equal(status, 200);
	assert.deepEqual(body, { status: 'ok', api: 'ok', database: 'ok' });
});

test('GET /health: base caída responde 503 sin detalles del error', async () => {
	const { status, body } = await getHealth(async () => {
		throw new Error('connect ECONNREFUSED 10.0.0.5:4000 user=secreto');
	});
	assert.equal(status, 503);
	assert.deepEqual(body, { status: 'error', api: 'ok', database: 'error' });
});
