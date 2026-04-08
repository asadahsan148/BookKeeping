// src/services/history.service.js
// Writes to SalesHistory — MANDATORY after every sale change
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

/**
 * Log a change to SalesHistory.
 * Called on every UPDATE to a Sale.
 *
 * @param {Object} opts
 * @param {string}  opts.saleId
 * @param {Object}  opts.oldValue       - snapshot of fields BEFORE change
 * @param {Object}  opts.newValue       - snapshot of fields AFTER / proposed change
 * @param {string}  opts.changedById
 * @param {boolean} opts.approvedByAdmin
 * @param {string}  [opts.notes]
 */
const log = async ({ saleId, oldValue, newValue, changedById, approvedByAdmin = false, notes }) => {
  return prisma.salesHistory.create({
    data: {
      saleId,
      oldValue,
      newValue,
      changedById,
      approvedByAdmin,
      notes,
    },
  });
};

/**
 * Mark a history entry as approved by admin.
 */
const approve = async ({ historyId, approvedById }) => {
  return prisma.salesHistory.update({
    where: { id: historyId },
    data: {
      approvedByAdmin: true,
      approvedById,
      approvedAt: new Date(),
    },
  });
};

module.exports = { log, approve };
