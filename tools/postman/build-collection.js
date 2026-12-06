/**
 * Generador de la colección de Postman de Ritmo.
 *
 * Qué hace:
 *   Escribe docs/postman/ritmo.postman_collection.json (formato Postman Collection v2.1), la única
 *   colección de pruebas de la API. Las peticiones, cuerpos y pruebas (pm.test) se definen aquí a
 *   partir de las rutas, validadores y controladores de "ritmo-backend/src". Si la API cambia, se
 *   actualiza este archivo y se vuelve a generar la colección; no se edita el JSON a mano.
 *
 *   La colección crea sus propios usuarios de prueba (@ritmo.test) con contraseñas generadas en cada
 *   ejecución, guarda los IDs en variables y limpia todo al final. Las contraseñas escritas aquí son
 *   ficticias y solo aparecen en casos de error que la API rechaza antes de crear la cuenta.
 *
 * Cómo ejecutarlo (desde la raíz del repositorio, solo necesita Node.js):
 *   node tools/postman/build-collection.js
 *   node tools/postman/build-collection.js otra/ruta.json   (para escribir en otra ruta)
 *
 * Cómo probar la colección (con la API corriendo en http://localhost:3000):
 *   npx newman run docs/postman/ritmo.postman_collection.json
 */
const fs = require('fs');
const path = require('path');

const out = process.argv[2] || path.join(__dirname, '..', '..', 'docs', 'postman', 'ritmo.postman_collection.json');

// ---------------------------------------------------------------- utilidades
const n = (name) => `__NUM_${name}__`; // {{name}} sin comillas (números y listas)
const q = (text) => JSON.stringify(text);
const st = (code) => `pm.test('Responde ${code}', () => pm.response.to.have.status(${code}));`;
const msg = (text) => `pm.test(${q('Mensaje: ' + text)}, () => pm.expect(pm.response.json().message).to.eql(${q(text)}));`;
const err = (code, text) => [st(code), msg(text)];
const saveId = (path, variable) => [
	`pm.test('Guarda ${variable}', () => {`,
	`  const id = pm.response.json()${path};`,
	`  pm.expect(id).to.be.a('number');`,
	`  pm.collectionVariables.set('${variable}', id);`,
	`});`,
].join('\n');
const v = (name) => `pm.collectionVariables.get('${name}')`;
const num = (name) => `Number(${v(name)})`;
const today = `pm.variables.get('today')`;
const sameId = (variable) => `pm.test('Es el recurso pedido', () => pm.expect(pm.response.json().data.id).to.eql(${num(variable)}));`;
const summary = (income, expenses, balance) => [
	st(200),
	`pm.test('Resumen del mes: ingresos ${income}, gastos ${expenses}, balance ${balance}', () => {`,
	`  const s = pm.response.json().data;`,
	`  pm.expect(s.income).to.eql(${income});`,
	`  pm.expect(s.expenses).to.eql(${expenses});`,
	`  pm.expect(s.balance).to.eql(${balance});`,
	`});`,
];
// Recuperación de contraseña: 5 solicitudes cada 15 minutos por IP. Si se ejecuta la colección
// varias veces seguidas, el 429 con el mensaje del limitador también es correcto.
const orRateLimited = (code, text) => [
	`const limited = pm.response.code === 429;`,
	`pm.test('Responde ${code} (o 429 si se superó el límite de recuperación)', () => pm.expect(pm.response.code).to.be.oneOf([${code}, 429]));`,
	`pm.test('Mensaje esperado', () => pm.expect(pm.response.json().message).to.eql(limited ? 'Demasiadas solicitudes de recuperación. Intenta de nuevo en 15 minutos' : ${q(text)}));`,
];

function bearer(token) {
	return { type: 'bearer', bearer: [{ key: 'token', value: token, type: 'string' }] };
}

function R(name, description, method, path, options = {}) {
	const { body, raw, headers = [], auth, pre, tests = [] } = options;
	const url = `{{baseUrl}}${path}`;
	const [pathPart, queryPart] = url.split('?');
	const item = {
		name,
		request: {
			description,
			method,
			header: [...headers],
			url: {
				raw: url,
				host: ['{{baseUrl}}'],
				path: pathPart.replace('{{baseUrl}}/', '').split('/'),
				...(queryPart ? { query: queryPart.split('&').map((pair) => { const [key, value = ''] = pair.split('='); return { key, value }; }) } : {}),
			},
		},
		event: [],
	};
	if (body !== undefined || raw !== undefined) {
		item.request.header.push({ key: 'Content-Type', value: 'application/json' });
		item.request.body = {
			mode: 'raw',
			raw: raw !== undefined ? raw : JSON.stringify(body, null, 2).replace(/"__NUM_(\w+)__"/g, '{{$1}}'),
			options: { raw: { language: 'json' } },
		};
	}
	if (auth === 'none') item.request.auth = { type: 'noauth' };
	if (auth === 'other') item.request.auth = bearer('{{otherToken}}');
	if (auth === 'invalid') item.request.auth = bearer('token-invalido-de-prueba');
	if (pre) item.event.push({ listen: 'prerequest', script: { type: 'text/javascript', exec: pre.split('\n') } });
	const testCode = Array.isArray(tests) ? tests.join('\n') : tests;
	item.event.push({ listen: 'test', script: { type: 'text/javascript', exec: testCode.split('\n') } });
	return item;
}

const F = (name, description, item) => ({ name, description, item });
const unknownId = 999999999;

// Barrido de limpieza: borra cada elemento de la lista recibida con pm.sendRequest.
function sweep(listLabel, tokenVar, filter, pathOf) {
	return [
		st(200),
		`const base = ${v('baseUrl')};`,
		`const token = ${v(tokenVar)};`,
		`const items = (pm.response.json().data || []).filter(${filter});`,
		`pm.test('Quedan ' + items.length + ' ${listLabel} por eliminar', () => pm.expect(items).to.be.an('array'));`,
		`items.forEach((item) => {`,
		`  pm.sendRequest({ url: base + ${pathOf}, method: 'DELETE', header: { Authorization: 'Bearer ' + token } }, (error, response) => {`,
		`    pm.test('Elimina ' + ${pathOf}, () => { pm.expect(error).to.eql(null); pm.expect(response.code).to.eql(200); });`,
		`  });`,
		`});`,
	];
}

// ================================================================ 0. Salud
const health = F('0. Salud', 'Comprueba que la API está arriba antes de empezar.', [
	R('Estado de la API', 'Ruta pública /health: confirma que el servidor responde.', 'GET', '/health', {
		auth: 'none',
		tests: [st(200), `pm.test('status es ok', () => pm.expect(pm.response.json().status).to.eql('ok'));`],
	}),
]);

// ================================================================ 1. Autenticación
const authFolder = F('1. Autenticación', 'Registro, inicio de sesión y recuperación de contraseña. Crea el usuario de prueba principal y un segundo usuario para las pruebas de aislamiento.', [
	F('Registro', 'Alta de usuarios y sus validaciones.', [
		R('Registrar usuario de prueba', 'Crea un usuario con correo aleatorio @ritmo.test y una contraseña ficticia generada en la ejecución.', 'POST', '/api/users', {
			auth: 'none',
			pre: [
				"pm.collectionVariables.set('testEmail', 'prueba_' + Date.now() + '@ritmo.test');",
				"pm.collectionVariables.set('testPassword', 'Prueba-' + Math.random().toString(36).slice(2, 10));",
			].join('\n'),
			body: { nombre: 'Usuario de prueba Postman', correo: '{{testEmail}}', password: '{{testPassword}}' },
			tests: [
				st(201),
				saveId('.id', 'userId'),
				`pm.test('Devuelve el correo registrado y rol 1', () => { const u = pm.response.json(); pm.expect(u.email).to.eql(${v('testEmail')}); pm.expect(u.roleId).to.eql(1); });`,
				`pm.test('No expone la contraseña', () => pm.expect(pm.response.json()).to.not.have.any.keys('password', 'password_hash'));`,
			],
		}),
		R('Registrar correo duplicado', 'El mismo correo no se puede registrar dos veces.', 'POST', '/api/users', {
			auth: 'none',
			body: { nombre: 'Usuario duplicado', correo: '{{testEmail}}', password: '{{testPassword}}' },
			tests: err(409, 'El correo ya está registrado'),
		}),
		R('Registrar el mismo correo en mayúsculas', 'El correo se normaliza a minúsculas: también es duplicado.', 'POST', '/api/users', {
			auth: 'none',
			pre: "pm.variables.set('upperEmail', pm.collectionVariables.get('testEmail').toUpperCase());",
			body: { nombre: 'Usuario duplicado', correo: '{{upperEmail}}', password: '{{testPassword}}' },
			tests: err(409, 'El correo ya está registrado'),
		}),
		R('Registro sin nombre', 'El nombre es obligatorio.', 'POST', '/api/users', { auth: 'none', body: { correo: 'prueba_sin_nombre@ritmo.test', password: 'Prueba-123' }, tests: err(400, 'El nombre es obligatorio') }),
		R('Registro con nombre de 101 caracteres', 'El nombre admite hasta 100 caracteres.', 'POST', '/api/users', {
			auth: 'none',
			pre: "pm.variables.set('longName', 'n'.repeat(101));",
			body: { nombre: '{{longName}}', correo: 'prueba_nombre_largo@ritmo.test', password: 'Prueba-123' },
			tests: err(400, 'El nombre no puede superar los 100 caracteres'),
		}),
		R('Registro sin correo', 'El correo es obligatorio.', 'POST', '/api/users', { auth: 'none', body: { nombre: 'Sin correo', password: 'Prueba-123' }, tests: err(400, 'El correo es obligatorio') }),
		R('Registro con correo inválido', 'El correo debe tener formato válido.', 'POST', '/api/users', { auth: 'none', body: { nombre: 'Correo inválido', correo: 'correo-sin-arroba', password: 'Prueba-123' }, tests: err(400, 'El correo no tiene un formato válido') }),
		R('Registro sin contraseña', 'La contraseña es obligatoria.', 'POST', '/api/users', { auth: 'none', body: { nombre: 'Sin contraseña', correo: 'prueba_sin_clave@ritmo.test' }, tests: err(400, 'La contraseña es obligatoria') }),
		R('Registro con contraseña corta', 'La contraseña necesita al menos 6 caracteres.', 'POST', '/api/users', { auth: 'none', body: { nombre: 'Clave corta', correo: 'prueba_clave_corta@ritmo.test', password: '12345' }, tests: err(400, 'La contraseña debe tener mínimo seis caracteres') }),
		R('Registro con rol no numérico', 'idRol debe ser un entero positivo.', 'POST', '/api/users', { auth: 'none', body: { nombre: 'Rol inválido', correo: 'prueba_rol_invalido@ritmo.test', password: 'Prueba-123', idRol: 'admin' }, tests: err(400, 'El rol debe ser un entero positivo') }),
		R('Registro con rol de soporte', 'El registro público no permite crear usuarios de soporte (idRol 2).', 'POST', '/api/users', {
			auth: 'none',
			body: { nombre: 'Intento de soporte', correo: 'prueba_rol_{{$timestamp}}@ritmo.test', password: 'Prueba-rol', idRol: 2 },
			tests: err(403, 'El registro público solo permite el rol de usuario (idRol 1)'),
		}),
	]),
	F('Inicio de sesión', 'Login, sus validaciones y credenciales incorrectas.', [
		R('Login sin correo', 'El correo es obligatorio.', 'POST', '/api/auth/login', { auth: 'none', body: { 'contraseña': 'Prueba-123' }, tests: err(400, 'El correo es obligatorio') }),
		R('Login con correo inválido', 'El correo debe tener formato válido.', 'POST', '/api/auth/login', { auth: 'none', body: { correo: 'sin-arroba', 'contraseña': 'Prueba-123' }, tests: err(400, 'El correo no tiene un formato válido') }),
		R('Login sin contraseña', 'La contraseña es obligatoria.', 'POST', '/api/auth/login', { auth: 'none', body: { correo: '{{testEmail}}' }, tests: err(400, 'La contraseña es obligatoria') }),
		R('Contraseña incorrecta', 'Responde 401 sin decir qué dato falló.', 'POST', '/api/auth/login', { auth: 'none', body: { correo: '{{testEmail}}', 'contraseña': 'contrasena-incorrecta' }, tests: err(401, 'Credenciales inválidas') }),
		R('Correo que no existe', 'Responde lo mismo que con contraseña incorrecta, para no revelar cuentas.', 'POST', '/api/auth/login', { auth: 'none', body: { correo: 'prueba_no_existe_{{$timestamp}}@ritmo.test', 'contraseña': 'Prueba-123' }, tests: err(401, 'Credenciales inválidas') }),
		R('Login con el campo password', 'El login acepta "password" además de "contraseña".', 'POST', '/api/auth/login', {
			auth: 'none',
			body: { correo: '{{testEmail}}', password: '{{testPassword}}' },
			tests: [st(200), `pm.test('Devuelve un token', () => pm.expect(pm.response.json().token).to.be.a('string').and.not.be.empty);`],
		}),
		R('Iniciar sesión', 'Inicia sesión con el usuario de prueba y guarda el token en la colección.', 'POST', '/api/auth/login', {
			auth: 'none',
			body: { correo: '{{testEmail}}', 'contraseña': '{{testPassword}}' },
			tests: [st(200), `pm.test('Devuelve y guarda el token', () => { const token = pm.response.json().token; pm.expect(token).to.be.a('string').and.not.be.empty; pm.collectionVariables.set('token', token); });`],
		}),
	]),
	F('Recuperación de contraseña', 'Olvidé mi contraseña y restablecer. Comparten un límite de 5 solicitudes cada 15 minutos por IP.', [
		R('Olvidé mi contraseña con correo inválido', 'La validación responde 400 antes del límite de intentos.', 'POST', '/api/auth/forgot-password', { auth: 'none', body: { correo: 'sin-arroba' }, tests: err(400, 'El correo no tiene un formato válido') }),
		R('Olvidé mi contraseña', 'La respuesta es la misma exista o no el correo.', 'POST', '/api/auth/forgot-password', {
			auth: 'none',
			body: { correo: '{{testEmail}}' },
			tests: [...orRateLimited(200, 'Si el correo existe, recibirás instrucciones de recuperación'), `pm.test('No devuelve el token de recuperación', () => pm.expect(pm.response.json()).to.not.have.property('token'));`],
		}),
		R('Olvidé mi contraseña con un correo que no existe', 'Responde igual que con un correo registrado.', 'POST', '/api/auth/forgot-password', {
			auth: 'none',
			body: { correo: 'prueba_no_existe_{{$timestamp}}@ritmo.test' },
			tests: orRateLimited(200, 'Si el correo existe, recibirás instrucciones de recuperación'),
		}),
		R('Restablecer con token falso', 'Un token de recuperación inexistente responde 400.', 'POST', '/api/auth/reset-password', {
			auth: 'none',
			body: { token: 'token-de-recuperacion-falso', nuevaContrasena: 'NuevaClave-123' },
			tests: orRateLimited(400, 'Token inválido o expirado'),
		}),
	]),
	F('Segundo usuario', 'Usuario adicional para comprobar que nadie ve ni modifica datos ajenos.', [
		R('Registrar segundo usuario', 'Crea el segundo usuario de prueba.', 'POST', '/api/users', {
			auth: 'none',
			pre: [
				"pm.collectionVariables.set('otherEmail', 'prueba_otro_' + Date.now() + '@ritmo.test');",
				"pm.collectionVariables.set('otherPassword', 'Prueba-' + Math.random().toString(36).slice(2, 10));",
			].join('\n'),
			body: { nombre: 'Segundo usuario de prueba', correo: '{{otherEmail}}', password: '{{otherPassword}}' },
			tests: [st(201), saveId('.id', 'otherUserId')],
		}),
		R('Iniciar sesión con el segundo usuario', 'Guarda el token del segundo usuario en otherToken.', 'POST', '/api/auth/login', {
			auth: 'none',
			body: { correo: '{{otherEmail}}', 'contraseña': '{{otherPassword}}' },
			tests: [st(200), `pm.test('Guarda otherToken', () => { const token = pm.response.json().token; pm.expect(token).to.be.a('string').and.not.be.empty; pm.collectionVariables.set('otherToken', token); });`],
		}),
	]),
]);

