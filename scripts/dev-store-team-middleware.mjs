/**
 * DEV-only: serve /api/store/team* from central MySQL when Hostinger dual-path
 * is not deployed yet. Real rows only — zero mock. Production never loads this.
 */
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { execSync } from 'child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, 'apps/api/.env') });

const ROLE_LABEL = {
  admin: { en: 'Store Owner', ar: 'مالك المتجر' },
  manager: { en: 'Manager', ar: 'مدير' },
  developer: { en: 'Developer', ar: 'مطور' },
  seo: { en: 'SEO Manager', ar: 'مدير تحسين محركات البحث' },
  marketing: { en: 'Marketing Manager', ar: 'مدير التسويق' },
  content: { en: 'Products Manager', ar: 'مدير المنتجات' },
  sales: { en: 'Orders Manager', ar: 'مدير الطلبات' },
  support: { en: 'Support Agent', ar: 'وكيل الدعم' },
};

const ROLE_DESC = {
  admin: { en: 'Full ownership of store settings, team, and all modules.', ar: 'ملكية كاملة لإعدادات المتجر والفريق وكل الأقسام.' },
  manager: { en: 'Full management of most store operations', ar: 'إدارة كاملة لمعظم عمليات المتجر' },
  developer: { en: 'Themes, SEO tech, and settings access for development.', ar: 'صلاحيات القوالب وتحسين البحث والإعدادات للتطوير.' },
  seo: { en: 'Search visibility and analytics access.', ar: 'صلاحيات الظهور في البحث والتحليلات.' },
  marketing: { en: 'Coupons, campaigns, and marketing tools.', ar: 'الكوبونات والحملات وأدوات التسويق.' },
  content: { en: 'Manage products and catalog content', ar: 'إدارة المنتجات ومحتوى الكتالوج' },
  sales: { en: 'Manage and process customer orders', ar: 'إدارة ومعالجة طلبات العملاء' },
  support: { en: 'Handle customer inquiries and support tickets', ar: 'التعامل مع استفسارات ودعم العملاء' },
};

const MODULES = [
  { id: 'dashboard', label: 'Dashboard', label_ar: 'لوحة التحكم' },
  { id: 'products', label: 'Products', label_ar: 'المنتجات' },
  { id: 'inventory', label: 'Inventory', label_ar: 'المخزون' },
  { id: 'orders', label: 'Orders', label_ar: 'الطلبات' },
  { id: 'customers', label: 'Customers', label_ar: 'العملاء' },
  { id: 'marketing', label: 'Marketing', label_ar: 'التسويق' },
  { id: 'payments', label: 'Payments', label_ar: 'المدفوعات' },
  { id: 'refunds', label: 'Returns & Refunds', label_ar: 'المرتجعات والاسترداد' },
  { id: 'reports', label: 'Reports', label_ar: 'التقارير' },
  { id: 'settings', label: 'Settings', label_ar: 'الإعدادات' },
];

let pool;

async function db() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST,
      user: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
      port: Number(process.env.DB_PORT || 3306),
      connectionLimit: 4,
    });
  }
  return pool;
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function storeIdFrom(req, url) {
  const q = url.searchParams.get('store_id');
  if (q) return q.trim();
  const h = String(req.headers['x-store-id'] || '').trim();
  return h;
}

