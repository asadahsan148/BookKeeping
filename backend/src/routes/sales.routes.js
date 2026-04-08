// src/routes/sales.routes.js — Replaces records.routes.js
const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const salesController = require('../controllers/sales.controller');

router.use(authenticate);

router.get('/',              salesController.list);
router.post('/',             salesController.create);
router.get('/:id',           salesController.getOne);
router.put('/:id',           salesController.update);          // Admin for locked; agent for within 24h
router.delete('/:id',        requireRole('admin'), salesController.remove);
router.post('/:id/edit-request', salesController.submitEditRequest);
router.get('/:id/history',   salesController.getHistory);

module.exports = router;
