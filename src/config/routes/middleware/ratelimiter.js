
const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const redisClient = require('../config/redis');

const createUrlLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,        // 15 minutes
  max: 50,                         // limit each IP to 50 create requests per window
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    sendCommand: (...args) => redisClient.call(...args),
  }),
  message: { error: 'Too many requests, please try again later.' },
});

module.exports = { createUrlLimiter };
