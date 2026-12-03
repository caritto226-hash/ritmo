const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

// En Vercel la API falló con ERR_REQUIRE_ESM porque el index de natural carga afinn-165 (solo ESM).
// Se carga la app con require(esm) desactivado para que ninguna dependencia vuelva a meter ese error.
test('la app carga sin require(esm) y sin el analizador de sentimiento de natural', () => {
	const script = [
		"require('./src/app');",
		"const loaded = Object.keys(require.cache).filter((file) => /afinn|sentiment/i.test(file));",
		'console.log(JSON.stringify(loaded));',
	].join('\n');

	const result = spawnSync(process.execPath, ['--no-experimental-require-module', '-e', script], {
		cwd: path.join(__dirname, '..'),
		encoding: 'utf8',
		env: { ...process.env, VERCEL: '' },
	});

	assert.equal(result.status, 0, result.stderr);
	assert.deepEqual(JSON.parse(result.stdout.trim().split('\n').pop()), []);
});
