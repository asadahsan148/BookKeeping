// src/controllers/sales.controller.js
// Renamed from records — aligns with Sale model + business rules
const { PrismaClient } = require('@prisma/client');
const auditService = require('../services/audit.service');
const historyService = require('../services/history.service');
const notifyService = require('../services/notification.service');

const prisma = new PrismaClient();

const SALE_INCLUDE = {
  provider: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
};

/**
 * Compute editableUntil = createdAt + 24 hours
 */
const getEditableUntil = (createdAt) => {
  const d = new Date(createdAt);
  d.setHours(d.getHours() + 24);
  return d;
};

/**
 * Check if sale is within 24h edit window
 */
const isWithin24h = (editableUntil) => {
  return new Date() <= new Date(editableUntil);
};

// ── GET /api/sales ────────────────────────────────────────────────────────────
const list = async (req, res) => {
  try {
    const {
      page = 1, limit = 20,
      status, paymentStatus, agentName, providerId,
      startDate, endDate, search,
    } = req.query;

    const where = { isDeleted: false };

    // Agents can only see their own sales
    if (req.user.role === 'agent') {
      where.agentName = { contains: req.user.name, mode: 'insensitive' };
    }

    if (status)        where.status = status;
    if (paymentStatus) where.paymentStatus = paymentStatus;
    if (agentName)     where.agentName = { contains: agentName, mode: 'insensitive' };
    if (providerId)    where.providerId = providerId;
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate);
      if (endDate)   where.date.lte = new Date(endDate);
    }
    if (search) {
      where.OR = [
        { orderNumber:     { contains: search, mode: 'insensitive' } },
        { accountNumber:   { contains: search, mode: 'insensitive' } },
        { customerName:    { contains: search, mode: 'insensitive' } },
        { referenceNumber: { contains: search, mode: 'insensitive' } },
        { agentName:       { contains: search, mode: 'insensitive' } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [total, sales] = await Promise.all([
      prisma.sale.count({ where }),
      prisma.sale.findMany({
        where, skip, take: Number(limit),
        include: SALE_INCLUDE,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({ data: sales, total, page: Number(page), limit: Number(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/sales ───────────────────────────────────────────────────────────
const create = async (req, res) => {
  try {
    const now = new Date();
    const editableUntil = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const sale = await prisma.sale.create({
      data: {
        ...req.body,
        editableUntil,
        isApprovedEdit: true,
        createdById: req.user.id,
      },
      include: SALE_INCLUDE,
    });

    await auditService.log({
      saleId: sale.id, action: 'CREATE',
      newValue: JSON.stringify(req.body),
      performedById: req.user.id, ipAddress: req.ip,
    });

    res.status(201).json(sale);
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Order number already exists' });
    }
    res.status(500).json({ error: err.message });
  }
};

// ── GET /api/sales/:id ────────────────────────────────────────────────────────
const getOne = async (req, res) => {
  try {
    const sale = await prisma.sale.findFirst({
      where: { id: req.params.id, isDeleted: false },
      include: {
        ...SALE_INCLUDE,
        salesHistory: {
          include: { changedBy: { select: { name: true, role: true } } },
          orderBy: { changedAt: 'desc' },
          take: 20,
        },
      },
    });
    if (!sale) return res.status(404).json({ error: 'Sale not found' });
    res.json(sale);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── PUT /api/sales/:id ────────────────────────────────────────────────────────
const update = async (req, res) => {
  try {
    const existing = await prisma.sale.findFirst({
      where: { id: req.params.id, isDeleted: false },
    });
    if (!existing) return res.status(404).json({ error: 'Sale not found' });

    const canDirectEdit  = ['admin', 'super_admin'].includes(req.user.role);
    const withinWindow   = isWithin24h(existing.editableUntil);

    // Agent trying to edit after 24h lock → block and require edit request
    if (!canDirectEdit && !withinWindow) {
      return res.status(403).json({
        error: 'Edit window expired. Please submit an edit request for admin approval.',
        editLocked: true,
        editableUntil: existing.editableUntil,
      });
    }

    // Determine approval state:
    // - Admin edits → always approved
    // - Agent within 24h → approved
    const isApprovedEdit = canDirectEdit || withinWindow;

    const updated = await prisma.sale.update({
      where: { id: req.params.id },
      data: {
        ...req.body,
        isApprovedEdit,
        lastModifiedById: req.user.id,
      },
      include: SALE_INCLUDE,
    });

    // Log to SalesHistory (MANDATORY on every change)
    await historyService.log({
      saleId: existing.id,
      oldValue: existing,
      newValue: req.body,
      changedById: req.user.id,
      approvedByAdmin: isApprovedEdit,
    });

    await auditService.log({
      saleId: updated.id, action: 'UPDATE',
      oldValue: JSON.stringify(existing),
      newValue: JSON.stringify(req.body),
      performedById: req.user.id, ipAddress: req.ip,
    });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── DELETE /api/sales/:id — Soft delete, Admin only ──────────────────────────
const remove = async (req, res) => {
  try {
    const existing = await prisma.sale.findFirst({
      where: { id: req.params.id, isDeleted: false },
    });
    if (!existing) return res.status(404).json({ error: 'Sale not found' });

    await prisma.sale.update({
      where: { id: req.params.id },
      data: { isDeleted: true, lastModifiedById: req.user.id },
    });

    await auditService.log({
      saleId: req.params.id, action: 'DELETE',
      oldValue: JSON.stringify(existing),
      performedById: req.user.id, ipAddress: req.ip,
    });

    res.json({ message: 'Sale deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/sales/:id/edit-request ─────────────────────────────────────────
const submitEditRequest = async (req, res) => {
  try {
    const sale = await prisma.sale.findFirst({
      where: { id: req.params.id, isDeleted: false },
    });
    if (!sale) return res.status(404).json({ error: 'Sale not found' });

    if (isWithin24h(sale.editableUntil)) {
      return res.status(400).json({
        error: 'Sale is still within 24h window — edit directly without approval',
      });
    }

    const { fieldsToChange, justification } = req.body;

    // Create edit request + mark sale as pending approval
    const [editRequest] = await prisma.$transaction([
      prisma.editRequest.create({
        data: {
          saleId: sale.id,
          requestedById: req.user.id,
          fieldsToChange,
          justification,
        },
      }),
      // Mark the sale as unapproved (pending admin review)
      prisma.sale.update({
        where: { id: sale.id },
        data: { isApprovedEdit: false },
      }),
    ]);

    // Log to SalesHistory with approvedByAdmin = false
    await historyService.log({
      saleId: sale.id,
      oldValue: sale,
      newValue: fieldsToChange,
      changedById: req.user.id,
      approvedByAdmin: false,
      notes: `Edit request submitted: ${justification}`,
    });

    // Notify all admins
    const admins = await prisma.user.findMany({
      where: { role: { in: ['admin', 'super_admin'] }, isActive: true },
    });
    await notifyService.notifyMany(
      admins.map((a) => a.id),
      {
        type: 'edit_request',
        message: `Edit request for order #${sale.orderNumber} by ${req.user.name}`,
        referenceId: editRequest.id,
      }
    );

    res.status(201).json(editRequest);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── GET /api/sales/:id/history ────────────────────────────────────────────────
const getHistory = async (req, res) => {
  try {
    const history = await prisma.salesHistory.findMany({
      where: { saleId: req.params.id },
      include: {
        changedBy: { select: { name: true, role: true } },
        approvedBy: { select: { name: true } },
      },
      orderBy: { changedAt: 'desc' },
    });
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { list, create, getOne, update, remove, submitEditRequest, getHistory };
