require('dotenv').config();

const { createServer } = require('http');
const app = require('./app');
const connectDB = require('./config/db');
const initSocket = require('./socket');

const PORT = process.env.PORT || 4000;

const validateEnv = () => {
  const requiredVars = [
    'MONGO_URL',
    'JWT_SECRET',
    'CLOUDINARY_CLOUD_NAME',
    'CLOUDINARY_API_KEY',
    'CLOUDINARY_API_SECRET',
  ];
  const missingVars = requiredVars.filter((key) => !process.env[key]);

  if (missingVars.length > 0) {
    console.error(
      `Missing required environment variable(s): ${missingVars.join(', ')}`
    );
    process.exit(1);
  }
};

const startServer = async () => {
  try {
    validateEnv();
    await connectDB();

    const httpServer = createServer(app);
    const io = initSocket(httpServer);
    app.set('io', io);

    httpServer.listen(PORT, () => {
      console.log(`server running at ${PORT}`);
    });
  } catch (error) {
    console.error('Server startup failed:', error.message);
    process.exit(1);
  }
};

startServer();
