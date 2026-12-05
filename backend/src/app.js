const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimiters');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const superAdminRoutes = require('./routes/superAdminRoutes');
const publicRoutes = require('./routes/publicRoutes');
const orderRoutes = require('./routes/orderRoutes');
const kdsRoutes = require('./routes/kdsRoutes');
const menuRoutes = require('./routes/menuRoutes');
const tableRoutes = require('./routes/tableRoutes');
const serviceRequestRoutes = require('./routes/serviceRequestRoutes');
const staffRoutes = require('./routes/staffRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

app.use(
  cors({
    origin: env.clientUrl.split(',').map((s) => s.trim()),
    credentials: true
  })
);

if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Static uploads directory
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  res.json({ success: true, status: 'ok', service: 'dineflow-qr-saas-api', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/super-admin', superAdminRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/admin/orders', orderRoutes);
app.use('/api/kds', kdsRoutes);
app.use('/api/admin/menu', menuRoutes);
app.use('/api/admin/tables', tableRoutes);
app.use('/api/admin/service-requests', serviceRequestRoutes);
app.use('/api/admin/staff', staffRoutes);
app.use('/api/admin', analyticsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
