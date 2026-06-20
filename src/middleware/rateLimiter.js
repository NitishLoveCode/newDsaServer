'use strict';

const rateLimit = require('express-rate-limit');


const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 60_000; // 60 seconds
const globalMax = parseInt(process.env.RATE_LIMIT_MAX, 10) || 15; // 15 requests per minute
const runCodeMax = parseInt(process.env.RUN_CODE_MAX, 10) || 10; // 10 requests per minute
const message = process.env.RATE_LIMIT_MESSAGE || 'Too many requests, please try again later';

const globalLimiter = rateLimit({
    windowMs, // 60 seconds
    max: globalMax, // 15 requests per minute
    message: {
        status: 429, // Too Many Requests
        message: message, // Too many requests, please try again later
        timestamp: Date.now(),
        
    }
});

const runCodeLimiter = rateLimit({
    windowMs, // 60 seconds
    max: runCodeMax, // 10 requests per minute
    message: {
        status: 429, // Too Many Requests
        message: message, // Too many requests, please try again later
        timestamp: Date.now(),
        
    }
});


module.exports = {
    globalLimiter,
    runCodeLimiter,
}
