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
  { id: 'pages', label: 'Store Pages', label_ar: 'صفحات المتجر' },
  { id: 'products', label: 'Products', label_ar: 'المنتجات' },
  { id: 'media', label: 'Media Library', label_ar: 'مكتبة الوسائط' },
  { id: 'categories', label: 'Categories', label_ar: 'التصنيفات' },
  { id: 'brands', label: 'Brands', label_ar: 'العلامات' },
  { id: 'inventory', label: 'Inventory', label_ar: 'المخزون' },
  { id: 'orders', label: 'Orders', label_ar: 'الطلبات' },
  { id: 'invoices', label: 'Invoices', label_ar: 'الفواتير' },
  { id: 'payments', label: 'Payments', label_ar: 'المدفوعات' },
  { id: 'customers', label: 'Customers', label_ar: 'العملاء' },
  { id: 'shipping', label: 'Shipping', label_ar: 'الشحن' },
  { id: 'marketing', label: 'Marketing', label_ar: 'التسويق' },
  { id: 'coupons', label: 'Coupons', label_ar: 'الكوبونات' },
  { id: 'loyalty', label: 'Loyalty', label_ar: 'الولاء' },
  { id: 'campaigns', label: 'Campaigns', label_ar: 'الحملات' },
  { id: 'whatsapp', label: 'WhatsApp / Messaging', label_ar: 'واتساب والمراسلة' },
  { id: 'social', label: 'Social Publishing', label_ar: 'النشر الاجتماعي' },
  { id: 'seo', label: 'SEO', label_ar: 'تحسين محركات البحث' },
  { id: 'blog', label: 'Blog', label_ar: 'المدونة' },
  { id: 'reports', label: 'Reports', label_ar: 'التقارير' },
  { id: 'analytics', label: 'Analytics', label_ar: 'التحليلات' },
  { id: 'growth-advisor', label: 'Growth Advisor', label_ar: 'مستشار النمو' },
  { id: 'canva', label: 'Design Studio', label_ar: 'استوديو التصميم' },
  { id: 'themes', label: 'Themes', label_ar: 'القوالب' },
  { id: 'appstore', label: 'App Market', label_ar: 'سوق التطبيقات' },
  { id: 'ai-media', label: 'AI Tools', label_ar: 'أدوات الذكاء' },
  { id: 'mobile-app', label: 'Mobile App', label_ar: 'تطبيق الجوال' },
  { id: 'kyc', label: 'KYC', label_ar: 'توثيق المتجر' },
  { id: 'hosting', label: 'Store Domain', label_ar: 'نطاق المتجر' },
  { id: 'settings', label: 'Store Settings', label_ar: 'إعدادات المتجر' },
  { id: 'employees', label: 'Employees', label_ar: 'الموظفون' },
  { id: 'roles-permissions', label: 'Roles & Permissions', label_ar: 'الأدوار والصلاحيات' },
  { id: 'notifications', label: 'Notifications', label_ar: 'الإشعارات' },
];

const ASSIGNABLE = new Set(['manager', 'developer', 'seo', 'marketing', 'content', 'sales', 'support']);
const FAKE_DOMAINS = new Set(['mailinator.com', 'tempmail.com', 'yopmail.com', 'example.com', 'test.com', 'localhost']);

function cleanEmail(email) {
  return String(email || '')
    .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
    .trim()
    .toLowerCase();
}

function emailGuard(email) {
  email = cleanEmail(email);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email)) return 'A valid real email is required.';
  const domain = email.split('@')[1] || '';
  if (FAKE_DOMAINS.has(domain)) return 'Temporary / fake email addresses are not allowed. Use a real email.';
  const local = email.split('@')[0] || '';
  if (/^(test|fake|dummy|noreply)/i.test(local)) return 'This email looks invalid. Please use a real address.';
  return null;
}

