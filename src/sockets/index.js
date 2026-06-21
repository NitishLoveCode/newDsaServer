'use strict';


const {Server} = require('socket.io')
const logger = require('../utils/logger');
const {registerRoomHandlers, handleDisconnect} = require('./roomHandler')
const {registerWebRTCHandler} = require('../sockets/webrtcHandler')



function buildCorsOrigin(){
    const row = process.env.CORS_ORIGIN || '*';
    if(row === '*'){
        return '*'
    }
    return row.split(',').map((s) => s.trim()).filter(Boolean)
}

function initSocket(httpServer){
    const io = new Server(httpServer, {
        cors:{
            origin: buildCorsOrigin(),
            methods: ['GET', 'POST'],
            credentials: true
        },
        pingTimeout: 30_000,
        pingInterval: 25_000,
        maxHttpBufferSize: 1e6
    })

    io.on('connection', (socket) =>{
        logger.info('socket connected', {socketId: socket.id});

        socket.emit('connected', {socketId: socket.id}) // Emmiting when user for the frist time connected to socket server.

        registerRoomHandlers(io, socket);
        registerWebRTCHandler(io, socket);

        socket.on('disconnect', (reason) => {
            logger.info('Socket disconnected', {socketId: socket.id, reason})
            handleDisconnect(io, socket)
        });

        socket.on('error', (err) =>{
            logger.error('Socket error', {socketId: socket.id, message: err.message})
        })
    })

    return io;
}

module.exports = {initSocket};

