import { createSeedData } from './seed-data.js';
import { generateId } from '../../common/utils/crypto.util.js';

/**
 * NON-PRODUCTION In-Memory Mock Database Adapter.
 * Used ONLY when DB_ADAPTER=mock because Progress OpenEdge ODBC driver/credentials
 * were not available during workspace inspection.
 */
export class MockDatabaseAdapter {
  constructor() {
    this.name = 'mock';
    this.isMock = true;
    this.collections = createSeedData();
  }

  async connect() {
    return this;
  }

  reset() {
    this.collections = createSeedData();
  }

  _col(name) {
    if (!this.collections[name]) {
      this.collections[name] = [];
    }
    return this.collections[name];
  }

  async findAll(collection, predicate = null) {
    const items = this._col(collection);
    return (predicate ? items.filter(predicate) : items).map((item) => structuredClone(item));
  }

  async findById(collection, id) {
    const item = this._col(collection).find((row) => row.id === id);
    return item ? structuredClone(item) : null;
  }

  async findOne(collection, predicate) {
    const item = this._col(collection).find(predicate);
    return item ? structuredClone(item) : null;
  }

  async insert(collection, record) {
    const now = new Date().toISOString();
    const doc = {
      id: record.id || generateId(collection.slice(0, 3)),
      ...structuredClone(record),
      createdAt: record.createdAt || now,
      updatedAt: record.updatedAt || now,
    };
    this._col(collection).push(doc);
    return structuredClone(doc);
  }

  async update(collection, id, patch) {
    const items = this._col(collection);
    const idx = items.findIndex((row) => row.id === id);
    if (idx === -1) return null;
    items[idx] = {
      ...items[idx],
      ...structuredClone(patch),
      id: items[idx].id,
      updatedAt: new Date().toISOString(),
    };
    return structuredClone(items[idx]);
  }

  async delete(collection, id) {
    const items = this._col(collection);
    const idx = items.findIndex((row) => row.id === id);
    if (idx === -1) return false;
    items.splice(idx, 1);
    return true;
  }

  async withTransaction(work) {
    const snapshot = structuredClone(this.collections);
    try {
      return await work(this);
    } catch (err) {
      this.collections = snapshot;
      throw err;
    }
  }

  async healthCheck() {
    return {
      connected: true,
      adapter: this.name,
      mode: 'mock-non-production',
      warning: 'Running with non-production mock adapter. Configure Progress OpenEdge ODBC for production.',
    };
  }
}