async function ensureSchema(conn) {
  const alters = [
    "ALTER TABLE store_users ADD COLUMN status VARCHAR(32) NOT NULL DEFAULT 'active'",
    "ALTER TABLE store_users ADD COLUMN permissions JSON NULL",
    "ALTER TABLE store_users ADD COLUMN approved_at TIMESTAMP NULL",
    "ALTER TABLE store_users ADD COLUMN approved_by VARCHAR(190) NULL",
  ];
  for (const sql of alters) {
    try { await conn.query(sql); } catch { /* exists */ }
  }
  try {
    await conn.query(`CREATE TABLE IF NOT EXISTS store_role_permissions (
      id VARCHAR(64) NOT NULL PRIMARY KEY,
      store_id VARCHAR(64) NOT NULL,
      role VARCHAR(64) NOT NULL,
      permissions JSON NOT NULL,
      created_at TIMESTAMP NULL,
      updated_at TIMESTAMP NULL,
      UNIQUE KEY srp_store_role (store_id, role)
    )`);
  } catch { /* ignore */ }
  try {
    await conn.query(`CREATE TABLE IF NOT EXISTS store_portal_sessions (
      id VARCHAR(64) NOT NULL PRIMARY KEY,
      token_hash CHAR(64) NOT NULL,
      store_id VARCHAR(64) NOT NULL,
      user_id VARCHAR(64) NULL,
      email VARCHAR(190) NOT NULL,
      role VARCHAR(64) NOT NULL,
      revoked_at TIMESTAMP NULL,
      created_at TIMESTAMP NULL,
      updated_at TIMESTAMP NULL,
      UNIQUE KEY sps_token_hash (token_hash)
    )`);
  } catch { /* ignore */ }
  try {
    await conn.query(`CREATE TABLE IF NOT EXISTS store_team_activity (
      id VARCHAR(64) NOT NULL PRIMARY KEY,
      store_id VARCHAR(64) NOT NULL,
      user_id VARCHAR(64) NULL,
      email VARCHAR(190) NULL,
      name VARCHAR(120) NULL,
      event VARCHAR(64) NOT NULL,
      ip VARCHAR(64) NULL,
      device VARCHAR(190) NULL,
      location VARCHAR(190) NULL,
      user_agent TEXT NULL,
      meta JSON NULL,
      created_at TIMESTAMP NULL,
      updated_at TIMESTAMP NULL
    )`);
  } catch { /* ignore */ }
}

function defaultMatrix(slug) {
  const owner = slug === 'admin';
  const manager = slug === 'manager';
  const roleView = {
    content: ['dashboard', 'products', 'media', 'categories', 'brands', 'inventory', 'themes', 'seo', 'canva', 'pages', 'ai-media'],
    sales: ['dashboard', 'orders', 'invoices', 'customers', 'payments', 'shipping', 'products'],
    marketing: ['dashboard', 'marketing', 'coupons', 'loyalty', 'campaigns', 'social', 'whatsapp', 'blog', 'reports', 'analytics', 'products', 'customers'],
    seo: ['dashboard', 'seo', 'blog', 'pages', 'analytics', 'reports', 'products'],
    developer: ['dashboard', 'themes', 'pages', 'seo', 'settings', 'hosting', 'appstore', 'canva', 'media', 'ai-media', 'mobile-app'],
    support: ['dashboard', 'orders', 'customers', 'whatsapp', 'notifications', 'products'],
  };
  const roleWrite = {
    content: ['products', 'media', 'categories', 'brands', 'inventory', 'themes', 'canva', 'pages', 'ai-media'],
    sales: ['orders', 'invoices', 'customers'],
    marketing: ['marketing', 'coupons', 'loyalty', 'campaigns', 'social', 'whatsapp', 'blog'],
    seo: ['seo', 'blog', 'pages'],
    developer: ['themes', 'pages', 'seo', 'settings', 'canva', 'media', 'ai-media'],
    support: ['orders', 'customers', 'whatsapp'],
  };
  return Object.fromEntries(
    MODULES.map((m) => {
      const readOnly = ['dashboard', 'reports', 'analytics', 'growth-advisor'].includes(m.id);
      let view = owner || manager || (roleView[slug] || ['dashboard']).includes(m.id);
      let write = owner ? !readOnly : manager ? !readOnly : (roleWrite[slug] || []).includes(m.id);
      if (['employees', 'roles-permissions'].includes(m.id) && !owner) {
        view = manager;
        write = false;
      }
      if (manager && ['kyc', 'hosting', 'settings'].includes(m.id)) write = false;
      return [
        m.id,
        {
          view,
          create: write,
          edit: write,
          delete: owner && !readOnly,
        },
      ];
    }),
  );
}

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

