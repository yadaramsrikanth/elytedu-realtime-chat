const express = require('express');
const cors = require('cors');
const authRoutes = require('./modules/auth/auth.routes');
const usersRoutes = require('./modules/users/users.routes');
const chatRoutes = require('./modules/chat/chat.routes');
const notFoundMiddleware = require('./middlewares/notFound.middleware');
const errorMiddleware = require('./middlewares/error.middleware');
const { sendSuccess } = require('./utils/apiResponse');

const app = express();
const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

app.use(
  cors({
    origin: [
      'http://localhost:5173',
      'http://localhost:5174',
      'https://elytedu-realtime-chat-1.onrender.com/',
    ],
    credentials: true,
  })
);
app.use(express.json());

app.get(['/health', '/api/v1/health'], (_req, res) => {
  return sendSuccess(res, 200, 'Server is healthy.');
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', usersRoutes);
app.use('/api/v1/chat', chatRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

module.exports = app;
