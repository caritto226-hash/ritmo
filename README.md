# Ritmo · Organizador personal

Ritmo es un organizador personal para manejar en un solo lugar las **tareas**, los **hábitos**, los **eventos** y las **finanzas** (ingresos, gastos y pagos recurrentes), con una pantalla de inicio que resume el día. Está formado por una API REST, una aplicación web y una app móvil para Android que comparten la misma base de datos.

## Contenido

- [Módulos](#módulos)
- [Tecnologías](#tecnologías)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Requisitos](#requisitos)
- [Instalación](#instalación)
- [Pruebas](#pruebas)
- [Arquitectura del backend](#arquitectura-del-backend)
- [Autenticación y roles](#autenticación-y-roles)
- [Endpoints](#endpoints)
- [Hábitos](#hábitos)
- [Categorías](#categorías)
- [Finanzas](#finanzas)
- [Sugerencia de categoría con Machine Learning](#sugerencia-de-categoría-con-machine-learning)
- [App móvil](#app-móvil)
- [Requerimientos del proyecto](#requerimientos-del-proyecto)
- [Seguridad](#seguridad)
- [Estado y funcionalidades pendientes](#estado-y-funcionalidades-pendientes)
- [Autora](#autora)

## Módulos

| Módulo | Qué permite | Ruta de la API |
|---|---|---|
| Cuenta y usuarios | Registro, inicio de sesión, recuperación de contraseña y roles (usuario y soporte) | `/api/auth`, `/api/users` |
| Inicio | Resumen del día: "Tu ritmo de hoy", agenda con filtros, tareas, hábitos, pagos pendientes y finanzas del mes, en widgets que cada persona organiza | `/api/dashboard` y los demás módulos |
| Tareas | Crear, editar, completar y eliminar tareas con prioridad, horario, categoría y repetición | `/api/tasks` |
| Hábitos | Hábitos de solo marcar, de cantidad (por ejemplo, 8 vasos) o de tiempo (por ejemplo, 30 minutos), por días de la semana, con avance diario, historial y rachas | `/api/habits` |
| Eventos | Programar eventos con hora o de todo el día, marcarlos como realizados o cancelados y repetirlos | `/api/events` |
| Finanzas | Registrar ingresos y gastos por categoría, ver el resumen del mes, manejar pagos e ingresos recurrentes y recibir una sugerencia de categoría | `/api/expenses` |
| Categorías | Clasificar tareas, hábitos, eventos y movimientos con categorías por defecto o propias | `/api/categories` |

## Tecnologías

| Parte | Tecnología | Versión |
|---|---|---|
| Entorno | Node.js | 24.13.1 (mínimo 22.13) |
| Backend | Express | 5.2.1 |
| | mysql2 · jsonwebtoken · bcrypt | 3.24 · 9.0 · 6.0 |
| | helmet · cors · express-rate-limit | 8.3 · 2.8 · 8.7 |
| | natural (clasificador Naive Bayes) | 8.2 |
| Base de datos | MySQL Community Server | 8.0.46 (compatible con 8.0 o superior; recomendado 8.4 LTS) |
| Frontend | React | 19.3 |
| | Vite | 8.3 |
| | React Router · Axios | 7.18 · 1.20 |
| App móvil | React Native | 0.88 |
| | Expo SDK | 58 |
| Pruebas | node:test (backend) · Postman y Newman (API) | — |
| Calidad | oxlint (frontend) | 1.85 |

## Estructura del repositorio

```text
ritmo/
├── ritmo-backend/              API REST (Express + MySQL)
│   ├── database/
│   │   ├── schema.sql          estructura de la base (11 tablas)
│   │   ├── seed.sql            datos iniciales: roles
│   │   └── migrations/         cambios posteriores a schema.sql
│   ├── ml/                     datos y entrenamiento del modelo de categorías
│   ├── src/
│   │   ├── app.js              rutas y middlewares
│   │   ├── server.js           revisa las variables de entorno, conecta a MySQL y arranca
│   │   ├── config/             conexión a MySQL
│   │   ├── middlewares/        autenticación, roles, validación de ids, límites y errores
│   │   ├── modules/            auth, users, tasks, habits, events, expenses, categories, dashboard
│   │   └── utils/              fechas, recurrencias, días y rachas de hábitos
│   ├── test/                   pruebas automatizadas (node --test)
│   └── .env.example
├── ritmo-frontend/             aplicación web (React + Vite)
│   ├── src/
│   │   ├── pages/              una carpeta por módulo, con versión web (≥ 760 px) y móvil
│   │   ├── ui/                 sistema de diseño: componentes base, gráficas y widgets
│   │   ├── hooks/data/         carga de datos y cálculos por módulo
│   │   ├── services/           llamadas a la API
│   │   └── styles/tokens.css   colores y medidas del diseño
│   └── .env.example
├── ritmo-mobile/               app para Android (React Native + Expo)
│   └── .env.example
├── docs/
│   ├── pendientes.md           funcionalidades pendientes
│   └── postman/                colección de pruebas de la API
└── tools/postman/              generador de la colección de Postman
```

## Requisitos

- **Node.js 22.13 o superior** (el proyecto se desarrolla con 24.13.1) y npm.
- **MySQL 8.0 o superior** (recomendado 8.4 LTS).
- Opcional: phpMyAdmin, MySQL Workbench u otro cliente para administrar la base de datos.
- Para la app móvil: Android Studio con un emulador, o un celular Android.
- JDK 21 para compilar la app Android.

## Instalación

### 1. Clonar el repositorio

```bash
git clone https://github.com/caritto226-hash/ritmo.git
cd ritmo
```

### 2. Crear la base de datos

1. Crear una base de datos vacía, por ejemplo `ritmo_organizadorpersonal`.
2. Importar `ritmo-backend/database/schema.sql` y después `ritmo-backend/database/seed.sql`, con la opción **Importar** del cliente que se use o desde la terminal (pide la contraseña):

```bash
mysql --host=localhost --user=USUARIO --password ritmo_organizadorpersonal < ritmo-backend/database/schema.sql
mysql --host=localhost --user=USUARIO --password ritmo_organizadorpersonal < ritmo-backend/database/seed.sql
```

Una instalación nueva no necesita migraciones: `schema.sql` ya incluye todos los cambios. Las migraciones de `ritmo-backend/database/migrations/` sirven para actualizar una base que ya existía; su README explica el formato y el orden de aplicación.

### 3. Configurar las variables de entorno

Cada parte tiene un archivo `.env.example`. Se copia como `.env` en la misma carpeta y se cambian los valores. Los archivos `.env` no se suben al repositorio.

**Backend (`ritmo-backend/.env`)**

| Variable | Para qué sirve | ¿Obligatoria? |
|---|---|---|
| `PORT` | Puerto de la API | No (usa `3000`) |
| `DB_HOST` | Servidor de MySQL | Sí |
| `DB_PORT` | Puerto de MySQL | No (usa `3306`) |
| `DB_USER` | Usuario de MySQL | Sí |
| `DB_PASSWORD` | Contraseña de MySQL; no puede ir vacía | Sí |
| `DB_NAME` | Nombre de la base de datos | Sí |
| `JWT_SECRET` | Clave para firmar los tokens de sesión; larga y aleatoria | Sí |
| `JWT_EXPIRES_IN` | Duración de la sesión, por ejemplo `1h` | Sí |
| `NODE_ENV` | `development` muestra en la consola el token de recuperación de contraseña; en producción, `production` | No |
| `CORS_ORIGIN` | Orígenes que pueden llamar a la API, separados por comas | No (usa `http://localhost:5173`) |

Si falta una variable obligatoria, el servidor no arranca y muestra `Faltan variables de entorno: ...`.

**Frontend (`ritmo-frontend/.env`)**

| Variable | Para qué sirve |
|---|---|
| `VITE_API_URL` | Dirección de la API, con `/api` al final (por ejemplo, `http://localhost:3000/api`) |
| `VITE_DESIGN_PREVIEW` | Solo en desarrollo: `true` llena con datos de ejemplo los componentes que todavía no tienen datos en la API |

**App móvil (`ritmo-mobile/.env`)**: `EXPO_PUBLIC_API_URL`, la dirección de la API (ver [App móvil](#app-móvil)).

### 4. Instalar dependencias y arrancar

Se necesita una terminal para cada parte.

**Backend (puerto 3000)**

```bash
cd ritmo-backend
npm install
npm run dev      # desarrollo: se reinicia al cambiar el código
npm start        # ejecución normal
```

Para comprobar que funciona, abrir `http://localhost:3000/health`; debe responder `{ "status": "ok" }`.

**Frontend (puerto 5173)**

```bash
cd ritmo-frontend
npm install
npm run dev
```

La aplicación abre en `http://localhost:5173`. Desde ahí se puede crear una cuenta e iniciar sesión. Otros comandos: `npm run build` (versión de producción en `dist/`) y `npm run lint` (revisión del código con oxlint).

**App móvil**: ver [App móvil](#app-móvil).

## Pruebas

### Pruebas automatizadas del backend

```bash
cd ritmo-backend
npm test
```

Usan el ejecutor de pruebas de Node (`node --test`) y no necesitan la base de datos. Cubren las reglas de hábitos (días de la semana, rachas, metas y fechas que se pueden registrar), sus validaciones, el cálculo de la siguiente fecha de una recurrencia y el cambio de día en la zona horaria de Bogotá.

### Colección de Postman

La colección [`docs/postman/ritmo.postman_collection.json`](docs/postman/ritmo.postman_collection.json) prueba toda la API: 484 peticiones y 1.044 verificaciones.

- **En Postman:** **Import**, revisar que la variable `baseUrl` sea `http://localhost:3000` y, con la API corriendo, usar **Run collection** con todas las carpetas en orden.
- **Desde la terminal**, con Newman:

```bash
npx newman run docs/postman/ritmo.postman_collection.json
```

Cómo está armada:

- Diez carpetas en orden de ejecución: Salud, Autenticación, Tareas, Eventos, Hábitos, Finanzas, Dashboard, Usuarios, Casos de error y Limpieza.
- Cada módulo prueba el CRUD completo, los cambios de estado, las validaciones (`400`), los recursos inexistentes (`404`) y el aislamiento entre usuarios: nadie ve, edita ni borra datos de otra persona.
- También cubre las tareas y los eventos repetidos, los tres tipos de hábito con sus reglas de fechas, el historial y las rachas, el resumen del mes, los pagos recurrentes y la sugerencia de categoría.
- La carpeta Casos de error prueba las rutas sin token (`401`), los tokens inválidos, el JSON mal formado y las rutas de soporte con un usuario normal (`403`).
- Cada ejecución crea dos usuarios de prueba con correo aleatorio `@ritmo.test` y contraseñas generadas en la ejecución. La carpeta Limpieza elimina lo creado y vacía las variables.
- La recuperación de contraseña admite 5 solicitudes cada 15 minutos por IP. Si se ejecuta la colección varias veces seguidas, esas pruebas aceptan el `429` y verifican el mensaje del límite.
- No cubre las acciones de soporte con éxito, porque esa cuenta se asigna directamente en la base de datos.

**Regenerar la colección.** Si cambia la API, se actualiza [`tools/postman/build-collection.js`](tools/postman/build-collection.js) y se ejecuta desde la raíz del repositorio:

```bash
node tools/postman/build-collection.js
```

El archivo JSON no se edita a mano.

## Arquitectura del backend

Cada petición pasa por capas, y cada archivo hace una sola cosa:

```text
Route → Validator → Controller → Service → Repository → MySQL
```

| Capa | Qué hace |
|---|---|
| Route | Define la ruta y el método HTTP (por ejemplo, `POST /api/tasks`) |
| Validator | Revisa que los datos estén completos y bien escritos (`400` si no) |
| Controller | Recibe la petición y devuelve la respuesta (`{ data }`) |
| Service | Aplica las reglas de negocio (por ejemplo, "el correo no se puede repetir") |
| Repository | Hace las consultas SQL con parámetros |

Middlewares:

- `auth.middleware.js`: revisa el token JWT y que el usuario siga activo.
- `role.middleware.js`: revisa el rol o si el recurso pertenece al usuario.
- `id-param.middleware.js`: acepta solo identificadores enteros positivos.
- `rate-limit.middleware.js`: limita los intentos de inicio de sesión y de recuperación de contraseña.
- `error.middleware.js`: centraliza los errores y responde siempre `{ "message": "..." }`, sin exponer detalles internos.

Para saber qué día es "hoy", la API usa la zona horaria `America/Bogota`.

## Autenticación y roles

1. `POST /api/auth/login` recibe el correo y la contraseña y devuelve `{ "token": "..." }`.
2. Las rutas privadas reciben ese token en el encabezado `Authorization: Bearer <token>`.
3. Sin token, o con un token inválido o vencido, la API responde `401`. Sin permiso, responde `403`.

El token vence según `JWT_EXPIRES_IN` y deja de servir si el usuario se elimina, se desactiva o cambia su contraseña.

| idRol | Rol | Puede |
|---|---|---|
| 1 | Usuario | Usar su propia información. Es el único rol que permite el registro público |
| 2 | Soporte | Además, listar, consultar, editar, desactivar y eliminar usuarios. Se asigna directamente en la base de datos |

## Endpoints

Todas las rutas empiezan por `/api`, menos `GET /health`. Las respuestas exitosas tienen la forma `{ "data": ... }` y los errores `{ "message": "..." }`.

Cada persona solo puede ver y cambiar sus propios datos: si pide algo de otra persona, la API responde `404`, igual que si no existiera. Eliminar es un **borrado lógico**: el registro se marca con `deleted_at` y la API deja de mostrarlo.

| Módulo | Método y ruta | Qué hace |
|---|---|---|
| Auth (público) | `POST /auth/login` | Inicia sesión |
| | `POST /auth/forgot-password` | Pide la recuperación de contraseña |
| | `POST /auth/reset-password` | Cambia la contraseña con el token de recuperación |
| Usuarios | `POST /users` (público) | Registra un usuario (solo rol 1) |
| | `GET /users` | Lista los usuarios (soporte) |
| | `GET`, `PUT`, `DELETE /users/:id` | Consulta, edita o elimina (el mismo usuario o soporte) |
| | `PATCH /users/:id/status` | Activa o desactiva (soporte) |
| Tareas | `GET`, `POST /tasks` | Lista y crea |
| | `GET`, `PUT`, `DELETE /tasks/:id` | Consulta, edita y elimina |
| | `PATCH /tasks/:id/status` | `pendiente`, `en_proceso` o `completada` |
| Eventos | `GET`, `POST /events` | Lista y crea |
| | `GET`, `PUT`, `DELETE /events/:id` | Consulta, edita y elimina |
| | `PATCH /events/:id/status` | `programado`, `completado` o `cancelado` |
| Hábitos | `GET`, `POST /habits` | Lista (con el avance de hoy) y crea |
| | `GET`, `PUT`, `DELETE /habits/:id` | Consulta, edita y elimina |
| | `PATCH /habits/:id/status` | Marca o desmarca un día |
| | `PATCH /habits/:id/progress` | Registra el avance de un día (`amount` o `delta`) |
| | `GET /habits/progress?from&to` | Historial por día (hasta 366 días) |
| | `GET /habits/stats` | Racha actual y mejor racha |
| Finanzas | `GET`, `POST /expenses` | Lista (filtro opcional `?categoryId=`) y crea movimientos |
| | `GET`, `PUT`, `DELETE /expenses/:id` | Consulta, edita y elimina |
| | `GET /expenses/summary` | Ingresos, gastos y balance del mes |
| | `POST /expenses/suggest-category` | Sugiere una categoría para un concepto |
| | `GET`, `POST /expenses/recurrences` | Lista y crea pagos recurrentes |
| | `PATCH /expenses/recurrences/:id` | Edita concepto, categoría, monto o notas |
| | `DELETE /expenses/recurrences/:id?scope=future\|all` | Detiene las fechas futuras o elimina la recurrencia |
| | `GET /expenses/recurrences/reminders` | Recordatorios de pago visibles hoy |
| | `PATCH /expenses/recurrences/occurrences/:id/confirm` | Confirma un pago (con `paidDate` opcional) |
| | `PATCH /expenses/recurrences/occurrences/:id/undo` | Deshace la confirmación más reciente |
| Categorías | `GET /categories?module=` | Lista por módulo (`finance`, `tasks`, `habits`, `events`) |
| | `POST /categories` | Crea |
| | `GET`, `PATCH`, `DELETE /categories/:id` | Consulta, edita y desactiva |
| Dashboard | `GET /dashboard` | Resumen del día |

La colección de Postman tiene un ejemplo de cada petición, con sus cuerpos y respuestas esperadas.

## Hábitos

- **Días de la semana:** cada hábito aplica en los días que se eligen (de lunes a domingo). Los días que no aplican no cuentan como incumplidos.
- **Tipos de meta:**
  - **Solo marcar:** se marca como cumplido o pendiente.
  - **Cantidad:** tiene una meta y una unidad (por ejemplo, 8 vasos). Se suma de a uno o se registra un valor exacto, y se cumple al llegar a la meta.
  - **Tiempo:** la meta está en minutos.
- **Avance diario:** se guarda en `habit_completions`, con el avance y la meta de ese día. Cambiar la meta no altera los días anteriores.
- **Días que se pueden registrar:** hoy y hasta 6 días atrás, nunca días futuros ni anteriores a la creación del hábito.
- **En el Inicio:** al tocar un hábito de cantidad o tiempo, la app pregunta qué se registra (+ 1, la meta completa u otra cantidad), en lugar de darlo por cumplido.
- **Historial y rachas:** `GET /habits/progress` y `GET /habits/stats`. El calendario del módulo ya muestra el porcentaje de cada día; mostrar las rachas y la constancia en pantalla está pendiente.
- **Recordatorio:** se puede guardar una hora si la categoría del hábito lo permite (`isRecurring`). Por ahora la hora se guarda y se muestra; todavía no se envían notificaciones.

## Categorías

Cada usuario tiene sus propias categorías por módulo (`finance`, `tasks`, `habits`, `events`). La primera vez que consulta las de un módulo, la API le crea unas por defecto para `finance`, `tasks` y `habits`; `events` no tiene categorías por defecto.

Cada categoría tiene nombre (único dentro del módulo), icono, color (`#RRGGBB`), una descripción opcional de hasta 250 caracteres e `isRecurring`, que permite que sus tareas, eventos y movimientos se repitan. Eliminar una categoría solo la desactiva y conserva los registros que la usan; si se vuelve a crear con el mismo nombre, se reactiva.

Las categorías de finanzas se organizan por rubro:

| Categoría | Qué incluye | `isRecurring` |
|---|---|---|
| Ingresos | Salario, quincena, ventas, pagos de clientes, propinas | Sí |
| Vivienda y servicios | Arriendo, administración, predial, servicios públicos, internet, celular | Sí |
| Alimentación | Mercado, almuerzos, restaurantes, domicilios | Sí |
| Transporte | Bus, TransMilenio, gasolina, taxi, peajes, parqueadero, gastos del vehículo | Sí |
| Salud y cuidado personal | EPS, farmacia, odontólogo, medicina prepagada, peluquería, seguros | Sí |
| Educación | Colegio, universidad, cursos, útiles, libros | Sí |
| Compras y ocio | Ropa, salidas, regalos, viajes, suscripciones, mascotas | Sí |
| Ahorro | Ahorro programado, fondo de empleados, natillero, CDT | Sí |
| Deudas y créditos | Cuotas de créditos, tarjeta de crédito, préstamos que se pagan | Sí |
| Gastos Hormiga | Gastos pequeños y frecuentes: tinto, mecato, chance, fotocopias | No |
| Cuentas por cobrar | Dinero prestado o que falta por recibir | No |

| Módulo | Categorías por defecto |
|---|---|
| Tareas | Top 3 del día (innegociables), Secundarias (se pueden reprogramar), Mantenimiento (tareas mecánicas o repetitivas) |
| Hábitos | Salud y bienestar, Crecimiento, Administrativo |

## Finanzas

Los ingresos y los gastos se guardan en la misma tabla (`expenses`):

- `amount` positivo es un ingreso y negativo un gasto. No puede ser 0, admite hasta 2 decimales y su valor absoluto llega hasta 99.999.999,99. En la interfaz los montos se escriben en pesos enteros.
- `categoryId` es obligatorio y debe ser una categoría activa de finanzas del usuario.
- `expense_date` y `notes` son opcionales; sin fecha se usa la de hoy.
- `GET /expenses/summary` devuelve `income`, `expenses` y `balance` del mes actual.

```json
{
  "concept": "Mercado",
  "categoryId": 12,
  "amount": -150000,
  "expense_date": "2026-11-21",
  "notes": "Compra semanal"
}
```

### Pagos e ingresos recurrentes

Se crean con `POST /expenses/recurrences`, con una categoría que permita repetición y una frecuencia (`daily`, `weekly`, `monthly` o `yearly`).

- Cada fecha genera un recordatorio. Aparece 2 días antes (el mismo día en los diarios) y sigue visible mientras esté vencido.
- Al confirmarlo se registra el movimiento y se programa la siguiente fecha. Se puede indicar la fecha real de pago (`paidDate`).
- Solo se puede deshacer la confirmación más reciente; borrar ese movimiento equivale a deshacerla.
- Editar una recurrencia cambia los próximos movimientos, no los ya registrados. La frecuencia y la fecha de inicio no se editan.
- `scope=future` detiene las fechas futuras y `scope=all` elimina la recurrencia y sus recordatorios pendientes. Los movimientos confirmados se conservan.

### Tareas y eventos que se repiten

Si la categoría permite repetición, una tarea o un evento puede tener `recurrenceFrequency` (`daily`, `weekly`, `monthly` o `yearly`). La siguiente repetición se crea cuando la actual se marca como completada o realizada, y solo una vez. Cancelar un evento no crea la siguiente repetición (ver [pendientes](docs/pendientes.md), #25).

## Sugerencia de categoría con Machine Learning

Al registrar un movimiento, Ritmo sugiere la categoría a partir del concepto escrito: por ejemplo, "tinto" → Gastos Hormiga y "gasolina para la moto" → Transporte. La categoría aparece preseleccionada como **"Sugerida"** y se puede cambiar antes de guardar. Es una prueba de concepto.

**Cómo funciona:** un clasificador de texto Naive Bayes (librería [`natural`](https://naturalnode.github.io/natural/bayesian_classifier.html)) entrenado con 1.540 conceptos sintéticos en español colombiano, generados con apoyo de IA y revisados manualmente. El modelo corre dentro del backend, sin servicios externos.

| Archivo (en `ritmo-backend/`) | Para qué sirve |
|---|---|
| `ml/data/finance-concepts.json` | Datos de entrenamiento (140 ejemplos por cada una de las 11 categorías) |
| `ml/train-category-model.js` | Entrena, evalúa y guarda el modelo |
| `ml/models/finance-category-model.json` | Modelo entrenado que usa la API |
| `src/utils/category-features.js` | Limpieza del texto, compartida por el entrenamiento y la API |

Para volver a entrenarlo (cuando cambian los datos o la limpieza del texto), ejecutar `npm run ml:train` en `ritmo-backend/` y reiniciar la API. El script separa 80 % para entrenar y 20 % para evaluar y muestra los aciertos por categoría.

- Si el modelo no está seguro (confianza menor que 0,5) o el concepto no tiene palabras conocidas, responde `{ "data": { "suggestion": null } }`.
- Solo sugiere categorías por defecto que el usuario tenga activas.
- No guarda nada ni escribe el concepto en los registros.
- Si falta el archivo del modelo, la API arranca igual y este endpoint responde `503`.

**Limitaciones:** en la prueba interna acierta el 90,9 %, pero con conceptos nuevos escritos a mano sugirió en el 60 % de los casos y acertó el 75 %, porque el vocabulario de los datos sintéticos es limitado. La limpieza del texto quita los números, así que conceptos como "4x1000" no se reconocen.

## App móvil

Ritmo Móvil es una app para Android que usa la misma API: inicio de sesión, lista de tareas, creación de tareas y cambio de estado. El token se guarda cifrado en el celular con `expo-secure-store`.

| Pantalla | Endpoint |
|---|---|
| Inicio de sesión | `POST /api/auth/login` |
| Mis tareas | `GET /api/tasks` y `PATCH /api/tasks/:id/status` |
| Nueva tarea | `POST /api/tasks` |

**Configuración:** copiar `ritmo-mobile/.env.example` como `.env` y ajustar `EXPO_PUBLIC_API_URL`.

| Dónde se prueba | Dirección de la API |
|---|---|
| Emulador de Android Studio | `http://10.0.2.2:3000/api` (así el emulador llega al computador) |
| Celular físico | `http://IP_DEL_COMPUTADOR:3000/api` (la IP se consulta con `ipconfig`) |

En un celular físico, el celular y el computador deben estar en la misma red WiFi, y el firewall de Windows debe permitir Node.js en redes privadas.

**Ejecutar en desarrollo** (con la API corriendo):

```bash
cd ritmo-mobile
npm install
npx expo start --android
```

Si se cambia el `.env`, hay que reiniciar Expo con `npx expo start --android --clear`, porque las variables se leen al arrancar.

> **Nota de desarrollo · Android 17 (API 37).** Android 17 exige el permiso **red local** (`ACCESS_LOCAL_NETWORK`) para que una app se conecte a direcciones de la red local, como `10.0.2.2` (el computador visto desde el emulador) o la IP del computador en el WiFi. Sin ese permiso, las peticiones a la API local se quedan esperando y la app muestra un error de conexión, aunque la API funcione y el navegador del emulador sí llegue a ella. Para probar en un emulador con Android 17 contra la API local, hay que otorgar el permiso a la app que se esté usando, desde **Ajustes → Apps → (la app) → Permisos → Red local**, o con `adb`:
>
> ```bash
> adb shell pm grant host.exp.exponent android.permission.ACCESS_LOCAL_NETWORK   # Expo Go
> adb shell pm grant com.rojasdev.ritmo android.permission.ACCESS_LOCAL_NETWORK  # APK de desarrollo de Ritmo
> ```
>
> El permiso se pierde al reinstalar la app o crear otro emulador. Solo hace falta en desarrollo: con la API publicada en internet (HTTPS), la app no usa la red local.

**Generar el APK** con EAS Build (requiere una cuenta gratuita en [expo.dev](https://expo.dev)):

```bash
npx eas-cli login
npx eas-cli env:create --environment preview --name EXPO_PUBLIC_API_URL --value http://IP_DEL_COMPUTADOR:3000/api --visibility plaintext
npx eas-cli build -p android --profile preview
```

La dirección de la API queda fija dentro del APK: si cambia la red o la IP del computador, hay que volver a compilarlo. El APK no incluye la base de datos; la API debe estar funcionando.

## Requerimientos del proyecto

Ritmo se construyó a partir de los requisitos funcionales (RF), los requisitos no funcionales (RNF), los casos de uso (CU) y las historias de usuario (HU) del documento del proyecto.

| ID | Requisito | Dónde se cumple | Estado |
|---|---|---|---|
| RF-01 | Registro de usuarios mediante formulario | API `POST /api/users`; pantalla de registro en la web | Completo |
| RF-02 | Inicio de sesión con correo y contraseña | API `POST /api/auth/login`; pantallas en la web y en la app móvil | Completo |
| RF-03 | Validar los campos obligatorios | Validadores de cada módulo (`400`) y formularios | Completo |
| RF-04 | Mostrar mensajes de error cuando hay campos inválidos | Middleware de errores y mensajes en las pantallas | Completo |
| RF-05 | Dashboard principal con resumen de actividades | API `GET /api/dashboard`; pantalla de Inicio | Completo |
| RF-06 | Visualizar tareas pendientes | Módulo de Tareas en la web y en la app móvil | Completo |
| RF-07 | Visualizar hábitos registrados | Módulo de Hábitos | Completo |
| RF-08 | Registrar gastos personales | Módulo de Finanzas | Completo, ampliado a ingresos y pagos recurrentes |
| RF-09 | Visualizar eventos programados | Módulo de Eventos | Completo |
| RF-10 | Navegación entre secciones principales | Menú de la aplicación web | Completo |
| RF-11 | Adaptarse a diferentes tamaños de pantalla | Versión web (≥ 760 px) y móvil de cada pantalla | Completo |

| ID | Requisito no funcional | Cómo se aborda |
|---|---|---|
| RNF-01 | Diseño responsive para móviles, tablets y escritorio | Cada pantalla tiene versión web y móvil |
| RNF-02 | Consistencia visual en todas las pantallas | Sistema de diseño propio con tokens de color y componentes reutilizables |
| RNF-03 | Principios de accesibilidad web | Áreas táctiles de al menos 44 px, etiquetas para lectores de pantalla y contraste mínimo de 4,5:1 |
| RNF-04 | Formularios con retroalimentación al usuario | Mensajes de error por campo y avisos de confirmación |

### Mejoras sobre el planteamiento inicial

- **Finanzas:** el registro de gastos (RF-08, HU-16 a HU-18) pasó a manejar ingresos y gastos clasificados por categoría, con resumen del mes y pagos recurrentes. Por eso la regla "el valor debe ser mayor que cero" (CU-07) cambió: el valor no puede ser 0 y su signo indica si es ingreso o gasto.
- **Categorías propias** en finanzas, tareas, hábitos y eventos.
- **Tareas y eventos que se repiten.**
- **Hábitos con días de la semana, metas de cantidad o tiempo, avance diario e historial.**
- **Inicio personalizable**, con widgets que cada persona organiza y una agenda del día con filtros.
- **Roles** usuario y soporte, y **recuperación de contraseña**.
- **App móvil para Android.**
- **Sugerencia de categoría con Machine Learning.**

## Seguridad

- Contraseñas cifradas con bcrypt; nunca se devuelven.
- Consultas SQL con parámetros, que evitan la inyección SQL.
- Encabezados de seguridad con helmet y CORS limitado a los orígenes configurados.
- Inicio de sesión: 5 intentos fallidos cada 15 minutos por IP y correo. Recuperación de contraseña: 5 solicitudes cada 15 minutos por IP. Después la API responde `429`.
- El token de recuperación nunca viaja en la respuesta, vence a los 15 minutos y se guarda con hash. Mientras no haya envío de correos, con `NODE_ENV=development` solo se muestra en la consola del servidor.
- Los archivos `.env` no se versionan; en el repositorio solo están los `.env.example`.
- En la app móvil, el token se guarda cifrado con `expo-secure-store`.

## Estado y funcionalidades pendientes

| Estado | Funcionalidad |
|---|---|
| ✅ | Registro, inicio de sesión y recuperación de contraseña (API y pantallas web) |
| ✅ | Roles usuario y soporte, con rutas de administración protegidas |
| ✅ | Tareas, eventos, hábitos, finanzas y categorías: CRUD completo |
| ✅ | Tareas, eventos y pagos que se repiten |
| ✅ | Hábitos con días de la semana, metas de cantidad o tiempo, avance diario e historial |
| ✅ | Inicio con resumen del día y widgets personalizables |
| ✅ | App móvil para Android y APK compilado con EAS |
| ✅ | Sugerencia de categoría con Machine Learning (prueba de concepto) |
| ✅ | Pruebas automatizadas del backend y colección de Postman de toda la API |
| ⏳ | Rachas, constancia y estadísticas de hábitos en pantalla |
| ⏳ | Envío del correo de recuperación de contraseña (necesario antes de producción) |
| ⏳ | Notificaciones, búsqueda global, journal y reportes financieros |
| ⏳ | Pantalla de administración de usuarios para el rol soporte |

El detalle de cada pendiente, con su propuesta técnica y prioridad, está en [`docs/pendientes.md`](docs/pendientes.md).

## Autora

**Betty Carolina Rojas Vargas**
Tecnología en Análisis y Desarrollo de Software (ADSO) · SENA · Ficha 3235886
