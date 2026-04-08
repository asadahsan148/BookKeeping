// src/controllers/dashboard.controller.js
// KPI calculations aligned with exact business requirements
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

/**
 * GET /api/dashboard/kpis
 *
 * Business rules:
 *   Total Payout Receivable = SUM(Commission WHERE Status IN (INSTALLED_PAID, INSTALLED_PENDING))
 *   Total Received           = SUM(Commission WHERE PaymentStatus = RECEIVED)
 *   Total Chargeback         = SUM(Commission WHERE Status = CHARGEBACK OR PaymentStatus = CHARGEBACK)
 *   Pending                  = SUM(Commission WHERE PaymentStatus = PENDING)
 *   Total Sales              = COUNT(*) non-deleted
 */
const getKpis = async (req, res) => {
  try {
    const { startDate, endDate, agentName, providerId } = req.query;

    const baseWhere = { isDeleted: false };
    if (agentName) baseWhere.agentName = { contains: agentName, mode: 'insensitive' };
    if (providerId) baseWhere.providerId = providerId;
    if (startDate || endDate) {
      baseWhere.date = {};
      if (startDate) baseWhere.date.gte = new Date(startDate);
      if (endDate)   baseWhere.date.lte = new Date(endDate);
    }

    const [
      totalSales,
      totalCommission,
      receivable,
      received,
      chargeback,
      pending,
    ] = await Promise.all([
      // Total sales count
      prisma.sale.count({ where: baseWhere }),

      // Total commission across all non-deleted
      prisma.sale.aggregate({
        where: baseWhere,
        _sum: { commission: true },
      }),

      // Total Payout Receivable: installed_paid + installed_pending
      prisma.sale.aggregate({
        where: {
          ...baseWhere,
          status: { in: ['INSTALLED_PAID', 'INSTALLED_PENDING'] },
        },
        _sum: { commission: true },
      }),

      // Total Received: paymentStatus = RECEIVED
      prisma.sale.aggregate({
        where: { ...baseWhere, paymentStatus: 'RECEIVED' },
        _sum: { commission: true },
      }),

      // Total Chargeback: status=CHARGEBACK OR paymentStatus=CHARGEBACK
      prisma.sale.aggregate({
        where: {
          ...baseWhere,
          OR: [
            { status: 'CHARGEBACK' },
            { paymentStatus: 'CHARGEBACK' },
          ],
        },
        _sum: { commission: true },
      }),

      // Pending: paymentStatus = PENDING
      prisma.sale.aggregate({
        where: { ...baseWhere, paymentStatus: 'PENDING' },
        _sum: { commission: true },
      }),
    ]);

    res.json({
      totalSales,
      totalCommission:        toNum(totalCommission._sum.commission),
      totalPayoutReceivable:  toNum(receivable._sum.commission),
      totalReceived:          toNum(received._sum.commission),
      totalChargeback:        toNum(chargeback._sum.commission),
      pending:                toNum(pending._sum.commission),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * GET /api/dashboard/status-breakdown
 * Returns count + total commission grouped by status
 */
const getStatusBreakdown = async (req, res) => {
  try {
    const baseWhere = { isDeleted: false };
    const statuses = [
      'SALE_MADE',
      'INSTALLED_PENDING',
      'INSTALLED_PAID',
      'CANCELLED_BEFORE_INSTALL',
      'CHARGEBACK',
    ];

    const results = await Promise.all(
      statuses.map((status) =>
        prisma.sale.aggregate({
          where: { ...baseWhere, status },
          _count: { id: true },
          _sum: { commission: true },
        }).then((r) => ({
          status,
          count: r._count.id,
          totalCommission: toNum(r._sum.commission),
        }))
      )
    );

    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * GET /api/dashboard/payment-breakdown
 * Returns count + total commission grouped by paymentStatus
 */
const getPaymentBreakdown = async (req, res) => {
  try {
    const baseWhere = { isDeleted: false };
    const statuses = ['RECEIVED', 'PENDING', 'CHARGEBACK'];

    const results = await Promise.all(
      statuses.map((paymentStatus) =>
        prisma.sale.aggregate({
          where: { ...baseWhere, paymentStatus },
          _count: { id: true },
          _sum: { commission: true },
        }).then((r) => ({
          paymentStatus,
          count: r._count.id,
          totalCommission: toNum(r._sum.commission),
        }))
      )
    );

    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const toNum = (val) => Number(val || 0);

module.exports = { getKpis, getStatusBreakdown, getPaymentBreakdown };