const employeeOtpMap = new Map();

function otpKey(email) {
  return `store:login:${cleanEmail(email)}`;
}

function abilitiesFromMatrix(matrix, role) {
  if (role === 'admin') return ['store:*'];
  const out = [];
  for (const [id, cell] of Object.entries(matrix || {})) {
    if (cell && cell.view) out.push(`${id}.read`);
    if (cell && (cell.create || cell.edit)) out.push(`${id}.write`);
  }
  return out;
}

async function findStoreLogin(conn, email, storeId) {
  const clean = cleanEmail(email);
  if (!clean || !storeId) return null;
  const [stores] = await conn.query('SELECT * FROM stores WHERE id = ? LIMIT 1', [storeId]);
  const store = stores[0];
  if (!store) return null;
  const loginActive = store.login_email_active == null ? true : Boolean(Number(store.login_email_active));
  const ownerAliases = {
    'store-1': ['giftshop2030m@gmail.com', 'p4pakistan098@gmail.com'],
    'store-coffee': ['mieraf.sa8@gmail.com', 'rayan@specialtycoffee.sa'],
    'store-bleco': ['support@tanjeedmakkah.com', 'admin@bleco.sa', 'alsaeedi@tanjeedmakkah.com', 'owner@tanjeedmakkah.com'],
  };
  const storeEmail = cleanEmail(store.email || '');
  const aliasHit = (ownerAliases[storeId] || []).includes(clean);
  if (storeEmail === clean || aliasHit) {
    const lookupEmail = storeEmail || clean;
    const [ownerUsers] = await conn.query(
      'SELECT id, name FROM users WHERE LOWER(TRIM(email)) = ? LIMIT 1',
      [lookupEmail],
    );
    const ownerUser = ownerUsers[0];
    return {
      kind: 'owner',
      store_id: String(store.id),
      store_name: String(store.name || ''),
      active: loginActive,
      member_status: 'active',
      role: 'admin',
      user_id: String(ownerUser?.id || `usr-${lookupEmail}`),
      user_name: String(ownerUser?.name || store.name || 'Store Owner'),
      permissions: defaultMatrix('admin'),
    };
  }
  const [suCols] = await conn.query('SHOW COLUMNS FROM store_users LIKE ?', ['status']);
  const hasStatus = suCols.length > 0;
  const [rows] = await conn.query(
    `SELECT su.*, u.name AS user_name, u.email AS user_email
     FROM store_users su
     INNER JOIN users u ON u.id = su.user_id
     WHERE su.store_id = ? AND LOWER(TRIM(u.email)) = ?
     LIMIT 1`,
    [storeId, clean],
  );
  const row = rows[0];
  if (!row) return null;
  const role = String(row.role || 'support');
  const owner = role === 'admin' || cleanEmail(store.email || '') === clean;
  return {
    kind: owner ? 'owner' : 'employee',
    store_id: String(store.id),
    store_name: String(store.name || ''),
    active: loginActive,
    member_status: owner ? 'active' : hasStatus ? String(row.status || 'active') : 'active',
    role: owner ? 'admin' : role,
    user_id: String(row.user_id || ''),
    user_name: String(row.user_name || clean),
    permissions: owner ? defaultMatrix('admin') : normalizeSavedMatrix(row.permissions, role),
  };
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
  if (h) return h;
  const raw = String(req.originalUrl || req.url || '');
  try {
    return new URL(raw, 'http://localhost').searchParams.get('store_id')?.trim() || '';
  } catch {
    return '';
  }
}

function nid(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function normalizeSavedMatrix(raw, role) {
  const base = defaultMatrix(role);
  let parsed = raw;
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed); } catch { parsed = null; }
  }
  if (!parsed || typeof parsed !== 'object') return base;
  for (const id of Object.keys(base)) {
    const cell = parsed[id] && typeof parsed[id] === 'object' ? parsed[id] : {};
    base[id] = {
      view: Boolean(cell.view ?? base[id].view),
      create: Boolean(cell.create ?? base[id].create),
      edit: Boolean(cell.edit ?? base[id].edit),
      delete: Boolean(cell.delete ?? base[id].delete),
    };
    if (!base[id].view) {
      base[id].create = false;
      base[id].edit = false;
      base[id].delete = false;
    }
    if (role !== 'admin') base[id].delete = false;
  }
  return base;
}

