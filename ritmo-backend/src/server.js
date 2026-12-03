require('dotenv').config();

const { validateEnv } = require('./config/env');
const { connectMySQL } = require('./config/mysql');

const PORT = process.env.PORT || 3000;

// Arranque local (npm run dev / npm start). En Vercel no se usa: la entrada es src/app.js.
async function startServer() {
  try {
    validateEnv();

    await connectMySQL();
    console.log('MySQL connection established');

    const app = require('./app');

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();