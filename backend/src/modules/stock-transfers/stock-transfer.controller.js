import { getDatabase } from '../../database/index.js';
import { TRANSFER_STATUS } from '../../common/constants/index.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/exceptions/app.error.js';
import { paginate, sendSuccess } from '../../common/helpers/response.helper.js';
import { logAudit } from '../../middleware/audit.middleware.js';
import { applyStockChange } from '../inventory/inventory.routes.js';

export const stockTransferController = {
  async list(req, res) {
    const db = getDatabase();
    let transfers = await db.findAll('stockTransfers');
    const search = String(req.query.search || '').trim().toLowerCase();
    if (search) {
      transfers = transfers.filter(
        (tr) =>
          String(tr.transferNumber || '').toLowerCase().includes(search) ||
          String(tr.notes || '').toLowerCase().includes(search)
      );
    }
    if (req.query.status) transfers = transfers.filter((tr) => tr.status === req.query.status);
    if (req.query.warehouseId) {
      transfers = transfers.filter(
        (tr) => tr.sourceWarehouseId === req.query.warehouseId || tr.destinationWarehouseId === req.query.warehouseId
      );
    }
    transfers.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const { items, meta } = paginate(transfers, req.query);
    return sendSuccess(res, items, 'OK', 200, meta);
  },

  async create(req, res) {
    const { sourceWarehouseId, destinationWarehouseId, items, notes } = req.body;
    if (sourceWarehouseId === destinationWarehouseId) {
      throw new BadRequestError('Source and destination warehouses must be different');
    }
    const db = getDatabase();
    const src = await db.findById('warehouses', sourceWarehouseId);
    const dst = await db.findById('warehouses', destinationWarehouseId);
    if (!src || !dst) throw new NotFoundError('Source or destination warehouse not found');

    const created = await db.insert('stockTransfers', {
      transferNumber: `TRF-${Date.now().toString().slice(-6)}`,
      sourceWarehouseId,
      destinationWarehouseId,
      items,
      notes,
      status: TRANSFER_STATUS.PENDING,
      requestedBy: req.user.id,
      deducted: false,
      received: false,
    });
    await logAudit({ req, action: 'stockTransfer.create', module: 'stock-transfers', entityId: created.id });
    return sendSuccess(res, created, 'Stock transfer created', 201);
  },

  async approve(req, res) {
    const db = getDatabase();
    const transfer = await db.findById('stockTransfers', req.params.id);
    if (!transfer) throw new NotFoundError('Transfer not found');
    if (transfer.status !== TRANSFER_STATUS.PENDING) {
      throw new ConflictError(`Cannot approve transfer in status "${transfer.status}"`);
    }
    const updated = await db.update('stockTransfers', transfer.id, { status: TRANSFER_STATUS.APPROVED, approvedBy: req.user.id });
    await logAudit({ req, action: 'stockTransfer.approve', module: 'stock-transfers', entityId: updated.id });
    return sendSuccess(res, updated, 'Transfer approved');
  },

  async reject(req, res) {
    const db = getDatabase();
    const transfer = await db.findById('stockTransfers', req.params.id);
    if (!transfer) throw new NotFoundError('Transfer not found');
    if (transfer.status !== TRANSFER_STATUS.PENDING) {
      throw new ConflictError(`Cannot reject transfer in status "${transfer.status}"`);
    }
    const updated = await db.update('stockTransfers', transfer.id, { status: TRANSFER_STATUS.REJECTED, rejectedBy: req.user.id });
    return sendSuccess(res, updated, 'Transfer rejected');
  },

  async dispatch(req, res) {
    const db = getDatabase();
    const updated = await db.withTransaction(async (txDb) => {
      const transfer = await txDb.findById('stockTransfers', req.params.id);
      if (!transfer) throw new NotFoundError('Transfer not found');
      if (transfer.status !== TRANSFER_STATUS.APPROVED || transfer.deducted) {
        throw new ConflictError('Transfer cannot be dispatched (must be approved and not yet deducted)');
      }
      for (const item of transfer.items) {
        await applyStockChange({
          txDb,
          productId: item.productId,
          warehouseId: transfer.sourceWarehouseId,
          type: 'stock_out',
          quantity: item.quantity,
          reason: `Transfer dispatch ${transfer.transferNumber}`,
          referenceId: transfer.id,
          userId: req.user.id,
        });
      }
      return txDb.update('stockTransfers', transfer.id, { status: TRANSFER_STATUS.DISPATCHED, deducted: true, dispatchedBy: req.user.id });
    });
    await logAudit({ req, action: 'stockTransfer.dispatch', module: 'stock-transfers', entityId: updated.id });
    return sendSuccess(res, updated, 'Transfer dispatched');
  },

  async receive(req, res) {
    const db = getDatabase();
    const updated = await db.withTransaction(async (txDb) => {
      const transfer = await txDb.findById('stockTransfers', req.params.id);
      if (!transfer) throw new NotFoundError('Transfer not found');
      if (transfer.status !== TRANSFER_STATUS.DISPATCHED || transfer.received) {
        throw new ConflictError('Transfer cannot be received (must be dispatched and not yet received)');
      }
      for (const item of transfer.items) {
        await applyStockChange({
          txDb,
          productId: item.productId,
          warehouseId: transfer.destinationWarehouseId,
          type: 'stock_in',
          quantity: item.quantity,
          reason: `Transfer receive ${transfer.transferNumber}`,
          referenceId: transfer.id,
          userId: req.user.id,
        });
      }
      return txDb.update('stockTransfers', transfer.id, { status: TRANSFER_STATUS.RECEIVED, received: true, receivedBy: req.user.id });
    });
    await logAudit({ req, action: 'stockTransfer.receive', module: 'stock-transfers', entityId: updated.id });
    return sendSuccess(res, updated, 'Transfer received');
  },
};
