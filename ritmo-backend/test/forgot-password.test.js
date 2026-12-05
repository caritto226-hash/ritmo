const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
// Sin MySQL: los repositorios se reemplazan por dobles en memoria.
const usersRepository = require('../src/modules/users/users.repository');
const resetTokensRepository = require('../src/modules/auth/reset-tokens.repository');
const { passwordRecoveryLimiter } = require('../src/middlewares/rate-limit.middleware');
const app = require('../src/app');

const GENERIC = { message: 'Si el correo existe, recibirás instrucciones de recuperación' };
const EXISTING = 'existe@example.com';

// Pide la recuperación con un NODE_ENV dado y devuelve la respuesta, el token generado (si hubo)
// y todo lo que se escribió en la consola durante la petición.
async function requestReset(correo, nodeEnv) {
	const originals = {
		findActiveByEmail: usersRepository.findActiveByEmail,
		invalidateAllTokensForUser: resetTokensRepository.invalidateAllTokensForUser,
		createToken: resetTokensRepository.createToken,
		randomBytes: crypto.randomBytes,
		consoleInfo: console.info,
		consoleLog: console.log,
		nodeEnv: process.env.NODE_ENV,
	};
	let token = null;
	const logged = [];

	usersRepository.findActiveByEmail = async (email) => (email === EXISTING ? { id: 7, email } : null);
	resetTokensRepository.invalidateAllTokensForUser = async () => {};
	resetTokensRepository.createToken = async () => {};
	crypto.randomBytes = (size) => {
		const bytes = originals.randomBytes(size);
		token = bytes.toString('hex');
		return bytes;
	};
	console.info = (...args) => logged.push(args.join(' '));
	console.log = (...args) => logged.push(args.join(' '));
	if (nodeEnv === undefined) delete process.env.NODE_ENV;
	else process.env.NODE_ENV = nodeEnv;

	// Todas las peticiones salen de la misma IP: se reinicia el límite de 5 intentos entre una y otra.
	for (const ip of ['127.0.0.1', '::ffff:127.0.0.1', '::1']) await passwordRecoveryLimiter.resetKey(ip);

	const server = app.listen(0);
	try {
		const { port } = server.address();
		const response = await fetch(`http://127.0.0.1:${port}/api/auth/forgot-password`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ correo }),
		});
		const text = await response.text();
		return { status: response.status, text, body: JSON.parse(text), token, logged: logged.join('\n') };
	} finally {
		server.close();
		usersRepository.findActiveByEmail = originals.findActiveByEmail;
		resetTokensRepository.invalidateAllTokensForUser = originals.invalidateAllTokensForUser;
		resetTokensRepository.createToken = originals.createToken;
		crypto.randomBytes = originals.randomBytes;
		console.info = originals.consoleInfo;
		console.log = originals.consoleLog;
		if (originals.nodeEnv === undefined) delete process.env.NODE_ENV;
		else process.env.NODE_ENV = originals.nodeEnv;
	}
}

for (const [label, nodeEnv] of [['production', 'production'], ['sin NODE_ENV', undefined]]) {
	test(`forgot-password (${label}): el token no sale ni en la respuesta ni en la consola`, async () => {
		const result = await requestReset(EXISTING, nodeEnv);

		assert.ok(result.token, 'debía generarse un token para el correo registrado');
		assert.equal(result.status, 200);
		assert.deepEqual(result.body, GENERIC);
		assert.ok(!result.text.includes(result.token), 'el token apareció en la respuesta HTTP');
		assert.ok(!/reset-password|token=/i.test(result.text), 'la respuesta incluye un enlace de recuperación');
		assert.ok(!result.logged.includes(result.token), 'el token apareció en la consola');
	});
}

test('forgot-password: misma respuesta exista o no el correo (no revela cuentas)', async () => {
	for (const nodeEnv of ['production', undefined, 'development']) {
		const existing = await requestReset(EXISTING, nodeEnv);
		const missing = await requestReset('no-existe@example.com', nodeEnv);

		assert.equal(missing.token, null);
		assert.equal(existing.status, missing.status);
		assert.equal(existing.text, missing.text);
	}
});

test('forgot-password (development): el token solo va a la consola, nunca a la respuesta', async () => {
	const result = await requestReset(EXISTING, 'development');

	assert.deepEqual(result.body, GENERIC);
	assert.ok(!result.text.includes(result.token));
	assert.ok(result.logged.includes(result.token), 'en desarrollo el token debe verse en la consola');
});
