const http = require('http');
const request = require('supertest');
const { io: ioClient } = require('socket.io-client');
const app = require('../src/app');
const db = require('../src/config/db');
const { initSocketServer, getIO } = require('../src/sockets/socketServer');
const runMigrations = require('../src/utils/runMigrations');
const runSeed = require('../src/utils/runSeed');

let httpServer;
let baseUrl;

let superAdminToken;
let ownerAToken;
let ownerBToken;
let kitchenAToken;
let waiterAToken;

beforeAll(async () => {
  await runMigrations();
  await runSeed();

  httpServer = http.createServer(app);
  initSocketServer(httpServer);
  await new Promise((resolve) => {
    httpServer.listen(0, () => {
      const { port } = httpServer.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  const login = async (email) => {
    const res = await request(httpServer)
      .post('/api/auth/login')
      .send({ email, password: 'Password@123' });
    expect(res.status).toBe(200);
    return res.body.data.token;
  };

  superAdminToken = await login('superadmin@dineflow.saas');
  ownerAToken = await login('owner@saffronsage.in');
  ownerBToken = await login('owner@velvetolive.in');
  kitchenAToken = await login('kitchen@saffronsage.in');
  waiterAToken = await login('waiter@saffronsage.in');
}, 30000);

afterAll(async () => {
  const io = getIO();
  if (io) {
    io.close();
  }
  if (httpServer) {
    httpServer.closeAllConnections?.();
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await db.pool.end();
});

describe('DineFlow QR SaaS - Security, Tenant Isolation, QR Orders, KDS & Service Requests', () => {
  test('1. Authentication works and invalid credentials are rejected', async () => {
    const bad = await request(httpServer)
      .post('/api/auth/login')
      .send({ email: 'owner@saffronsage.in', password: 'WrongPassword!' });
    expect(bad.status).toBe(401);

    const me = await request(httpServer)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.restaurantId).toBe(1);
  });

  test('2. Strict tenant isolation: Restaurant A cannot access Restaurant B data', async () => {
    // Spoofing Restaurant B ID via header/query/body must return 403
    const spoofRes = await request(httpServer)
      .get('/api/admin/orders?restaurantId=2')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(spoofRes.status).toBe(403);
    expect(spoofRes.body.code).toBe('TENANT_ISOLATION_VIOLATION');

    // Restaurant A querying order #7 (belongs to Restaurant B) returns 404
    const crossOrder = await request(httpServer)
      .get('/api/admin/orders/7')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(crossOrder.status).toBe(404);

    // Restaurant B querying Restaurant A menu items only sees Restaurant B items
    const menuB = await request(httpServer)
      .get('/api/admin/menu/food-items')
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect(menuB.status).toBe(200);
    expect(menuB.body.data.every((item) => item.restaurant_id === 2)).toBe(true);
  });

  test('3. Invalid QR code cannot fetch menu or place orders', async () => {
    const menuRes = await request(httpServer).get('/api/public/menu/saffron-sage/invalid-qr-token-999');
    expect(menuRes.status).toBe(404);
    expect(menuRes.body.code).toBe('INVALID_QR_TOKEN');

    const orderRes = await request(httpServer)
      .post('/api/public/orders')
      .send({
        restaurantSlug: 'saffron-sage',
        tableToken: 'invalid-qr-token-999',
        items: [{ foodItemId: 1, quantity: 1 }]
      });
    expect(orderRes.status).toBe(404);
  });

  test('4. Unavailable food item cannot be ordered', async () => {
    // Food item #12 is seeded as unavailable (is_available = 0)
    const res = await request(httpServer)
      .post('/api/public/orders')
      .send({
        restaurantSlug: 'saffron-sage',
        tableToken: 'saffron-t01-token',
        items: [{ foodItemId: 12, quantity: 1 }]
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('ITEM_UNAVAILABLE');
  });

  test('5. Duplicate order submission is handled safely via idempotencyKey & server calculates prices', async () => {
    const idempotencyKey = `test-idem-${Date.now()}`;
    const payload = {
      restaurantSlug: 'saffron-sage',
      tableToken: 'saffron-t03-token',
      idempotencyKey,
      customerName: 'QA Test Diner',
      language: 'en',
      specialInstructions: 'No nuts',
      items: [{ foodItemId: 1, quantity: 2 }] // Smoked Paneer Tikka @ 340.00 -> subtotal 680 + 5% GST (34) = 714
    };

    const first = await request(httpServer).post('/api/public/orders').send(payload);
    expect(first.status).toBe(201);
    expect(first.body.duplicatePrevented).toBe(false);
    expect(Number(first.body.data.subtotal)).toBe(680);
    expect(Number(first.body.data.tax_amount)).toBe(34);
    expect(Number(first.body.data.total_amount)).toBe(714);

    const second = await request(httpServer).post('/api/public/orders').send(payload);
    expect(second.status).toBe(200);
    expect(second.body.duplicatePrevented).toBe(true);
    expect(second.body.data.order_number).toBe(first.body.data.order_number);
  });

  test('6. New order appears in admin panel in real time via Socket.IO (and stays isolated from Restaurant B)', async () => {
    const adminSocketA = ioClient(baseUrl, { auth: { token: ownerAToken }, transports: ['websocket'] });
    const adminSocketB = ioClient(baseUrl, { auth: { token: ownerBToken }, transports: ['websocket'] });

    await Promise.all([
      new Promise((resolve) => adminSocketA.on('connect', resolve)),
      new Promise((resolve) => adminSocketB.on('connect', resolve))
    ]);

    let receivedByB = false;
    adminSocketB.on('order:created', () => {
      receivedByB = true;
    });

    const receivedPromise = new Promise((resolve) => {
      adminSocketA.on('order:created', (order) => resolve(order));
    });

    const postRes = await request(httpServer)
      .post('/api/public/orders')
      .send({
        restaurantSlug: 'saffron-sage',
        tableToken: 'saffron-t04-token',
        customerName: 'Realtime Socket Guest',
        items: [{ foodItemId: 7, quantity: 1 }]
      });

    expect(postRes.status).toBe(201);
    const liveOrder = await receivedPromise;
    expect(liveOrder.order_number).toBe(postRes.body.data.order_number);

    await new Promise((r) => setTimeout(r, 150));
    expect(receivedByB).toBe(false);

    adminSocketA.disconnect();
    adminSocketB.disconnect();
  });

  test('7. Kitchen staff can update allowed order statuses & customer tracks live order updates', async () => {
    const createRes = await request(httpServer)
      .post('/api/public/orders')
      .send({
        restaurantSlug: 'saffron-sage',
        tableToken: 'saffron-t01-token',
        items: [{ foodItemId: 5, quantity: 1 }]
      });
    expect(createRes.status).toBe(201);
    const order = createRes.body.data;

    const customerSocket = ioClient(baseUrl, { transports: ['websocket'] });
    await new Promise((resolve) => customerSocket.on('connect', resolve));
    await new Promise((resolve) => {
      customerSocket.emit(
        'join:order',
        {
          restaurantSlug: 'saffron-sage',
          tableToken: 'saffron-t01-token',
          orderNumber: order.order_number
        },
        (ack) => {
          expect(ack.ok).toBe(true);
          resolve();
        }
      );
    });

    const updatePromise = new Promise((resolve) => {
      customerSocket.on('order:updated', (payload) => resolve(payload));
    });

    const acceptRes = await request(httpServer)
      .patch(`/api/kds/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${kitchenAToken}`)
      .send({ status: 'accepted' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.status).toBe('accepted');

    const trackedUpdate = await updatePromise;
    expect(trackedUpdate.status).toBe('accepted');

    const prepRes = await request(httpServer)
      .patch(`/api/kds/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${kitchenAToken}`)
      .send({ status: 'preparing' });
    expect(prepRes.status).toBe(200);

    const readyRes = await request(httpServer)
      .patch(`/api/kds/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${kitchenAToken}`)
      .send({ status: 'ready' });
    expect(readyRes.status).toBe(200);

    // Kitchen staff cannot mark order completed directly (restricted to front-of-house/admin)
    const completedByKitchen = await request(httpServer)
      .patch(`/api/kds/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${kitchenAToken}`)
      .send({ status: 'completed' });
    expect(completedByKitchen.status).toBe(403);

    // Customer tracking endpoint reflects latest status
    const trackRes = await request(httpServer).get(
      `/api/public/orders/saffron-sage/saffron-t01-token/${order.order_number}`
    );
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.data.order.status).toBe('ready');

    customerSocket.disconnect();
  });

  test('8 & 9. Water bottle and table cleaning requests appear in admin in real time with cooldown protection', async () => {
    const adminSocket = ioClient(baseUrl, { auth: { token: ownerAToken }, transports: ['websocket'] });
    await new Promise((resolve) => adminSocket.on('connect', resolve));

    const events = [];
    adminSocket.on('service_request:created', (req) => events.push(req));

    const waterRes = await request(httpServer)
      .post('/api/public/service-requests')
      .send({
        restaurantSlug: 'saffron-sage',
        tableToken: 'saffron-t02-token',
        requestType: 'water_bottle',
        customerNote: 'Room temperature water'
      });
    expect(waterRes.status).toBe(201);

    // Duplicate immediate water_bottle request on same table is blocked by cooldown
    const dupWaterRes = await request(httpServer)
      .post('/api/public/service-requests')
      .send({
        restaurantSlug: 'saffron-sage',
        tableToken: 'saffron-t02-token',
        requestType: 'water_bottle'
      });
    expect(dupWaterRes.status).toBe(429);
    expect(dupWaterRes.body.code).toBe('SERVICE_REQUEST_COOLDOWN');

    const cleanRes = await request(httpServer)
      .post('/api/public/service-requests')
      .send({
        restaurantSlug: 'saffron-sage',
        tableToken: 'saffron-t03-token',
        requestType: 'table_cleaning',
        customerNote: 'Spilled juice near corner'
      });
    expect(cleanRes.status).toBe(201);

    await new Promise((r) => setTimeout(r, 150));
    expect(events.some((e) => e.request_type === 'water_bottle')).toBe(true);
    expect(events.some((e) => e.request_type === 'table_cleaning')).toBe(true);

    // Admin lists and acknowledges cleaning request
    const listRes = await request(httpServer)
      .get('/api/admin/service-requests')
      .set('Authorization', `Bearer ${waiterAToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.some((r) => r.id === cleanRes.body.data.id)).toBe(true);

    const ackRes = await request(httpServer)
      .patch(`/api/admin/service-requests/${cleanRes.body.data.id}/status`)
      .set('Authorization', `Bearer ${waiterAToken}`)
      .send({ status: 'acknowledged', assignedStaffId: 4 });
    expect(ackRes.status).toBe(200);
    expect(ackRes.body.data.status).toBe('acknowledged');

    adminSocket.disconnect();
  });

  test('10. Unauthorized staff cannot access restricted modules (RBAC)', async () => {
    const reportsRes = await request(httpServer)
      .get('/api/admin/reports')
      .set('Authorization', `Bearer ${kitchenAToken}`);
    expect(reportsRes.status).toBe(403);

    const settingsRes = await request(httpServer)
      .get('/api/admin/settings')
      .set('Authorization', `Bearer ${kitchenAToken}`);
    expect(settingsRes.status).toBe(403);

    const staffRes = await request(httpServer)
      .get('/api/admin/staff')
      .set('Authorization', `Bearer ${waiterAToken}`);
    expect(staffRes.status).toBe(403);

    const saasRes = await request(httpServer)
      .get('/api/super-admin/restaurants')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(saasRes.status).toBe(403);

    const superAdminOk = await request(httpServer)
      .get('/api/super-admin/restaurants')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(superAdminOk.status).toBe(200);
    expect(superAdminOk.body.data.length).toBeGreaterThanOrEqual(2);
  });
});
