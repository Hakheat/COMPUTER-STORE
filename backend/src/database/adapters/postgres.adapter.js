import pg from 'pg';
import { generateId } from '../../common/utils/crypto.util.js';
import { cacheService } from '../../common/cache/cache.service.js';
import { createSeedData } from './seed-data.js';

const INVALIDATE_COLLECTIONS = new Set([
  'orders',
  'payments',
  'products',
  'inventory',
  'stockTransfers',
  'customers',
  'branches',
  'warehouses',
  'categories',
  'brands',
  'warranties',
  'repairs',
  'telegramConfig',
  'heroSlides',
  'socialLinks',
  'siteBranding',
  'siteContact',
  'paymentSettings',
]);

function invalidateIfHot(collection) {
  if (INVALIDATE_COLLECTIONS.has(collection)) {
    cacheService.invalidatePrefix('dashboard:');
    cacheService.invalidatePrefix('reports:');
    if (collection === 'products' || collection === 'inventory' || collection === 'orders' || collection === 'telegramConfig') {
      cacheService.invalidatePrefix('bot:');
    }
    if (
      collection === 'products' ||
      collection === 'inventory' ||
      collection === 'heroSlides' ||
      collection === 'socialLinks' ||
      collection === 'siteBranding' ||
      collection === 'siteContact' ||
      collection === 'categories' ||
      collection === 'brands'
    ) {
      cacheService.invalidatePrefix('web:');
    }
  }
}

const { Pool } = pg;

/**
 * Live PostgreSQL / Supabase Database Adapter.
 * Uses a JSONB document store table (`ep_collections`) with full ACID transactions
 * and parameterized queries ($1, $2, ...).
 * Credentials are read strictly from backend/.env (DATABASE_URL).
 */
export class PostgresDatabaseAdapter {
  constructor(config) {
    this.config = config;
    this.name = 'postgres';
    this.isMock = false;
    this.pool = null;
  }

