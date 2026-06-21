require('dotenv').config();


const http = require('http');
const createApp = require('./app');
const {initSocket} = require('./sockets/index');
const logger = require('./utils/logger');

const PORT = parseInt(process.env.PORT, 10) || 30000;

const app = createApp();
const httpServer = http.createServer(app);
const io = initSocket(httpServer);


httpServer.listen(PORT, () => {
    logger.info(`Server is running on port ${PORT}`, {
        env: process.env.NODE_ENV,
        pistonUrl: process.env.PISTON_URL
    });
});




function shutdown(signal){
    logger.info(`Received ${signal} signal, shutting down...`);
    io.close(() => logger.info('Socket.io closed'));
    httpServer.close((error) => {
        if(error){
            logger.error('Error closing http server', {message: error.message});
        }
        logger.info('Http server closed');
        process.exit(0);
    })
    setTimeout(() =>{
        logger.warn('Forced shutdown after 10 seconds');
        process.exit(1);
    }, 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (error) => {
    logger.error('Uncaught exception', {message: error.message});
    process.exit(1);
});
process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled rejection', {reason: promise && reason.message ? reason.message : String(reason)});
    shutdown('unhandledRejection');
});


module.exports = {
    app,
    httpServer,
    io
};