function serializeRow(row, hasStatus, lastLoginAt = null) {
  const email = cleanEmail(row.user_email || '');
  const owner = String(row.role || '') === 'admin' || Boolean(row.is_owner);
  const role = owner ? 'admin' : String(row.role || 'support');
  const labels = ROLE_LABEL[role] || { en: role, ar: role };
  const status = hasStatus ? String(row.status || 'active') : 'active';
  return {
    id: String(row.id),
    store_id: String(row.store_id),
    user_id: String(row.user_id || ''),
    name: String(row.user_name || ''),
    email,
    role,
    role_label: labels.en,
    role_label_ar: labels.ar,
    status: owner ? 'active' : status,
    locked: owner,
    permissions: owner ? defaultMatrix('admin') : normalizeSavedMatrix(row.permissions, role),
    approved_at: row.approved_at || null,
    last_login_at: lastLoginAt,
    joined_at: row.su_created_at || row.user_created_at || null,
    updated_at: row.su_updated_at || null,
  };
}

export function createDevStoreTeamMiddleware() {
  return async function devStoreTeamMiddleware(req, res, next) {
    try {
      const rawUrl = String(req.url || '');
      const isAuthLogin = rawUrl.startsWith('/api/auth/store/lookup');
      // OTP request/verify must reach Hostinger SMTP (merchant / master / customer). Never stub or show codes here.
      if (rawUrl.startsWith('/api/auth/otp/')) return next();
      if (!isAuthLogin && !rawUrl.startsWith('/api/store/team') && !rawUrl.startsWith('/api/master/team')) return next();

      const url = new URL(rawUrl, 'http://localhost');
      const pathname = url.pathname.replace(/^\/api/, '') || '/';
      const method = String(req.method || 'GET').toUpperCase();

      if (isAuthLogin && method === 'POST') {
        const body = await readBody(req);
        const email = cleanEmail(body.email || '');
        const storeId = String(body.store_id || storeIdFrom(req, url) || '').trim();
        if (!email.includes('@') || !storeId) {
          return json(res, 422, { message: 'email and store_id are required.' });
        }
        const conn = await db();
        await ensureSchema(conn);
        const member = await findStoreLogin(conn, email, storeId);

        if (pathname === '/auth/store/lookup') {
          return json(res, 200, {
            ok: true,
            exists: Boolean(member),
            active: member ? member.active : null,
            store_id: storeId,
            kind: member ? member.kind : null,
            member_status: member ? member.member_status : null,
            next: member && member.active !== false ? 'otp' : 'onboarding',
            reason: member && member.active === false ? 'inactive' : null,
          });
        }

        if (!member) {
          if (pathname === '/auth/otp/request') {
            return json(res, 200, {
              ok: true,
              message: 'If that email exists, a code was sent.',
              delivery: 'stubbed',
              expires_in: 300,
            });
          }
          return json(res, 403, { message: 'No store membership for this account.' });
        }
        if (member.active === false) {
          return json(res, 422, { message: 'This store login email is inactive. Contact platform support.' });
        }
        if (member.kind === 'employee' && String(member.member_status) === 'suspended') {
          return json(res, 403, { message: 'This employee account is suspended.' });
        }

        if (pathname === '/auth/otp/request') {
          const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
          employeeOtpMap.set(otpKey(email), {
            hash: crypto.createHash('sha256').update(code).digest('hex'),
            expires: Date.now() + 300_000,
            storeId,
          });
          return json(res, 503, {
            ok: false,
            message: 'تعذر إرسال رمز التحقق إلى البريد. حاول لاحقاً.',
            delivery: 'failed',
          });
        }

        if (pathname === '/auth/otp/verify') {
          const code = String(body.code || '').trim();
          const row = employeeOtpMap.get(otpKey(email));
          const hash = crypto.createHash('sha256').update(code).digest('hex');
          if (!row || row.expires < Date.now() || row.storeId !== storeId || row.hash !== hash) {
            return json(res, 422, { message: 'Invalid or expired code.', errors: { code: ['Invalid or expired code.'] } });
          }
          employeeOtpMap.delete(otpKey(email));
          if (member.kind === 'employee' && String(member.member_status) === 'pending') {
            return json(res, 403, { message: 'This employee account is waiting for one-time Master approval.' });
          }
          const token = `lite|${crypto.randomBytes(24).toString('hex')}`;
          try {
            await conn.query(
              `INSERT INTO store_portal_sessions (id, token_hash, store_id, user_id, email, role, revoked_at, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, NULL, NOW(), NOW())`,
              [nid('sps'), crypto.createHash('sha256').update(token).digest('hex'), storeId, member.user_id || null, email, member.role],
            );
          } catch {
            return json(res, 500, { message: 'Could not open a secure store session.' });
          }
          try {
            await conn.query(
              `INSERT INTO store_team_activity (id, store_id, user_id, email, name, event, ip, device, location, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, 'login', ?, ?, NULL, NOW(), NOW())`,
              [
                nid('sta'),
                storeId,
                member.user_id || null,
                email,
                member.user_name,
                String(req.socket?.remoteAddress || ''),
                String(req.headers['user-agent'] || '').slice(0, 180),
              ],
            );
          } catch {
            /* activity table optional */
          }
          return json(res, 200, {
            ok: true,
            verified: true,
            token,
            portal: 'store',
            user: {
              id: String(member.user_id || `usr-${email}`),
              name: member.user_name,
              email,
              role: member.role,
              role_label: (ROLE_LABEL[member.role] || { en: member.role }).en,
              role_level: 40,
            },
            abilities: abilitiesFromMatrix(member.permissions, member.role),
            permissions: member.permissions,
            store_id: storeId,
            store_name: member.store_name,
          });
        }

        return next();
      }

      if (isAuthLogin) return next();

      const storeId = storeIdFrom(req, url);
      const isMasterTeam = pathname.startsWith('/master/team');

      if (!isMasterTeam && !storeId) {
        return json(res, 422, { message: 'store_id is required.' });
      }

      const conn = await db();
      await ensureSchema(conn);

      if (!isMasterTeam) {
        const auth = String(req.headers.authorization || '');
        const token = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
        if (!token) return json(res, 401, { message: 'Merchant session required.' });
        const [sessRows] = await conn.query(
          'SELECT * FROM store_portal_sessions WHERE token_hash = ? AND revoked_at IS NULL LIMIT 1',
          [crypto.createHash('sha256').update(token).digest('hex')],
        );
        const sess = sessRows[0];
        if (!sess) return json(res, 401, { message: 'Merchant session required.' });
        if (String(sess.store_id) !== storeId) {
          return json(res, 403, { message: 'This session is isolated to its own store.' });
        }
        const write = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method);
        if (write && String(sess.role) !== 'admin') {
          return json(res, 403, { message: 'Only the store owner can change employees.' });
        }
      }
      const [suCols] = await conn.query('SHOW COLUMNS FROM store_users LIKE ?', ['status']);
      const hasStatus = suCols.length > 0;
      if (storeId) {
        await conn.query(
          `UPDATE store_users su
           INNER JOIN users u ON u.id = su.user_id
           INNER JOIN stores s ON s.id = su.store_id
           SET su.role = 'admin'
           WHERE su.store_id = ? AND LOWER(TRIM(u.email)) = LOWER(TRIM(s.email)) AND su.role <> 'admin'`,
          [storeId],
        );
      }

      if (isMasterTeam && pathname === '/master/team/pending' && method === 'GET') {
        if (!hasStatus) return json(res, 200, { data: [] });
        const [rows] = await conn.query(
          `SELECT su.id, su.store_id, su.role, su.status, su.created_at, u.name, u.email, s.name AS store_name
           FROM store_users su
           LEFT JOIN users u ON u.id = su.user_id
           LEFT JOIN stores s ON s.id = su.store_id
           WHERE su.status = 'pending'
           ORDER BY su.created_at DESC
           LIMIT 200`,
        );
        return json(res, 200, {
          data: rows.map((r) => ({
            id: String(r.id),
            store_id: String(r.store_id),
            store_name: r.store_name || null,
            name: r.name || null,
            email: r.email || null,
            role: String(r.role || ''),
            status: String(r.status || 'pending'),
            joined_at: r.created_at || null,
          })),
        });
      }

      const masterAct = pathname.match(/^\/master\/team\/([^/]+)\/(approve|reject)$/);
      if (isMasterTeam && masterAct && method === 'POST') {
        const id = decodeURIComponent(masterAct[1]);
        const action = masterAct[2];
        const [rows] = await conn.query('SELECT * FROM store_users WHERE id = ? LIMIT 1', [id]);
        if (!rows.length) return json(res, 404, { message: 'Employee not found.' });
        if (String(rows[0].role) === 'admin') {
          return json(res, 422, { message: 'The store owner does not need employee approval.' });
        }
        if (action === 'approve') {
          await conn.query(
            "UPDATE store_users SET status = 'active', approved_at = NOW(), approved_by = 'master', updated_at = NOW() WHERE id = ?",
            [id],
          );
        } else {
          await conn.query("UPDATE store_users SET status = 'suspended', updated_at = NOW() WHERE id = ?", [id]);
        }
        return json(res, 200, { ok: true });
      }

      if (pathname === '/store/team/activity' && method === 'GET') {
        const [rows] = await conn.query(
          'SELECT id, email, name, event, ip, device, location, created_at FROM store_team_activity WHERE store_id = ? ORDER BY created_at DESC LIMIT 100',
          [storeId],
        );
        return json(res, 200, { data: rows, store_id: storeId });
      }

      const rolePut = pathname.match(/^\/store\/team\/roles\/([^/]+)$/);
      if (rolePut && method === 'PUT') {
        const slug = decodeURIComponent(rolePut[1]);
        if (slug === 'admin') return json(res, 403, { message: 'The store owner role is locked and cannot be changed.' });
        const body = await readBody(req);
        const matrix = body.permissions && typeof body.permissions === 'object' ? body.permissions : defaultMatrix(slug);
        await conn.query(
          `INSERT INTO store_role_permissions (id, store_id, role, permissions, created_at, updated_at)
           VALUES (?, ?, ?, ?, NOW(), NOW())
           ON DUPLICATE KEY UPDATE permissions = VALUES(permissions), updated_at = NOW()`,
          [nid('srp'), storeId, slug, JSON.stringify(matrix)],
        );
        return json(res, 200, { ok: true, role: slug, permissions: matrix, store_id: storeId });
      }

      if (pathname === '/store/team/roles' && method === 'GET') {
        const [counts] = await conn.query(
          'SELECT role, COUNT(*) AS c FROM store_users WHERE store_id = ? GROUP BY role',
          [storeId],
        );
        const map = Object.fromEntries(counts.map((r) => [String(r.role), Number(r.c)]));
        const [saved] = await conn.query(
          'SELECT role, permissions FROM store_role_permissions WHERE store_id = ?',
          [storeId],
        );
        const savedMap = Object.fromEntries(
          saved.map((r) => {
            try {
              return [String(r.role), typeof r.permissions === 'string' ? JSON.parse(r.permissions) : r.permissions];
            } catch {
              return [String(r.role), null];
            }
          }),
        );
        const roles = Object.keys(ROLE_LABEL).map((slug) => {
          const permissions = savedMap[slug] ? normalizeSavedMatrix(savedMap[slug], slug) : defaultMatrix(slug);
          return {
            slug,
            label: ROLE_LABEL[slug].en,
            label_ar: ROLE_LABEL[slug].ar,
            description: ROLE_DESC[slug]?.en || '',
            description_ar: ROLE_DESC[slug]?.ar || '',
            user_count: map[slug] || 0,
            permissions,
            system: true,
            locked: slug === 'admin',
          };
        });
        return json(res, 200, { data: roles, modules: MODULES, store_id: storeId });
      }

      if (pathname === '/store/team' && method === 'GET') {
        let sql = `SELECT su.id, su.store_id, su.user_id, su.role, su.permissions, su.approved_at, su.created_at AS su_created_at, su.updated_at AS su_updated_at,
                          u.name AS user_name, u.email AS user_email, u.created_at AS user_created_at`;
        if (hasStatus) sql += ', su.status';
        sql += `, CASE WHEN LOWER(TRIM(u.email)) = LOWER(TRIM(s.email)) THEN 1 ELSE 0 END AS is_owner`;
        sql += ` FROM store_users su LEFT JOIN users u ON u.id = su.user_id LEFT JOIN stores s ON s.id = su.store_id WHERE su.store_id = ?`;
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
        const [logins] = await conn.query(
          "SELECT user_id, MAX(created_at) AS last_login FROM store_team_activity WHERE store_id = ? AND event = 'login' GROUP BY user_id",
          [storeId],
        );
        const loginMap = Object.fromEntries((logins || []).map((r) => [String(r.user_id), r.last_login]));
        const data = rows.map((r) => serializeRow(r, hasStatus, loginMap[String(r.user_id)] || null));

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
        const email = cleanEmail(body.email);
        const role = String(body.role || 'support').trim().toLowerCase();
        const emailErr = emailGuard(email);
        if (!name || emailErr) {
          return json(res, 422, { message: emailErr || 'Name and email are required.' });
        }
        if (!ASSIGNABLE.has(role)) {
          return json(res, 422, { message: 'New employees stay below the store owner. Choose a staff role.' });
        }
        const permJson = JSON.stringify(body.permissions && typeof body.permissions === 'object' ? body.permissions : defaultMatrix(role));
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
            `INSERT INTO store_users (id, store_id, user_id, role, status, permissions, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'pending', ?, NOW(), NOW())`,
            [suId, storeId, userId, role, permJson],
          );
        } else {
          await conn.query(
            `INSERT INTO store_users (id, store_id, user_id, role, created_at, updated_at)
             VALUES (?, ?, ?, ?, NOW(), NOW())`,
            [suId, storeId, userId, role],
          );
        }
        const [rows] = await conn.query(
          `SELECT su.id, su.store_id, su.user_id, su.role, su.permissions, su.approved_at, su.created_at AS su_created_at, su.updated_at AS su_updated_at,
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
        const [storeRows] = await conn.query('SELECT email FROM stores WHERE id = ? LIMIT 1', [storeId]);
        const [userRows] = await conn.query('SELECT email FROM users WHERE id = ? LIMIT 1', [rows[0].user_id]);
        const ownerEmail = cleanEmail(storeRows[0]?.email || '');
        if (String(rows[0].role) === 'admin' || (ownerEmail && cleanEmail(userRows[0]?.email || '') === ownerEmail)) {
          return json(res, 403, { message: 'The store owner account cannot be changed.' });
        }
        if (body.permissions) {
          await conn.query('UPDATE store_users SET permissions = ?, updated_at = NOW() WHERE id = ? AND store_id = ?', [
            JSON.stringify(body.permissions),
            id,
            storeId,
          ]);
        }
        if (body.status === 'active' && !rows[0].approved_at) {
          return json(res, 403, { message: 'Master admin must approve this employee once before login.' });
        }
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
          `SELECT su.id, su.store_id, su.user_id, su.role, su.permissions, su.approved_at, su.created_at AS su_created_at, su.updated_at AS su_updated_at,
                  u.name AS user_name, u.email AS user_email, u.created_at AS user_created_at
                  ${hasStatus ? ', su.status' : ''}
           FROM store_users su LEFT JOIN users u ON u.id = su.user_id WHERE su.id = ? LIMIT 1`,
          [id],
        );
        return json(res, 200, { data: serializeRow(fresh[0], hasStatus), store_id: storeId });
      }

      if (patchMatch && method === 'DELETE') {
        const id = decodeURIComponent(patchMatch[1]);
        const [rows] = await conn.query('SELECT role FROM store_users WHERE store_id = ? AND id = ? LIMIT 1', [storeId, id]);
        if (rows[0] && String(rows[0].role) === 'admin') {
          return json(res, 403, { message: 'The store owner cannot be removed.' });
        }
        if (rows[0]) {
          const [storeRows] = await conn.query('SELECT email FROM stores WHERE id = ? LIMIT 1', [storeId]);
          const [userRows] = await conn.query('SELECT email FROM users WHERE id = ? LIMIT 1', [
            (await conn.query('SELECT user_id FROM store_users WHERE id = ? LIMIT 1', [id]))[0][0]?.user_id,
          ]);
          if (cleanEmail(storeRows[0]?.email || '') && cleanEmail(userRows[0]?.email || '') === cleanEmail(storeRows[0]?.email || '')) {
            return json(res, 403, { message: 'The store owner cannot be removed.' });
          }
        }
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
