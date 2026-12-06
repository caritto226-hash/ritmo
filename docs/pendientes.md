# Funcionalidades pendientes

Lo que Ritmo todavía no hace, o hace a medias. Si falta un dato, el componente se muestra completo con "—" y la etiqueta "Próximamente", sin datos inventados. Si falta una función, su botón o acceso no se muestra: cada una tiene su bandera en `ritmo-frontend/src/constants/features.js`.

Última actualización: cierre de la Fase 1 del rediseño (lógica), 5 dic 2026.

Los números de la sección 1 se conservan porque el código los cita en comentarios ("docs/pendientes.md #5").

Estados: **Pendiente** · **Parcial** (una parte funciona) · **Resuelto**.

## Contenido

1. [Backend y datos](#1-backend-y-datos)
2. [Botones "Próximamente" de la interfaz](#2-botones-próximamente-de-la-interfaz)
3. [Hábitos: rachas, constancia y estadísticas en pantalla](#3-hábitos-rachas-constancia-y-estadísticas-en-pantalla)
4. [Orden recomendado](#4-orden-recomendado)
5. [Detalle de los pendientes nuevos](#5-detalle-de-los-pendientes-nuevos)

## 1. Backend y datos

| # | Pantalla | Qué falta | Propuesta técnica | Prioridad | Estado |
|---|---|---|---|---|---|
| 1 | Hábitos, Inicio | Mostrar racha, mejor racha, semana, constancia y "% esta semana" | El endpoint ya existe: `GET /api/habits/progress?from&to` (historial por día, hasta 366 días) y `GET /api/habits/stats` (rachas). Falta usarlos en la interfaz (ver sección 3) | Alta | Parcial: el calendario de Hábitos ya muestra el % real de cada día y permite registrar días anteriores; el Inicio web muestra la racha real (burbuja "racha", hoja "Tu racha" y "Tu frase de hoy") con `GET /habits/stats` |
| 2 | Hábitos, Inicio | Hábitos de conteo ("+ 1 vaso", 4/8) | `PATCH /api/habits/:id/progress` y `todayAmount` en `GET /habits` | Alta | **Resuelto:** Hábitos y el Inicio web registran + 1, la meta o una cantidad exacta. La burbuja "agua" del Inicio web muestra el hábito de conteo de hoy (primero el de agua) y suma 1 al tocarla |
| 5 | Tareas, Eventos, Hoy | "Completadas por día", diferencias contra la semana anterior y actividad por horas | Columna `completed_at DATETIME NULL` en `tasks` y `events`, escrita al cambiar de estado; exponer `completedAt` de los hábitos | Alta | Parcial. **Tareas, resuelto (Fase 1):** `tasks.completed_at` (migración `2026-12-05_ranges-and-completion.sql`) se llena con la hora de Bogotá al completar y se borra al reabrir; la API lo devuelve como `completedAt`. "Esta semana · completadas por día" de Tareas web cuenta por ese día y la tarjeta dice "según el día en que la completaste". Las tareas completadas antes de la migración no tienen el dato y cuentan por su fecha (`dueDate`). Los hábitos ya exponen `completedAt` en `GET /habits/progress` (ver #32 por la zona horaria). **Falta:** `completed_at` en `events` ("Realizados" sigue contando por la fecha del evento); los deltas contra la semana anterior (banderas `taskDeltas` y `eventDeltas`, apagadas) y la actividad por horas: el widget Actividad de Hoy (móvil) se quitó y el gráfico `HourBars` sigue en `/dev/ui` |
| 3 | Finanzas | Resumen de un mes anterior | `GET /api/expenses/summary?month=YYYY-MM` | Media | Parcial: los meses anteriores se calculan en el cliente con `GET /expenses` |
| 4 | Inicio | "Tu ritmo de hoy" sin eventos en la API | Agregar `events: { completed, total }` a `todayRitmo` de `GET /dashboard` | Media | Parcial: se calcula en el cliente |
| 9 | Eventos | "Recordatorio 30 min antes" | Columna `reminder_minutes INT NULL` en `events`, validador y campo en el formulario | Media | Pendiente: la tarjeta muestra "Recordatorio —" |
| 12 | Hábitos | Días de la semana estructurados | Columna `days_mask` y campo `days` en la API | Media | **Resuelto** |
| 6 | Inicio | Editar las frases de "Tu frase de hoy" | Tabla `journal_entries (id, user_id, text, created_at)` y CRUD `/api/journal` | Baja | Pendiente: frases por defecto con "Otra frase" |
| 7 | Todas | Notificaciones (campana) | Tabla `notifications` y `GET /api/notifications?unread=1` | Baja | Pendiente |
| 8 | Inicio, Tareas | Búsqueda global | `GET /api/search?q=` sobre tareas, eventos, hábitos y movimientos | Baja | Pendiente. La búsqueda de Movimientos en Finanzas es local y ya funciona |
| 10 | Hábitos | Varios recordatorios por hábito ("cada 3 horas") | Tabla `habit_reminders (habit_id, time)` o columna `reminder_every_minutes` | Baja | Parcial: se usa el único `reminderTime` de cada hábito |
| 11 | Finanzas | Medio de pago ("Efectivo", "Débito") | Columna `payment_method VARCHAR(30) NULL` en `expenses` | Baja | Pendiente: se muestra "Recurrente · mensual" o la primera línea de las notas |
| 13 | Todas | Colores pastel en las categorías por defecto | Actualizar los colores por defecto en `categories.repository.js` | Baja | Pendiente: el selector ya ofrece la paleta pastel |
| 14 | Eventos | Categorías por defecto de eventos | Crear categorías por defecto para `module = 'events'` | Baja | Pendiente: sin categoría se usa un color neutro y "Sin categoría" |
| 15 | Tareas | Editar la duración de una tarea | Agregar `duration` al validador y a `allowedFields` de `PUT /tasks/:id` | Baja | **Resuelto:** `PUT /tasks/:id` acepta `duration` (1 a 1440 minutos; `null` la quita), con la misma regla que al crear |
| 16 | Inicio | "Mi journal" | El mismo CRUD de #6 | Baja | Pendiente |
| 17 | Inicio | Orden de los widgets en el servidor | Tabla `user_preferences (user_id, pref_key, value JSON)` y `GET/PUT /api/preferences/:key` | Baja | Pendiente: se guarda en el navegador (localStorage) |
| 18 | Todas | Perfil propio sin pasar por el dashboard | `GET /api/users/me` → `{ id, name, email }` | Baja | Pendiente: el nombre se toma de `GET /dashboard` |
| 19 | Eventos | Accesos "Reuniones" y "Lugares" | Columna `type` en `events` y `GET /api/events/locations` con los lugares usados | Baja | Pendiente |
| 20 | Hábitos | Unidad del conteo ("vasos", "tazas") | Columna `unit` en `habits` | Baja | **Resuelto** |
| 21 | Hábitos | Pantalla de estadísticas | Se construye con #1, sin endpoint propio | Baja | Pendiente (sección 3) |
| 22 | Finanzas | Reportes por período o categoría | `GET /api/expenses/report?from=&to=&groupBy=category\|month`; primero falta definir la pantalla | Baja | Pendiente |
| 23 | Hábitos | Días anteriores que se pueden registrar | Regla: hoy y hasta 6 días atrás (7 en total) | Baja | **Resuelto:** la API (`LOG_WINDOW_DAYS = 7`) y la interfaz (`HABIT_LOG_WINDOW_DAYS = 7`) aplican la misma regla |
| 24 | Hábitos | Eliminar hábitos con cuidado | Confirmar antes de eliminar, permitir restaurar un hábito eliminado (hoy el borrado es lógico y no se puede deshacer desde la app) y agregar la llave foránea de `habit_completions` (ver #24 en la sección 5) | Media | Pendiente |
| 25 | Eventos | Cancelar o eliminar un evento repetido: "solo este" o "de aquí en adelante" | Parámetro `scope` en `PATCH /events/:id/status` y `DELETE /events/:id`, como ya existe en los pagos recurrentes. Hoy cancelar corta la serie, porque la siguiente repetición solo se crea al completar la actual | Media | Pendiente |
| 26 | Eventos | Formato de fecha distinto al de tareas y movimientos | Ver sección 5 | Baja | Pendiente |
| 27 | Autenticación | Recuperación de contraseña sin envío de correo | Ver sección 5 | Alta antes de producción | Pendiente |
| 28 | App móvil (AA6) | CORS de la API implantada para la app Capacitor | Agregar el origen `https://localhost` a `CORS_ORIGIN` del ambiente de implantación. Ver sección 5 | Alta antes de publicar la app | Pendiente |
| 32 | Todas | Fechas y horas guardadas en UTC (`habit_completions.completed_at`, `tasks.creation_date` y las demás que usan `NOW()` o `CURRENT_TIMESTAMP`) | Escribir la hora de Bogotá desde la API (`getNowInBogota()`, como `tasks.completed_at` y `task_day_completions.completed_at`) o fijar la zona de la conexión. Ver sección 5 | Media | Pendiente |
| 33 | Desarrollo | Base local de pruebas | Ver sección 5 | Alta | Pendiente |
| 34 | Tareas | Marcar los días de una tarea en modo diario desde la interfaz | La API ya lo permite (`PUT`/`DELETE /tasks/:id/days/:date`, `completedDays` en la respuesta, `tasksService.setDay` en el frontend); faltan el campo en el formulario (rango y modo) y el check por día en las filas | Media | **Resuelto (Fase 3):** el formulario tiene "¿Cuándo?" (un día o varios) y "¿Cómo se completa?"; el check de la fila marca el día visto y el detalle tiene "Completar toda la tarea" |
| 35 | Eventos | "Día N de M" en los eventos de varios días | Los selectores ya lo calculan (`formatEventRangeDay`, `rangeDay` y `timeLabel` en `selectGridDay`); falta mostrarlo en `EventsWeb` y `EventsMobile`, y el campo de fecha final en el formulario | Media | **Resuelto (Fase 3):** las filas de la agenda y de Eventos muestran "Día N de M" (`RangeTag`) y el formulario tiene la fecha final en "¿Cuándo?" |
| 36 | Postman | Peticiones de la Fase 1 en la colección | Agregar a `tools/postman/build-collection.js`: crear una tarea con rango (`end_date`, `completionMode: "daily"`), `PUT /tasks/:id/days/:date`, `DELETE /tasks/:id/days/:date` y los casos de error (día futuro, fuera del rango, tarea en modo `once`, rango más largo que la repetición). También un evento con rango y duración mayor a 1440 | Media | **Resuelto en parte (Fase 3):** carpeta "Rango y modo diario" en Tareas (crear con rango, marcar y desmarcar días, día repetido sin duplicar, día futuro, fuera del rango, fecha inválida y tarea en modo `once`). Falta el evento con rango y duración mayor a 1440 |
| 37 | Tareas (API) | El campo de la fecha no se llama igual al crear y al editar | Ver sección 5. Revisar en la Fase 3 | Baja | Pendiente |
| 38 | Eventos | Estado propio "no asistió" | Hoy "No asistí" (tarjeta Revisa) guarda el evento como `cancelado`, que ya no cuenta como pasado sin marcar. Un estado `no_asistio` en `events.status` (migración SQL y validación de la API) permitiría distinguir "lo cancelé antes" de "no fui" en estadísticas | Baja | Pendiente |
| 39 | Calendario | Pantalla `/calendar` (mes, semana y día con tareas, eventos, pagos y hábitos) | ENTREGA_FASE3 3.9 y 4.7 | Media | **Resuelto en versión reducida (v1.3):** vistas Mes y Día, filtros, puntos por tipo, franja de varios días, rejilla web con etiquetas y "+N más", panel del día y "Nueva actividad" en el día elegido. `FEATURES.calendar` en `true`. Sale de lo que ya se carga (selectores en `calendarSelectors.js`), sin endpoint nuevo. Falta lo de #40, #41 y #42 |
| 40 | Calendario | Vista Semana | El segmento de `/calendar` solo tiene Día y Mes. Falta la vista Semana del diseño (Calendario · semana.png) | Media | Pendiente |
| 41 | Calendario (API) | `GET /calendar?from&to` | Hoy el Calendario pide todas las tareas, eventos, recordatorios y recurrentes, y arma el mes en el cliente; el avance de hábitos sí se pide por mes (`/habits/progress`). Un endpoint por rango evitaría traer todo cuando haya muchos datos. Los pagos solo muestran los recordatorios pendientes y la próxima fecha de cada recurrente: los meses siguientes no se proyectan | Baja | Pendiente |
| 42 | Calendario, Finanzas | "Nueva actividad" → "Movimiento" desde el Calendario no toma el día elegido | El formulario de movimiento (`ExpenseFormModal`) no recibe una fecha inicial; tareas y eventos sí la reciben | Baja | Pendiente |

## 2. Funciones ocultas con bandera

Desde la Fase 1 estos botones y accesos no se muestran (antes avisaban "Próximamente"). Cada uno tiene su bandera en `ritmo-frontend/src/constants/features.js`, en `false`; al ponerla en `true` vuelve a aparecer.

| Botón o dato | Dónde aparece | Bandera | Depende de |
|---|---|---|---|
| Campana de notificaciones | Todas las pantallas (web y móvil) | `notifications` | #7 |
| Mi journal | Menú lateral del Inicio y de Hábitos | `journal` | #16 |
| Buscar | Inicio y Tareas web | `search` | #8 |
| Editar "Tu frase de hoy" | Inicio web | `editQuotes` | #6 |
| Estadísticas / Progreso | Hábitos web / Hábitos móvil | `habitStats` | #21 |
| Reuniones y Lugares | Menú lateral de Eventos web | `meetings`, `places` | #19 |
| Reportes | Menú lateral de Finanzas web | `reports` | #22 |
| Fila "Recordatorio" | Detalle de evento | `eventReminder` | #9 |
| Deltas junto a las cifras | Encabezados de Tareas y Eventos web | `taskDeltas`, `eventDeltas` | #5 |

`calendar` (Calendario: píldora de Tareas y Eventos móvil, widget del Inicio web, menú y rail web) ya está en `true` desde la v1.3 (#39).

Los datos que faltan se siguen mostrando con "—" y "Próximamente" (por ejemplo, las cifras de rachas y constancia de Hábitos, sección 3).

## 3. Hábitos: rachas, constancia y estadísticas en pantalla

La API ya guarda y entrega todo lo necesario (`GET /api/habits/progress` y `GET /api/habits/stats`); falta mostrarlo en la interfaz.

| Dónde | Qué falta mostrar con datos reales |
|---|---|
| Hábitos web | Cifras "Días de racha", "Esta semana" y "Mejor racha"; racha de cada tarjeta; semana en círculos de los días anteriores; mapa "Constancia" de las últimas 5 semanas |
| Hábitos móvil | Racha de cada hábito, semana anterior en anillos y constancia |
| Inicio y Hoy | Burbuja de racha y burbuja "agua" (conteo del hábito de agua) |
| Hábitos web y móvil | Pantalla de estadísticas ("Estadísticas" en web, "Progreso" en móvil), #21 |

También queda pendiente en el Inicio:

- Registrar un día anterior desde el Inicio (hoy solo desde el calendario de Hábitos).
- El widget de Hábitos del Inicio lista también los hábitos que no tocan hoy. Si se tocan, la API responde que el hábito no aplica ese día, y además cuentan en el total. Conviene ocultarlos o mostrarlos como "No toca hoy", igual que en Hábitos.

## 4. Orden recomendado

1. **#33 · Base local de pruebas.** Hasta tenerla, cualquier prueba manual escribe en la base de producción.
2. **Sección 3 · Rachas y constancia en pantalla.** No necesita cambios en la base de datos y completa las pantallas de Hábitos e Inicio.
3. **#27 · Correo de recuperación de contraseña.** Necesario antes de publicar en producción.
4. **#24 y #25 · Eliminar hábitos y eventos repetidos.** Cambian cómo se borran o cancelan datos del usuario.
5. **#40 · Vista Semana del Calendario** (Mes y Día ya están, #39).
6. **#5 (lo que falta) y #32 · `completed_at` en eventos y una sola zona horaria para todo lo que se guarda.** Habilita la actividad por horas y las comparaciones semanales; revisar el vencimiento de los tokens antes de #27.
7. **#36 · Evento con rango en Postman** (lo de tareas ya está).
8. **Arreglos rápidos:** #13 y #14 (colores y categorías por defecto), #26 (formato de fecha).
9. **#9 · Recordatorio de eventos.**
10. **#4 y #3 · Eventos en `todayRitmo` y resumen por mes.** El cliente ya los calcula; solo ahorran trabajo.
11. **#17 y #18 · Preferencias y perfil.**
12. **#6 y #16 · Journal.**
13. **#37 · Nombres de los campos del contrato (Fase 3).**
14. **Resto, que primero necesita definir la pantalla o tiene poco uso:** #7, #8, #10, #11, #19, #21 y #22.

## 5. Detalle de los pendientes nuevos

### #24 · Eliminar hábitos

- El borrado es lógico (`deleted_at`): los datos siguen en la base, pero no hay forma de restaurar un hábito eliminado desde la app.
- La tabla `habit_completions` no tiene llave foránea hacia `habits`. Hoy la API lo compensa: valida el hábito antes de escribir, filtra los eliminados al leer y nunca borra físicamente. Pero la base no impide registros huérfanos o de otro usuario si se escribe por fuera de la API.
- Propuesta: llave compuesta `(habit_id, user_id)` → `habits(id, user_id)`, después de comprobar que no haya registros huérfanos, y una opción "Restaurar" para los hábitos eliminados.

### #25 · Eventos repetidos

- La siguiente repetición de un evento se crea al marcar el actual como realizado. Si se cancela, no se crea la siguiente y la serie termina.
- Observación menor: `getNextDate` (`src/utils/recurrence.js`) devuelve una fecha equivocada si no recibe el día de referencia. Hoy no ocurre, porque ese día siempre se guarda al activar la repetición.

### #26 · Formato de fecha en eventos

La API devuelve la fecha de los eventos con hora y la de las tareas y los movimientos sin hora.

| Módulo | Campo | Ejemplo de respuesta | Tipo de columna |
|---|---|---|---|
| Eventos | `eventDate` | `2026-11-29 00:00:00` | `events.event_date` es `DATETIME` |
| Tareas | `dueDate` | `2026-11-29` | `tasks.due_date` es `DATE` |
| Movimientos | `expenseDate` | `2026-11-29` | `expenses.expense_date` es `DATE` |

- **Por qué:** la conexión usa `dateStrings: true`, así que MySQL devuelve cada fecha como texto según el tipo de su columna. La hora del evento se guarda aparte, en `event_time`, de modo que la parte `00:00:00` de `event_date` no se usa.
- **Impacto:** los datos son correctos, pero quien consuma la API tiene que recortar la fecha de los eventos. La colección de Postman compara solo los primeros 10 caracteres de `eventDate`.
- **Propuesta:** devolver `eventDate` como `YYYY-MM-DD` con `DATE_FORMAT(event.event_date, '%Y-%m-%d')` en las consultas de `events.repository.js`, o cambiar la columna a `DATE` con una migración. Después revisar el frontend y la app móvil por si recortan la fecha, y quitar el recorte en la colección (`tools/postman/build-collection.js`).

### #27 · Recuperación de contraseña sin envío de correo

- **Qué pasa:** `POST /api/auth/forgot-password` crea el token de recuperación, pero no lo envía a ninguna parte. Solo se imprime en la consola del servidor cuando `NODE_ENV=development` (`src/modules/auth/auth.service.js`). En producción el token no llega al usuario, así que la recuperación de contraseña no funciona.
- **Lo que ya está bien:** el token no viaja en la respuesta HTTP, vence a los 15 minutos, se guarda con hash, invalida los anteriores y la respuesta es la misma exista o no el correo. Las rutas tienen límite de 5 solicitudes cada 15 minutos por IP.
- **Propuesta:** enviar un correo con el enlace de restablecimiento (por ejemplo, `https://<dominio>/reset-password?token=...`) con un servicio SMTP o una API de correo transaccional. Las credenciales del servicio van en variables de entorno, nunca en el código. Hasta que exista, conviene ocultar el enlace "Olvidé mi contraseña" en producción o indicar que se pida el cambio a soporte.

### #28 · CORS de la API implantada para la app móvil (AA6)

- **Qué pasa:** la app móvil de Android (Capacitor, `com.rojasdev.ritmo`) es la misma app web dentro de una APK. El WebView la sirve desde el origen `https://localhost`, y la API solo acepta los orígenes de `CORS_ORIGIN` (por defecto `http://localhost:5173`). Si ese origen no está permitido, la app no puede llamar a la API.
- **Qué hacer en la implantación (AA6):** en las variables de entorno del ambiente de implantación, `CORS_ORIGIN` debe incluir, separados por comas, el dominio público del frontend web y `https://localhost` para la app móvil. Es solo configuración: no cambia el código de la API.
- **En desarrollo** pasa lo mismo con la API local: hay que agregar `https://localhost` al `CORS_ORIGIN` del `.env` del backend para probar la APK de debug.

### #32 · Fechas y horas guardadas en UTC

- **Qué pasa:** `NOW()`, `CURRENT_TIMESTAMP` y `CURDATE()` dan la hora del servidor de la base, que en TiDB es UTC (5 horas más que Bogotá). Ejemplos comprobados:
  - Una tarea creada a las 3:36 p. m. en Bogotá quedó con `creation_date` 8:36 p. m.
  - Un hábito cumplido a las 9:00 p. m. queda con `completed_at` a las 2:00 a. m. del día siguiente.
- **Lo que no se afecta:** los días que la API calcula en Bogotá (`completion_date` de hábitos, "hoy" de tareas y eventos), así que rachas, calendario y "cumplido hoy" son correctos. `tasks.completed_at` y `task_day_completions.completed_at` ya se guardan en hora de Bogotá (la API manda `getNowInBogota()`).
- **Columnas afectadas**, revisadas en el código y en `schema.sql` (5 dic 2026):

| Columna | Dónde se escribe |
|---|---|
| `habit_completions.completed_at` | `habits.repository.js`: 4 escrituras con `CURRENT_TIMESTAMP` |
| `habit_completions.updated_at` | Valor por defecto `CURRENT_TIMESTAMP ON UPDATE` |
| `tasks.creation_date` | `tasks.repository.js` (`create` y la siguiente repetición): `NOW()` |
| `habits.creation_date` | `habits.repository.js`: `NOW()` |
| `expenses.created_at` | `expenses.repository.js` y `recurrences.repository.js`: `NOW()` |
| `expense_recurrence_occurrences.confirmed_at` y `created_at` | `recurrences.repository.js`: `NOW()`; valor por defecto `CURRENT_TIMESTAMP` |
| `expense_recurrences.created_at`, `updated_at` y `canceled_at` | Valores por defecto `CURRENT_TIMESTAMP` y `recurrences.repository.js`: `NOW()` |
| `categories.created_at` y `updated_at` | Valores por defecto `CURRENT_TIMESTAMP` |
| `deleted_at` de `tasks`, `events`, `habits`, `expenses`, `categories`, `expense_recurrences` y `users` | `NOW()` en cada borrado lógico |
| `users.registration_date` | `users.repository.js`: `CURDATE()` (entre 7:00 p. m. y medianoche de Bogotá guarda el día siguiente) |
| `users.password_changed_at` | `users.repository.js`: `NOW()` |
| `password_reset_tokens.created_at` y `used_at` | Valor por defecto `CURRENT_TIMESTAMP` y `NOW()` |

- **Riesgo para revisar (recuperación de contraseña):** `expires_at` se arma en Node (`new Date(Date.now() + 15 min)`) y mysql2 lo guarda con la zona del proceso Node. En cambio, `findValidToken` lo compara con `NOW()` de la base, que está en UTC. Si el backend corre con zona de Bogotá (por ejemplo, en local), el token quedaría vencido desde que se crea. Comprobarlo antes de #27.
- **Propuesta:**
  - Fijar una sola regla: guardar en hora de Bogotá desde la API (`getNowInBogota()`), o fijar la zona de la sesión con `SET time_zone = '-05:00'` al abrir cada conexión del pool, para que `NOW()` y `CURRENT_TIMESTAMP` den Bogotá.
  - Comparar los vencimientos con la misma referencia con que se guardaron.
  - Las filas viejas quedan en UTC: corregirlas con una migración (`- INTERVAL 5 HOUR`) o documentar desde qué fecha cambia.

### #33 · Base local de pruebas

- **Qué pasa:** la base local de XAMPP está desactualizada: no tiene `habit_completions` ni las migraciones recientes (`2026-11-08_habits-v2.sql`, `2026-12-05_ranges-and-completion.sql`). Por eso el entorno local usa la base TiDB de producción, y toda prueba manual escribe en datos reales.
- **Qué hacer:** poner al día la base local (crearla desde `schema.sql` y `seed.sql`, o aplicar las migraciones en orden) y apuntar el `.env` de desarrollo del backend a ella. Las variables las cambia la dueña del proyecto: `.env` no se toca desde el código.
- Mientras tanto, las pruebas manuales usan datos marcados como de prueba (por ejemplo, el título `PRUEBA-…`) y se borran al terminar.

### #37 · Nombre del campo de fecha en tareas

- **Qué pasa:** `POST /tasks` recibe la fecha como `date`, y `PUT /tasks/:id` la recibe como `due_date` (también acepta `date`). La respuesta la devuelve como `dueDate`. Los campos nuevos de la Fase 1 siguen convenciones distintas: `end_date` (como `start_at` y `end_at`) y `completionMode` (como `categoryId`).
- **Propuesta (Fase 3):** definir un solo estilo para los campos del cuerpo y aceptar el nombre anterior un tiempo, para no romper el frontend, la app móvil ni la colección de Postman.
- **Revisado en la Fase 3 (5 dic 2026), sin cambios en la API:** que `POST` y `PUT /tasks` acepten los dos nombres (`date` y `due_date`); después el frontend manda `date` en todas partes, y `due_date` se sigue aceptando mientras exista la APK publicada que lo usa. Cambiarlo toca el contrato, así que queda para aprobarlo aparte.

## 29. Quitar el override de tar en el frontend
`ritmo-frontend/package.json` fuerza `tar ^8.1.1` porque `@capacitor/cli` (8 y 9) aún pide `tar ^7.5.3`, que tiene una vulnerabilidad alta (GHSA-9hmx-4f52-v64x). Quitar el override cuando Capacitor dependa de tar 8 y `npm audit` siga en 0.

## 30. Quitar el override de minimatch en el backend
`ritmo-backend/package.json` fuerza `minimatch ^11.0.10` dentro de nodemon por 2 vulnerabilidades moderadas. Quitarlo cuando nodemon use minimatch 11.0.8 o superior.

## 31. Avisos de Gradle 9
La compilación Android avisa que usa funciones obsoletas, incompatibles con Gradle 9. Revisarlo al migrar Capacitor.