// ================================================================ 2. Tareas
const tasks = F('2. Tareas', 'CRUD, estados, tareas repetidas, validaciones y aislamiento entre usuarios.', [
	F('Preparación', 'Categorías que usan las pruebas de tareas.', [
		R('Crear categoría de tareas que permite repetir', 'Categoría del módulo tasks con isRecurring true.', 'POST', '/api/categories', {
			body: { module: 'tasks', name: 'Prueba Postman tareas', icon: 'list-checks', color: '#1565C0', isRecurring: true },
			tests: [st(201), saveId('.data.id', 'taskCategoryId'), `pm.test('Módulo tasks y repetible', () => { const c = pm.response.json().data; pm.expect(c.module).to.eql('tasks'); pm.expect(Boolean(c.isRecurring)).to.eql(true); });`],
		}),
		R('Crear categoría de tareas sin repetición', 'Categoría del módulo tasks con isRecurring false.', 'POST', '/api/categories', {
			body: { module: 'tasks', name: 'Prueba Postman tareas simples', icon: 'clipboard-list', color: '#6D4C41' },
			tests: [st(201), saveId('.data.id', 'taskPlainCategoryId'), `pm.test('No es repetible', () => pm.expect(Boolean(pm.response.json().data.isRecurring)).to.eql(false));`],
		}),
		R('Categorías de hábitos por defecto', 'Crea las categorías por defecto de hábitos; una se usa para probar categorías de otro módulo.', 'GET', '/api/categories?module=habits', {
			tests: [st(200), `pm.test('Guarda una categoría de hábitos', () => { const list = pm.response.json().data; pm.expect(list.length).to.be.above(0); pm.expect(list[0].module).to.eql('habits'); pm.collectionVariables.set('habitDefaultCategoryId', list[0].id); });`],
		}),
		R('Listar categorías de tareas', 'Incluye las por defecto y las dos creadas.', 'GET', '/api/categories?module=tasks', {
			tests: [st(200), `pm.test('Incluye las categorías creadas', () => { const ids = pm.response.json().data.map((c) => c.id); pm.expect(ids).to.include(${num('taskCategoryId')}); pm.expect(ids).to.include(${num('taskPlainCategoryId')}); });`, `pm.test('Incluye las por defecto', () => pm.expect(pm.response.json().data.some((c) => c.isDefault)).to.eql(true));`],
		}),
	]),
	F('CRUD y estados', 'Crear, listar, consultar, actualizar, cambiar estado y eliminar.', [
		R('Crear tarea', 'Tarea de hoy con horario, duración, prioridad alta y categoría.', 'POST', '/api/tasks', {
			body: { title: '  Tarea de prueba Postman  ', description: 'Creada por la colección de pruebas', date: '{{today}}', start_at: '{{today}}T09:00', end_at: '{{today}}T10:30', duration: 90, priority: 'ALTA', categoryId: n('taskCategoryId') },
			tests: [
				st(201),
				saveId('.data.id', 'taskId'),
				`const t = pm.response.json().data;`,
				`pm.test('Recorta el título y normaliza la prioridad', () => { pm.expect(t.title).to.eql('Tarea de prueba Postman'); pm.expect(t.priority).to.eql('alta'); });`,
				`pm.test('Nace pendiente, para hoy y con su categoría', () => { pm.expect(t.status).to.eql('pendiente'); pm.expect(t.dueDate).to.eql(${today}); pm.expect(t.categoryId).to.eql(${num('taskCategoryId')}); pm.expect(t.duration).to.eql(90); });`,
				`pm.test('Guarda el horario', () => { pm.expect(String(t.startAt)).to.match(/T?09:00|\\s09:00/); pm.expect(String(t.endAt)).to.match(/T?10:30|\\s10:30/); });`,
			],
		}),
		R('Crear tarea mínima', 'Solo con los campos obligatorios: la prioridad por defecto es media.', 'POST', '/api/tasks', {
			body: { title: 'Tarea mínima', description: '', date: '{{today}}' },
			tests: [st(201), saveId('.data.id', 'taskMinId'), `pm.test('Prioridad media y sin categoría', () => { const t = pm.response.json().data; pm.expect(t.priority).to.eql('media'); pm.expect(t.categoryId).to.eql(null); });`],
		}),
		R('Listar tareas', 'Incluye las dos tareas creadas.', 'GET', '/api/tasks', {
			tests: [st(200), `pm.test('Incluye las tareas creadas', () => { const ids = pm.response.json().data.map((t) => t.id); pm.expect(ids).to.include(${num('taskId')}); pm.expect(ids).to.include(${num('taskMinId')}); });`],
		}),
		R('Obtener tarea por id', 'Consulta la tarea creada.', 'GET', '/api/tasks/{{taskId}}', {
			tests: [st(200), sameId('taskId'), `pm.test('Trae su categoría', () => pm.expect(pm.response.json().data.category).to.include({ id: ${num('taskCategoryId')}, module: 'tasks' }));`],
		}),
		R('Actualizar tarea', 'Cambia título, prioridad y fecha (con el nombre "date" del POST).', 'PUT', '/api/tasks/{{taskId}}', {
			body: { title: 'Tarea de prueba editada', priority: 'media', date: '{{tomorrow}}' },
			tests: [st(200), `pm.test('Aplica los cambios', () => { const t = pm.response.json().data; pm.expect(t.title).to.eql('Tarea de prueba editada'); pm.expect(t.priority).to.eql('media'); pm.expect(t.dueDate).to.eql(pm.variables.get('tomorrow')); });`],
		}),
		R('Actualizar con due_date y quitar la categoría', 'Acepta due_date y categoryId null.', 'PUT', '/api/tasks/{{taskId}}', {
			body: { due_date: '{{today}}', categoryId: null },
			tests: [st(200), `pm.test('Fecha hoy y sin categoría', () => { const t = pm.response.json().data; pm.expect(t.dueDate).to.eql(${today}); pm.expect(t.categoryId).to.eql(null); pm.expect(t.title).to.eql('Tarea de prueba editada'); });`],
		}),
		R('Cambiar estado a en proceso', 'Pasa la tarea a en_proceso.', 'PATCH', '/api/tasks/{{taskId}}/status', { body: { status: 'en_proceso' }, tests: [st(200), `pm.test('Estado en_proceso', () => pm.expect(pm.response.json().data.status).to.eql('en_proceso'));`] }),
		R('Completar tarea', 'Marca la tarea como completada (acepta mayúsculas).', 'PATCH', '/api/tasks/{{taskId}}/status', { body: { status: 'COMPLETADA' }, tests: [st(200), `pm.test('Estado completada', () => pm.expect(pm.response.json().data.status).to.eql('completada'));`] }),
		R('Volver a pendiente', 'Una tarea completada puede volver a pendiente.', 'PATCH', '/api/tasks/{{taskId}}/status', { body: { status: 'pendiente' }, tests: [st(200), `pm.test('Estado pendiente', () => pm.expect(pm.response.json().data.status).to.eql('pendiente'));`] }),
		R('Eliminar tarea', 'Borrado lógico.', 'DELETE', '/api/tasks/{{taskId}}', { tests: err(200, 'Tarea eliminada correctamente') }),
		R('Consultar tarea eliminada', 'Ya no se puede consultar.', 'GET', '/api/tasks/{{taskId}}', { tests: err(404, 'Tarea no encontrada') }),
		R('Eliminar otra vez la misma tarea', 'Responde 404.', 'DELETE', '/api/tasks/{{taskId}}', { tests: err(404, 'Tarea no encontrada') }),
		R('Editar la tarea eliminada', 'Responde 404.', 'PUT', '/api/tasks/{{taskId}}', { body: { title: 'No debe cambiar' }, tests: err(404, 'Tarea no encontrada') }),
		R('La eliminada no aparece en la lista', 'La lista excluye las tareas eliminadas.', 'GET', '/api/tasks', { tests: [st(200), `pm.test('No incluye la tarea eliminada', () => pm.expect(pm.response.json().data.map((t) => t.id)).to.not.include(${num('taskId')}));`] }),
	]),
	F('Tareas repetidas', 'Al completar una tarea repetida se crea la siguiente; volver a completarla no la duplica.', [
		R('Crear tarea semanal', 'Tarea repetida cada semana desde hoy, con una categoría repetible.', 'POST', '/api/tasks', {
			body: { title: 'Tarea semanal de prueba', description: 'Se repite cada semana', date: '{{today}}', categoryId: n('taskCategoryId'), recurrenceFrequency: 'weekly' },
			tests: [st(201), saveId('.data.id', 'recurringTaskId'), `pm.test('Guarda la frecuencia', () => pm.expect(pm.response.json().data.recurrenceFrequency).to.eql('weekly'));`],
		}),
		R('Completar la tarea semanal', 'Completa la tarea: debe crearse la de la próxima semana.', 'PATCH', '/api/tasks/{{recurringTaskId}}/status', { body: { status: 'completada' }, tests: [st(200), `pm.test('Estado completada', () => pm.expect(pm.response.json().data.status).to.eql('completada'));`] }),
		R('Se creó la siguiente repetición', 'Hay una tarea pendiente con el mismo título dentro de 7 días.', 'GET', '/api/tasks', {
			tests: [
				st(200),
				`const copies = pm.response.json().data.filter((t) => t.title === 'Tarea semanal de prueba');`,
				`pm.test('Hay dos tareas con ese título', () => pm.expect(copies).to.have.lengthOf(2));`,
				`pm.test('La nueva es para dentro de 7 días y está pendiente', () => {`,
				`  const next = copies.find((t) => t.id !== ${num('recurringTaskId')});`,
				`  pm.expect(next.dueDate).to.eql(pm.variables.get('plus7'));`,
				`  pm.expect(next.status).to.eql('pendiente');`,
				`  pm.expect(next.recurrenceFrequency).to.eql('weekly');`,
				`  pm.collectionVariables.set('nextTaskId', next.id);`,
				`});`,
			],
		}),
		R('Reabrir la tarea original', 'Vuelve a pendiente para completarla otra vez.', 'PATCH', '/api/tasks/{{recurringTaskId}}/status', { body: { status: 'pendiente' }, tests: [st(200)] }),
		R('Completarla otra vez', 'Completar de nuevo la misma tarea no crea otra repetición.', 'PATCH', '/api/tasks/{{recurringTaskId}}/status', { body: { status: 'completada' }, tests: [st(200)] }),
		R('No se duplicó la repetición', 'Sigue habiendo solo dos tareas con ese título.', 'GET', '/api/tasks', {
			tests: [st(200), `pm.test('Siguen siendo dos', () => pm.expect(pm.response.json().data.filter((t) => t.title === 'Tarea semanal de prueba')).to.have.lengthOf(2));`],
		}),
		R('Quitar la repetición', 'recurrenceFrequency null deja la tarea sin repetición.', 'PUT', '/api/tasks/{{nextTaskId}}', { body: { recurrenceFrequency: null }, tests: [st(200), `pm.test('Sin repetición', () => pm.expect(pm.response.json().data.recurrenceFrequency).to.eql(null));`] }),
	]),
	F('Rango y modo diario', 'Tarea de varios días (end_date) que se marca cada día: PUT/DELETE /tasks/:id/days/:date.', [
		R('Crear tarea de varios días en modo diario', 'De ayer a mañana, con hora de inicio el primer día y de fin el último (bloque continuo).', 'POST', '/api/tasks', {
			body: { title: 'Rango diario Postman', description: '', date: '{{yesterday}}', end_date: '{{tomorrow}}', start_at: '{{yesterday}}T09:00', end_at: '{{tomorrow}}T11:00', completionMode: 'daily', priority: 'media' },
			tests: [
				st(201),
				saveId('.data.id', 'rangeTaskId'),
				`pm.test('Guarda el rango y el modo diario', () => { const t = pm.response.json().data; pm.expect(t.dueDate).to.eql(pm.variables.get('yesterday')); pm.expect(String(t.endDate).slice(0, 10)).to.eql(pm.variables.get('tomorrow')); pm.expect(t.completionMode).to.eql('daily'); pm.expect(t.completedDays).to.eql([]); });`,
			],
		}),
		R('Marcar ayer', 'PUT marca un día del rango que ya pasó.', 'PUT', '/api/tasks/{{rangeTaskId}}/days/{{yesterday}}', {
			tests: [st(200), `pm.test('Ayer queda marcado', () => pm.expect(pm.response.json().data.completedDays).to.eql([pm.variables.get('yesterday')]));`],
		}),
		R('Marcar hoy', 'PUT marca hoy; los días quedan en orden.', 'PUT', '/api/tasks/{{rangeTaskId}}/days/{{today}}', {
			tests: [st(200), `pm.test('Ayer y hoy marcados', () => pm.expect(pm.response.json().data.completedDays).to.eql([pm.variables.get('yesterday'), ${today}]));`],
		}),
		R('Marcar hoy otra vez', 'Marcar un día ya marcado no lo duplica.', 'PUT', '/api/tasks/{{rangeTaskId}}/days/{{today}}', {
			tests: [st(200), `pm.test('Sigue con dos días', () => pm.expect(pm.response.json().data.completedDays).to.have.lengthOf(2));`],
		}),
		R('Desmarcar hoy', 'DELETE quita la marca del día.', 'DELETE', '/api/tasks/{{rangeTaskId}}/days/{{today}}', {
			tests: [st(200), `pm.test('Solo queda ayer', () => pm.expect(pm.response.json().data.completedDays).to.eql([pm.variables.get('yesterday')]));`],
		}),
		R('Marcar mañana', 'Un día que aún no llega no se puede marcar.', 'PUT', '/api/tasks/{{rangeTaskId}}/days/{{tomorrow}}', { tests: err(400, 'No puedes marcar un día que aún no llega') }),
		R('Marcar un día fuera del rango', 'Hace 7 días la tarea no existía.', 'PUT', '/api/tasks/{{rangeTaskId}}/days/{{sevenDaysAgo}}', { tests: err(400, 'El día está fuera del rango de la tarea') }),
		R('Día con formato inválido', ':date debe ser YYYY-MM-DD.', 'PUT', '/api/tasks/{{rangeTaskId}}/days/2026-02-30', { tests: err(400, 'El día debe tener formato YYYY-MM-DD y ser válido') }),
		R('Marcar por días una tarea de una vez', 'Una tarea en modo once no se marca por días.', 'PUT', '/api/tasks/{{taskMinId}}/days/{{today}}', { tests: err(400, 'Esta tarea se marca una sola vez, no por días') }),
		R('Eliminar la tarea de varios días', 'Limpia la tarea del rango.', 'DELETE', '/api/tasks/{{rangeTaskId}}', { tests: err(200, 'Tarea eliminada correctamente') }),
	]),
	F('Validaciones', 'Datos inválidos al crear, editar y cambiar estado.', [
		R('Sin título', 'El título es obligatorio.', 'POST', '/api/tasks', { body: { title: '', description: 'x', date: '{{today}}' }, tests: err(400, 'El título es obligatorio') }),
		R('Título de 46 caracteres', 'El título admite hasta 45 caracteres.', 'POST', '/api/tasks', { pre: "pm.variables.set('longTitle', 't'.repeat(46));", body: { title: '{{longTitle}}', description: 'x', date: '{{today}}' }, tests: err(400, 'El título no puede superar los 45 caracteres') }),
		R('Sin descripción', 'La descripción es obligatoria (puede ir vacía).', 'POST', '/api/tasks', { body: { title: 'Sin descripción', date: '{{today}}' }, tests: err(400, 'La descripción es obligatoria') }),
		R('Descripción de 2001 caracteres', 'La descripción admite hasta 2000 caracteres.', 'POST', '/api/tasks', { pre: "pm.variables.set('longText', 'd'.repeat(2001));", body: { title: 'Descripción larga', description: '{{longText}}', date: '{{today}}' }, tests: err(400, 'La descripción no puede superar los 2000 caracteres') }),
		R('Sin fecha', 'La fecha es obligatoria.', 'POST', '/api/tasks', { body: { title: 'Sin fecha', description: 'x' }, tests: err(400, 'La fecha es obligatoria y debe tener formato YYYY-MM-DD') }),
		R('Fecha que no existe', '30 de febrero no es una fecha válida.', 'POST', '/api/tasks', { body: { title: 'Fecha inválida', description: 'x', date: '2026-02-30' }, tests: err(400, 'La fecha es obligatoria y debe tener formato YYYY-MM-DD') }),
		R('Fecha con formato DD/MM/AAAA', 'Solo se acepta YYYY-MM-DD.', 'POST', '/api/tasks', { body: { title: 'Formato', description: 'x', date: '15/11/2026' }, tests: err(400, 'La fecha es obligatoria y debe tener formato YYYY-MM-DD') }),
		R('Duración cero', 'La duración va de 1 a 1440 minutos.', 'POST', '/api/tasks', { body: { title: 'Duración', description: 'x', date: '{{today}}', duration: 0 }, tests: err(400, 'La duración debe ser un entero entre 1 y 1440 minutos') }),
		R('Duración de 1441 minutos', 'La duración va de 1 a 1440 minutos.', 'POST', '/api/tasks', { body: { title: 'Duración', description: 'x', date: '{{today}}', duration: 1441 }, tests: err(400, 'La duración debe ser un entero entre 1 y 1440 minutos') }),
		R('Prioridad desconocida', 'Solo alta, media o baja.', 'POST', '/api/tasks', { body: { title: 'Prioridad', description: 'x', date: '{{today}}', priority: 'urgente' }, tests: err(400, 'La prioridad debe ser alta, media o baja') }),
		R('Inicio con formato inválido', 'start_at debe tener fecha y hora.', 'POST', '/api/tasks', { body: { title: 'Inicio', description: 'x', date: '{{today}}', start_at: '{{today}}' }, tests: err(400, 'La fecha de inicio debe tener una fecha y hora válidas') }),
		R('Fin antes del inicio', 'La hora de fin no puede ser anterior a la de inicio.', 'POST', '/api/tasks', { body: { title: 'Horario', description: 'x', date: '{{today}}', start_at: '{{today}}T10:00', end_at: '{{today}}T09:00' }, tests: err(400, 'La fecha de finalización no puede ser anterior a la fecha de inicio') }),
		R('categoryId de texto', 'categoryId debe ser un entero.', 'POST', '/api/tasks', { body: { title: 'Categoría', description: 'x', date: '{{today}}', categoryId: '{{taskCategoryId}}' }, tests: err(400, 'categoryId debe ser un entero positivo') }),
		R('Frecuencia desconocida', 'Solo daily, weekly, monthly o yearly.', 'POST', '/api/tasks', { body: { title: 'Frecuencia', description: 'x', date: '{{today}}', categoryId: n('taskCategoryId'), recurrenceFrequency: 'hourly' }, tests: err(400, 'La frecuencia debe ser daily, weekly, monthly o yearly') }),
		R('Repetición sin categoría', 'Repetir exige una categoría repetible.', 'POST', '/api/tasks', { body: { title: 'Repetición', description: 'x', date: '{{today}}', recurrenceFrequency: 'daily' }, tests: err(400, 'Selecciona una categoría habilitada para recurrencias') }),
		R('Repetición con categoría no repetible', 'La categoría debe permitir repeticiones.', 'POST', '/api/tasks', { body: { title: 'Repetición', description: 'x', date: '{{today}}', categoryId: n('taskPlainCategoryId'), recurrenceFrequency: 'daily' }, tests: err(400, 'La categoría seleccionada no permite recurrencias') }),
		R('Categoría de otro módulo', 'Una categoría de hábitos no sirve para tareas.', 'POST', '/api/tasks', { body: { title: 'Otro módulo', description: 'x', date: '{{today}}', categoryId: n('habitDefaultCategoryId') }, tests: err(404, 'Categoría de tarea no encontrada') }),
		R('Categoría que no existe', 'Responde 404.', 'POST', '/api/tasks', { body: { title: 'Sin categoría', description: 'x', date: '{{today}}', categoryId: unknownId }, tests: err(404, 'Categoría de tarea no encontrada') }),
		R('Editar sin campos', 'Hay que enviar al menos un campo válido.', 'PUT', '/api/tasks/{{taskMinId}}', { body: {}, tests: err(400, 'Debe proporcionar al menos un campo válido para actualizar') }),
		R('Editar solo campos no permitidos', 'status y userId no se editan por PUT.', 'PUT', '/api/tasks/{{taskMinId}}', { body: { status: 'completada', userId: 1 }, tests: err(400, 'Debe proporcionar al menos un campo válido para actualizar') }),
		R('Editar con prioridad inválida', 'Solo baja, media o alta.', 'PUT', '/api/tasks/{{taskMinId}}', { body: { priority: 'máxima' }, tests: err(400, 'La prioridad debe ser baja, media o alta') }),
		R('Editar con fecha inválida', 'La fecha límite debe ser válida.', 'PUT', '/api/tasks/{{taskMinId}}', { body: { due_date: '2026-13-01' }, tests: err(400, 'La fecha límite debe tener formato YYYY-MM-DD y ser válida') }),
		R('Editar con título vacío', 'El título no puede quedar vacío.', 'PUT', '/api/tasks/{{taskMinId}}', { body: { title: '   ' }, tests: err(400, 'El título debe ser un texto no vacío') }),
		R('Estado desconocido', 'Solo pendiente, en_proceso o completada.', 'PATCH', '/api/tasks/{{taskMinId}}/status', { body: { status: 'terminada' }, tests: err(400, 'El estado debe ser pendiente, en_proceso o completada') }),
		R('Estado sin cuerpo', 'El estado es obligatorio.', 'PATCH', '/api/tasks/{{taskMinId}}/status', { body: {}, tests: err(400, 'El estado debe ser pendiente, en_proceso o completada') }),
		R('Id no numérico', 'El id debe ser un entero positivo.', 'GET', '/api/tasks/abc', { tests: err(400, 'El identificador no es válido') }),
		R('Id cero', 'El id debe ser mayor que cero.', 'GET', '/api/tasks/0', { tests: err(400, 'El identificador no es válido') }),
		R('Id en hexadecimal', 'No se aceptan formatos como 0x2b.', 'GET', '/api/tasks/0x2b', { tests: err(400, 'El identificador no es válido') }),
		R('Consultar tarea inexistente', '404 unificado.', 'GET', `/api/tasks/${unknownId}`, { tests: err(404, 'Tarea no encontrada') }),
		R('Editar tarea inexistente', '404 unificado.', 'PUT', `/api/tasks/${unknownId}`, { body: { title: 'x' }, tests: err(404, 'Tarea no encontrada') }),
		R('Cambiar estado de tarea inexistente', '404 unificado.', 'PATCH', `/api/tasks/${unknownId}/status`, { body: { status: 'completada' }, tests: err(404, 'Tarea no encontrada') }),
		R('Eliminar tarea inexistente', '404 unificado.', 'DELETE', `/api/tasks/${unknownId}`, { tests: err(404, 'Tarea no encontrada') }),
	]),
	F('Aislamiento entre usuarios', 'El segundo usuario crea una tarea; el usuario principal no puede verla, editarla ni borrarla.', [
		R('Segundo usuario crea una tarea', 'Prepara un recurso del segundo usuario.', 'POST', '/api/tasks', { auth: 'other', body: { title: 'Tarea ajena de prueba', description: 'Del segundo usuario', date: '{{today}}' }, tests: [st(201), saveId('.data.id', 'otherTaskId')] }),
		R('Ver tarea ajena', 'Responde 404, igual que si no existiera.', 'GET', '/api/tasks/{{otherTaskId}}', { tests: err(404, 'Tarea no encontrada') }),
		R('Editar tarea ajena', 'Responde 404 y no modifica nada.', 'PUT', '/api/tasks/{{otherTaskId}}', { body: { title: 'Intento de edición' }, tests: err(404, 'Tarea no encontrada') }),
		R('Cambiar estado de tarea ajena', 'Responde 404 y no modifica nada.', 'PATCH', '/api/tasks/{{otherTaskId}}/status', { body: { status: 'completada' }, tests: err(404, 'Tarea no encontrada') }),
		R('Borrar tarea ajena', 'Responde 404 y no borra nada.', 'DELETE', '/api/tasks/{{otherTaskId}}', { tests: err(404, 'Tarea no encontrada') }),
		R('Usar una categoría ajena', 'El segundo usuario no puede usar categorías del principal.', 'POST', '/api/tasks', { auth: 'other', body: { title: 'Categoría ajena', description: 'x', date: '{{today}}', categoryId: n('taskCategoryId') }, tests: err(404, 'Categoría de tarea no encontrada') }),
		R('La tarea ajena sigue intacta', 'El dueño la consulta sin cambios.', 'GET', '/api/tasks/{{otherTaskId}}', { auth: 'other', tests: [st(200), `pm.test('Título y estado sin cambios', () => { const t = pm.response.json().data; pm.expect(t.title).to.eql('Tarea ajena de prueba'); pm.expect(t.status).to.eql('pendiente'); });`] }),
		R('La lista del segundo usuario no trae tareas del principal', 'Cada usuario ve solo sus tareas.', 'GET', '/api/tasks', { auth: 'other', tests: [st(200), `pm.test('Solo su tarea', () => { const ids = pm.response.json().data.map((t) => t.id); pm.expect(ids).to.eql([${num('otherTaskId')}]); });`] }),
	]),
]);

