const mysql = require('mysql2/promise');

// DB_SSL=true cifra la conexión con TLS y verifica el certificado del servidor contra las
// autoridades de confianza de Node (configuración recomendada para TiDB Cloud Starter con mysql2).
// Sin la variable, o con cualquier otro valor, se conecta sin TLS como en desarrollo local.
function buildSslConfig(env = process.env) {
  if (String(env.DB_SSL || '').trim().toLowerCase() !== 'true') return undefined;
  return {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true,
  };
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: Number(process.env.DB_PORT) || 3306,
  ssl: buildSslConfig(),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // DATE llega como "YYYY-MM-DD" y DATETIME como "YYYY-MM-DD HH:mm:ss", tal como están guardados.
  // Así no se corre la hora (09:00 ya no se muestra como 14:00) ni el día.
  dateStrings: true,
});

async function connectMySQL() {
  await pool.query('SELECT 1');
  return true;
}

module.exports = {
  pool,
  connectMySQL,
  buildSslConfig,
};