// Variables sin las que la API no puede funcionar. Se validan al arrancar:
// en local desde server.js y en Vercel desde app.js (allí no se ejecuta server.js).
const REQUIRED_ENV = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'JWT_SECRET', 'JWT_EXPIRES_IN'];

function validateEnv(env = process.env) {
  const missing = REQUIRED_ENV.filter((key) => !env[key]);

  if (missing.length > 0) {
    throw new Error(`Faltan variables de entorno: ${missing.join(', ')}`);
  }
}

module.exports = {
  REQUIRED_ENV,
  validateEnv,
};
