import { getDatabase } from '../../database/index.js';

export const productRepository = {
  async findAll() {
    return getDatabase().findAll('products');
  },
  async findById(id) {
    return getDatabase().findById('products', id);
  },
  async findBySku(sku) {
    return getDatabase().findOne('products', (p) => p.sku.toLowerCase() === String(sku).toLowerCase());
  },
  async create(data) {
    return getDatabase().insert('products', data);
  },
  async update(id, patch) {
    return getDatabase().update('products', id, patch);
  },
  async remove(id) {
    return getDatabase().delete('products', id);
  },
  async findUnitsByProduct(productId) {
    return getDatabase().findAll('serializedUnits', (u) => u.productId === productId);
  },
  async findUnitByImeiOrSerial(imei, serialNumber) {
    return getDatabase().findOne('serializedUnits', (u) => {
      if (imei && u.imei && u.imei === imei) return true;
      if (serialNumber && u.serialNumber && u.serialNumber === serialNumber) return true;
      return false;
    });
  },
  async createUnit(unit) {
    return getDatabase().insert('serializedUnits', unit);
  },
};
