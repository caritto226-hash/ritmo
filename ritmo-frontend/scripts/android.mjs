/**
 * Compila la app de Android (Capacitor) en modo desarrollo o release.
 *
 *   npm run android:dev      → APK de debug contra la API de desarrollo
 *   npm run android:release  → APK de release firmada contra la API publicada
 *
 * Desarrollo: compila la web con el modo de Vite "android" (archivo .env.android, con la URL de la
 * API que alcanza el emulador o el celular) y sincroniza con RITMO_ANDROID_DEV=1, que activa
 * allowMixedContent en capacitor.config.js.
 *
 * Release: compila con el modo "android.production" (archivo .env.android.production, obligatorio,
 * con VITE_API_URL en HTTPS) y sincroniza SIN esa variable. Antes de compilar comprueba que nada de
 * desarrollo haya quedado en la app: si la configuración copiada tiene allowMixedContent activado, o
 * el manifiesto principal permite HTTP sin cifrar o pide la red local, se detiene con un error.
 * También exige la firma (android/keystore.properties o variables RITMO_KEYSTORE_*) con el keystore
 * fuera del repositorio.
 *
 * Java: Gradle 8.14 necesita JDK 21. Se respeta JAVA_HOME si está definido; si no, se busca un JDK 21
 * en las carpetas habituales de Windows (Adoptium, Microsoft, Oracle, Zulu, Corretto). Siempre se
 * imprime la ruta y la versión de Java que se usa.
 */
import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

const MODES = { dev: 'android', release: 'android.production' };
const mode = process.argv[2];
if (!MODES[mode]) {
	console.error('Uso: node scripts/android.mjs dev|release');
	process.exit(1);
}

const isDev = mode === 'dev';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = path.join(root, 'android');
const assetsConfig = path.join(androidDir, 'app', 'src', 'main', 'assets', 'capacitor.config.json');
const mainManifest = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');

function fail(message) {
	console.error(`\n✗ ${message}`);
	process.exit(1);
}

function run(command, options = {}) {
	console.log(`\n▶ ${command}`);
	execSync(command, { stdio: 'inherit', cwd: root, ...options });
}

// Entorno para Capacitor: en release la variable de desarrollo se quita aunque esté definida.
const env = { ...process.env };
if (isDev) env.RITMO_ANDROID_DEV = '1';
else delete env.RITMO_ANDROID_DEV;

const REQUIRED_JAVA = 21;
const javaBin = (home) => path.join(home, 'bin', process.platform === 'win32' ? 'java.exe' : 'java');

