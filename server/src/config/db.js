const mongoose = require('mongoose');

let memoryServer = null;

async function connectDB() {
  const uri = process.env.MONGO_URI && process.env.MONGO_URI.trim();
  const useFallback = process.env.USE_IN_MEMORY_DB_FALLBACK !== 'false';

  if (uri) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      console.log(`MongoDB connected: ${mongoose.connection.host}`);
      return { mode: 'external', uri };
    } catch (err) {
      console.warn(`Failed to connect to MONGO_URI (${err.message}).`);
      if (!useFallback) throw err;
    }
  }

  if (useFallback) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log(`MongoDB Memory Server started for local development: ${memUri}`);
    return { mode: 'memory', uri: memUri };
  }

  throw new Error('No MONGO_URI configured and in-memory fallback is disabled.');
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
  }
}

module.exports = { connectDB, disconnectDB };
