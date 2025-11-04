import mongoose from 'mongoose';
import logger from '../utils/logger.js';
import redis from 'redis';

class Database {
  constructor() {
    this.mongoConnection = null;
    this.redisClient = null;
    this.isConnected = false;
  }

  async connectMongoDB() {
    try {
      const MONGODB_URI = process.env.NODE_ENV === 'test' 
        ? process.env.MONGODB_TEST_URI 
        : process.env.MONGODB_URI;

      if (!MONGODB_URI) {
        throw new Error('MongoDB connection string not found in environment variables');
      }

      // Connection options for production
      const options = {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        bufferCommands: false,
        bufferMaxEntries: 0,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        family: 4,
        retryWrites: true,
        retryReads: true,
      };

      this.mongoConnection = await mongoose.connect(MONGODB_URI, options);

      logger.info(`✅ MongoDB Connected: ${this.mongoConnection.connection.host}`);
      this.isConnected = true;

      // Connection event handlers
      mongoose.connection.on('error', (err) => {
        logger.error('MongoDB connection error:', err);
        this.isConnected = false;
      });

      mongoose.connection.on('disconnected', () => {
        logger.warn('MongoDB disconnected');
        this.isConnected = false;
      });

      mongoose.connection.on('reconnected', () => {
        logger.info('MongoDB reconnected');
        this.isConnected = true;
      });

      mongoose.connection.on('connecting', () => {
        logger.info('Connecting to MongoDB...');
      });

      mongoose.connection.on('connected', () => {
        logger.info('MongoDB connected successfully');
        this.isConnected = true;
      });

    } catch (error) {
      logger.error('MongoDB connection failed:', error);
      process.exit(1);
    }
  }

  async connectRedis() {
    try {
      this.redisClient = redis.createClient({
        url: process.env.REDIS_URL,
        password: process.env.REDIS_PASSWORD,
        socket: {
          connectTimeout: 60000,
          lazyConnect: true,
        },
      });

      this.redisClient.on('error', (err) => {
        logger.error('Redis Client Error:', err);
      });

      this.redisClient.on('connect', () => {
        logger.info('✅ Redis Client Connected');
      });

      this.redisClient.on('ready', () => {
        logger.info('✅ Redis Client Ready');
      });

      this.redisClient.on('end', () => {
        logger.warn('Redis Client Disconnected');
      });

      await this.redisClient.connect();

    } catch (error) {
      logger.error('Redis connection failed:', error);
      // Don't exit process for Redis failure
    }
  }

  async disconnect() {
    try {
      if (this.mongoConnection) {
        await mongoose.disconnect();
        logger.info('MongoDB connection closed');
      }

      if (this.redisClient) {
        await this.redisClient.quit();
        logger.info('Redis connection closed');
      }
    } catch (error) {
      logger.error('Error disconnecting databases:', error);
    }
  }

  getMongoConnection() {
    return this.mongoConnection;
  }

  getRedisClient() {
    return this.redisClient;
  }

  healthCheck() {
    return {
      mongodb: this.isConnected ? 'healthy' : 'unhealthy',
      redis: this.redisClient?.isOpen ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
    };
  }
}

// Create singleton instance
const database = new Database();

// Graceful shutdown
const gracefulShutdown = async (signal) => {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);
  
  try {
    await database.disconnect();
    logger.info('Database connections closed gracefully');
    process.exit(0);
  } catch (error) {
    logger.error('Error during graceful shutdown:', error);
    process.exit(1);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

export default database;