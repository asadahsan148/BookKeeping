// src/app.js — Updated to use sales routes
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const logger = require('./utils/logger');

// Routes
const authRoutes = require('./routes/auth.routes');
const salesRoutes = require('./routes/sales.routes');
const reportRoutes = require('./routes/reports.routes');
const userRoutes = require('./routes/users.routes');
const providerRoutes = require('./routes/providers.routes');
const auditRoutes = require('./routes/audit.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const editRequestRoutes = require('./routes/editRequests.routes');
const notificationRoutes = require('./routes/notifications.routes');

const app = express();

// ── Security ─────────────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));

// ── Rate Limiting ─────────────────────────────────────────────────────────────
app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many login attempts, please try again later.' },
}));

app.use(rateLimit({ windowMs: 60 * 1000, max: 300 }));

// ── Parsing & Compression ─────────────────────────────────────────────────────
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Request Logging ───────────────────────────────────────────────────────────
app.use(morgan('combined', {
  stream: { write: (msg) => logger.http(msg.trim()) },
}));

// ── Health Check ──────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/sales',         salesRoutes);          // core bookkeeping
app.use('/api/reports',       reportRoutes);
app.use('/api/users',         userRoutes);
app.use('/api/providers',     providerRoutes);
app.use('/api/audit-logs',    auditRoutes);
app.use('/api/dashboard',     dashboardRoutes);
app.use('/api/edit-requests', editRequestRoutes);
app.use('/api/notifications', notificationRoutes);

// ── 404 ───────────────────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// ── Global Error Handler ──────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  logger.error(err.stack);
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

module.exports = app;