  async connect() {
    if (!this.config.databaseUrl) {
      throw new Error('DATABASE_URL is missing in backend/.env');
    }

    this.pool = new Pool({
      connectionString: this.config.databaseUrl,
      ssl: { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    });

    await this.pool.query('SELECT 1');
    await this.ensureSchema();
    await this.seedIfEmpty();
    return this;
  }

  async ensureSchema() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS ep_collections (
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        data JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (collection, id)
      );
      CREATE INDEX IF NOT EXISTS idx_ep_collections_collection
        ON ep_collections (collection);
      CREATE INDEX IF NOT EXISTS idx_ep_collections_col_created
        ON ep_collections (collection, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_ep_collections_data_gin
        ON ep_collections USING GIN (data jsonb_path_ops);
      CREATE INDEX IF NOT EXISTS idx_ep_collections_status
        ON ep_collections (collection, (data->>'status'));
      CREATE INDEX IF NOT EXISTS idx_ep_collections_branch
        ON ep_collections (collection, (data->>'branchId'));
      CREATE INDEX IF NOT EXISTS idx_ep_collections_warehouse
        ON ep_collections (collection, (data->>'warehouseId'));
      CREATE INDEX IF NOT EXISTS idx_ep_collections_product
        ON ep_collections (collection, (data->>'productId'));
      CREATE INDEX IF NOT EXISTS idx_ep_collections_category
        ON ep_collections (collection, (data->>'categoryId'));
      CREATE INDEX IF NOT EXISTS idx_ep_collections_brand
        ON ep_collections (collection, (data->>'brandId'));
      CREATE INDEX IF NOT EXISTS idx_ep_collections_active
        ON ep_collections (collection, (data->>'active'));
    `);
  }

  async seedIfEmpty() {
    const { rows } = await this.pool.query('SELECT COUNT(*)::int AS cnt FROM ep_collections');
    if (rows[0].cnt > 0) return;

    const seed = createSeedData();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      for (const [collection, items] of Object.entries(seed)) {
        for (const item of items) {
          const id = item.id || generateId(collection.slice(0, 3));
          const now = new Date().toISOString();
          const doc = { ...item, id, createdAt: item.createdAt || now, updatedAt: item.updatedAt || now };
          await client.query(
            `INSERT INTO ep_collections (collection, id, data, created_at, updated_at)
             VALUES ($1, $2, $3::jsonb, $4, $5)
             ON CONFLICT (collection, id) DO NOTHING`,
            [collection, id, JSON.stringify(doc), doc.createdAt, doc.updatedAt]
          );
        }
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  _wrapClient(client) {
    return {
      name: this.name,
      isMock: false,
      findAll: (collection, predicate) => this._findAll(client, collection, predicate),
      findById: (collection, id) => this._findById(client, collection, id),
      findOne: (collection, predicate) => this._findOne(client, collection, predicate),
      insert: (collection, record) => this._insert(client, collection, record),
      update: (collection, id, patch) => this._update(client, collection, id, patch),
      delete: (collection, id) => this._delete(client, collection, id),
    };
  }

  async _findAll(exec, collection, predicate = null) {
    const { rows } = await exec.query(
      'SELECT data FROM ep_collections WHERE collection = $1 ORDER BY created_at ASC',
      [collection]
    );
    const items = rows.map((r) => r.data);
    return predicate ? items.filter(predicate) : items;
  }

  async _findById(exec, collection, id) {
    const { rows } = await exec.query(
      'SELECT data FROM ep_collections WHERE collection = $1 AND id = $2 LIMIT 1',
      [collection, id]
    );
    return rows[0]?.data || null;
  }

  async _findOne(exec, collection, predicate) {
    const items = await this._findAll(exec, collection);
    return items.find(predicate) || null;
  }

  async _insert(exec, collection, record) {
    const now = new Date().toISOString();
    const id = record.id || generateId(collection.slice(0, 3));
    const doc = {
      ...record,
      id,
      createdAt: record.createdAt || now,
      updatedAt: record.updatedAt || now,
    };
    await exec.query(
      `INSERT INTO ep_collections (collection, id, data, created_at, updated_at)
       VALUES ($1, $2, $3::jsonb, $4, $5)`,
      [collection, id, JSON.stringify(doc), doc.createdAt, doc.updatedAt]
    );
    invalidateIfHot(collection);
    return doc;
  }

  async _update(exec, collection, id, patch) {
    const current = await this._findById(exec, collection, id);
    if (!current) return null;
    const now = new Date().toISOString();
    const updated = {
      ...current,
      ...patch,
      id: current.id,
      updatedAt: now,
    };
    await exec.query(
      `UPDATE ep_collections SET data = $3::jsonb, updated_at = $4
       WHERE collection = $1 AND id = $2`,
      [collection, id, JSON.stringify(updated), now]
    );
    invalidateIfHot(collection);
    return updated;
  }

  async _delete(exec, collection, id) {
    const { rowCount } = await exec.query(
      'DELETE FROM ep_collections WHERE collection = $1 AND id = $2',
      [collection, id]
    );
    if (rowCount > 0) invalidateIfHot(collection);
    return rowCount > 0;
  }

  async findAll(collection, predicate = null) {
    return this._findAll(this.pool, collection, predicate);
  }

  async findById(collection, id) {
    return this._findById(this.pool, collection, id);
  }

  async findOne(collection, predicate) {
    return this._findOne(this.pool, collection, predicate);
  }

  async insert(collection, record) {
    return this._insert(this.pool, collection, record);
  }

  async update(collection, id, patch) {
    return this._update(this.pool, collection, id, patch);
  }

  async delete(collection, id) {
    return this._delete(this.pool, collection, id);
  }

  async withTransaction(work) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(this._wrapClient(client));
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async healthCheck() {
    const { rows } = await this.pool.query('SELECT COUNT(*)::int AS total FROM ep_collections');
    return {
      connected: true,
      adapter: this.name,
      mode: 'live-postgresql',
      records: rows[0].total,
    };
  }
}