// ================================================================ 3. Eventos
const events = F('3. Eventos', 'CRUD, estados, eventos de todo el día, eventos repetidos, validaciones y aislamiento.', [
	F('Preparación', 'Categorías que usan las pruebas de eventos.', [
		R('Crear categoría de eventos que permite repetir', 'Categoría del módulo events con isRecurring true.', 'POST', '/api/categories', {
			body: { module: 'events', name: 'Prueba Postman eventos', icon: 'calendar-days', color: '#6D4C41', isRecurring: true },
			tests: [st(201), saveId('.data.id', 'eventCategoryId'), `pm.test('Módulo events', () => pm.expect(pm.response.json().data.module).to.eql('events'));`],
		}),
		R('Crear categoría de eventos sin repetición', 'Categoría del módulo events con isRecurring false.', 'POST', '/api/categories', {
			body: { module: 'events', name: 'Prueba Postman eventos simples', icon: 'briefcase', color: '#1565C0', isRecurring: false },
			tests: [st(201), saveId('.data.id', 'eventPlainCategoryId')],
		}),
	]),
	F('CRUD y estados', 'Crear, listar, consultar, actualizar, cambiar estado y eliminar.', [
		R('Crear evento', 'Evento de hoy a las 15:00, 60 minutos, con lugar y categoría.', 'POST', '/api/events', {
			body: { title: 'Evento de prueba Postman', description: 'Creado por la colección de pruebas', event_date: '{{today}}', event_time: '15:00', duration: 60, location: 'Sala de pruebas', categoryId: n('eventCategoryId') },
			tests: [
				st(201),
				saveId('.data.id', 'eventId'),
				`const e = pm.response.json().data;`,
				`pm.test('Nace programado con sus datos', () => { pm.expect(e.status).to.eql('programado'); pm.expect(String(e.eventDate).slice(0, 10)).to.eql(${today}); pm.expect(e.eventTime).to.match(/^15:00/); pm.expect(e.duration).to.eql(60); pm.expect(e.location).to.eql('Sala de pruebas'); });`,
				`pm.test('Trae su categoría', () => pm.expect(e.category).to.include({ id: ${num('eventCategoryId')}, module: 'events' }));`,
			],
		}),
		R('Listar eventos', 'Incluye el evento creado.', 'GET', '/api/events', { tests: [st(200), `pm.test('Incluye el evento creado', () => pm.expect(pm.response.json().data.map((e) => e.id)).to.include(${num('eventId')}));`] }),
		R('Obtener evento por id', 'Consulta el evento creado.', 'GET', '/api/events/{{eventId}}', { tests: [st(200), sameId('eventId'), `pm.test('Título correcto', () => pm.expect(pm.response.json().data.title).to.eql('Evento de prueba Postman'));`] }),
		R('Actualizar evento', 'Cambia título, fecha, hora, duración y lugar.', 'PUT', '/api/events/{{eventId}}', {
			body: { title: 'Evento de prueba editado', event_date: '{{tomorrow}}', event_time: '16:30', duration: 90, location: 'Auditorio' },
			tests: [st(200), `pm.test('Aplica los cambios', () => { const e = pm.response.json().data; pm.expect(e.title).to.eql('Evento de prueba editado'); pm.expect(String(e.eventDate).slice(0, 10)).to.eql(pm.variables.get('tomorrow')); pm.expect(e.eventTime).to.match(/^16:30/); pm.expect(e.duration).to.eql(90); pm.expect(e.location).to.eql('Auditorio'); });`],
		}),
		R('Pasar a todo el día', 'Sin hora el evento es de todo el día y pierde la duración.', 'PUT', '/api/events/{{eventId}}', {
			body: { event_time: null },
			tests: [st(200), `pm.test('Sin hora ni duración', () => { const e = pm.response.json().data; pm.expect(e.eventTime).to.eql(null); pm.expect(e.duration).to.eql(null); });`],
		}),
		R('Marcar evento realizado', 'Estado completado.', 'PATCH', '/api/events/{{eventId}}/status', { body: { status: 'completado' }, tests: [st(200), `pm.test('Estado completado', () => pm.expect(pm.response.json().data.status).to.eql('completado'));`] }),
		R('Volver a programado', 'Deshace el cambio de estado.', 'PATCH', '/api/events/{{eventId}}/status', { body: { status: 'programado' }, tests: [st(200), `pm.test('Estado programado', () => pm.expect(pm.response.json().data.status).to.eql('programado'));`] }),
		R('Cancelar evento', 'Estado cancelado (acepta mayúsculas).', 'PATCH', '/api/events/{{eventId}}/status', { body: { status: 'CANCELADO' }, tests: [st(200), `pm.test('Estado cancelado', () => pm.expect(pm.response.json().data.status).to.eql('cancelado'));`] }),
		R('Eliminar evento', 'Borrado lógico.', 'DELETE', '/api/events/{{eventId}}', { tests: err(200, 'Evento eliminado correctamente') }),
		R('Consultar evento eliminado', 'Ya no se puede consultar.', 'GET', '/api/events/{{eventId}}', { tests: err(404, 'Evento no encontrado') }),
		R('Eliminar otra vez el mismo evento', 'Responde 404.', 'DELETE', '/api/events/{{eventId}}', { tests: err(404, 'Evento no encontrado') }),
		R('El eliminado no aparece en la lista', 'La lista excluye los eventos eliminados.', 'GET', '/api/events', { tests: [st(200), `pm.test('No incluye el evento eliminado', () => pm.expect(pm.response.json().data.map((e) => e.id)).to.not.include(${num('eventId')}));`] }),
	]),
	F('Evento de todo el día', 'Un evento sin hora no guarda duración.', [
		R('Crear evento sin hora', 'Se envía duración pero el evento es de todo el día.', 'POST', '/api/events', {
			body: { title: 'Evento de todo el día', event_date: '{{today}}', duration: 60 },
			tests: [st(201), saveId('.data.id', 'allDayEventId'), `pm.test('Sin hora ni duración, sin lugar ni descripción', () => { const e = pm.response.json().data; pm.expect(e.eventTime).to.eql(null); pm.expect(e.duration).to.eql(null); pm.expect(e.location).to.eql(null); pm.expect(e.description).to.eql(null); });`],
		}),
		R('Darle hora', 'Al ponerle hora puede llevar duración.', 'PUT', '/api/events/{{allDayEventId}}', {
			body: { event_time: '08:15:00', duration: 45 },
			tests: [st(200), `pm.test('Hora y duración', () => { const e = pm.response.json().data; pm.expect(e.eventTime).to.match(/^08:15/); pm.expect(e.duration).to.eql(45); });`],
		}),
	]),
	F('Eventos repetidos', 'Completar un evento repetido crea el siguiente; cancelarlo no (la serie termina: pendiente #25 del backend).', [
		R('Crear evento semanal', 'Evento repetido cada semana desde hoy.', 'POST', '/api/events', {
			body: { title: 'Evento semanal de prueba', event_date: '{{today}}', event_time: '07:00', categoryId: n('eventCategoryId'), recurrenceFrequency: 'weekly' },
			tests: [st(201), saveId('.data.id', 'recurringEventId'), `pm.test('Guarda la frecuencia', () => pm.expect(pm.response.json().data.recurrenceFrequency).to.eql('weekly'));`],
		}),
		R('Completar el evento semanal', 'Debe crearse el de la próxima semana.', 'PATCH', '/api/events/{{recurringEventId}}/status', { body: { status: 'completado' }, tests: [st(200)] }),
		R('Se creó la siguiente repetición', 'Hay un evento programado con el mismo título dentro de 7 días.', 'GET', '/api/events', {
			tests: [
				st(200),
				`const copies = pm.response.json().data.filter((e) => e.title === 'Evento semanal de prueba');`,
				`pm.test('Hay dos eventos con ese título', () => pm.expect(copies).to.have.lengthOf(2));`,
				`pm.test('El nuevo es para dentro de 7 días, a la misma hora y programado', () => {`,
				`  const next = copies.find((e) => e.id !== ${num('recurringEventId')});`,
				`  // La API devuelve la fecha del evento con hora ("YYYY-MM-DD 00:00:00"); se compara solo la fecha.`,
				`  pm.expect(String(next.eventDate).slice(0, 10)).to.eql(pm.variables.get('plus7'));`,
				`  pm.expect(next.eventTime).to.match(/^07:00/);`,
				`  pm.expect(next.status).to.eql('programado');`,
				`  pm.collectionVariables.set('nextEventId', next.id);`,
				`});`,
			],
		}),
		R('Reabrir el evento original', 'Vuelve a programado.', 'PATCH', '/api/events/{{recurringEventId}}/status', { body: { status: 'programado' }, tests: [st(200)] }),
		R('Completarlo otra vez', 'Completar de nuevo el mismo evento no crea otra repetición.', 'PATCH', '/api/events/{{recurringEventId}}/status', { body: { status: 'completado' }, tests: [st(200)] }),
		R('No se duplicó la repetición', 'Siguen siendo dos eventos con ese título.', 'GET', '/api/events', { tests: [st(200), `pm.test('Siguen siendo dos', () => pm.expect(pm.response.json().data.filter((e) => e.title === 'Evento semanal de prueba')).to.have.lengthOf(2));`] }),
		R('Crear evento diario', 'Evento repetido cada día desde hoy.', 'POST', '/api/events', {
			body: { title: 'Evento diario de prueba', event_date: '{{today}}', categoryId: n('eventCategoryId'), recurrenceFrequency: 'daily' },
			tests: [st(201), saveId('.data.id', 'dailyEventId')],
		}),
		R('Cancelar el evento diario', 'Cancelar no genera la siguiente repetición.', 'PATCH', '/api/events/{{dailyEventId}}/status', { body: { status: 'cancelado' }, tests: [st(200)] }),
		R('Cancelar no crea la siguiente repetición', 'Comportamiento actual: la serie termina al cancelar (pendiente #25 del backend).', 'GET', '/api/events', { tests: [st(200), `pm.test('Solo existe el evento cancelado', () => pm.expect(pm.response.json().data.filter((e) => e.title === 'Evento diario de prueba')).to.have.lengthOf(1));`] }),
	]),
	F('Validaciones', 'Datos inválidos al crear, editar y cambiar estado.', [
		R('Sin título', 'El título es obligatorio.', 'POST', '/api/events', { body: { event_date: '{{today}}' }, tests: err(400, 'El título es obligatorio') }),
		R('Título de 151 caracteres', 'El título admite hasta 150 caracteres.', 'POST', '/api/events', { pre: "pm.variables.set('longTitle', 'e'.repeat(151));", body: { title: '{{longTitle}}', event_date: '{{today}}' }, tests: err(400, 'El título no puede superar los 150 caracteres') }),
		R('Sin fecha', 'La fecha es obligatoria.', 'POST', '/api/events', { body: { title: 'Sin fecha' }, tests: err(400, 'La fecha del evento es obligatoria y debe tener formato YYYY-MM-DD') }),
		R('Fecha que no existe', '30 de febrero no es válida.', 'POST', '/api/events', { body: { title: 'Fecha', event_date: '2026-02-30' }, tests: err(400, 'La fecha del evento es obligatoria y debe tener formato YYYY-MM-DD') }),
		R('Hora 25:00', 'La hora debe ser válida.', 'POST', '/api/events', { body: { title: 'Hora', event_date: '{{today}}', event_time: '25:00' }, tests: err(400, 'La hora del evento debe tener formato HH:mm o HH:mm:ss') }),
		R('Hora sin dos dígitos', 'La hora va en formato HH:mm.', 'POST', '/api/events', { body: { title: 'Hora', event_date: '{{today}}', event_time: '9:00' }, tests: err(400, 'La hora del evento debe tener formato HH:mm o HH:mm:ss') }),
		R('Duración cero', 'La duración va de 1 a 1440 minutos.', 'POST', '/api/events', { body: { title: 'Duración', event_date: '{{today}}', event_time: '10:00', duration: 0 }, tests: err(400, 'La duración debe ser un entero entre 1 y 1440 minutos') }),
		R('Duración de 1441 minutos', 'La duración va de 1 a 1440 minutos.', 'POST', '/api/events', { body: { title: 'Duración', event_date: '{{today}}', event_time: '10:00', duration: 1441 }, tests: err(400, 'La duración debe ser un entero entre 1 y 1440 minutos') }),
		R('Descripción que no es texto', 'La descripción debe ser texto.', 'POST', '/api/events', { body: { title: 'Descripción', event_date: '{{today}}', description: 123 }, tests: err(400, 'La descripción debe ser un texto de hasta 2000 caracteres') }),
		R('Lugar de 151 caracteres', 'El lugar admite hasta 150 caracteres.', 'POST', '/api/events', { pre: "pm.variables.set('longText', 'l'.repeat(151));", body: { title: 'Lugar', event_date: '{{today}}', location: '{{longText}}' }, tests: err(400, 'La ubicación debe ser un texto de hasta 150 caracteres') }),
		R('categoryId de texto', 'categoryId debe ser un entero.', 'POST', '/api/events', { body: { title: 'Categoría', event_date: '{{today}}', categoryId: 'uno' }, tests: err(400, 'categoryId debe ser un entero positivo') }),
		R('Frecuencia desconocida', 'Solo daily, weekly, monthly o yearly.', 'POST', '/api/events', { body: { title: 'Frecuencia', event_date: '{{today}}', categoryId: n('eventCategoryId'), recurrenceFrequency: 'hourly' }, tests: err(400, 'La frecuencia debe ser daily, weekly, monthly o yearly') }),
		R('Repetición sin categoría', 'Repetir exige una categoría repetible.', 'POST', '/api/events', { body: { title: 'Repetición', event_date: '{{today}}', recurrenceFrequency: 'weekly' }, tests: err(400, 'Selecciona una categoría habilitada para recurrencias') }),
		R('Repetición con categoría no repetible', 'La categoría debe permitir repeticiones.', 'POST', '/api/events', { body: { title: 'Repetición', event_date: '{{today}}', categoryId: n('eventPlainCategoryId'), recurrenceFrequency: 'weekly' }, tests: err(400, 'La categoría seleccionada no permite recurrencias') }),
		R('Categoría de otro módulo', 'Una categoría de tareas no sirve para eventos.', 'POST', '/api/events', { body: { title: 'Otro módulo', event_date: '{{today}}', categoryId: n('taskCategoryId') }, tests: err(404, 'Categoría de evento no encontrada') }),
		R('Editar sin campos', 'Hay que enviar al menos un campo válido.', 'PUT', '/api/events/{{allDayEventId}}', { body: {}, tests: err(400, 'Debe proporcionar al menos un campo válido para actualizar') }),
		R('Editar con fecha inválida', 'La fecha debe ser válida.', 'PUT', '/api/events/{{allDayEventId}}', { body: { event_date: '2026-13-01' }, tests: err(400, 'La fecha del evento debe tener formato YYYY-MM-DD y ser válida') }),
		R('Editar con hora inválida', 'La hora debe ser válida.', 'PUT', '/api/events/{{allDayEventId}}', { body: { event_time: '24:00' }, tests: err(400, 'La hora del evento debe tener formato HH:mm o HH:mm:ss y ser válida') }),
		R('Editar con título vacío', 'El título no puede quedar vacío.', 'PUT', '/api/events/{{allDayEventId}}', { body: { title: '' }, tests: err(400, 'El título debe ser un texto no vacío') }),
		R('Estado desconocido', 'Solo programado, completado o cancelado.', 'PATCH', '/api/events/{{allDayEventId}}/status', { body: { status: 'aplazado' }, tests: err(400, 'El estado debe ser programado, completado o cancelado') }),
		R('Id no numérico', 'El id debe ser un entero positivo.', 'GET', '/api/events/abc', { tests: err(400, 'El identificador no es válido') }),
		R('Consultar evento inexistente', '404 unificado.', 'GET', `/api/events/${unknownId}`, { tests: err(404, 'Evento no encontrado') }),
		R('Editar evento inexistente', '404 unificado.', 'PUT', `/api/events/${unknownId}`, { body: { title: 'x' }, tests: err(404, 'Evento no encontrado') }),
		R('Cambiar estado de evento inexistente', '404 unificado.', 'PATCH', `/api/events/${unknownId}/status`, { body: { status: 'completado' }, tests: err(404, 'Evento no encontrado') }),
		R('Eliminar evento inexistente', '404 unificado.', 'DELETE', `/api/events/${unknownId}`, { tests: err(404, 'Evento no encontrado') }),
	]),
	F('Aislamiento entre usuarios', 'El segundo usuario crea un evento; el principal no puede verlo, editarlo, cambiarle el estado ni borrarlo.', [
		R('Segundo usuario crea un evento', 'Prepara un recurso del segundo usuario.', 'POST', '/api/events', { auth: 'other', body: { title: 'Evento ajeno de prueba', event_date: '{{today}}' }, tests: [st(201), saveId('.data.id', 'otherEventId')] }),
		R('Ver evento ajeno', 'Responde 404.', 'GET', '/api/events/{{otherEventId}}', { tests: err(404, 'Evento no encontrado') }),
		R('Editar evento ajeno', 'Responde 404.', 'PUT', '/api/events/{{otherEventId}}', { body: { title: 'Intento de edición' }, tests: err(404, 'Evento no encontrado') }),
		R('Cambiar estado de evento ajeno', 'Responde 404.', 'PATCH', '/api/events/{{otherEventId}}/status', { body: { status: 'cancelado' }, tests: err(404, 'Evento no encontrado') }),
		R('Borrar evento ajeno', 'Responde 404.', 'DELETE', '/api/events/{{otherEventId}}', { tests: err(404, 'Evento no encontrado') }),
		R('El evento ajeno sigue intacto', 'El dueño lo consulta sin cambios.', 'GET', '/api/events/{{otherEventId}}', { auth: 'other', tests: [st(200), `pm.test('Título y estado sin cambios', () => { const e = pm.response.json().data; pm.expect(e.title).to.eql('Evento ajeno de prueba'); pm.expect(e.status).to.eql('programado'); });`] }),
	]),
]);

