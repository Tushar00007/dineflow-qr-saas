const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../config/db');

let ioInstance = null;

function initSocketServer(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientUrl.split(',').map((s) => s.trim()),
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      credentials: true
    }
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (token) {
        const payload = jwt.verify(token, env.jwt.secret);
        const users = await db.query(
          `SELECT u.id, u.restaurant_id, r.name AS role_name
           FROM users u
           INNER JOIN roles r ON r.id = u.role_id
           WHERE u.id = ? AND u.is_active = 1 AND u.deleted_at IS NULL
           LIMIT 1`,
          [payload.sub]
        );
        if (users.length && users[0].restaurant_id) {
          socket.data.user = {
            userId: users[0].id,
            restaurantId: users[0].restaurant_id,
            roleName: users[0].role_name
          };
        }
      }
    } catch (_err) {
      // Allow anonymous customer sockets; they must verify QR token via join:table / join:order
    }
    next();
  });

  ioInstance.on('connection', (socket) => {
    if (socket.data.user) {
      const { restaurantId, roleName, userId } = socket.data.user;
      if (['restaurant_owner', 'restaurant_manager', 'waiter'].includes(roleName)) {
        socket.join(`restaurant:${restaurantId}:admin`);
        socket.join(`restaurant:${restaurantId}:staff:${userId}`);
      }
      if (['restaurant_owner', 'restaurant_manager', 'kitchen_staff'].includes(roleName)) {
        socket.join(`restaurant:${restaurantId}:kds`);
      }
    }

    socket.on('join:table', async (payload = {}, ack) => {
      try {
        const { restaurantSlug, tableToken } = payload;
        if (!restaurantSlug || !tableToken) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Missing restaurantSlug or tableToken' });
          return;
        }
        const rows = await db.query(
          `SELECT tqt.restaurant_id, tqt.table_id
           FROM table_qr_tokens tqt
           INNER JOIN restaurants r ON r.id = tqt.restaurant_id
           INNER JOIN restaurant_tables rt ON rt.id = tqt.table_id
           WHERE r.slug = ? AND r.is_active = 1 AND r.deleted_at IS NULL
             AND tqt.token = ? AND tqt.is_active = 1 AND tqt.revoked_at IS NULL
             AND rt.is_active = 1 AND rt.deleted_at IS NULL
           LIMIT 1`,
          [restaurantSlug, tableToken]
        );
        if (!rows.length) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Invalid QR token' });
          return;
        }
        const room = `restaurant:${rows[0].restaurant_id}:table:${rows[0].table_id}`;
        socket.join(room);
        if (typeof ack === 'function') ack({ ok: true, room });
      } catch (_err) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Failed to join table room' });
      }
    });

    socket.on('join:order', async (payload = {}, ack) => {
      try {
        const { restaurantSlug, tableToken, orderNumber } = payload;
        if (!restaurantSlug || !tableToken || !orderNumber) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Missing order room parameters' });
          return;
        }
        const rows = await db.query(
          `SELECT o.id, o.order_number, o.restaurant_id
           FROM orders o
           INNER JOIN restaurants r ON r.id = o.restaurant_id
           INNER JOIN table_qr_tokens tqt ON tqt.table_id = o.table_id AND tqt.restaurant_id = o.restaurant_id
           WHERE r.slug = ? AND tqt.token = ? AND tqt.is_active = 1 AND tqt.revoked_at IS NULL
             AND o.order_number = ? AND o.deleted_at IS NULL
           LIMIT 1`,
          [restaurantSlug, tableToken, orderNumber]
        );
        if (!rows.length) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Order not found for table QR' });
          return;
        }
        const room = `order:${rows[0].restaurant_id}:${rows[0].order_number}`;
        socket.join(room);
        if (typeof ack === 'function') ack({ ok: true, room });
      } catch (_err) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Failed to join order room' });
      }
    });
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

function emitOrderEvent(restaurantId, tableId, orderNumber, eventName, payload) {
  if (!ioInstance) return;
  ioInstance.to(`restaurant:${restaurantId}:admin`).emit(eventName, payload);
  ioInstance.to(`restaurant:${restaurantId}:kds`).emit(eventName, payload);
  if (tableId) {
    ioInstance.to(`restaurant:${restaurantId}:table:${tableId}`).emit(eventName, payload);
  }
  if (orderNumber) {
    ioInstance.to(`order:${restaurantId}:${orderNumber}`).emit(eventName, payload);
  }
}

function emitServiceRequestEvent(restaurantId, tableId, assignedStaffId, eventName, payload) {
  if (!ioInstance) return;
  ioInstance.to(`restaurant:${restaurantId}:admin`).emit(eventName, payload);
  if (assignedStaffId) {
    ioInstance.to(`restaurant:${restaurantId}:staff:${assignedStaffId}`).emit(eventName, payload);
  }
  if (tableId) {
    ioInstance.to(`restaurant:${restaurantId}:table:${tableId}`).emit(eventName, payload);
  }
}

function emitTableEvent(restaurantId, eventName, payload) {
  if (!ioInstance) return;
  ioInstance.to(`restaurant:${restaurantId}:admin`).emit(eventName, payload);
}

module.exports = {
  initSocketServer,
  getIO,
  emitOrderEvent,
  emitServiceRequestEvent,
  emitTableEvent
};
