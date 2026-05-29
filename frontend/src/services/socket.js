import { io } from 'socket.io-client';

const SOCKET_SERVER_URL = 'http://localhost:5000';
let socket = null;

export const connectSocket = (userId) => {
  if (socket) return socket;

  socket = io(SOCKET_SERVER_URL, {
    transports: ['websocket'],
    upgrade: false
  });

  socket.on('connect', () => {
    console.log(`Connected to CryptoVault socket node: ${socket.id}`);
    
    // Perform authentication handshake
    if (userId) {
      socket.emit('auth_handshake', userId);
    }
  });

  socket.on('disconnect', () => {
    console.log('Disconnected from socket service.');
  });

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
    console.log('Socket link terminated.');
  }
};

export const getSocket = () => socket;