// ================================================================ 4. Hábitos
const progressIs = (amount, completed) => [`const p = pm.response.json().data.progress;`, `pm.test('Avance ${amount}', () => pm.expect(p.amount).to.eql(${amount}));`, `pm.test('Cumplido ${completed}', () => pm.expect(p.completed).to.eql(${completed}));`];
const habits = F('4. Hábitos', 'Tipos de hábito (solo marcar, cantidad y tiempo), avance del día, reglas de fechas, edición, historial, rachas, validaciones y aislamiento.', [
	F('Preparación', 'Categorías que usan las pruebas de hábitos.', [
		R('Crear categoría de hábitos con recordatorios', 'Categoría del módulo habits con isRecurring true (permite recordatorio).', 'POST', '/api/categories', {
			body: { module: 'habits', name: 'Prueba Postman hábitos', icon: 'heart-pulse', color: '#2E7D32', isRecurring: true },
			tests: [st(201), saveId('.data.id', 'habitCategoryId')],
		}),
		R('Crear categoría de hábitos sin recordatorios', 'Categoría del módulo habits con isRecurring false.', 'POST', '/api/categories', {
			body: { module: 'habits', name: 'Prueba Postman hábitos simples', icon: 'book-open', color: '#1565C0' },
			tests: [st(201), saveId('.data.id', 'habitPlainCategoryId')],
		}),
	]),
	F('Crear', 'Un hábito de cada tipo, uno del formulario anterior y uno con recordatorio.', [
		R('Solo marcar, lunes a viernes', 'Hábito de tipo check en días hábiles.', 'POST', '/api/habits', {
			body: { name: 'Prueba · meditar', goalType: 'check', days: [1, 2, 3, 4, 5] },
			tests: [st(201), saveId('.data.id', 'checkHabitId'), `const h = pm.response.json().data;`, `pm.test('Tipo, días y etiqueta', () => { pm.expect(h.goalType).to.eql('check'); pm.expect(h.goal).to.eql(null); pm.expect(h.days).to.eql([1, 2, 3, 4, 5]); pm.expect(h.frequency).to.eql('Lunes a viernes'); });`, `pm.test('Empieza hoy', () => pm.expect(h.startDate).to.eql(${today}));`],
		}),
		R('Cantidad, todos los días, 8 vasos', 'Hábito de cantidad con unidad.', 'POST', '/api/habits', {
			body: { name: 'Prueba · agua', goalType: 'count', goal: 8, unit: 'vasos', days: [1, 2, 3, 4, 5, 6, 7], categoryId: n('habitPlainCategoryId') },
			tests: [st(201), saveId('.data.id', 'countHabitId'), `const h = pm.response.json().data;`, `pm.test('Cantidad con unidad y categoría', () => { pm.expect(h.goalType).to.eql('count'); pm.expect(h.goal).to.eql(8); pm.expect(h.unit).to.eql('vasos'); pm.expect(h.frequency).to.eql('Todos los días'); pm.expect(h.category).to.include({ id: ${num('habitPlainCategoryId')}, module: 'habits' }); });`, `pm.test('Avance de hoy en 0/8', () => { pm.expect(h.todayAmount).to.eql(0); pm.expect(h.todayTarget).to.eql(8); pm.expect(h.appliesToday).to.eql(true); pm.expect(h.status).to.eql('pendiente'); });`],
		}),
		R('Tiempo, todos los días, 30 min', 'Hábito de tiempo: la unidad se ignora.', 'POST', '/api/habits', {
			body: { name: 'Prueba · leer', goalType: 'duration', goal: 30, unit: 'min', days: [1, 2, 3, 4, 5, 6, 7] },
			tests: [st(201), saveId('.data.id', 'durationHabitId'), `pm.test('Tiempo sin unidad', () => { const h = pm.response.json().data; pm.expect(h.goalType).to.eql('duration'); pm.expect(h.goal).to.eql(30); pm.expect(h.unit).to.eql(null); });`],
		}),
		R('Formulario anterior: frecuencia en texto y meta 8', 'Sin days ni goalType: se interpreta como en la migración.', 'POST', '/api/habits', {
			body: { name: 'Prueba · formulario anterior', frequency: 'lunes a VIERNES', goal: 8 },
			tests: [st(201), saveId('.data.id', 'legacyHabitId'), `pm.test('Se interpreta como la migración', () => { const h = pm.response.json().data; pm.expect(h.goalType).to.eql('count'); pm.expect(h.days).to.eql([1, 2, 3, 4, 5]); pm.expect(h.frequency).to.eql('lunes a VIERNES'); });`],
		}),
		R('Con recordatorio', 'El recordatorio exige una categoría que lo permita.', 'POST', '/api/habits', {
			body: { name: 'Prueba · estirar', days: [1, 2, 3, 4, 5, 6, 7], categoryId: n('habitCategoryId'), reminderTime: '08:00' },
			tests: [st(201), saveId('.data.id', 'reminderHabitId'), `pm.test('Guarda el recordatorio', () => pm.expect(pm.response.json().data.reminderTime).to.match(/^08:00/));`],
		}),
		R('Hábito que no aplica hoy', 'Aplica todos los días menos hoy (para probar "día que no aplica").', 'POST', '/api/habits', {
			body: { name: 'Prueba · no aplica hoy', days: n('notTodayDays') },
			tests: [st(201), saveId('.data.id', 'notTodayHabitId'), `pm.test('No aplica hoy', () => pm.expect(pm.response.json().data.appliesToday).to.eql(false));`],
		}),
		R('Listar hábitos', 'Incluye los seis hábitos creados.', 'GET', '/api/habits', {
			tests: [st(200), `pm.test('Incluye los hábitos creados', () => { const ids = pm.response.json().data.map((h) => h.id); ['checkHabitId', 'countHabitId', 'durationHabitId', 'legacyHabitId', 'reminderHabitId', 'notTodayHabitId'].forEach((k) => pm.expect(ids, k).to.include(Number(pm.collectionVariables.get(k)))); });`],
		}),
		R('Obtener hábito por id', 'Consulta el hábito de cantidad.', 'GET', '/api/habits/{{countHabitId}}', { tests: [st(200), sameId('countHabitId'), `pm.test('Nombre correcto', () => pm.expect(pm.response.json().data.name).to.eql('Prueba · agua'));`] }),
	]),
	F('Validaciones al crear', 'Datos inválidos al crear un hábito.', [
		R('Sin nombre', 'El nombre es obligatorio.', 'POST', '/api/habits', { body: { days: [1] }, tests: err(400, 'El nombre es obligatorio y no puede superar los 100 caracteres') }),
		R('Nombre de 101 caracteres', 'El nombre admite hasta 100 caracteres.', 'POST', '/api/habits', { pre: "pm.variables.set('longName', 'h'.repeat(101));", body: { name: '{{longName}}', days: [1] }, tests: err(400, 'El nombre es obligatorio y no puede superar los 100 caracteres') }),
		R('Sin días ni frecuencia', 'Hay que elegir al menos un día.', 'POST', '/api/habits', { body: { name: 'X' }, tests: err(400, 'Elige al menos un día de la semana') }),
		R('Días vacíos', 'La lista de días no puede ir vacía.', 'POST', '/api/habits', { body: { name: 'X', days: [] }, tests: err(400, 'days debe ser una lista sin repetidos de días entre 1 (lunes) y 7 (domingo), con al menos uno') }),
		R('Días repetidos', 'No se repiten días.', 'POST', '/api/habits', { body: { name: 'X', days: [1, 1] }, tests: err(400, 'days debe ser una lista sin repetidos de días entre 1 (lunes) y 7 (domingo), con al menos uno') }),
		R('Día 8', 'Los días van de 1 a 7.', 'POST', '/api/habits', { body: { name: 'X', days: [8] }, tests: err(400, 'days debe ser una lista sin repetidos de días entre 1 (lunes) y 7 (domingo), con al menos uno') }),
		R('Tipo desconocido', 'Solo check, count o duration.', 'POST', '/api/habits', { body: { name: 'X', days: [1], goalType: 'timer' }, tests: err(400, 'goalType debe ser check, count o duration') }),
		R('Cantidad sin meta', 'La cantidad exige meta.', 'POST', '/api/habits', { body: { name: 'X', days: [1], goalType: 'count' }, tests: err(400, 'La meta diaria de cantidad es obligatoria y debe estar entre 1 y 999') }),
		R('Cantidad 1000', 'La meta de cantidad llega hasta 999.', 'POST', '/api/habits', { body: { name: 'X', days: [1], goalType: 'count', goal: 1000 }, tests: err(400, 'La meta diaria de cantidad es obligatoria y debe estar entre 1 y 999') }),
		R('Tiempo 1441 minutos', 'La meta de tiempo llega hasta 1440.', 'POST', '/api/habits', { body: { name: 'X', days: [1], goalType: 'duration', goal: 1441 }, tests: err(400, 'La meta debe ser un entero positivo') }),
		R('Meta cero', 'La meta debe ser positiva.', 'POST', '/api/habits', { body: { name: 'X', days: [1], goalType: 'count', goal: 0 }, tests: err(400, 'La meta debe ser un entero positivo') }),
		R('Unidad de 21 caracteres', 'La unidad admite hasta 20 caracteres.', 'POST', '/api/habits', { body: { name: 'X', days: [1], goalType: 'count', goal: 2, unit: 'abcdefghijklmnopqrstu' }, tests: err(400, 'La unidad no puede superar los 20 caracteres') }),
		R('categoryId de texto', 'categoryId debe ser un entero.', 'POST', '/api/habits', { body: { name: 'X', days: [1], categoryId: '1' }, tests: err(400, 'categoryId debe ser un entero positivo') }),
		R('Recordatorio con formato inválido', 'La hora va en formato HH:mm.', 'POST', '/api/habits', { body: { name: 'X', days: [1], categoryId: n('habitCategoryId'), reminderTime: '8:00' }, tests: err(400, 'La hora del recordatorio debe tener formato HH:mm') }),
		R('Recordatorio sin categoría', 'El recordatorio exige categoría.', 'POST', '/api/habits', { body: { name: 'X', days: [1], reminderTime: '08:00' }, tests: err(400, 'El recordatorio requiere una categoría que permita recurrencias') }),
		R('Recordatorio con categoría que no lo permite', 'La categoría debe permitir recordatorios.', 'POST', '/api/habits', { body: { name: 'X', days: [1], categoryId: n('habitPlainCategoryId'), reminderTime: '08:00' }, tests: err(400, 'La categoría seleccionada no permite recordatorios adicionales') }),
		R('Categoría de otro módulo', 'Una categoría de tareas no sirve para hábitos.', 'POST', '/api/habits', { body: { name: 'X', days: [1], categoryId: n('taskCategoryId') }, tests: err(404, 'Categoría de hábito no encontrada') }),
	]),
	F('Avance del día', 'Sumar, fijar, deshacer y marcar en los tres tipos.', [
		R('+1 vaso', 'delta suma al avance de hoy.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { delta: 1 }, tests: [st(200), ...progressIs(1, false), `pm.test('Meta del día 8 y fecha hoy', () => { pm.expect(p.target).to.eql(8); pm.expect(p.date).to.eql(${today}); });`] }),
		R('+1 vaso otra vez', 'Varios +1 seguidos se acumulan.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { delta: 1 }, tests: [st(200), ...progressIs(2, false)] }),
		R('Ajustar a 8 (cumple)', 'amount fija el valor exacto.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { amount: 8 }, tests: [st(200), ...progressIs(8, true), `pm.test('Estado completado', () => pm.expect(pm.response.json().data.status).to.eql('completado'));`] }),
		R('Pasar la meta: 10', 'Se puede superar la meta.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { amount: 10 }, tests: [st(200), ...progressIs(10, true)] }),
		R('Deshacer: 0', 'amount 0 borra el avance.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { amount: 0 }, tests: [st(200), ...progressIs(0, false), `pm.test('Estado pendiente', () => pm.expect(pm.response.json().data.status).to.eql('pendiente'));`] }),
		R('-1 desde 0 se queda en 0', 'El avance nunca queda negativo.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { delta: -1 }, tests: [st(200), ...progressIs(0, false)] }),
		R('Estado completado en cantidad: llena la meta', 'El estado completado lleva el avance a la meta.', 'PATCH', '/api/habits/{{countHabitId}}/status', { body: { status: 'completado' }, tests: [st(200), ...progressIs(8, true)] }),
		R('Estado pendiente en cantidad: borra el avance', 'El estado pendiente borra el avance.', 'PATCH', '/api/habits/{{countHabitId}}/status', { body: { status: 'pendiente' }, tests: [st(200), ...progressIs(0, false)] }),
		R('Tiempo: 15 min', 'Avance de tiempo en minutos.', 'PATCH', '/api/habits/{{durationHabitId}}/progress', { body: { amount: 15 }, tests: [st(200), ...progressIs(15, false)] }),
		R('Tiempo: +30 min (45/30)', 'Cumple al pasar la meta.', 'PATCH', '/api/habits/{{durationHabitId}}/progress', { body: { delta: 30 }, tests: [st(200), ...progressIs(45, true)] }),
		R('Solo marcar no admite avance', 'Los de solo marcar se registran con el estado.', 'PATCH', '/api/habits/{{checkHabitId}}/progress', { body: { delta: 1 }, tests: err(400, 'Los hábitos de solo marcar se registran con el estado (pendiente o completado)') }),
		R('Marcar el hábito con recordatorio', 'Estado completado con fecha explícita de hoy.', 'PATCH', '/api/habits/{{reminderHabitId}}/status', { body: { status: 'completado', date: '{{today}}' }, tests: [st(200), ...progressIs(1, true)] }),
		R('Estado desconocido', 'Solo pendiente o completado.', 'PATCH', '/api/habits/{{reminderHabitId}}/status', { body: { status: 'hecho' }, tests: err(400, 'El estado debe ser pendiente o completado') }),
		R('Avance sin amount ni delta', 'Hay que enviar uno de los dos.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: {}, tests: err(400, 'Envía amount (valor exacto) o delta (cuánto sumar), solo uno de los dos') }),
		R('amount y delta a la vez', 'Solo uno de los dos.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { amount: 1, delta: 1 }, tests: err(400, 'Envía amount (valor exacto) o delta (cuánto sumar), solo uno de los dos') }),
		R('amount negativo', 'El avance va de 0 a 9999.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { amount: -1 }, tests: err(400, 'El avance debe ser un entero entre 0 y 9999') }),
		R('delta cero', 'delta debe ser distinto de 0.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { delta: 0 }, tests: err(400, 'La cantidad a sumar debe ser un entero distinto de 0 entre -9999 y 9999') }),
	]),
	F('Fechas', 'Reglas de los días que se pueden registrar.', [
		R('Futuro', 'No se registra en días futuros.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { date: '{{tomorrow}}', amount: 1 }, tests: err(400, 'No se puede registrar en días futuros') }),
		R('Hace 7 días (fuera de la ventana)', 'Se registra hasta 6 días atrás.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { date: '{{sevenDaysAgo}}', amount: 1 }, tests: err(400, 'Solo puedes registrar hasta 6 días atrás') }),
		R('Ayer en un hábito creado hoy', 'No se registra antes de que exista el hábito.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { date: '{{yesterday}}', amount: 1 }, tests: err(400, 'El hábito todavía no existía ese día') }),
		R('Día que no aplica', 'El hábito no aplica hoy.', 'PATCH', '/api/habits/{{notTodayHabitId}}/status', { body: { status: 'completado' }, tests: err(400, 'Este hábito no aplica ese día') }),
		R('Fecha inexistente', '30 de febrero no es válida.', 'PATCH', '/api/habits/{{countHabitId}}/progress', { body: { date: '2026-02-30', amount: 1 }, tests: err(400, 'La fecha debe tener formato YYYY-MM-DD') }),
		R('Fecha con otro formato en el estado', 'La fecha va en formato YYYY-MM-DD.', 'PATCH', '/api/habits/{{countHabitId}}/status', { body: { status: 'completado', date: '15/11/2026' }, tests: err(400, 'La fecha debe tener formato YYYY-MM-DD') }),
	]),
	F('Editar', 'Cambios de meta, unidad, días, tipo, nombre y recordatorio.', [
		R('Meta 8 → 10 actualiza la meta de hoy', 'La meta del día toma la nueva.', 'PUT', '/api/habits/{{countHabitId}}', { body: { goal: 10 }, tests: [st(200), `pm.test('todayTarget 10', () => pm.expect(pm.response.json().data.todayTarget).to.eql(10));`] }),
		R('Cambiar unidad y nombre', 'Edita solo los campos enviados.', 'PUT', '/api/habits/{{countHabitId}}', { body: { unit: 'tazas', name: 'Prueba · agua editado' }, tests: [st(200), `pm.test('Unidad y nombre', () => { const h = pm.response.json().data; pm.expect(h.unit).to.eql('tazas'); pm.expect(h.name).to.eql('Prueba · agua editado'); pm.expect(h.goal).to.eql(10); });`] }),
		R('Cambiar días a fines de semana', 'La etiqueta de frecuencia se genera de los días.', 'PUT', '/api/habits/{{legacyHabitId}}', { body: { days: [6, 7] }, tests: [st(200), `pm.test('Días y etiqueta', () => { const h = pm.response.json().data; pm.expect(h.days).to.eql([6, 7]); pm.expect(h.frequency).to.eql('Fines de semana'); });`] }),
		R('Pasar a solo marcar limpia meta y unidad', 'El tipo check no lleva meta ni unidad.', 'PUT', '/api/habits/{{legacyHabitId}}', { body: { goalType: 'check' }, tests: [st(200), `pm.test('Solo marcar', () => { const h = pm.response.json().data; pm.expect(h.goalType).to.eql('check'); pm.expect(h.goal).to.eql(null); pm.expect(h.unit).to.eql(null); pm.expect(h.todayTarget).to.eql(1); });`] }),
		R('Cambiar el recordatorio', 'Cambia la hora del recordatorio.', 'PUT', '/api/habits/{{reminderHabitId}}', { body: { reminderTime: '21:30' }, tests: [st(200), `pm.test('Nuevo recordatorio', () => pm.expect(pm.response.json().data.reminderTime).to.match(/^21:30/));`] }),
		R('Quitar el recordatorio', 'reminderTime null lo elimina.', 'PUT', '/api/habits/{{reminderHabitId}}', { body: { reminderTime: null }, tests: [st(200), `pm.test('Sin recordatorio', () => pm.expect(pm.response.json().data.reminderTime).to.eql(null));`] }),
		R('Días vacíos', 'No se puede dejar sin días.', 'PUT', '/api/habits/{{legacyHabitId}}', { body: { days: [] }, tests: err(400, 'days debe ser una lista sin repetidos de días entre 1 (lunes) y 7 (domingo), con al menos uno') }),
		R('Editar sin campos', 'Hay que enviar al menos un campo válido.', 'PUT', '/api/habits/{{legacyHabitId}}', { body: {}, tests: err(400, 'Debe proporcionar al menos un campo válido para actualizar') }),
		R('Pasar a cantidad sin meta', 'Al pasar a cantidad hace falta meta.', 'PUT', '/api/habits/{{legacyHabitId}}', { body: { goalType: 'count' }, tests: err(400, 'La meta diaria de cantidad es obligatoria y debe estar entre 1 y 999') }),
	]),
	F('Historial, rachas y dashboard', 'Consulta del avance por rango, rachas y el resumen del inicio.', [
		R('Historial de 5 semanas', 'Devuelve el avance del rango con su forma.', 'GET', '/api/habits/progress?from={{fiveWeeksAgo}}&to={{today}}', {
			tests: [st(200), `pm.test('Forma', () => pm.response.json().data.forEach((r) => pm.expect(r).to.have.all.keys('habitId', 'date', 'amount', 'target', 'completed', 'completedAt')));`, `pm.test('Incluye el tiempo de hoy (45/30)', () => pm.expect(pm.response.json().data.some((r) => r.habitId === ${num('durationHabitId')} && r.amount === 45 && r.completed)).to.eql(true));`],
		}),
		R('Historial: from posterior a to', 'El rango debe ir en orden.', 'GET', '/api/habits/progress?from={{today}}&to={{yesterday}}', { tests: err(400, 'from no puede ser posterior a to') }),
		R('Historial: sin fechas', 'from y to son obligatorias.', 'GET', '/api/habits/progress', { tests: err(400, 'from y to son obligatorias y deben tener formato YYYY-MM-DD') }),
		R('Historial: más de 366 días', 'El rango tiene un tope.', 'GET', '/api/habits/progress?from=2025-01-01&to=2026-01-02', { tests: err(400, 'El rango no puede superar 366 días') }),
		R('Rachas', 'El hábito de tiempo cumplido hoy lleva racha 1.', 'GET', '/api/habits/stats', {
			tests: [st(200), `const s = pm.response.json().data;`, `pm.test('Forma', () => { pm.expect(s.streak).to.have.all.keys('current', 'best'); pm.expect(s.habits).to.be.an('array'); });`, `pm.test('Tiempo cumplido hoy: racha 1', () => pm.expect(s.habits.find((h) => h.habitId === ${num('durationHabitId')}).streak.current).to.eql(1));`, `pm.test('Cantidad sin cumplir: racha 0', () => pm.expect(s.habits.find((h) => h.habitId === ${num('countHabitId')}).streak.current).to.eql(0));`],
		}),
		R('Dashboard: hábitos de hoy', 'todayRitmo cuenta los hábitos que aplican hoy.', 'GET', '/api/dashboard', {
			tests: [st(200), `pm.test('todayRitmo.habits', () => { const h = pm.response.json().data.todayRitmo.habits; pm.expect(h).to.have.all.keys('completed', 'total'); pm.expect(h.completed).to.be.at.least(2); });`],
		}),
	]),
	F('404 y aislamiento', 'Hábitos inexistentes y de otro usuario.', [
		R('GET de un id que no existe', '404 unificado.', 'GET', `/api/habits/${unknownId}`, { tests: err(404, 'Hábito no encontrado') }),
		R('Editar un id que no existe', '404 unificado.', 'PUT', `/api/habits/${unknownId}`, { body: { name: 'x' }, tests: err(404, 'Hábito no encontrado') }),
		R('Avance en un id que no existe', '404 unificado.', 'PATCH', `/api/habits/${unknownId}/progress`, { body: { delta: 1 }, tests: err(404, 'Hábito no encontrado') }),
		R('Estado en un id que no existe', '404 unificado.', 'PATCH', `/api/habits/${unknownId}/status`, { body: { status: 'completado' }, tests: err(404, 'Hábito no encontrado') }),
		R('Eliminar un id que no existe', '404 unificado.', 'DELETE', `/api/habits/${unknownId}`, { tests: err(404, 'Hábito no encontrado') }),
		R('Id no numérico', 'Responde 400.', 'GET', '/api/habits/abc', { tests: err(400, 'El identificador no es válido') }),
		R('Segundo usuario crea un hábito', 'Prepara un recurso del segundo usuario.', 'POST', '/api/habits', { auth: 'other', body: { name: 'Hábito ajeno', days: [1, 2, 3, 4, 5, 6, 7] }, tests: [st(201), saveId('.data.id', 'otherHabitId')] }),
		R('Ver hábito ajeno', 'Responde 404.', 'GET', '/api/habits/{{otherHabitId}}', { tests: err(404, 'Hábito no encontrado') }),
		R('Avance en hábito ajeno', 'Responde 404.', 'PATCH', '/api/habits/{{otherHabitId}}/progress', { body: { delta: 1 }, tests: err(404, 'Hábito no encontrado') }),
		R('Marcar hábito ajeno', 'Responde 404.', 'PATCH', '/api/habits/{{otherHabitId}}/status', { body: { status: 'completado' }, tests: err(404, 'Hábito no encontrado') }),
		R('Borrar hábito ajeno', 'Responde 404.', 'DELETE', '/api/habits/{{otherHabitId}}', { tests: err(404, 'Hábito no encontrado') }),
		R('El hábito ajeno sigue intacto', 'El dueño lo consulta sin avance.', 'GET', '/api/habits/{{otherHabitId}}', { auth: 'other', tests: [st(200), `pm.test('Sin avance', () => pm.expect(pm.response.json().data.todayAmount).to.eql(0));`] }),
		R('El historial del otro usuario no trae mis registros', 'Cada usuario ve solo su avance.', 'GET', '/api/habits/progress?from={{fiveWeeksAgo}}&to={{today}}', { auth: 'other', tests: [st(200), `pm.test('Sin registros', () => pm.expect(pm.response.json().data).to.have.lengthOf(0));`] }),
	]),
	F('Eliminar', 'Borrado lógico de los hábitos de prueba.', [
		R('Borrar solo marcar', 'Borrado lógico.', 'DELETE', '/api/habits/{{checkHabitId}}', { tests: err(200, 'Hábito eliminado correctamente') }),
		R('Borrar cantidad', 'Borrado lógico.', 'DELETE', '/api/habits/{{countHabitId}}', { tests: err(200, 'Hábito eliminado correctamente') }),
		R('Borrar tiempo', 'Borrado lógico.', 'DELETE', '/api/habits/{{durationHabitId}}', { tests: err(200, 'Hábito eliminado correctamente') }),
		R('Borrar formulario anterior', 'Borrado lógico.', 'DELETE', '/api/habits/{{legacyHabitId}}', { tests: err(200, 'Hábito eliminado correctamente') }),
		R('Borrar con recordatorio', 'Borrado lógico.', 'DELETE', '/api/habits/{{reminderHabitId}}', { tests: err(200, 'Hábito eliminado correctamente') }),
		R('Borrar el que no aplica hoy', 'Borrado lógico.', 'DELETE', '/api/habits/{{notTodayHabitId}}', { tests: err(200, 'Hábito eliminado correctamente') }),
		R('Consultar un hábito borrado', 'Responde 404.', 'GET', '/api/habits/{{durationHabitId}}', { tests: err(404, 'Hábito no encontrado') }),
		R('Avance en un hábito borrado', 'Responde 404.', 'PATCH', '/api/habits/{{durationHabitId}}/progress', { body: { delta: 1 }, tests: err(404, 'Hábito no encontrado') }),
		R('Borrar otra vez', 'Responde 404.', 'DELETE', '/api/habits/{{durationHabitId}}', { tests: err(404, 'Hábito no encontrado') }),
		R('El historial ya no lo incluye', 'El avance de un hábito borrado no aparece.', 'GET', '/api/habits/progress?from={{fiveWeeksAgo}}&to={{today}}', { tests: [st(200), `pm.test('Sin el hábito borrado', () => pm.expect(pm.response.json().data.some((r) => r.habitId === ${num('durationHabitId')})).to.eql(false));`] }),
		R('La lista queda vacía', 'Ya no quedan hábitos del usuario principal.', 'GET', '/api/habits', { tests: [st(200), `pm.test('Sin hábitos', () => pm.expect(pm.response.json().data).to.have.lengthOf(0));`] }),
	]),
]);

// ================================================================ 5. Finanzas
const finCategories = F('Categorías', 'Categorías por defecto, CRUD de categorías propias y sus validaciones (aplican a todos los módulos).', [
	R('Listar categorías de finanzas', 'La primera consulta crea las 11 categorías por defecto.', 'GET', '/api/categories?module=finance', {
		tests: [
			st(200),
			`const categories = pm.response.json().data;`,
			`const byName = (name) => categories.find((c) => c.name === name);`,
			`pm.test('Trae las 11 categorías por defecto', () => pm.expect(categories.filter((c) => c.isDefault)).to.have.lengthOf(11));`,
			`pm.test('Repetibles y no repetibles esperadas', () => { pm.expect(byName('Vivienda y servicios').isRecurring).to.eql(true); pm.expect(byName('Transporte').isRecurring).to.eql(true); pm.expect(byName('Gastos Hormiga').isRecurring).to.eql(false); });`,
			`pm.collectionVariables.set('recCatId', byName('Vivienda y servicios').id);`,
			`pm.collectionVariables.set('transportCatId', byName('Transporte').id);`,
			`pm.collectionVariables.set('nonRecCatId', byName('Gastos Hormiga').id);`,
		],
	}),
	R('Listar sin módulo', 'El módulo es obligatorio.', 'GET', '/api/categories', { tests: err(400, 'El módulo es obligatorio y debe ser finance, tasks, habits o events') }),
	R('Listar con módulo inválido', 'Solo finance, tasks, habits o events.', 'GET', '/api/categories?module=otro', { tests: err(400, 'El módulo es obligatorio y debe ser finance, tasks, habits o events') }),
	R('Crear categoría Gastos A', 'Categoría propia de finanzas (el color se guarda en mayúsculas).', 'POST', '/api/categories', {
		body: { module: 'finance', name: 'Gastos A', description: 'Categoría de pruebas', icon: 'shopping-bag', color: '#4f8a6b' },
		tests: [st(201), saveId('.data.id', 'catA'), `pm.test('Datos guardados', () => { const c = pm.response.json().data; pm.expect(c.module).to.eql('finance'); pm.expect(c.color).to.eql('#4F8A6B'); pm.expect(c.description).to.eql('Categoría de pruebas'); pm.expect(c.isDefault).to.eql(false); });`],
	}),
	R('Crear categoría Ingresos B', 'Categoría propia de finanzas.', 'POST', '/api/categories', { body: { module: 'finance', name: 'Ingresos B', icon: 'briefcase', color: '#4F8A6B' }, tests: [st(201), saveId('.data.id', 'catB')] }),
	R('Crear categoría Temporal C', 'Categoría que luego se desactiva.', 'POST', '/api/categories', { body: { module: 'finance', name: 'Temporal C', icon: 'tag', color: '#4F8A6B' }, tests: [st(201), saveId('.data.id', 'catC')] }),
	R('Nombre duplicado (sin distinguir mayúsculas)', 'No se repite el nombre dentro del módulo.', 'POST', '/api/categories', { body: { module: 'finance', name: 'gastos a', icon: 'tag', color: '#4F8A6B' }, tests: err(409, 'Ya existe una categoría con ese nombre en el módulo') }),
	R('El mismo nombre en otro módulo sí se permite', 'Los nombres son únicos por módulo.', 'POST', '/api/categories', { body: { module: 'events', name: 'Gastos A', icon: 'tag', color: '#4F8A6B' }, tests: [st(201), saveId('.data.id', 'sameNameEventCatId')] }),
	R('Módulo inválido', 'Solo finance, tasks, habits o events.', 'POST', '/api/categories', { body: { module: 'otro', name: 'X', icon: 'tag', color: '#4F8A6B' }, tests: err(400, 'El módulo debe ser finance, tasks, habits o events') }),
	R('Sin nombre', 'El nombre es obligatorio.', 'POST', '/api/categories', { body: { module: 'finance', name: '  ', icon: 'tag', color: '#4F8A6B' }, tests: err(400, 'El nombre es obligatorio y no puede superar los 100 caracteres') }),
	R('Icono no permitido', 'El icono debe estar en la lista permitida.', 'POST', '/api/categories', { body: { module: 'finance', name: 'X', icon: 'rocket', color: '#4F8A6B' }, tests: err(400, 'El icono no pertenece a la lista de iconos permitidos') }),
	R('Color inválido', 'El color va en formato #RRGGBB.', 'POST', '/api/categories', { body: { module: 'finance', name: 'X', icon: 'tag', color: 'verde' }, tests: err(400, 'El color debe tener formato hexadecimal #RRGGBB') }),
	R('Descripción de 251 caracteres', 'La descripción admite hasta 250 caracteres.', 'POST', '/api/categories', { pre: "pm.variables.set('longText', 'c'.repeat(251));", body: { module: 'finance', name: 'X', icon: 'tag', color: '#4F8A6B', description: '{{longText}}' }, tests: err(400, 'La descripción debe ser texto de hasta 250 caracteres') }),
	R('isRecurring que no es booleano', 'isRecurring debe ser true o false.', 'POST', '/api/categories', { body: { module: 'finance', name: 'X', icon: 'tag', color: '#4F8A6B', isRecurring: 'si' }, tests: err(400, 'isRecurring debe ser un valor booleano') }),
	R('Obtener categoría por id', 'Consulta la categoría creada.', 'GET', '/api/categories/{{catA}}', { tests: [st(200), sameId('catA'), `pm.test('Nombre correcto', () => pm.expect(pm.response.json().data.name).to.eql('Gastos A'));`] }),
	R('Actualizar categoría', 'Cambia descripción, color y permite repetir.', 'PATCH', '/api/categories/{{catB}}', { body: { description: 'Ingresos de prueba', color: '#00897b', isRecurring: true }, tests: [st(200), `pm.test('Aplica los cambios', () => { const c = pm.response.json().data; pm.expect(c.description).to.eql('Ingresos de prueba'); pm.expect(c.color).to.eql('#00897B'); pm.expect(Boolean(c.isRecurring)).to.eql(true); });`] }),
	R('Renombrar con un nombre existente', 'No se repite el nombre dentro del módulo.', 'PATCH', '/api/categories/{{catB}}', { body: { name: 'Gastos A' }, tests: err(409, 'Ya existe una categoría con ese nombre en el módulo') }),
	R('Actualizar sin campos', 'Hay que enviar al menos un campo válido.', 'PATCH', '/api/categories/{{catB}}', { body: {}, tests: err(400, 'Debe proporcionar al menos un campo válido para actualizar') }),
	R('Categoría inexistente', 'Responde 404.', 'GET', `/api/categories/${unknownId}`, { tests: err(404, 'Categoría no encontrada') }),
	R('Categoría ajena', 'Un usuario no ve las categorías de otro.', 'GET', '/api/categories/{{catA}}', { auth: 'other', tests: err(404, 'Categoría no encontrada') }),
	R('Editar categoría ajena', 'Un usuario no edita las categorías de otro.', 'PATCH', '/api/categories/{{catA}}', { auth: 'other', body: { name: 'Robada' }, tests: err(404, 'Categoría no encontrada') }),
	R('Desactivar categoría ajena', 'Un usuario no desactiva las categorías de otro.', 'DELETE', '/api/categories/{{catA}}', { auth: 'other', tests: err(404, 'Categoría no encontrada') }),
	R('Crear categoría para reactivar', 'Se desactiva y se vuelve a crear con el mismo nombre.', 'POST', '/api/categories', { body: { module: 'finance', name: 'Reactivable', icon: 'tag', color: '#4F8A6B' }, tests: [st(201), saveId('.data.id', 'reactivableCatId')] }),
	R('Desactivar la categoría', 'Desactivación lógica.', 'DELETE', '/api/categories/{{reactivableCatId}}', { tests: err(200, 'Categoría desactivada correctamente') }),
	R('La desactivada ya no se consulta', 'Responde 404.', 'GET', '/api/categories/{{reactivableCatId}}', { tests: err(404, 'Categoría no encontrada') }),
	R('Crear de nuevo la misma categoría la reactiva', 'Reutiliza la categoría desactivada con los datos nuevos.', 'POST', '/api/categories', { body: { module: 'finance', name: 'Reactivable', icon: 'wallet', color: '#7558C7' }, tests: [st(201), `pm.test('Es la misma categoría, con los datos nuevos', () => { const c = pm.response.json().data; pm.expect(c.id).to.eql(${num('reactivableCatId')}); pm.expect(c.icon).to.eql('wallet'); pm.expect(c.isActive).to.be.ok; });`] }),
]);

const finMovements = F('Movimientos', 'Gastos e ingresos: crear, validar, consultar, actualizar, aislar y eliminar. El resumen del mes se comprueba en cada paso.', [
	R('El resumen del mes empieza en cero', 'El usuario de prueba no tiene movimientos.', 'GET', '/api/expenses/summary', { tests: summary(0, 0, 0) }),
	R('Crear gasto con todos los campos', 'Gasto de 45.000 en Gastos A, con notas.', 'POST', '/api/expenses', {
		body: { concept: 'Mercado', categoryId: n('catA'), amount: -45000, expense_date: '{{today}}', notes: 'Compra semanal' },
		tests: [st(201), `pm.test('Devuelve el gasto con su categoría', () => { const e = pm.response.json().data; pm.expect(e.concept).to.eql('Mercado'); pm.expect(Number(e.amount)).to.eql(-45000); pm.expect(e.expenseDate).to.eql(${today}); pm.expect(e.notes).to.eql('Compra semanal'); pm.expect(e.categoryId).to.eql(${num('catA')}); pm.expect(e.category).to.include.keys('id', 'module', 'name', 'icon', 'color'); pm.expect(e.category.module).to.eql('finance'); pm.expect(e.recurrenceId).to.eql(null); pm.collectionVariables.set('expenseId', e.id); });`],
	}),
	R('Crear ingreso (monto positivo)', 'Ingreso de 100.000 en Ingresos B.', 'POST', '/api/expenses', { body: { concept: 'Salario', categoryId: n('catB'), amount: 100000, expense_date: '{{today}}' }, tests: [st(201), `pm.test('Monto positivo', () => { const e = pm.response.json().data; pm.expect(Number(e.amount)).to.eql(100000); pm.collectionVariables.set('incomeId', e.id); });`] }),
	R('Crear sin fecha usa hoy y recorta el concepto', 'Sin fecha se usa hoy en Bogotá.', 'POST', '/api/expenses', {
		body: { concept: ' Almuerzo ', categoryId: n('catA'), amount: -12500.5 },
		tests: [st(201), `const e = pm.response.json().data;`, `pm.test('La fecha por defecto es hoy (Bogotá)', () => pm.expect(e.expenseDate).to.eql(${today}));`, `pm.test('El concepto llega sin espacios sobrantes', () => pm.expect(e.concept).to.eql('Almuerzo'));`, `pm.test('Acepta dos decimales y notas vacías', () => { pm.expect(Number(e.amount)).to.eql(-12500.5); pm.expect(e.notes === '' || e.notes === null).to.be.true; pm.collectionVariables.set('noDateId', e.id); });`],
	}),
	R('Crear gasto del mes pasado', 'No cuenta en el resumen del mes actual.', 'POST', '/api/expenses', { body: { concept: 'Gasto del mes pasado', categoryId: n('catA'), amount: -30000, expense_date: '{{lastMonth}}' }, tests: [st(201), `pm.test('Guarda la fecha enviada', () => { const e = pm.response.json().data; pm.expect(e.expenseDate).to.eql(pm.variables.get('lastMonth')); pm.collectionVariables.set('pastId', e.id); });`] }),
	R('Crear con el monto máximo permitido', 'Acepta 99.999.999,99.', 'POST', '/api/expenses', { body: { concept: 'Monto máximo', categoryId: n('catC'), amount: -99999999.99, expense_date: '{{lastMonth}}' }, tests: [st(201), `pm.test('Acepta 99.999.999,99', () => { const e = pm.response.json().data; pm.expect(Number(e.amount)).to.eql(-99999999.99); pm.collectionVariables.set('maxId', e.id); });`] }),
	F('Validaciones al crear (400 y 404)', 'Datos inválidos y categorías no válidas.', [
		R('Sin concepto', 'El concepto es obligatorio.', 'POST', '/api/expenses', { body: { categoryId: n('catA'), amount: -1000, expense_date: '{{today}}' }, tests: err(400, 'El concepto es obligatorio') }),
		R('Concepto solo con espacios', 'El concepto es obligatorio.', 'POST', '/api/expenses', { body: { concept: ' ', categoryId: n('catA'), amount: -1000 }, tests: err(400, 'El concepto es obligatorio') }),
		R('Concepto de 101 caracteres', 'El concepto admite hasta 100 caracteres.', 'POST', '/api/expenses', { pre: "pm.variables.set('longText', 'a'.repeat(101));", body: { concept: '{{longText}}', categoryId: n('catA'), amount: -1000 }, tests: err(400, 'El concepto no puede superar los 100 caracteres') }),
		R('Sin categoryId', 'La categoría es obligatoria.', 'POST', '/api/expenses', { body: { concept: 'Gasto', amount: -1000 }, tests: err(400, 'categoryId es obligatorio y debe ser un entero positivo') }),
		R('categoryId como texto', 'categoryId debe ser un entero.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: '{{catA}}', amount: -1000 }, tests: err(400, 'categoryId es obligatorio y debe ser un entero positivo') }),
		R('categoryId negativo', 'categoryId debe ser positivo.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: -3, amount: -1000 }, tests: err(400, 'categoryId es obligatorio y debe ser un entero positivo') }),
		R('Sin monto', 'El monto es obligatorio.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: n('catA') }, tests: err(400, 'El monto es obligatorio y debe ser diferente de cero') }),
		R('Monto en cero', 'El monto debe ser distinto de cero.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: n('catA'), amount: 0 }, tests: err(400, 'El monto es obligatorio y debe ser diferente de cero') }),
		R('Monto como texto', 'El monto debe ser numérico.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: n('catA'), amount: '45000' }, tests: err(400, 'El monto es obligatorio y debe ser diferente de cero') }),
		R('Monto con tres decimales', 'Máximo dos decimales.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: n('catA'), amount: -10.123 }, tests: err(400, 'El monto debe tener máximo dos decimales') }),
		R('Monto mayor al máximo', 'El tope es 99.999.999,99.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: n('catA'), amount: -100000000 }, tests: err(400, 'El monto no puede superar 99.999.999,99') }),
		R('Fecha con formato DD/MM/AAAA', 'Solo YYYY-MM-DD.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: n('catA'), amount: -1000, expense_date: '15/11/2026' }, tests: err(400, 'La fecha del gasto debe tener formato YYYY-MM-DD') }),
		R('Fecha que no existe (30 de febrero)', 'La fecha debe existir.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: n('catA'), amount: -1000, expense_date: '2026-02-30' }, tests: err(400, 'La fecha del gasto debe tener formato YYYY-MM-DD') }),
		R('Notas de más de 2000 caracteres', 'Las notas admiten hasta 2000 caracteres.', 'POST', '/api/expenses', { pre: "pm.variables.set('longText', 'n'.repeat(2001));", body: { concept: 'Gasto', categoryId: n('catA'), amount: -1000, notes: '{{longText}}' }, tests: err(400, 'Las notas deben ser un texto de hasta 2000 caracteres') }),
		R('Notas que no son texto', 'Las notas deben ser texto.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: n('catA'), amount: -1000, notes: 123 }, tests: err(400, 'Las notas deben ser un texto de hasta 2000 caracteres') }),
		R('JSON mal formado', 'Un cuerpo que no es JSON responde 400.', 'POST', '/api/expenses', { raw: '{ "concept": "Gasto", ', tests: err(400, 'El cuerpo de la petición no es un JSON válido') }),
		R('Categoría que no existe', 'Responde 404.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: unknownId, amount: -1000 }, tests: err(404, 'Categoría financiera no encontrada') }),
		R('Categoría de otro módulo (tareas)', 'Una categoría de tareas no sirve para finanzas.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: n('taskCategoryId'), amount: -1000 }, tests: err(404, 'Categoría financiera no encontrada') }),
	]),
	F('Consultar', 'Lista, filtro por categoría, detalle y resumen.', [
		R('Listar movimientos', 'Lista ordenada de la fecha más reciente a la más antigua.', 'GET', '/api/expenses', {
			tests: [st(200), `const list = pm.response.json().data;`, `pm.test('Incluye los movimientos creados', () => { const ids = list.map((e) => e.id); ['expenseId', 'incomeId', 'noDateId', 'pastId', 'maxId'].forEach((k) => pm.expect(ids, k).to.include(Number(pm.collectionVariables.get(k)))); });`, `pm.test('Ordenada por fecha, de la más reciente a la más antigua', () => { for (let i = 1; i < list.length; i++) pm.expect(list[i - 1].expenseDate >= list[i].expenseDate).to.be.true; });`, `pm.test('Cada movimiento trae su categoría', () => list.forEach((e) => pm.expect(e.category).to.be.an('object')));`],
		}),
		R('Filtrar por categoría', 'Solo los de Gastos A.', 'GET', '/api/expenses?categoryId={{catA}}', { tests: [st(200), `pm.test('Solo trae movimientos de la categoría A', () => { const list = pm.response.json().data; pm.expect(list).to.have.lengthOf(3); list.forEach((e) => pm.expect(e.categoryId).to.eql(${num('catA')})); });`] }),
		R('Filtrar con categoryId de texto', 'categoryId debe ser un entero.', 'GET', '/api/expenses?categoryId=abc', { tests: err(400, 'categoryId debe ser un entero positivo') }),
		R('Filtrar con categoryId cero', 'categoryId debe ser positivo.', 'GET', '/api/expenses?categoryId=0', { tests: err(400, 'categoryId debe ser un entero positivo') }),
		R('Obtener un movimiento por id', 'Consulta el gasto creado.', 'GET', '/api/expenses/{{expenseId}}', { tests: [st(200), sameId('expenseId'), `pm.test('Concepto correcto', () => pm.expect(pm.response.json().data.concept).to.eql('Mercado'));`] }),
		R('Obtener con id no numérico', 'Responde 400.', 'GET', '/api/expenses/abc', { tests: err(400, 'El identificador no es válido') }),
		R('Obtener con id en hexadecimal', 'Responde 400.', 'GET', '/api/expenses/0x2b', { tests: err(400, 'El identificador no es válido') }),
		R('Obtener un id que no existe', 'Responde 404.', 'GET', `/api/expenses/${unknownId}`, { tests: err(404, 'Gasto no encontrado') }),
		R('Resumen del mes', 'Ingresos 100.000 y gastos 57.500,5 del mes actual.', 'GET', '/api/expenses/summary', { tests: summary(100000, 57500.5, 42499.5) }),
	]),
	F('Actualizar', 'Edición parcial y sus validaciones.', [
		R('Actualizar solo el monto', 'Conserva lo demás.', 'PUT', '/api/expenses/{{expenseId}}', { body: { amount: -50000 }, tests: [st(200), `pm.test('Cambia el monto y conserva lo demás', () => { const e = pm.response.json().data; pm.expect(Number(e.amount)).to.eql(-50000); pm.expect(e.concept).to.eql('Mercado'); pm.expect(e.notes).to.eql('Compra semanal'); });`] }),
		R('Actualizar varios campos y borrar las notas', 'notes null borra las notas.', 'PUT', '/api/expenses/{{expenseId}}', { body: { concept: ' Mercado del mes ', categoryId: n('catC'), expense_date: '{{today}}', notes: null }, tests: [st(200), `pm.test('Aplica los cambios', () => { const e = pm.response.json().data; pm.expect(e.concept).to.eql('Mercado del mes'); pm.expect(e.categoryId).to.eql(${num('catC')}); pm.expect(e.notes === '' || e.notes === null).to.be.true; });`] }),
		R('Volver a la categoría A', 'Cambia solo la categoría.', 'PUT', '/api/expenses/{{expenseId}}', { body: { categoryId: n('catA') }, tests: [st(200), `pm.test('Categoría A', () => pm.expect(pm.response.json().data.categoryId).to.eql(${num('catA')}));`] }),
		R('Cambiar a una categoría de otro módulo', 'Responde 404.', 'PUT', '/api/expenses/{{expenseId}}', { body: { categoryId: n('taskCategoryId') }, tests: err(404, 'Categoría financiera no encontrada') }),
		R('Cuerpo vacío', 'Hay que enviar al menos un campo.', 'PUT', '/api/expenses/{{expenseId}}', { body: {}, tests: err(400, 'Debe proporcionar al menos un campo válido para actualizar') }),
		R('Solo campos no permitidos', 'userId y recurrenceId no se editan.', 'PUT', '/api/expenses/{{expenseId}}', { body: { userId: 1, recurrenceId: 5 }, tests: err(400, 'Debe proporcionar al menos un campo válido para actualizar') }),
		R('Concepto vacío', 'El concepto no puede quedar vacío.', 'PUT', '/api/expenses/{{expenseId}}', { body: { concept: '' }, tests: err(400, 'El concepto debe ser un texto no vacío') }),
		R('Monto en cero', 'El monto debe ser distinto de cero.', 'PUT', '/api/expenses/{{expenseId}}', { body: { amount: 0 }, tests: err(400, 'El monto debe ser diferente de cero') }),
		R('Monto con tres decimales', 'Máximo dos decimales.', 'PUT', '/api/expenses/{{expenseId}}', { body: { amount: 1.999 }, tests: err(400, 'El monto debe tener máximo dos decimales') }),
		R('Fecha con mes 13', 'La fecha debe ser válida.', 'PUT', '/api/expenses/{{expenseId}}', { body: { expense_date: '2026-13-01' }, tests: err(400, 'La fecha del gasto debe tener formato YYYY-MM-DD y ser válida') }),
		R('categoryId de texto', 'categoryId debe ser un entero.', 'PUT', '/api/expenses/{{expenseId}}', { body: { categoryId: '1' }, tests: err(400, 'categoryId debe ser un entero positivo') }),
		R('Actualizar un id que no existe', 'Responde 404.', 'PUT', `/api/expenses/${unknownId}`, { body: { amount: -1000 }, tests: err(404, 'Gasto no encontrado') }),
		R('El resumen refleja la edición', 'Gastos 62.500,5 tras subir el gasto a 50.000.', 'GET', '/api/expenses/summary', { tests: summary(100000, 62500.5, 37499.5) }),
	]),
	F('Aislamiento entre usuarios', 'El segundo usuario no ve, edita ni borra los movimientos del principal.', [
		R('Otro usuario no ve el gasto', 'Responde 404.', 'GET', '/api/expenses/{{expenseId}}', { auth: 'other', tests: err(404, 'Gasto no encontrado') }),
		R('Otro usuario no lo puede editar', 'Responde 404.', 'PUT', '/api/expenses/{{expenseId}}', { auth: 'other', body: { amount: -1 }, tests: err(404, 'Gasto no encontrado') }),
		R('Otro usuario no lo puede eliminar', 'Responde 404.', 'DELETE', '/api/expenses/{{expenseId}}', { auth: 'other', tests: err(404, 'Gasto no encontrado') }),
		R('Otro usuario no puede usar mi categoría', 'Responde 404.', 'POST', '/api/expenses', { auth: 'other', body: { concept: 'Gasto', categoryId: n('catA'), amount: -1000 }, tests: err(404, 'Categoría financiera no encontrada') }),
		R('La lista del otro usuario no trae mis movimientos', 'Cada usuario ve solo sus movimientos.', 'GET', '/api/expenses', { auth: 'other', tests: [st(200), `pm.test('No incluye movimientos del primer usuario', () => { const ids = pm.response.json().data.map((e) => e.id); pm.expect(ids).to.not.include(${num('expenseId')}); pm.expect(ids).to.not.include(${num('incomeId')}); });`] }),
		R('El resumen del otro usuario está en cero', 'El resumen es por usuario.', 'GET', '/api/expenses/summary', { auth: 'other', tests: summary(0, 0, 0) }),
	]),
	F('Eliminar', 'Borrado lógico y sus efectos.', [
		R('Eliminar un gasto', 'Borrado lógico.', 'DELETE', '/api/expenses/{{expenseId}}', { tests: err(200, 'Gasto eliminado correctamente') }),
		R('Consultar el gasto eliminado', 'Responde 404.', 'GET', '/api/expenses/{{expenseId}}', { tests: err(404, 'Gasto no encontrado') }),
		R('Eliminar otra vez el mismo gasto', 'Responde 404.', 'DELETE', '/api/expenses/{{expenseId}}', { tests: err(404, 'Gasto no encontrado') }),
		R('Editar el gasto eliminado', 'Responde 404.', 'PUT', '/api/expenses/{{expenseId}}', { body: { amount: -1 }, tests: err(404, 'Gasto no encontrado') }),
		R('El eliminado no aparece en la lista', 'La lista excluye los eliminados.', 'GET', '/api/expenses', { tests: [st(200), `pm.test('No incluye el gasto eliminado', () => pm.expect(pm.response.json().data.map((e) => e.id)).to.not.include(${num('expenseId')}));`] }),
		R('El resumen ya no cuenta el eliminado', 'Gastos 12.500,5.', 'GET', '/api/expenses/summary', { tests: summary(100000, 12500.5, 87499.5) }),
		R('Eliminar con id no numérico', 'Responde 400.', 'DELETE', '/api/expenses/abc', { tests: err(400, 'El identificador no es válido') }),
		R('Desactivar la categoría C', 'Desactiva una categoría con movimientos.', 'DELETE', '/api/categories/{{catC}}', { tests: err(200, 'Categoría desactivada correctamente') }),
		R('Crear con una categoría desactivada', 'Responde 404.', 'POST', '/api/expenses', { body: { concept: 'Gasto', categoryId: n('catC'), amount: -1000 }, tests: err(404, 'Categoría financiera no encontrada') }),
		R('Limpiar: eliminar el ingreso', 'Borra el ingreso de prueba.', 'DELETE', '/api/expenses/{{incomeId}}', { tests: [st(200)] }),
		R('Limpiar: eliminar el almuerzo', 'Borra el gasto sin fecha.', 'DELETE', '/api/expenses/{{noDateId}}', { tests: [st(200)] }),
		R('Limpiar: eliminar el del mes pasado', 'Borra el gasto del mes pasado.', 'DELETE', '/api/expenses/{{pastId}}', { tests: [st(200)] }),
		R('Limpiar: eliminar el de monto máximo', 'Borra el gasto de monto máximo.', 'DELETE', '/api/expenses/{{maxId}}', { tests: [st(200)] }),
		R('El resumen vuelve a cero', 'Sin movimientos del mes.', 'GET', '/api/expenses/summary', { tests: summary(0, 0, 0) }),
	]),
]);

// Pagos recurrentes: pruebas de docs/postman/ritmo (carpetas 5 y 6), con las fechas relativas a hoy.
const byRec = `const v = (key) => pm.collectionVariables.get(key);\nconst byRecurrence = (items, key) => items.filter((item) => item.recurrenceId === Number(v(key)));`;
const createdRec = (frequency, dateVar, idVar, occVar) => [
	st(201),
	`const recurrence = pm.response.json().data;`,
	`pm.test('Devuelve la recurrencia con su pendiente', () => {`,
	`  pm.expect(recurrence.frequency).to.eql('${frequency}');`,
	`  pm.expect(recurrence.nextScheduledDate).to.eql(${v(dateVar)});`,
	`  pm.expect(recurrence.pendingScheduledDate).to.eql(${v(dateVar)});`,
	`  pm.expect(recurrence.pendingOccurrenceId).to.be.a('number');`,
	`  pm.expect(recurrence.isActive).to.eql(true);`,
	`});`,
	`pm.collectionVariables.set('${idVar}', recurrence.recurrenceId);`,
	`pm.collectionVariables.set('${occVar}', recurrence.pendingOccurrenceId);`,
];
const recPrep = [
	'// Fechas relativas a hoy en America/Bogota (UTC-5 todo el año, sin horario de verano).',
	'const DAY = 24 * 60 * 60 * 1000;',
	'const todayUtc = Date.parse(new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10));',
	'const dateFromToday = (days) => new Date(todayUtc + days * DAY).toISOString().slice(0, 10);',
	'const offsets = { recToday: 0, recPlus1: 1, recPlus2: 2, recPlus3: 3, recPlus10: 10, recMinus1: -1, recMinus2: -2, recMinus3: -3, recMinus5: -5 };',
	'Object.entries(offsets).forEach(([key, days]) => pm.collectionVariables.set(key, dateFromToday(days)));',
].join('\n');
const recBody = (concept, amount, frequency, dateVar, catVar = 'recCatId') => ({ concept, categoryId: n(catVar), amount, frequency, startDate: `{{${dateVar}}}` });

const finRecurrences = F('Pagos recurrentes', 'Recordatorios, confirmación, deshacer, edición, detener y eliminar pagos recurrentes.', [
	F('Ventana de recordatorios y confirmación', 'Los recordatorios aparecen 2 días antes (0 en los diarios) y siguen visibles mientras estén vencidos.', [
		R('Crear mensual con inicio hoy', 'Arriendo mensual que vence hoy.', 'POST', '/api/expenses/recurrences', { pre: recPrep, body: recBody('Arriendo', -100000, 'monthly', 'recToday'), tests: createdRec('monthly', 'recToday', 'recMonthTodayId', 'recMonthTodayOcc') }),
		R('Crear mensual con inicio en 2 días', 'Internet mensual que vence en 2 días.', 'POST', '/api/expenses/recurrences', { body: recBody('Internet', -100000, 'monthly', 'recPlus2'), tests: createdRec('monthly', 'recPlus2', 'recMonthPlus2Id', 'recMonthPlus2Occ') }),
		R('Crear mensual con inicio en 3 días', 'Gimnasio mensual que vence en 3 días.', 'POST', '/api/expenses/recurrences', { body: recBody('Gimnasio', -100000, 'monthly', 'recPlus3'), tests: createdRec('monthly', 'recPlus3', 'recMonthPlus3Id', 'recMonthPlus3Occ') }),
		R('Crear mensual vencida hace 5 días', 'Energía mensual vencida.', 'POST', '/api/expenses/recurrences', { body: recBody('Energía', -100000, 'monthly', 'recMinus5'), tests: createdRec('monthly', 'recMinus5', 'recMonthMinus5Id', 'recMonthMinus5Occ') }),
		R('Crear diaria con inicio hoy', 'Parqueadero diario desde hoy.', 'POST', '/api/expenses/recurrences', { body: recBody('Parqueadero', -8000, 'daily', 'recToday'), tests: createdRec('daily', 'recToday', 'recDailyTodayId', 'recDailyTodayOcc') }),
		R('Crear diaria vencida hace 3 días', 'Almuerzo diario desde hace 3 días.', 'POST', '/api/expenses/recurrences', { body: recBody('Almuerzo', -15000, 'daily', 'recMinus3'), tests: createdRec('daily', 'recMinus3', 'recDailyLateId', 'recDailyLateOcc') }),
		R('Crear mensual con inicio en 10 días', 'Seguro mensual, fuera de la ventana.', 'POST', '/api/expenses/recurrences', { body: recBody('Seguro', -100000, 'monthly', 'recPlus10'), tests: createdRec('monthly', 'recPlus10', 'recMonthPlus10Id', 'recMonthPlus10Occ') }),
		R('Crear ingreso semanal', 'Las recurrencias también registran ingresos (monto positivo).', 'POST', '/api/expenses/recurrences', { body: { ...recBody('Mesada', 50000, 'weekly', 'recPlus10', 'catB'), notes: 'Ingreso recurrente' }, tests: [...createdRec('weekly', 'recPlus10', 'recWeeklyIncomeId', 'recWeeklyIncomeOcc'), `pm.test('Monto positivo y notas', () => { pm.expect(recurrence.amount).to.eql(50000); pm.expect(recurrence.notes).to.eql('Ingreso recurrente'); });`] }),
		R('Recordatorios solo dentro de la ventana', 'Muestra hoy, en 2 días y los vencidos; no los que faltan más de 2 días.', 'GET', '/api/expenses/recurrences/reminders', {
			tests: [
				st(200), byRec, `const reminders = pm.response.json().data;`,
				`pm.test('Muestra hoy, en 2 días, vencidos y la diaria de hoy', () => ['recMonthToday', 'recMonthPlus2', 'recMonthMinus5', 'recDailyToday', 'recDailyLate'].forEach((key) => pm.expect(byRecurrence(reminders, key + 'Id'), key).to.have.lengthOf(1)));`,
				`pm.test('No muestra los que están a más de 2 días', () => { pm.expect(byRecurrence(reminders, 'recMonthPlus3Id')).to.have.lengthOf(0); pm.expect(byRecurrence(reminders, 'recMonthPlus10Id')).to.have.lengthOf(0); pm.expect(byRecurrence(reminders, 'recWeeklyIncomeId')).to.have.lengthOf(0); });`,
				`pm.test('Marca vencido, hoy y próximo', () => {`,
				`  const [today] = byRecurrence(reminders, 'recMonthTodayId');`,
				`  const [upcoming] = byRecurrence(reminders, 'recMonthPlus2Id');`,
				`  const [overdue] = byRecurrence(reminders, 'recMonthMinus5Id');`,
				`  pm.expect([today.isDueToday, today.isOverdue, today.isUpcoming]).to.eql([true, false, false]);`,
				`  pm.expect([upcoming.isDueToday, upcoming.isOverdue, upcoming.isUpcoming]).to.eql([false, false, true]);`,
				`  pm.expect([overdue.isDueToday, overdue.isOverdue, overdue.isUpcoming]).to.eql([false, true, false]);`,
				`});`,
			],
		}),
		R('La lista de pagos recurrentes incluye todos', 'Incluye también los que están fuera de la ventana.', 'GET', '/api/expenses/recurrences', {
			tests: [st(200), byRec, `pm.test('Incluye todas las recurrencias creadas', () => { const recurrences = pm.response.json().data; ['recMonthToday', 'recMonthPlus2', 'recMonthPlus3', 'recMonthMinus5', 'recDailyToday', 'recDailyLate', 'recMonthPlus10', 'recWeeklyIncome'].forEach((key) => pm.expect(byRecurrence(recurrences, key + 'Id'), key).to.have.lengthOf(1)); });`],
		}),
		R('Confirmar el de dentro de 3 días es rechazado', 'Todavía no está disponible.', 'PATCH', '/api/expenses/recurrences/occurrences/{{recMonthPlus3Occ}}/confirm', { body: {}, tests: [st(409), `pm.test('Indica desde cuándo estará disponible', () => pm.expect(pm.response.json().message).to.eql('Este recordatorio estará disponible desde el ' + ${v('recPlus1')}));`] }),
		R('Confirmar el de dentro de 2 días es aceptado', 'Registra el movimiento.', 'PATCH', '/api/expenses/recurrences/occurrences/{{recMonthPlus2Occ}}/confirm', { body: {}, tests: [st(200), `pm.test('Registra el movimiento con la fecha programada', () => { const result = pm.response.json().data; pm.expect(result.expenseId).to.be.a('number'); pm.expect(result.scheduledDate).to.eql(${v('recPlus2')}); pm.expect(result.paidDate).to.eql(${v('recToday')}); });`] }),
		R('Confirmar el mensual de hoy', 'Programa el siguiente para el próximo mes.', 'PATCH', '/api/expenses/recurrences/occurrences/{{recMonthTodayOcc}}/confirm', { body: {}, tests: [st(200), `pm.test('Programa el siguiente para el próximo mes', () => { const result = pm.response.json().data; pm.expect(result.nextScheduledDate > ${v('recPlus10')}).to.eql(true); pm.collectionVariables.set('recMonthTodayNext', result.nextScheduledDate); });`] }),
		R('Confirmar dos veces el mismo es rechazado', 'Ya fue atendido.', 'PATCH', '/api/expenses/recurrences/occurrences/{{recMonthTodayOcc}}/confirm', { body: {}, tests: err(409, 'Este recordatorio ya fue atendido') }),
		R('Confirmar la diaria de hoy con fecha de pago de ayer', 'paidDate puede ser un día pasado.', 'PATCH', '/api/expenses/recurrences/occurrences/{{recDailyTodayOcc}}/confirm', { body: { paidDate: '{{recMinus1}}' }, tests: [st(200), `pm.test('Programa la siguiente para mañana y guarda la fecha de pago', () => { const r = pm.response.json().data; pm.expect(r.nextScheduledDate).to.eql(${v('recPlus1')}); pm.expect(r.paidDate).to.eql(${v('recMinus1')}); pm.collectionVariables.set('recDailyTodayExpenseId', r.expenseId); });`] }),
		R('El movimiento creado usa la fecha de pago', 'El gasto registrado lleva la fecha de pago y el valor de la recurrencia.', 'GET', '/api/expenses/{{recDailyTodayExpenseId}}', { tests: [st(200), `pm.test('Fecha, monto y recurrencia', () => { const e = pm.response.json().data; pm.expect(e.expenseDate).to.eql(${v('recMinus1')}); pm.expect(Number(e.amount)).to.eql(-8000); pm.expect(e.concept).to.eql('Parqueadero'); pm.expect(e.recurrenceId).to.eql(${num('recDailyTodayId')}); });`] }),
		R('La lista expone los siguientes pendientes', 'El mensual pasó al próximo mes y la diaria a mañana.', 'GET', '/api/expenses/recurrences', {
			tests: [
				st(200), byRec, `const recurrences = pm.response.json().data;`,
				`pm.test('El mensual de hoy pasó al próximo mes', () => { const [r] = byRecurrence(recurrences, 'recMonthTodayId'); pm.expect(r.nextScheduledDate).to.eql(v('recMonthTodayNext')); pm.expect(r.pendingScheduledDate).to.eql(v('recMonthTodayNext')); pm.expect(r.pendingOccurrenceId).to.not.eql(Number(v('recMonthTodayOcc'))); pm.collectionVariables.set('recMonthTodayNextOcc', r.pendingOccurrenceId); });`,
				`pm.test('La diaria de hoy pasó a mañana', () => { const [r] = byRecurrence(recurrences, 'recDailyTodayId'); pm.expect(r.pendingScheduledDate).to.eql(v('recPlus1')); pm.collectionVariables.set('recDailyTodayNextOcc', r.pendingOccurrenceId); });`,
			],
		}),
		R('Los confirmados desaparecen y el siguiente no aparece', 'Ningún recordatorio del mensual de hoy, del de 2 días ni de la diaria de hoy.', 'GET', '/api/expenses/recurrences/reminders', {
			tests: [st(200), byRec, `const reminders = pm.response.json().data;`, `pm.test('No aparecen', () => { pm.expect(byRecurrence(reminders, 'recMonthTodayId')).to.have.lengthOf(0); pm.expect(byRecurrence(reminders, 'recMonthPlus2Id')).to.have.lengthOf(0); pm.expect(byRecurrence(reminders, 'recDailyTodayId')).to.have.lengthOf(0); });`],
		}),
		R('Confirmar el del próximo mes es rechazado', 'Todavía no está disponible.', 'PATCH', '/api/expenses/recurrences/occurrences/{{recMonthTodayNextOcc}}/confirm', { body: {}, tests: [st(409), `pm.test('Indica desde cuándo estará disponible', () => pm.expect(pm.response.json().message).to.match(/^Este recordatorio estará disponible desde el \\d{4}-\\d{2}-\\d{2}$/));`] }),
		R('Confirmar la diaria de mañana es rechazado', 'La diaria solo se confirma el mismo día.', 'PATCH', '/api/expenses/recurrences/occurrences/{{recDailyTodayNextOcc}}/confirm', { body: {}, tests: [st(409), `pm.test('Indica desde cuándo estará disponible', () => pm.expect(pm.response.json().message).to.eql('Este recordatorio estará disponible desde el ' + ${v('recPlus1')}));`] }),
		R('Confirmar la diaria vencida', 'La siguiente también está vencida.', 'PATCH', '/api/expenses/recurrences/occurrences/{{recDailyLateOcc}}/confirm', { body: {}, tests: [st(200), `pm.test('La siguiente también está vencida', () => pm.expect(pm.response.json().data.nextScheduledDate).to.eql(${v('recMinus2')}));`] }),
		R('Aparece el siguiente día vencido', 'Muestra la diaria vencida de hace 2 días.', 'GET', '/api/expenses/recurrences/reminders', { tests: [st(200), byRec, `pm.test('Muestra la diaria vencida de hace 2 días', () => { const matches = byRecurrence(pm.response.json().data, 'recDailyLateId'); pm.expect(matches).to.have.lengthOf(1); pm.expect(matches[0].scheduledDate).to.eql(v('recMinus2')); pm.expect(matches[0].isOverdue).to.eql(true); });`] }),
	]),
	F('Detener y eliminar', 'Detener futuras (scope=future) y eliminar toda la recurrencia (scope=all).', [
		R('Otro usuario no puede confirmar', 'Responde 404.', 'PATCH', '/api/expenses/recurrences/occurrences/{{recMonthPlus3Occ}}/confirm', { auth: 'other', body: {}, tests: err(404, 'Recordatorio financiero no encontrado') }),
		R('Otro usuario no puede cancelar', 'Responde 404.', 'DELETE', '/api/expenses/recurrences/{{recMonthPlus3Id}}?scope=all', { auth: 'other', tests: err(404, 'Recurrencia financiera no encontrada') }),
		R('La lista del otro usuario no trae mis recurrencias', 'Cada usuario ve solo sus pagos recurrentes.', 'GET', '/api/expenses/recurrences', { auth: 'other', tests: [st(200), `pm.test('Sin recurrencias', () => pm.expect(pm.response.json().data).to.have.lengthOf(0));`] }),
		R('Detener futuras de la mensual de 10 días', 'Sin pendientes vencidos, sale de la lista.', 'DELETE', '/api/expenses/recurrences/{{recMonthPlus10Id}}?scope=future', { tests: [st(200), `pm.test('Alcance future', () => pm.expect(pm.response.json().data.scope).to.eql('future'));`] }),
		R('Detener futuras de la mensual vencida', 'Conserva su pendiente vencido.', 'DELETE', '/api/expenses/recurrences/{{recMonthMinus5Id}}?scope=future', { tests: [st(200)] }),
		R('La lista refleja las detenidas', 'La de 10 días sale; la vencida sigue detenida con su pendiente.', 'GET', '/api/expenses/recurrences', {
			tests: [st(200), byRec, `const recurrences = pm.response.json().data;`, `pm.test('La de 10 días sale de la lista (sin pendientes)', () => pm.expect(byRecurrence(recurrences, 'recMonthPlus10Id')).to.have.lengthOf(0));`, `pm.test('La vencida sigue en la lista, detenida y con su pendiente', () => { const [r] = byRecurrence(recurrences, 'recMonthMinus5Id'); pm.expect(r.isActive).to.eql(false); pm.expect(r.isCanceled).to.eql(true); pm.expect(r.pendingScheduledDate).to.eql(v('recMinus5')); });`],
		}),
		R('Eliminar toda la recurrencia vencida', 'scope=all cancela también el pendiente.', 'DELETE', '/api/expenses/recurrences/{{recMonthMinus5Id}}?scope=all', { tests: [st(200), `pm.test('Alcance all', () => pm.expect(pm.response.json().data.scope).to.eql('all'));`] }),
		R('La eliminada desaparece de lista y recordatorios', 'No queda el recordatorio vencido ni la recurrencia.', 'GET', '/api/expenses/recurrences/reminders', {
			tests: [st(200), byRec, `pm.test('No queda el recordatorio vencido', () => pm.expect(byRecurrence(pm.response.json().data, 'recMonthMinus5Id')).to.have.lengthOf(0));`, `pm.test('Tampoco aparece en la lista de pagos recurrentes', (done) => { pm.sendRequest({ url: v('baseUrl') + '/api/expenses/recurrences', method: 'GET', header: { Authorization: 'Bearer ' + v('token') } }, (error, response) => { if (error) return done(error); pm.expect(byRecurrence(response.json().data, 'recMonthMinus5Id')).to.have.lengthOf(0); done(); }); });`],
		}),
		R('Eliminar otra vez la misma recurrencia', 'Responde 404.', 'DELETE', '/api/expenses/recurrences/{{recMonthMinus5Id}}?scope=all', { tests: err(404, 'Recurrencia financiera no encontrada') }),
	]),
	F('Editar y deshacer', 'Solo se deshace la confirmación más reciente; editar cambia los próximos movimientos, no los registrados.', [
		R('Preparar fechas', 'Fechas relativas para esta carpeta.', 'GET', '/api/categories?module=finance', {
			pre: ['const DAY = 24 * 60 * 60 * 1000;', 'const todayUtc = Date.parse(new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10));', 'const dateFromToday = (days) => new Date(todayUtc + days * DAY).toISOString().slice(0, 10);', "Object.entries({ editMinus3: -3, editMinus2: -2, editMinus1: -1 }).forEach(([key, days]) => pm.collectionVariables.set(key, dateFromToday(days)));"].join('\n'),
			tests: [st(200), `pm.test('Las categorías usadas siguen activas', () => { const ids = pm.response.json().data.map((c) => c.id); [${num('transportCatId')}, ${num('recCatId')}, ${num('nonRecCatId')}].forEach((id) => pm.expect(ids).to.include(id)); });`],
		}),
		R('Crear diaria vencida hace 3 días', 'Bus diario desde hace 3 días, en Transporte.', 'POST', '/api/expenses/recurrences', { body: { concept: 'Bus', categoryId: n('transportCatId'), amount: -20000, frequency: 'daily', startDate: '{{editMinus3}}' }, tests: [st(201), `const r = pm.response.json().data;`, `pm.collectionVariables.set('editRecId', r.recurrenceId);`, `pm.collectionVariables.set('editOccA', r.pendingOccurrenceId);`] }),
		R('Confirmar el día A (hace 3 días)', 'Programa el siguiente día.', 'PATCH', '/api/expenses/recurrences/occurrences/{{editOccA}}/confirm', { body: {}, tests: [st(200), `const r = pm.response.json().data;`, `pm.test('Programa el siguiente día', () => pm.expect(r.nextScheduledDate).to.eql(${v('editMinus2')}));`, `pm.collectionVariables.set('editExpenseA', r.expenseId);`] }),
		R('Leer el pendiente B (hace 2 días)', 'El pendiente es el de hace 2 días.', 'GET', '/api/expenses/recurrences', { tests: [st(200), `const r = pm.response.json().data.find((item) => item.recurrenceId === ${num('editRecId')});`, `pm.test('El pendiente es el de hace 2 días', () => { pm.expect(r.pendingScheduledDate).to.eql(${v('editMinus2')}); pm.expect(r.nextScheduledDate).to.eql(${v('editMinus2')}); });`, `pm.collectionVariables.set('editOccB', r.pendingOccurrenceId);`] }),
		R('Confirmar el día B (hace 2 días)', 'Programa el siguiente día.', 'PATCH', '/api/expenses/recurrences/occurrences/{{editOccB}}/confirm', { body: {}, tests: [st(200), `const r = pm.response.json().data;`, `pm.test('Programa el siguiente día', () => pm.expect(r.nextScheduledDate).to.eql(${v('editMinus1')}));`, `pm.collectionVariables.set('editExpenseB', r.expenseId);`] }),
		R('Deshacer A, que no es la más reciente, es rechazado', 'Primero hay que deshacer B.', 'PATCH', '/api/expenses/recurrences/occurrences/{{editOccA}}/undo', { tests: [st(409), `pm.test('Mensaje esperado', () => pm.expect(pm.response.json().message).to.eql('Primero deshaz la confirmación del ' + ${v('editMinus2')}));`] }),
		R('Borrar el movimiento de A, que no es el más reciente, es rechazado', 'Borrar equivale a deshacer.', 'DELETE', '/api/expenses/{{editExpenseA}}', { tests: [st(409), `pm.test('Mensaje esperado', () => pm.expect(pm.response.json().message).to.eql('Primero deshaz la confirmación del ' + ${v('editMinus2')}));`] }),
		R('Editar el movimiento de A sigue permitido', 'Se puede cambiar el valor de un movimiento registrado.', 'PUT', '/api/expenses/{{editExpenseA}}', { body: { amount: -21000, notes: 'Pagué con sobrecargo' }, tests: [st(200), `pm.test('Guarda el nuevo valor solo en ese movimiento', () => pm.expect(Number(pm.response.json().data.amount)).to.eql(-21000));`] }),
		R('Deshacer B (la más reciente)', 'Devuelve la ocurrencia y el movimiento revertidos.', 'PATCH', '/api/expenses/recurrences/occurrences/{{editOccB}}/undo', { tests: [st(200), `pm.test('Devuelve la ocurrencia y el movimiento revertidos', () => { const r = pm.response.json().data; pm.expect(r.occurrenceId).to.eql(${num('editOccB')}); pm.expect(r.scheduledDate).to.eql(${v('editMinus2')}); pm.expect(r.expenseId).to.eql(${num('editExpenseB')}); });`] }),
		R('El recordatorio B vuelve a estar pendiente', 'Solo queda el recordatorio de hace 2 días, vencido.', 'GET', '/api/expenses/recurrences/reminders', { tests: [st(200), `pm.test('Solo queda el recordatorio de hace 2 días, vencido', () => { const list = pm.response.json().data.filter((item) => item.recurrenceId === ${num('editRecId')}); pm.expect(list).to.have.lengthOf(1); pm.expect(list[0].occurrenceId).to.eql(${num('editOccB')}); pm.expect(list[0].scheduledDate).to.eql(${v('editMinus2')}); pm.expect(list[0].isOverdue).to.eql(true); });`] }),
		R('El movimiento de B quedó borrado', 'Responde 404.', 'GET', '/api/expenses/{{editExpenseB}}', { tests: err(404, 'Gasto no encontrado') }),
		R('Deshacer B otra vez es rechazado', 'Ya no está confirmado.', 'PATCH', '/api/expenses/recurrences/occurrences/{{editOccB}}/undo', { tests: err(409, 'Este recordatorio no está confirmado') }),
		R('Volver a confirmar B', 'Programa el siguiente día.', 'PATCH', '/api/expenses/recurrences/occurrences/{{editOccB}}/confirm', { body: {}, tests: [st(200), `const r = pm.response.json().data;`, `pm.test('Programa el siguiente día', () => pm.expect(r.nextScheduledDate).to.eql(${v('editMinus1')}));`, `pm.collectionVariables.set('editExpenseB2', r.expenseId);`] }),
		R('Borrar el movimiento de B equivale a deshacer', 'Borra el movimiento más reciente.', 'DELETE', '/api/expenses/{{editExpenseB2}}', { tests: [st(200)] }),
		R('B vuelve a quedar pendiente tras el borrado', 'El pendiente es el de hace 2 días.', 'GET', '/api/expenses/recurrences', { tests: [st(200), `const r = pm.response.json().data.find((item) => item.recurrenceId === ${num('editRecId')});`, `pm.test('El pendiente es el de hace 2 días', () => pm.expect(r.pendingScheduledDate).to.eql(${v('editMinus2')}));`, `pm.collectionVariables.set('editOccB', r.pendingOccurrenceId);`] }),
		R('Borrar el movimiento de A (ahora el más reciente)', 'Ahora sí se puede.', 'DELETE', '/api/expenses/{{editExpenseA}}', { tests: [st(200)] }),
		R('A vuelve a quedar pendiente', 'El pendiente es el de hace 3 días.', 'GET', '/api/expenses/recurrences', { tests: [st(200), `const r = pm.response.json().data.find((item) => item.recurrenceId === ${num('editRecId')});`, `pm.test('El pendiente es el de hace 3 días', () => pm.expect(r.pendingScheduledDate).to.eql(${v('editMinus3')}));`, `pm.collectionVariables.set('editOccA', r.pendingOccurrenceId);`] }),
		R('Confirmar A antes de editar la recurrencia', 'Programa el siguiente día.', 'PATCH', '/api/expenses/recurrences/occurrences/{{editOccA}}/confirm', { body: {}, tests: [st(200), `const r = pm.response.json().data;`, `pm.test('Programa el siguiente día', () => pm.expect(r.nextScheduledDate).to.eql(${v('editMinus2')}));`, `pm.collectionVariables.set('editExpenseA2', r.expenseId);`] }),
		R('Leer el pendiente B tras confirmar A', 'El pendiente es el de hace 2 días.', 'GET', '/api/expenses/recurrences', { tests: [st(200), `const r = pm.response.json().data.find((item) => item.recurrenceId === ${num('editRecId')});`, `pm.test('El pendiente es el de hace 2 días', () => pm.expect(r.pendingScheduledDate).to.eql(${v('editMinus2')}));`, `pm.collectionVariables.set('editOccB', r.pendingOccurrenceId);`] }),
		R('Editar valor, concepto y categoría de la recurrencia', 'Aplica a los próximos movimientos.', 'PATCH', '/api/expenses/recurrences/{{editRecId}}', { body: { concept: 'Bus ajustado', amount: -25000, categoryId: n('recCatId') }, tests: [st(200), `pm.test('Devuelve la recurrencia con los nuevos valores', () => { const r = pm.response.json().data; pm.expect(r.concept).to.eql('Bus ajustado'); pm.expect(r.amount).to.eql(-25000); pm.expect(r.categoryId).to.eql(${num('recCatId')}); pm.expect(r.frequency).to.eql('daily'); pm.expect(r.pendingOccurrenceId).to.eql(${num('editOccB')}); });`] }),
		R('Confirmar B con los valores nuevos', 'Programa el siguiente día.', 'PATCH', '/api/expenses/recurrences/occurrences/{{editOccB}}/confirm', { body: {}, tests: [st(200), `const r = pm.response.json().data;`, `pm.test('Programa el siguiente día', () => pm.expect(r.nextScheduledDate).to.eql(${v('editMinus1')}));`, `pm.collectionVariables.set('editExpenseB3', r.expenseId);`] }),
		R('El movimiento ya registrado (A) conserva sus valores', 'Editar la recurrencia no cambia lo registrado.', 'GET', '/api/expenses/{{editExpenseA2}}', { tests: [st(200), `pm.test('Sigue con el valor, concepto y categoría originales', () => { const e = pm.response.json().data; pm.expect(Number(e.amount)).to.eql(-20000); pm.expect(e.concept).to.eql('Bus'); pm.expect(e.categoryId).to.eql(${num('transportCatId')}); });`] }),
		R('El movimiento nuevo (B) usa los valores editados', 'Usa el valor, concepto y categoría nuevos.', 'GET', '/api/expenses/{{editExpenseB3}}', { tests: [st(200), `pm.test('Usa el valor, concepto y categoría nuevos', () => { const e = pm.response.json().data; pm.expect(Number(e.amount)).to.eql(-25000); pm.expect(e.concept).to.eql('Bus ajustado'); pm.expect(e.categoryId).to.eql(${num('recCatId')}); });`] }),
		R('Editar la frecuencia es rechazado', 'La frecuencia y la fecha no se editan.', 'PATCH', '/api/expenses/recurrences/{{editRecId}}', { body: { frequency: 'weekly' }, tests: err(400, 'La frecuencia y la fecha de una recurrencia no se pueden editar') }),
		R('Editar la fecha de inicio es rechazado', 'La frecuencia y la fecha no se editan.', 'PATCH', '/api/expenses/recurrences/{{editRecId}}', { body: { startDate: '{{editMinus1}}' }, tests: err(400, 'La frecuencia y la fecha de una recurrencia no se pueden editar') }),
		R('Editar sin campos es rechazado', 'Hay que enviar al menos un campo.', 'PATCH', '/api/expenses/recurrences/{{editRecId}}', { body: {}, tests: err(400, 'Envía al menos un campo para actualizar: concept, categoryId, amount o notes') }),
		R('Editar con una categoría no recurrente es rechazado', 'La categoría debe permitir recurrencias.', 'PATCH', '/api/expenses/recurrences/{{editRecId}}', { body: { categoryId: n('nonRecCatId') }, tests: err(400, 'La categoría seleccionada no permite recurrencias') }),
		R('Otro usuario no puede editar la recurrencia', 'Responde 404.', 'PATCH', '/api/expenses/recurrences/{{editRecId}}', { auth: 'other', body: { amount: -1 }, tests: err(404, 'Recurrencia financiera no encontrada') }),
		R('Otro usuario no puede deshacer', 'Responde 404.', 'PATCH', '/api/expenses/recurrences/occurrences/{{editOccB}}/undo', { auth: 'other', tests: err(404, 'Recordatorio financiero no encontrado') }),
		R('Detener futuras de la diaria', 'Queda detenida con su pendiente vencido.', 'DELETE', '/api/expenses/recurrences/{{editRecId}}?scope=future', { tests: [st(200)] }),
		R('Una recurrencia detenida con pendiente vencido se puede editar', 'Sigue detenida y guarda la nota.', 'PATCH', '/api/expenses/recurrences/{{editRecId}}', { body: { notes: 'Ruta nueva' }, tests: [st(200), `pm.test('Sigue detenida y guarda la nota', () => { const r = pm.response.json().data; pm.expect(r.isActive).to.eql(false); pm.expect(r.notes).to.eql('Ruta nueva'); pm.expect(r.pendingScheduledDate).to.eql(${v('editMinus1')}); });`] }),
		R('Eliminar toda la recurrencia', 'scope=all.', 'DELETE', '/api/expenses/recurrences/{{editRecId}}?scope=all', { tests: [st(200)] }),
		R('Una recurrencia eliminada no se puede editar', 'Responde 404.', 'PATCH', '/api/expenses/recurrences/{{editRecId}}', { body: { notes: 'Otra' }, tests: err(404, 'Recurrencia financiera no encontrada') }),
		R('El movimiento de una recurrencia eliminada se borra como cualquier otro', 'Borrado normal.', 'DELETE', '/api/expenses/{{editExpenseB3}}', { tests: [st(200)] }),
	]),
	F('Validaciones', 'Datos inválidos al crear, confirmar, editar y cancelar.', [
		R('Sin concepto', 'El concepto es obligatorio.', 'POST', '/api/expenses/recurrences', { body: { categoryId: n('recCatId'), amount: -1000, frequency: 'monthly', startDate: '{{recToday}}' }, tests: err(400, 'El concepto es obligatorio y no puede superar los 100 caracteres') }),
		R('categoryId cero', 'categoryId debe ser positivo.', 'POST', '/api/expenses/recurrences', { body: { concept: 'X', categoryId: 0, amount: -1000, frequency: 'monthly', startDate: '{{recToday}}' }, tests: err(400, 'categoryId debe ser un entero positivo') }),
		R('Monto cero', 'El monto debe ser distinto de cero.', 'POST', '/api/expenses/recurrences', { body: { concept: 'X', categoryId: n('recCatId'), amount: 0, frequency: 'monthly', startDate: '{{recToday}}' }, tests: err(400, 'El monto debe ser un número diferente de cero') }),
		R('Monto con tres decimales', 'Máximo dos decimales.', 'POST', '/api/expenses/recurrences', { body: { concept: 'X', categoryId: n('recCatId'), amount: -1.234, frequency: 'monthly', startDate: '{{recToday}}' }, tests: err(400, 'El monto debe tener máximo dos decimales') }),
		R('Monto mayor al máximo', 'El tope es 99.999.999,99.', 'POST', '/api/expenses/recurrences', { body: { concept: 'X', categoryId: n('recCatId'), amount: 100000000, frequency: 'monthly', startDate: '{{recToday}}' }, tests: err(400, 'El monto no puede superar 99.999.999,99') }),
		R('Frecuencia desconocida', 'Solo daily, weekly, monthly o yearly.', 'POST', '/api/expenses/recurrences', { body: { concept: 'X', categoryId: n('recCatId'), amount: -1000, frequency: 'biweekly', startDate: '{{recToday}}' }, tests: err(400, 'La frecuencia debe ser daily, weekly, monthly o yearly') }),
		R('Fecha inicial inválida', 'La fecha debe existir.', 'POST', '/api/expenses/recurrences', { body: { concept: 'X', categoryId: n('recCatId'), amount: -1000, frequency: 'monthly', startDate: '2026-02-30' }, tests: err(400, 'La fecha inicial debe tener formato YYYY-MM-DD y ser válida') }),
		R('Notas que no son texto', 'Las notas deben ser texto.', 'POST', '/api/expenses/recurrences', { body: { concept: 'X', categoryId: n('recCatId'), amount: -1000, frequency: 'monthly', startDate: '{{recToday}}', notes: 5 }, tests: err(400, 'Las notas deben ser un texto de hasta 2000 caracteres') }),
		R('Categoría que no permite recurrencias', 'Gastos Hormiga no es repetible.', 'POST', '/api/expenses/recurrences', { body: { concept: 'X', categoryId: n('nonRecCatId'), amount: -1000, frequency: 'monthly', startDate: '{{recToday}}' }, tests: err(400, 'La categoría seleccionada no permite recurrencias') }),
		R('Categoría de otro módulo', 'Una categoría de tareas no sirve.', 'POST', '/api/expenses/recurrences', { body: { concept: 'X', categoryId: n('taskCategoryId'), amount: -1000, frequency: 'monthly', startDate: '{{recToday}}' }, tests: err(404, 'Categoría financiera activa no encontrada') }),
		R('Confirmar con fecha de pago futura', 'paidDate no puede ser futura.', 'PATCH', '/api/expenses/recurrences/occurrences/{{recMonthPlus3Occ}}/confirm', { body: { paidDate: '{{recPlus1}}' }, tests: err(400, 'paidDate no puede ser una fecha futura') }),
		R('Confirmar con fecha de pago inválida', 'paidDate debe ser válida.', 'PATCH', '/api/expenses/recurrences/occurrences/{{recMonthPlus3Occ}}/confirm', { body: { paidDate: '2026-02-30' }, tests: err(400, 'paidDate debe tener formato YYYY-MM-DD y ser válida') }),
		R('Confirmar con id no numérico', 'Responde 400.', 'PATCH', '/api/expenses/recurrences/occurrences/abc/confirm', { body: {}, tests: err(400, 'El identificador del recordatorio no es válido') }),
		R('Confirmar un recordatorio inexistente', 'Responde 404.', 'PATCH', `/api/expenses/recurrences/occurrences/${unknownId}/confirm`, { body: {}, tests: err(404, 'Recordatorio financiero no encontrado') }),
		R('Deshacer un recordatorio inexistente', 'Responde 404.', 'PATCH', `/api/expenses/recurrences/occurrences/${unknownId}/undo`, { tests: err(404, 'Recordatorio financiero no encontrado') }),
		R('Deshacer uno que no está confirmado', 'Responde 409.', 'PATCH', '/api/expenses/recurrences/occurrences/{{recMonthPlus3Occ}}/undo', { tests: err(409, 'Este recordatorio no está confirmado') }),
		R('Editar una recurrencia inexistente', 'Responde 404.', 'PATCH', `/api/expenses/recurrences/${unknownId}`, { body: { notes: 'x' }, tests: err(404, 'Recurrencia financiera no encontrada') }),
		R('Editar con id no numérico', 'Responde 400.', 'PATCH', '/api/expenses/recurrences/abc', { body: { notes: 'x' }, tests: err(400, 'El identificador no es válido') }),
		R('Cancelar sin alcance', 'scope es obligatorio.', 'DELETE', '/api/expenses/recurrences/{{recMonthPlus3Id}}', { tests: err(400, 'scope debe ser future o all') }),
		R('Cancelar con alcance desconocido', 'scope debe ser future o all.', 'DELETE', '/api/expenses/recurrences/{{recMonthPlus3Id}}?scope=todo', { tests: err(400, 'scope debe ser future o all') }),
		R('Cancelar una recurrencia inexistente', 'Responde 404.', 'DELETE', `/api/expenses/recurrences/${unknownId}?scope=all`, { tests: err(404, 'Recurrencia financiera no encontrada') }),
	]),
]);

const finSuggestion = F('Sugerencia de categoría (ML)', 'El modelo sugiere una categoría por defecto a partir del concepto, sin crear movimientos.', [
	R('Contar movimientos antes de sugerir', 'Guarda cuántos movimientos hay.', 'GET', '/api/expenses', { tests: [st(200), `pm.test('Guarda cuántos movimientos hay', () => { const list = pm.response.json().data; pm.expect(list).to.be.an('array'); pm.collectionVariables.set('expenseCount', list.length); });`] }),
	R('Sugerir la categoría de un concepto conocido', 'Sugiere Transporte para "gasolina para la moto".', 'POST', '/api/expenses/suggest-category', { body: { concept: 'gasolina para la moto' }, tests: [st(200), `pm.test('Sugiere la categoría Transporte del usuario', () => { const s = pm.response.json().data.suggestion; pm.expect(s).to.be.an('object'); pm.expect(s.name).to.eql('Transporte'); pm.expect(s.categoryId).to.eql(${num('transportCatId')}); pm.expect(s.confidence).to.be.within(0.5, 1); });`] }),
	R('Concepto sin sugerencia', 'Un concepto sin sentido no recibe sugerencia.', 'POST', '/api/expenses/suggest-category', { body: { concept: 'asdfgh' }, tests: [st(200), `pm.test('No sugiere ninguna categoría', () => pm.expect(pm.response.json().data.suggestion).to.eql(null));`] }),
	R('Sugerir con concepto vacío', 'El concepto es obligatorio.', 'POST', '/api/expenses/suggest-category', { body: { concept: ' ' }, tests: err(400, 'El concepto es obligatorio') }),
	R('Sugerir con concepto de 101 caracteres', 'El concepto admite hasta 100 caracteres.', 'POST', '/api/expenses/suggest-category', { pre: "pm.variables.set('longText', 's'.repeat(101));", body: { concept: '{{longText}}' }, tests: err(400, 'El concepto no puede superar los 100 caracteres') }),
	R('Sugerir sin token', 'Responde 401.', 'POST', '/api/expenses/suggest-category', { auth: 'none', body: { concept: 'gasolina para la moto' }, tests: err(401, 'Token de autenticación requerido') }),
	R('Desactivar la categoría Transporte', 'Prepara la prueba siguiente.', 'DELETE', '/api/categories/{{transportCatId}}', { tests: err(200, 'Categoría desactivada correctamente') }),
	R('Sugerir con la categoría desactivada por el usuario', 'No sugiere una categoría desactivada.', 'POST', '/api/expenses/suggest-category', { body: { concept: 'gasolina para la moto' }, tests: [st(200), `pm.test('No sugiere una categoría desactivada', () => pm.expect(pm.response.json().data.suggestion).to.eql(null));`] }),
	R('Pedir sugerencias no crea movimientos', 'La cantidad de movimientos no cambió.', 'GET', '/api/expenses', { tests: [st(200), `pm.test('La cantidad de movimientos no cambió', () => pm.expect(pm.response.json().data.length).to.eql(${num('expenseCount')}));`] }),
]);

const finance = F('5. Finanzas', 'Categorías, movimientos (gastos e ingresos), resumen del mes, pagos recurrentes y sugerencia de categoría con ML.', [finCategories, finMovements, finRecurrences, finSuggestion]);

// ================================================================ 6. Dashboard
const dashboard = F('6. Dashboard / resumen', 'Resumen de la pantalla de inicio.', [
	R('Dashboard', 'Trae el usuario, "Tu ritmo de hoy" y los próximos elementos.', 'GET', '/api/dashboard', {
		tests: [
			st(200),
			`const d = pm.response.json().data;`,
			`pm.test('Es el usuario autenticado', () => { pm.expect(d.user.id).to.eql(${num('userId')}); pm.expect(d.user.name).to.eql('Usuario de prueba Postman'); });`,
			`pm.test('todayRitmo completo', () => { pm.expect(d.todayRitmo).to.include.all.keys('completed', 'total', 'pending', 'percentage', 'tasks', 'habits'); pm.expect(d.todayRitmo.tasks).to.have.all.keys('completed', 'total'); pm.expect(d.todayRitmo.percentage).to.be.within(0, 100); });`,
			`pm.test('upcoming es una lista con tipo y fecha', () => { pm.expect(d.upcoming).to.be.an('array'); d.upcoming.forEach((item) => pm.expect(['task', 'event', 'expense', 'habit']).to.include(item.type)); });`,
		],
	}),
	R('Dashboard sin token', 'Responde 401.', 'GET', '/api/dashboard', { auth: 'none', tests: err(401, 'Token de autenticación requerido') }),
	R('Dashboard del segundo usuario', 'Cada usuario ve su propio resumen.', 'GET', '/api/dashboard', { auth: 'other', tests: [st(200), `pm.test('Es el segundo usuario', () => pm.expect(pm.response.json().data.user.id).to.eql(${num('otherUserId')}));`] }),
]);

// ================================================================ 7. Usuarios
const users = F('7. Usuarios', 'Perfil propio: consultar y actualizar sin cambiar el rol. Las rutas de soporte (rol 2) se prueban en Casos de error, porque la API no permite crear usuarios de soporte.', [
	R('Consultar mi usuario', 'Un usuario puede consultar su propio perfil.', 'GET', '/api/users/{{userId}}', { tests: [st(200), `pm.test('Es el usuario de prueba', () => { const u = pm.response.json(); pm.expect(u.id).to.eql(${num('userId')}); pm.expect(u.email).to.eql(${v('testEmail')}); pm.expect(u.roleId).to.eql(1); pm.expect(u).to.not.have.any.keys('password', 'password_hash'); });`] }),
	R('Actualizar mi nombre', 'Cambia el nombre manteniendo correo y rol.', 'PUT', '/api/users/{{userId}}', { body: { nombre: '  Usuario de prueba editado  ', correo: '{{testEmail}}', idRol: 1 }, tests: [st(200), `pm.test('Nombre actualizado y rol sin cambios', () => { const u = pm.response.json(); pm.expect(u.name).to.eql('Usuario de prueba editado'); pm.expect(u.roleId).to.eql(1); });`] }),
	R('Actualizar sin nombre', 'El nombre es obligatorio.', 'PUT', '/api/users/{{userId}}', { body: { correo: '{{testEmail}}', idRol: 1 }, tests: err(400, 'El nombre es obligatorio') }),
	R('Actualizar con correo inválido', 'El correo debe tener formato válido.', 'PUT', '/api/users/{{userId}}', { body: { nombre: 'X', correo: 'sin-arroba', idRol: 1 }, tests: err(400, 'El correo es obligatorio y debe tener formato válido') }),
	R('Actualizar sin rol', 'El rol es obligatorio.', 'PUT', '/api/users/{{userId}}', { body: { nombre: 'X', correo: '{{testEmail}}' }, tests: err(400, 'El rol es obligatorio y debe ser un entero positivo') }),
	R('Usar el correo de otro usuario', 'El correo no puede estar en uso.', 'PUT', '/api/users/{{userId}}', { body: { nombre: 'X', correo: '{{otherEmail}}', idRol: 1 }, tests: err(409, 'El correo ya está en uso por otro usuario') }),
	R('El login sigue funcionando tras editar', 'Editar el perfil no invalida la contraseña.', 'POST', '/api/auth/login', { auth: 'none', body: { correo: '{{testEmail}}', 'contraseña': '{{testPassword}}' }, tests: [st(200), `pm.test('Devuelve un token', () => pm.expect(pm.response.json().token).to.be.a('string'));`] }),
	R('Usuario inexistente', 'Un usuario normal no puede consultar otro id (403 antes de buscarlo).', 'GET', `/api/users/${unknownId}`, { tests: err(403, 'Acceso prohibido') }),
]);

// ================================================================ 8. Casos de error
const securityRoutes = [
	['Tareas', 'GET', '/api/tasks'], ['Eventos', 'GET', '/api/events'], ['Hábitos', 'GET', '/api/habits'], ['Rachas de hábitos', 'GET', '/api/habits/stats'],
	['Movimientos', 'GET', '/api/expenses'], ['Resumen del mes', 'GET', '/api/expenses/summary'], ['Pagos recurrentes', 'GET', '/api/expenses/recurrences'],
	['Recordatorios de pago', 'GET', '/api/expenses/recurrences/reminders'], ['Categorías', 'GET', '/api/categories?module=finance'], ['Mi usuario', 'GET', '/api/users/{{userId}}'],
];
const errors = F('8. Casos de error', 'Seguridad transversal: sin token, token inválido, esquema distinto de Bearer, JSON mal formado, rutas inexistentes y rutas de administración con rol normal.', [
	F('Sin token (401)', 'Todas las rutas privadas exigen token.', [
		...securityRoutes.map(([label, method, path]) => R(`${label} sin token`, `${method} ${path} sin Authorization responde 401.`, method, path, { auth: 'none', tests: err(401, 'Token de autenticación requerido') })),
		R('Crear tarea sin token', 'Las escrituras también exigen token.', 'POST', '/api/tasks', { auth: 'none', body: { title: 'x', description: 'x', date: '{{today}}' }, tests: err(401, 'Token de autenticación requerido') }),
		R('Crear gasto sin token', 'Las escrituras también exigen token.', 'POST', '/api/expenses', { auth: 'none', body: { concept: 'x', categoryId: n('catA'), amount: -1 }, tests: err(401, 'Token de autenticación requerido') }),
	]),
	F('Token inválido o mal enviado (401)', 'Tokens falsos y cabeceras mal formadas.', [
		R('Token inválido', 'Un token falso responde 401.', 'GET', '/api/tasks', { auth: 'invalid', tests: err(401, 'Token inválido o expirado') }),
		R('Token inválido en finanzas', 'Un token falso responde 401.', 'GET', '/api/expenses', { auth: 'none', headers: [{ key: 'Authorization', value: 'Bearer token-falso' }], tests: err(401, 'Token inválido o expirado') }),
		R('Esquema distinto de Bearer', 'Basic no se acepta.', 'GET', '/api/expenses', { auth: 'none', headers: [{ key: 'Authorization', value: 'Basic {{token}}' }], tests: err(401, 'Token de autenticación requerido') }),
		R('Bearer sin token', 'La cabecera debe traer el token.', 'GET', '/api/events', { auth: 'none', headers: [{ key: 'Authorization', value: 'Bearer' }], tests: err(401, 'Token de autenticación requerido') }),
	]),
	F('Peticiones mal formadas', 'Cuerpos inválidos y rutas inexistentes.', [
		R('JSON mal formado', 'Un cuerpo que no es JSON responde 400 sin exponer el error interno.', 'POST', '/api/tasks', { raw: '{ "title": ', tests: err(400, 'El cuerpo de la petición no es un JSON válido') }),
		R('Ruta inexistente', 'Responde 404.', 'GET', '/api/no-existe', { tests: err(404, 'Ruta no encontrada') }),
		R('Método no soportado', 'PATCH sobre la lista de tareas no existe.', 'PATCH', '/api/tasks', { body: {}, tests: err(404, 'Ruta no encontrada') }),
	]),
	F('Administración con rol normal (403)', 'Un usuario normal (rol 1) no accede a las rutas de soporte.', [
		R('Listar todos los usuarios', 'Solo soporte (rol 2) puede listar usuarios.', 'GET', '/api/users', { tests: err(403, 'Acceso prohibido') }),
		R('Ver otro usuario', 'Un usuario solo puede ver su propio perfil.', 'GET', '/api/users/{{otherUserId}}', { tests: err(403, 'Acceso prohibido') }),
		R('Editar otro usuario', 'Un usuario solo puede editar su propio perfil.', 'PUT', '/api/users/{{otherUserId}}', { body: { nombre: 'X', correo: '{{otherEmail}}', idRol: 1 }, tests: err(403, 'Acceso prohibido') }),
		R('Desactivar otro usuario', 'Solo soporte puede cambiar el estado de un usuario.', 'PATCH', '/api/users/{{otherUserId}}/status', { body: { status: false }, tests: err(403, 'Acceso prohibido') }),
		R('Desactivarse a sí mismo', 'Cambiar el estado es solo de soporte, incluso el propio.', 'PATCH', '/api/users/{{userId}}/status', { body: { status: false }, tests: err(403, 'Acceso prohibido') }),
		R('Eliminar otro usuario', 'Un usuario solo puede eliminar su propia cuenta.', 'DELETE', '/api/users/{{otherUserId}}', { tests: err(403, 'Acceso prohibido') }),
		R('Subirse a rol de soporte', 'Un usuario no puede cambiarse el rol a sí mismo.', 'PUT', '/api/users/{{userId}}', { body: { nombre: 'Usuario de prueba editado', correo: '{{testEmail}}', idRol: 2 }, tests: err(403, 'No tienes permiso para cambiar el rol') }),
	]),
]);

// ================================================================ 9. Limpieza
const cleanup = F('9. Limpieza', 'Elimina todo lo que quedó de la ejecución, comprueba que no queden datos y borra los usuarios de prueba. El backend usa borrado lógico (deleted_at).', [
	F('Usuario principal', 'Barre lo que quede del usuario principal.', [
		R('Eliminar los pagos recurrentes restantes', 'Cancela con scope=all cada recurrencia que siga en la lista.', 'GET', '/api/expenses/recurrences', { tests: sweep('recurrencias', 'token', '() => true', "'/api/expenses/recurrences/' + item.recurrenceId + '?scope=all'") }),
		R('Eliminar los movimientos restantes', 'Borra los movimientos creados al confirmar recordatorios.', 'GET', '/api/expenses', { tests: sweep('movimientos', 'token', '() => true', "'/api/expenses/' + item.id") }),
		R('Eliminar las tareas restantes', 'Borra las tareas que queden.', 'GET', '/api/tasks', { tests: sweep('tareas', 'token', '() => true', "'/api/tasks/' + item.id") }),
		R('Eliminar los eventos restantes', 'Borra los eventos que queden.', 'GET', '/api/events', { tests: sweep('eventos', 'token', '() => true', "'/api/events/' + item.id") }),
		R('Eliminar los hábitos restantes', 'Borra los hábitos que queden.', 'GET', '/api/habits', { tests: sweep('hábitos', 'token', '() => true', "'/api/habits/' + item.id") }),
		...['finance', 'tasks', 'events', 'habits'].map((module) => R(`Desactivar categorías propias de ${module}`, 'Desactiva las categorías creadas por la colección (las por defecto se quedan).', 'GET', `/api/categories?module=${module}`, { tests: sweep('categorías propias', 'token', '(c) => !c.isDefault', "'/api/categories/' + item.id") })),
	]),
	F('Segundo usuario', 'Barre lo que quede del segundo usuario.', [
		R('Eliminar tareas del segundo usuario', 'Borra sus tareas.', 'GET', '/api/tasks', { auth: 'other', tests: sweep('tareas', 'otherToken', '() => true', "'/api/tasks/' + item.id") }),
		R('Eliminar eventos del segundo usuario', 'Borra sus eventos.', 'GET', '/api/events', { auth: 'other', tests: sweep('eventos', 'otherToken', '() => true', "'/api/events/' + item.id") }),
		R('Eliminar hábitos del segundo usuario', 'Borra sus hábitos.', 'GET', '/api/habits', { auth: 'other', tests: sweep('hábitos', 'otherToken', '() => true', "'/api/habits/' + item.id") }),
	]),
	F('Comprobación', 'No queda ningún dato activo de la ejecución.', [
		...[['tareas', '/api/tasks'], ['eventos', '/api/events'], ['hábitos', '/api/habits'], ['movimientos', '/api/expenses'], ['pagos recurrentes', '/api/expenses/recurrences'], ['recordatorios de pago', '/api/expenses/recurrences/reminders']].map(([label, path]) => R(`Sin ${label}`, `La lista de ${label} del usuario principal está vacía.`, 'GET', path, { tests: [st(200), `pm.test('Lista vacía', () => pm.expect(pm.response.json().data).to.have.lengthOf(0));`] })),
		R('Sin tareas del segundo usuario', 'La lista del segundo usuario está vacía.', 'GET', '/api/tasks', { auth: 'other', tests: [st(200), `pm.test('Lista vacía', () => pm.expect(pm.response.json().data).to.have.lengthOf(0));`] }),
		R('Sin categorías propias', 'Solo quedan las categorías por defecto.', 'GET', '/api/categories?module=finance', { tests: [st(200), `pm.test('Solo por defecto', () => pm.expect(pm.response.json().data.every((c) => c.isDefault)).to.eql(true));`] }),
	]),
	F('Usuarios de prueba', 'Cada usuario elimina su propia cuenta; después sus tokens dejan de servir.', [
		R('Eliminar segundo usuario', 'El segundo usuario elimina su propia cuenta.', 'DELETE', '/api/users/{{otherUserId}}', { auth: 'other', tests: err(200, 'Usuario eliminado correctamente') }),
		R('El token del segundo usuario ya no sirve', 'Responde 401.', 'GET', '/api/tasks', { auth: 'other', tests: err(401, 'Token inválido o expirado') }),
		R('El segundo usuario ya no puede iniciar sesión', 'Una cuenta eliminada no inicia sesión.', 'POST', '/api/auth/login', { auth: 'none', body: { correo: '{{otherEmail}}', 'contraseña': '{{otherPassword}}' }, tests: err(401, 'Credenciales inválidas') }),
		R('Eliminar usuario de prueba', 'El usuario principal elimina su propia cuenta.', 'DELETE', '/api/users/{{userId}}', { tests: err(200, 'Usuario eliminado correctamente') }),
		R('El token ya no sirve', 'Tras eliminar la cuenta su token queda invalidado. Al final se vacían las variables de la ejecución.', 'GET', '/api/tasks', {
			tests: [
				...err(401, 'Token inválido o expirado'),
				`// Vacía correo, contraseña, tokens e IDs para que no queden guardados en la colección.`,
				`pm.collectionVariables.toObject && Object.keys(pm.collectionVariables.toObject()).filter((key) => key !== 'baseUrl').forEach((key) => pm.collectionVariables.set(key, ''));`,
			],
		}),
	]),
]);

// ================================================================ Colección
const items = [health, authFolder, tasks, events, habits, finance, dashboard, users, errors, cleanup];

// Variables: todas las {{x}} y collectionVariables.set('x') usadas, salvo las locales de fecha.
const localVars = new Set(['today', 'yesterday', 'tomorrow', 'plus7', 'sevenDaysAgo', 'fiveWeeksAgo', 'lastMonth', 'notTodayDays', 'longText', 'longTitle', 'longName', 'upperEmail']);
const text = JSON.stringify(items);
const names = new Set([
	...[...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]),
	...[...text.matchAll(/collectionVariables\.set\('(\w+)'/g)].map((m) => m[1]),
	...[...text.matchAll(/collectionVariables\.get\('(\w+)'/g)].map((m) => m[1]),
	...[...text.matchAll(/__NUM_(\w+)__/g)].map((m) => m[1]),
	'recDailyTodayId', 'recMonthTodayId', 'recMonthPlus2Id', 'recMonthPlus3Id', 'recMonthMinus5Id', 'recDailyLateId', 'recMonthPlus10Id', 'recWeeklyIncomeId',
]);
['baseUrl', ...localVars].forEach((k) => names.delete(k));

const collection = {
	info: {
		name: 'Ritmo API',
		description: [
			'Colección única de pruebas de la API de Ritmo (Express + MySQL), generada a partir de las rutas, validadores y controladores del backend. Reúne y amplía las colecciones anteriores (Ritmo API, Gastos e ingresos y Hábitos v2).',
			'',
			'Orden de ejecución: 0. Salud → 1. Autenticación → 2. Tareas → 3. Eventos → 4. Hábitos → 5. Finanzas → 6. Dashboard → 7. Usuarios → 8. Casos de error → 9. Limpieza. Se ejecuta completa y en orden (Run collection o Newman).',
			'',
			'- Crea dos usuarios de prueba con correo aleatorio @ritmo.test y contraseñas ficticias generadas en la ejecución. No hay credenciales reales.',
			'- Todos los IDs vienen de variables de la colección; las fechas se calculan cada vez en la zona horaria de Bogotá (UTC-5).',
			'- La carpeta Limpieza elimina lo creado, comprueba que no queden datos, borra los usuarios de prueba y vacía las variables. El backend usa borrado lógico (deleted_at).',
			'- Límites: la recuperación de contraseña admite 5 solicitudes cada 15 minutos por IP y cada ejecución usa 3; si se supera, esas pruebas aceptan el 429 verificando el mensaje del limitador.',
			'- No cubre: acciones de soporte con éxito (la API no permite crear usuarios de rol 2) ni registrar días pasados de un hábito antiguo (la fecha de inicio de un hábito siempre es hoy).',
			'',
			'Ejecución: npx newman run docs/postman/ritmo.postman_collection.json (con la API corriendo en baseUrl).',
		].join('\n'),
		schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
	},
	auth: bearer('{{token}}'),
	event: [{
		listen: 'prerequest',
		script: {
			type: 'text/javascript',
			exec: [
				'// Fechas en la zona horaria de Bogotá (UTC-5 fijo, sin horario de verano), la misma que usa el backend para "hoy".',
				'// No se usa Intl porque el sandbox de Newman no lo incluye.',
				'const DAY = 86400000;',
				'const todayUtc = Date.parse(new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10));',
				'const fromToday = (days) => new Date(todayUtc + days * DAY).toISOString().slice(0, 10);',
				"const offsets = { today: 0, yesterday: -1, tomorrow: 1, plus7: 7, sevenDaysAgo: -7, fiveWeeksAgo: -34 };",
				'Object.entries(offsets).forEach(([key, days]) => pm.variables.set(key, fromToday(days)));',
				'const [year, month] = fromToday(0).split(\'-\').map(Number);',
				"pm.variables.set('lastMonth', (month === 1 ? year - 1 : year) + '-' + String(month === 1 ? 12 : month - 1).padStart(2, '0') + '-15');",
				'// Día de la semana ISO de hoy (1 = lunes … 7 = domingo) y los demás días, para un hábito que no aplica hoy.',
				'const isoToday = ((new Date(todayUtc).getUTCDay() + 6) % 7) + 1;',
				"pm.variables.set('notTodayDays', JSON.stringify([1, 2, 3, 4, 5, 6, 7].filter((day) => day !== isoToday)));",
			],
		},
	}],
	variable: [
		{ key: 'baseUrl', value: 'http://localhost:3000', type: 'string' },
		...[...names].sort().map((key) => ({ key, value: '', type: 'string' })),
	],
	item: items,
};

fs.writeFileSync(out, `${JSON.stringify(collection, null, '\t')}\n`, 'utf8');

let requests = 0;
const folders = {};
const count = (list, top) => list.forEach((i) => (i.item ? count(i.item, top || i.name) : (requests++, folders[top] = (folders[top] || 0) + 1)));
count(collection.item);
console.log(`Escrito ${path.relative(process.cwd(), out)}: ${requests} peticiones, ${collection.variable.length} variables`);
Object.entries(folders).forEach(([name, total]) => console.log(`  ${name}: ${total}`));