function nid(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function serializeRow(row, hasStatus) {
  const role = String(row.role || 'support');
  const labels = ROLE_LABEL[role] || { en: role, ar: role };
  const status = hasStatus ? String(row.status || 'active') : 'active';
  return {
    id: String(row.id),
    store_id: String(row.store_id),
    user_id: String(row.user_id || ''),
    name: String(row.user_name || ''),
    email: String(row.user_email || ''),
    role,
    role_label: labels.en,
    role_label_ar: labels.ar,
    status,
    last_login_at: null,
    joined_at: row.su_created_at || row.user_created_at || null,
    updated_at: row.su_updated_at || null,
  };
}

export function createDevStoreTeamMiddleware() {
  return async function devStoreTeamMiddleware(req, res, next) {
    try {
      const rawUrl = String(req.url || '');
      if (!rawUrl.startsWith('/api/store/team')) return next();

      const url = new URL(rawUrl, 'http://localhost');
      const pathname = url.pathname.replace(/^\/api/, '') || '/';
      const method = String(req.method || 'GET').toUpperCase();
      const storeId = storeIdFrom(req, url);

      if (!storeId) {
        return json(res, 422, { message: 'store_id is required.' });
      }

      const conn = await db();
      const [suCols] = await conn.query('SHOW COLUMNS FROM store_users LIKE ?', ['status']);
      const hasStatus = suCols.length > 0;

      if (pathname === '/store/team/roles' && method === 'GET') {
        const [counts] = await conn.query(
          'SELECT role, COUNT(*) AS c FROM store_users WHERE store_id = ? GROUP BY role',
          [storeId],
        );
        const map = Object.fromEntries(counts.map((r) => [String(r.role), Number(r.c)]));
        const fullWrite = ['admin', 'manager'];
        const roles = Object.keys(ROLE_LABEL).map((slug) => {
          const canWrite = fullWrite.includes(slug);
          const permissions = Object.fromEntries(
            MODULES.map((m) => {
              const isDash = m.id === 'dashboard' || m.id === 'reports';
              return [
                m.id,
                {
                  view: true,
                  create: canWrite && !isDash,
                  edit: canWrite && !isDash,
                  delete: canWrite && ['products', 'orders', 'customers', 'marketing'].includes(m.id),
                },
              ];
            }),
          );
          if (slug === 'support' || slug === 'seo') {
            for (const m of MODULES) {
              permissions[m.id] = {
                view: true,
                create: false,
                edit: false,
                delete: false,
              };
            }
          }
          return {
            slug,
            label: ROLE_LABEL[slug].en,
            label_ar: ROLE_LABEL[slug].ar,
            description: ROLE_DESC[slug]?.en || '',
            description_ar: ROLE_DESC[slug]?.ar || '',
            user_count: map[slug] || 0,
            permissions,
            system: true,
          };
        });
        return json(res, 200, { data: roles, modules: MODULES, store_id: storeId });
      }

      if (pathname === '/store/team' && method === 'GET') {
        let sql = `SELECT su.id, su.store_id, su.user_id, su.role, su.created_at AS su_created_at, su.updated_at AS su_updated_at,
                          u.name AS user_name, u.email AS user_email, u.created_at AS user_created_at`;
        if (hasStatus) sql += ', su.status';
        sql += ` FROM store_users su LEFT JOIN users u ON u.id = su.user_id WHERE su.store_id = ?`;
        const params = [storeId];
        const q = (url.searchParams.get('q') || '').trim();
        const role = (url.searchParams.get('role') || '').trim();
        const status = (url.searchParams.get('status') || '').trim();
        if (q) {
          sql += ' AND (u.name LIKE ? OR u.email LIKE ?)';
          params.push(`%${q}%`, `%${q}%`);
        }
        if (role && role !== 'all') {
          sql += ' AND su.role = ?';
          params.push(role);
        }
        if (hasStatus && status && status !== 'all') {
          sql += ' AND su.status = ?';
          params.push(status);
        }
        sql += ' ORDER BY su.updated_at DESC';
        const [rows] = await conn.query(sql, params);
        const data = rows.map((r) => serializeRow(r, hasStatus));

        let meta = { total: data.length, active: 0, pending: 0, suspended: 0 };
        if (hasStatus) {
          const [stats] = await conn.query(
            'SELECT status, COUNT(*) AS c FROM store_users WHERE store_id = ? GROUP BY status',
            [storeId],
          );
          meta.total = 0;
          for (const s of stats) {
            const c = Number(s.c) || 0;
            meta.total += c;
            if (s.status === 'active') meta.active = c;
            else if (s.status === 'pending') meta.pending = c;
            else if (s.status === 'suspended') meta.suspended = c;
          }
        } else {
          meta.active = meta.total;
        }
        return json(res, 200, { data, store_id: storeId, meta });
      }

      if (pathname === '/store/team' && method === 'POST') {
        const body = await readBody(req);
        const name = String(body.name || '').trim();
        const email = String(body.email || '').trim().toLowerCase();
        const role = String(body.role || 'support').trim().toLowerCase();
        if (!name || !email) {
          return json(res, 422, { message: 'Name and email are required.' });
        }
        const [existing] = await conn.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
        let userId;
        if (existing.length) {
          userId = existing[0].id;
          await conn.query('UPDATE users SET name = ? WHERE id = ?', [name, userId]);
          const [dup] = await conn.query(
            'SELECT id FROM store_users WHERE store_id = ? AND user_id = ? LIMIT 1',
            [storeId, userId],
          );
          if (dup.length) {
            return json(res, 422, { message: 'Employee already belongs to this store.' });
          }
        } else {
          userId = nid('usr');
          const raw = crypto.randomBytes(18).toString('hex');
          const hash = execSync(`php -r "echo password_hash('${raw}', PASSWORD_BCRYPT);"`, {
            encoding: 'utf8',
          }).trim();
          await conn.query(
            `INSERT INTO users (id, name, email, password, role, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
            [userId, name, email, hash, role],
          );
        }
        const suId = nid('su');
        if (hasStatus) {
          await conn.query(
            `INSERT INTO store_users (id, store_id, user_id, role, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'pending', NOW(), NOW())`,
            [suId, storeId, userId, role],
          );
        } else {
          await conn.query(
            `INSERT INTO store_users (id, store_id, user_id, role, created_at, updated_at)
             VALUES (?, ?, ?, ?, NOW(), NOW())`,
            [suId, storeId, userId, role],
          );
        }
        const [rows] = await conn.query(
          `SELECT su.id, su.store_id, su.user_id, su.role, su.created_at AS su_created_at, su.updated_at AS su_updated_at,
                  u.name AS user_name, u.email AS user_email, u.created_at AS user_created_at
                  ${hasStatus ? ', su.status' : ''}
           FROM store_users su LEFT JOIN users u ON u.id = su.user_id WHERE su.id = ? LIMIT 1`,
          [suId],
        );
        return json(res, 201, { data: serializeRow(rows[0], hasStatus), store_id: storeId });
      }

      const patchMatch = pathname.match(/^\/store\/team\/([^/]+)$/);
      if (patchMatch && method === 'PATCH') {
        const id = decodeURIComponent(patchMatch[1]);
        const body = await readBody(req);
        const [rows] = await conn.query(
          'SELECT * FROM store_users WHERE store_id = ? AND id = ? LIMIT 1',
          [storeId, id],
        );
        if (!rows.length) return json(res, 404, { message: 'Employee not found.' });
        if (body.role) {
          await conn.query('UPDATE store_users SET role = ?, updated_at = NOW() WHERE id = ? AND store_id = ?', [
            String(body.role),
            id,
            storeId,
          ]);
        }
        if (hasStatus && body.status) {
          await conn.query(
            'UPDATE store_users SET status = ?, updated_at = NOW() WHERE id = ? AND store_id = ?',
            [String(body.status), id, storeId],
          );
        }
        if (body.name) {
          await conn.query('UPDATE users SET name = ? WHERE id = ?', [String(body.name).trim(), rows[0].user_id]);
        }
        const [fresh] = await conn.query(
          `SELECT su.id, su.store_id, su.user_id, su.role, su.created_at AS su_created_at, su.updated_at AS su_updated_at,
                  u.name AS user_name, u.email AS user_email, u.created_at AS user_created_at
                  ${hasStatus ? ', su.status' : ''}
           FROM store_users su LEFT JOIN users u ON u.id = su.user_id WHERE su.id = ? LIMIT 1`,
          [id],
        );
        return json(res, 200, { data: serializeRow(fresh[0], hasStatus), store_id: storeId });
      }

      if (patchMatch && method === 'DELETE') {
        const id = decodeURIComponent(patchMatch[1]);
        await conn.query('DELETE FROM store_users WHERE store_id = ? AND id = ?', [storeId, id]);
        return json(res, 200, { ok: true, store_id: storeId });
      }

      return next();
    } catch (err) {
      console.error('[dev-store-team]', err?.message || err);
      return json(res, 500, { message: 'Local team API failed', detail: String(err?.message || err) });
    }
  };
}