/** Devuelve la primera línea de `java -version` y la versión mayor, o null si no se puede ejecutar. */
function javaVersion(home) {
	const bin = javaBin(home);
	if (!fs.existsSync(bin)) return null;
	const result = spawnSync(bin, ['-version'], { encoding: 'utf8' });
	const line = `${result.stderr || ''}${result.stdout || ''}`.split(/\r?\n/)[0].trim();
	const match = line.match(/version "(\d+)/);
	return match ? { line, major: Number(match[1]) } : null;
}

/** Busca un JDK 21 en las carpetas de instalación habituales de Windows. */
function findJdk21() {
	const bases = [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean);
	const vendors = ['Eclipse Adoptium', 'Microsoft', 'Java', 'Zulu', 'Amazon Corretto'];
	for (const base of bases) {
		for (const vendor of vendors) {
			const dir = path.join(base, vendor);
			if (!fs.existsSync(dir)) continue;
			const candidates = fs.readdirSync(dir).filter((name) => /21/.test(name)).sort().reverse();
			for (const name of candidates) {
				const home = path.join(dir, name);
				if (javaVersion(home)?.major === REQUIRED_JAVA) return home;
			}
		}
	}
	return null;
}

let javaSource = 'JAVA_HOME';
if (env.JAVA_HOME) {
	env.JAVA_HOME = env.JAVA_HOME.replace(/[\\/]+$/, '');
} else {
	const found = findJdk21();
	if (!found) {
		fail(`No hay JAVA_HOME y no se encontró un JDK ${REQUIRED_JAVA}. Instala uno (por ejemplo Eclipse Temurin ${REQUIRED_JAVA}) y define JAVA_HOME.`);
	}
	env.JAVA_HOME = found;
	javaSource = 'detectado';
}
const java = javaVersion(env.JAVA_HOME);
if (!java) fail(`JAVA_HOME (${env.JAVA_HOME}) no contiene un Java ejecutable en bin/.`);
console.log(`\n☕ Java (${javaSource}): ${env.JAVA_HOME}`);
console.log(`   ${java.line}`);
if (java.major !== REQUIRED_JAVA) {
	console.warn(`⚠ Este proyecto se compila con Java ${REQUIRED_JAVA}; con Java ${java.major} Gradle puede fallar.`);
}

// SDK de Android: ANDROID_HOME o ANDROID_SDK_ROOT; si no, la ruta por defecto de Android Studio.
// Si existe android/local.properties con sdk.dir, Gradle lo usa antes que estas variables.
if (!env.ANDROID_HOME && !env.ANDROID_SDK_ROOT) {
	const defaultSdk = process.platform === 'win32'
		? path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk')
		: path.join(process.env.HOME || '', process.platform === 'darwin' ? 'Library/Android/sdk' : 'Android/Sdk');
	if (fs.existsSync(defaultSdk)) env.ANDROID_HOME = defaultSdk;
}
const sdk = env.ANDROID_HOME || env.ANDROID_SDK_ROOT;
if (!sdk && !fs.existsSync(path.join(androidDir, 'local.properties'))) {
	fail('No se encontró el SDK de Android. Define ANDROID_HOME con la ruta del SDK (Android Studio → SDK Manager).');
}
console.log(`🤖 SDK de Android: ${sdk || 'sdk.dir de android/local.properties'}`);

const envFile = path.join(root, `.env.${MODES[mode]}`);
if (isDev) {
	// En desarrollo solo se avisa: Vite puede tomar la URL de .env.
	if (!fs.existsSync(envFile)) {
		console.warn(`\n⚠ No existe ${path.basename(envFile)}: Vite usará VITE_API_URL de .env, que puede no ser alcanzable desde el dispositivo.`);
	}
} else {
	// En release el archivo es obligatorio, para no publicar la URL de desarrollo de .env.
	if (!fs.existsSync(envFile)) {
		fail(`No existe ${path.basename(envFile)}. Créalo a partir de ${path.basename(envFile)}.example con VITE_API_URL de la API publicada.`);
	}
	// Misma resolución que hará Vite al compilar en este modo. La URL de la API no es secreta.
	const apiUrl = loadEnv(MODES[mode], root, 'VITE_').VITE_API_URL || '';
	if (!/^https:\/\//i.test(apiUrl)) {
		fail(`VITE_API_URL debe empezar con https:// en ${path.basename(envFile)} (la release no permite HTTP sin cifrar). Valor actual: "${apiUrl}".`);
	}
	console.log(`🌐 API de la release: ${apiUrl}`);

	// Firma: mismos datos que lee android/app/build.gradle. Solo se comprueba que estén completos y
	// dónde está el keystore; las contraseñas no se muestran.
	const signing = readSigning();
	const missing = Object.entries(signing).filter(([, value]) => !value).map(([key]) => key);
	if (missing.length > 0) {
		fail(`Falta la firma de la release (${missing.join(', ')}). Copia android/keystore.properties.example como android/keystore.properties y complétalo, o define las variables RITMO_KEYSTORE_*.`);
	}
	if (signing.storeFile.includes('\\')) {
		fail('En keystore.properties la ruta de storeFile debe usar barras normales (/): Gradle interpreta "\\" como carácter especial.');
	}
	const storeFile = path.resolve(androidDir, signing.storeFile);
	if (!fs.existsSync(storeFile)) fail(`No se encontró el keystore: ${storeFile}`);
	const repoRoot = path.resolve(root, '..');
	if (!path.relative(repoRoot, storeFile).startsWith('..')) {
		fail(`El keystore está dentro del repositorio (${storeFile}). Muévelo fuera y actualiza storeFile.`);
	}
	console.log(`🔑 Keystore: ${storeFile} (alias ${signing.keyAlias})`);
}

/** Lee la firma de android/keystore.properties o, si no existe, de las variables RITMO_KEYSTORE_*. */
function readSigning() {
	const file = path.join(androidDir, 'keystore.properties');
	const props = {};
	if (fs.existsSync(file)) {
		for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
			const match = line.match(/^\s*([^#!=:\s]+)\s*[=:]\s*(.*)$/);
			if (match) props[match[1]] = match[2].trim();
		}
	}
	const pick = (key, envName) => props[key] || (process.env[envName] || '').trim();
	return {
		storeFile: pick('storeFile', 'RITMO_KEYSTORE_FILE'),
		storePassword: pick('storePassword', 'RITMO_KEYSTORE_PASSWORD'),
		keyAlias: pick('keyAlias', 'RITMO_KEY_ALIAS'),
		keyPassword: pick('keyPassword', 'RITMO_KEY_PASSWORD'),
	};
}

run(`npx vite build --mode ${MODES[mode]}`, { env });
run('npx cap sync android', { env });

if (!isDev) {
	const copied = JSON.parse(fs.readFileSync(assetsConfig, 'utf8'));
	if (copied.android?.allowMixedContent) {
		fail('allowMixedContent está activado en la configuración de la app. No se compila una release con opciones de desarrollo.');
	}
	const manifest = fs.readFileSync(mainManifest, 'utf8');
	if (/usesCleartextTraffic="true"|networkSecurityConfig|ACCESS_LOCAL_NETWORK/.test(manifest)) {
		fail('El manifiesto principal tiene opciones de desarrollo (HTTP sin cifrar o red local). Deben ir solo en src/debug.');
	}
	console.log('\n✓ Comprobación de release: sin allowMixedContent ni opciones de desarrollo en el manifiesto principal.');
}

// Ruta completa: Windows puede no buscar ejecutables en la carpeta actual (NoDefaultCurrentDirectoryInExePath).
const gradlew = path.join(androidDir, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
run(`"${gradlew}" ${isDev ? 'assembleDebug' : 'assembleRelease'}`, { cwd: androidDir, env });

const apkDir = path.join(androidDir, 'app', 'build', 'outputs', 'apk', isDev ? 'debug' : 'release');
const apks = fs.existsSync(apkDir) ? fs.readdirSync(apkDir).filter((file) => file.endsWith('.apk')) : [];
console.log(`\n✓ APK: ${apks.map((file) => path.relative(root, path.join(apkDir, file))).join(', ') || '(no se encontró)'}`);
if (!isDev && !apks.includes('app-release.apk')) {
	fail('Gradle no generó app-release.apk firmada. Revisa los datos de keystore.properties.');
}
