const { Server } = require('socket.io');

let io = null;
const userSockets = new Map(); // Maps userId -> Array of socket IDs

function init(server) {
  io = new Server(server, {
    cors: {
      origin: '*', // Allow all origins in dev, can restrict in production
      methods: ['GET', 'POST']
    }
  });

  io.on('connection', (socket) => {
    console.log(`Socket Client Connected: ${socket.id}`);

    // Join room of specific user for direct private updates
    socket.on('auth_handshake', (userId) => {
      if (userId) {
        socket.join(userId.toString());
        
        if (!userSockets.has(userId)) {
          userSockets.set(userId, []);
        }
        userSockets.get(userId).push(socket.id);
        
        console.log(`User socket registered: user ${userId} -> socket ${socket.id}`);
      }
    });

    socket.on('disconnect', () => {
      console.log(`Socket Client Disconnected: ${socket.id}`);
      
      // Clean up mapping
      for (const [userId, sockets] of userSockets.entries()) {
        const index = sockets.indexOf(socket.id);
        if (index !== -1) {
          sockets.splice(index, 1);
          if (sockets.length === 0) {
            userSockets.delete(userId);
          }
          break;
        }
      }
    });
  });

  return io;
}

function getIO() {
  return io;
}

/**
 * Emit real-time message directly to a specific user
 * @param {string} userId - User identifier
 * @param {string} event - Event name
 * @param {object} data - Payload
 */
function emitToUser(userId, event, data) {
  if (io) {
    io.to(userId.toString()).emit(event, data);
  }
}

/**
 * Broadcast event to all active nodes
 * @param {string} event - Event name
 * @param {object} data - Payload
 */
function broadcast(event, data) {
  if (io) {
    io.emit(event, data);
  }
}

module.exports = {
  init,
  getIO,
  emitToUser,
  broadcast
};
