// src/routes/dashboard.routes.js
const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const dashboardController = require('../controllers/dashboard.controller');

router.use(authenticate);
router.get('/kpis',              dashboardController.getKpis);
router.get('/status-breakdown',  dashboardController.getStatusBreakdown);
router.get('/payment-breakdown', dashboardController.getPaymentBreakdown);

module.exports = router;
