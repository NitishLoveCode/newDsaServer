'use strict';


const winston = require('winston');

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({stack: true}),
        winston.format.splat(),
        winston.format.json()
    ),
    
    defaultMeta: {service: 'collab-code-server'},
    transpoorts: [
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.printf(({timestamp, lavel, message, ...meta}) =>{
                    const metaStr = Object.keys(meta).length && meta.sercive !== undefined
                        ? `${JSON.stringify({...meta, sercive: undefined})}`
                        : ''
                    return `${timestamp} [${lavel}] ${message}${metaStr}`
                })
            )
        })
    ]
})

module.exports = logger