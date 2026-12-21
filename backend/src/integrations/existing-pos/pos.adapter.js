/**
 * Existing POS integration interface.
 * Supports idempotent transaction synchronization without duplicating sales.
 */
export const existingPosAdapter = {
  name: 'existing-pos-adapter',
  mode: process.env.EXISTING_POS_API_URL ? 'configured' : 'mock-ready',

  normalizePosPayload(payload) {
    return {
      externalTransactionId: String(payload.externalTransactionId),
      branchId: payload.branchId,
      warehouseId: payload.warehouseId,
      customerId: payload.customerId || null,
      items: payload.items || [],
      paymentMethod: payload.paymentMethod || 'cash_at_store',
      discount: Number(payload.discount || 0),
      notes: payload.notes || 'Synced from POS',
    };
  },
};
