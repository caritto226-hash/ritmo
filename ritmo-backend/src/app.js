const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const {
	notFoundMiddleware,
	errorMiddleware,
} = require('./middlewares/error.middleware');
const usersRouter = require('./modules/users');
const authRouter = require('./modules/auth');
const tasksRouter = require('./modules/tasks');
const eventsRouter = require('./modules/events');
const expensesRouter = require('./modules/expenses');
const habitsRouter = require('./modules/habits');
const dashboardRouter = require('./modules/dashboard');
const categoriesRouter = require('./modules/categories');
const { pool } = require('./config/mysql');
const { validateEnv } = require('./config/env');

// En Vercel este archivo es la entrada de la función (server.js no se ejecuta):
// sin las variables obligatorias el arranque falla con un mensaje claro en los registros.
const isVercel = Boolean(process.env.VERCEL);
if (isVercel) validateEnv();

const app = express();

// Detrás del proxy de Vercel, req.ip sería la IP del proxy y todos compartirían el límite
// de intentos. Vercel reescribe X-Forwarded-For, así que se confía en un salto. En local
// no se activa: ahí cualquiera podría falsificar esa cabecera.
if (isVercel) app.set('trust proxy', 1);

// Orígenes permitidos separados por comas en CORS_ORIGIN; por defecto, el servidor de Vite.
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
	.split(',')
	.map((origin) => origin.trim())
	.filter(Boolean);

app.disable('x-powered-by');
app.use(helmet());
app.use(express.json());

app.use(
  cors({
    origin: allowedOrigins,
  })
);

// Estado de la API y de la base de datos (SELECT 1). No expone el error ni datos de conexión.
app.get('/health', async (req, res) => {
	try {
		await pool.query('SELECT 1');
		res.json({ status: 'ok', api: 'ok', database: 'ok' });
	} catch {
		res.status(503).json({ status: 'error', api: 'ok', database: 'error' });
	}
});

app.use('/api/users', usersRouter);
app.use('/api/auth', authRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/events', eventsRouter);
app.use('/api/expenses', expensesRouter);
app.use('/api/habits', habitsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/categories', categoriesRouter);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

module.exports = app;
