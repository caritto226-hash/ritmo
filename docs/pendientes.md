# Funcionalidades pendientes

Lo que Ritmo todavía no hace, o hace a medias. La interfaz ya tiene su lugar para cada función: mientras falte el dato, el componente se muestra completo con "—" y la etiqueta "Próximamente", sin datos inventados.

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
| 5 | Tareas, Eventos, Hoy | "Completadas por día", diferencias contra la semana anterior y actividad por horas | Columna `completed_at DATETIME NULL` en `tasks` y `events`, escrita al cambiar de estado; exponer `completedAt` de los hábitos | Alta | Pendiente: hoy "Completadas por día" usa la fecha de la tarea o del evento, y el widget Actividad de Hoy (móvil) se quitó: sus barras por hora no tenían datos y sus cifras repetían "Tu ritmo de hoy". Vuelve cuando exista `completed_at` (el gráfico `HourBars` sigue en `/dev/ui`) |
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
| 15 | Tareas | Editar la duración de una tarea | Agregar `duration` al validador y a `allowedFields` de `PUT /tasks/:id` | Baja | Pendiente: la duración solo se guarda al crear |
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

## 2. Botones "Próximamente" de la interfaz

Al tocarlos muestran el aviso "Próximamente". Cada uno depende del pendiente indicado.

| Botón | Dónde aparece | Depende de |
|---|---|---|
| Campana de notificaciones | Todas las pantallas (web y móvil) | #7 |
| Mi journal | Menú lateral general y de Hábitos | #16 |
| Buscar | Inicio web | #8 |
| Buscar | Tareas web | #8 |
| Editar "Tu frase de hoy" | Inicio web | #6 |
| Estadísticas | Hábitos web | #21 |
| Progreso | Hábitos móvil | #21 |
| Reuniones | Menú lateral de Eventos web | #19 |
| Lugares | Menú lateral de Eventos web | #19 |
| Reportes | Menú lateral de Finanzas web | #22 |

Además de esos botones, hay datos que se muestran con "—" y "Próximamente": el recordatorio de la tarjeta de evento (#9), la actividad por horas (#5) y las cifras de rachas y constancia de Hábitos (sección 3).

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

1. **Sección 3 · Rachas y constancia en pantalla.** No necesita cambios en la base de datos y completa las pantallas de Hábitos e Inicio.
2. **#27 · Correo de recuperación de contraseña.** Necesario antes de publicar en producción.
3. **#24 y #25 · Eliminar hábitos y eventos repetidos.** Cambian cómo se borran o cancelan datos del usuario.
4. **#5 · `completed_at` en tareas y eventos.** Columna nueva; habilita la actividad por horas y las comparaciones semanales.
5. **Arreglos rápidos:** #15 (editar duración), #13 y #14 (colores y categorías por defecto), #26 (formato de fecha).
6. **#9 · Recordatorio de eventos.**
7. **#4 y #3 · Eventos en `todayRitmo` y resumen por mes.** El cliente ya los calcula; solo ahorran trabajo.
8. **#17 y #18 · Preferencias y perfil.**
9. **#6 y #16 · Journal.**
10. **Resto, que primero necesita definir la pantalla o tiene poco uso:** #7, #8, #10, #11, #19, #21 y #22.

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

## 29. Quitar el override de tar en el frontend
`ritmo-frontend/package.json` fuerza `tar ^8.1.1` porque `@capacitor/cli` (8 y 9) aún pide `tar ^7.5.3`, que tiene una vulnerabilidad alta (GHSA-9hmx-4f52-v64x). Quitar el override cuando Capacitor dependa de tar 8 y `npm audit` siga en 0.

## 30. Quitar el override de minimatch en el backend
`ritmo-backend/package.json` fuerza `minimatch ^11.0.10` dentro de nodemon por 2 vulnerabilidades moderadas. Quitarlo cuando nodemon use minimatch 11.0.8 o superior.

## 31. Avisos de Gradle 9
La compilación Android avisa que usa funciones obsoletas, incompatibles con Gradle 9. Revisarlo al migrar Capacitor.