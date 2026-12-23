const mongoose = require('mongoose');

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

const sanitizeErrorMessage = (message) => {
  if (!message || typeof message !== 'string') {
    return 'Unknown database error';
  }
  return message.replace(/mongodb(\+srv)?:\/\/[^\s'"]+/gi, 'mongodb[REDACTED]');
};

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri || mongoUri.trim() === '') {
    throw new Error('MONGODB_URI is not defined in backend/.env');
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });

    console.log(
      `MongoDB connected successfully (database: ${conn.connection.name || 'default'})`
    );

    return conn;
  } catch (error) {
    const safeMessage = sanitizeErrorMessage(error.message);
    throw new Error(`MongoDB connection failed: ${safeMessage}`);
  }
};

const getDBStatus = () => {
  const state = mongoose.connection.readyState;
  const connected = state === 1;

  return {
    connected,
    status: READY_STATE_LABELS[state] || 'unknown',
    ...(connected && mongoose.connection.name
      ? { name: mongoose.connection.name }
      : {}),
  };
};

module.exports = {
  connectDB,
  getDBStatus,
};
