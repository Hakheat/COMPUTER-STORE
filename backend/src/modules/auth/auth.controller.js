import { getDatabase } from '../../database/index.js';
import { existingAuthAdapter } from '../../integrations/existing-auth/auth.adapter.js';
import { telegramAdapter } from '../../integrations/telegram/telegram.adapter.js';
import { hashPassword, signJwt } from '../../common/utils/crypto.util.js';
import { ConflictError, UnauthorizedError } from '../../common/exceptions/app.error.js';
import { sendSuccess } from '../../common/helpers/response.helper.js';
import { logAudit } from '../../middleware/audit.middleware.js';

function getClientIp(req) {
  const cfIp = String(req.headers['cf-connecting-ip'] || '').trim();
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const realIp = String(req.headers['x-real-ip'] || '').trim();
  const raw = cfIp || fwd || realIp || req.ip || req.socket?.remoteAddress || 'Unknown';
  return raw.replace(/^::ffff:/, '');
}

function isLocalOrPrivateIp(ip) {
  const v = String(ip || '').trim().toLowerCase();
  if (!v || v === 'unknown' || v === '::1' || v === 'localhost') return true;
  if (v.startsWith('127.') || v.startsWith('10.') || v.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(v)) return true;
  return false;
}

async function resolveIpAndLocation(rawIp) {
  // Keep automated mock tests fast and offline-safe
  if (process.env.DB_ADAPTER === 'mock' || process.env.NODE_ENV === 'test') {
    return {
      ip: rawIp,
      location: isLocalOrPrivateIp(rawIp) ? 'Local Network' : '—',
      isp: '',
      mapUrl: '',
    };
  }

  let targetIp = rawIp;
  const isLocal = isLocalOrPrivateIp(rawIp);

  // Use ipwho.is (HTTPS, no API key). Calling without an IP auto-detects the public IP for localhost requests.
  const geoUrl = isLocal
    ? 'https://ipwho.is/'
    : `https://ipwho.is/${encodeURIComponent(targetIp)}`;

  try {
    const res = await fetch(geoUrl, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data && data.success !== false) {
      const resolvedIp = data.ip || targetIp;
      const parts = [data.city, data.region, data.country].filter(Boolean);
      const uniqueParts = [...new Set(parts)];
      const isp = data.connection?.isp || data.connection?.org || '';
      const hasCoords = Number.isFinite(Number(data.latitude)) && Number.isFinite(Number(data.longitude));
      const mapUrl = hasCoords
        ? `https://www.google.com/maps?q=${data.latitude},${data.longitude}`
        : '';
      return {
        ip: isLocal ? `${resolvedIp} (local: ${rawIp})` : resolvedIp,
        location: uniqueParts.join(', ') || 'Unknown',
        isp,
        mapUrl,
      };
    }
  } catch {
    // Fallback below
  }

  return {
    ip: rawIp,
    location: isLocal ? 'Localhost' : 'Unknown',
    isp: '',
    mapUrl: '',
  };
}

async function reverseGeocode(lat, lng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ComputerStoreERP/1.0 (login-security-alert)' },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return '';
    const data = await res.json();
    if (data?.display_name) {
      return String(data.display_name);
    }
    const a = data?.address || {};
    return [a.road, a.suburb || a.neighbourhood || a.village, a.city || a.town || a.county, a.state, a.country]
      .filter(Boolean)
      .join(', ');
  } catch {
    return '';
  }
}

async function sendLoginAlert({ eventType, header, fields, rawIp, gpsLocation, deviceInfo, loginTime }) {
  try {
    const geo = await resolveIpAndLocation(rawIp);
    const hasGps =
      gpsLocation &&
      Number.isFinite(Number(gpsLocation.lat)) &&
      Number.isFinite(Number(gpsLocation.lng));

    let locationLine = `Location: ${geo.location}${geo.isp ? ` (${geo.isp})` : ''}`;
    let mapUrl = geo.mapUrl;

    if (hasGps) {
      const lat = Number(gpsLocation.lat).toFixed(6);
      const lng = Number(gpsLocation.lng).toFixed(6);
      const acc = Number(gpsLocation.accuracy || 0);
      const isMock = process.env.DB_ADAPTER === 'mock' || process.env.NODE_ENV === 'test';
      const streetAddr = isMock ? '' : await reverseGeocode(lat, lng);
      locationLine = `Location: ${streetAddr || `${lat}, ${lng}`}${acc > 0 ? ` (GPS ±${acc}m)` : ' (GPS)'}`;
      mapUrl = `https://www.google.com/maps?q=${lat},${lng}`;
    }

    const lines = [
      header,
      ...fields,
      `IP: ${geo.ip}`,
      locationLine,
      mapUrl ? `Map: ${mapUrl}` : null,
      `Device: ${deviceInfo}`,
      `Time: ${loginTime} (Asia/Phnom_Penh)`,
    ].filter((l) => l !== null);

    await telegramAdapter.sendMessage({
      eventType,
      text: lines.join('\n'),
    });
  } catch {
    // Never block or crash login flow due to alert errors
  }
}

function parseUserAgent(uaRaw) {
  const ua = String(uaRaw || '');
  if (!ua) return 'Unknown device';

  let device = 'Desktop';
  if (/ipad|tablet/i.test(ua)) device = 'Tablet';
  else if (/mobile|iphone|android/i.test(ua)) device = 'Mobile';

  let os = 'Unknown OS';
  if (/iphone/i.test(ua)) os = 'iPhone (iOS)';
  else if (/ipad/i.test(ua)) os = 'iPad (iPadOS)';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Unknown Browser';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/chrome|crios/i.test(ua) && !/edg\//i.test(ua)) browser = 'Chrome';
  else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browser = 'Safari';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/curl/i.test(ua)) browser = 'cURL';
  else if (/postman/i.test(ua)) browser = 'Postman';

  return `${device} · ${os} · ${browser}`;
}

function formatPhnomPenhTime() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Phnom_Penh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date());
}

function sanitizeUser(user, role) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    roleId: user.roleId,
    roleCode: role?.code || 'CUSTOMER',
    roleName: role?.name || 'Customer',
    permissions: role?.permissions || [],
    branchIds: user.branchIds || [],
    warehouseIds: user.warehouseIds || [],
    status: user.status,
  };
}

export const authController = {
  async login(req, res) {
    const db = getDatabase();
    const ip = getClientIp(req);
    const deviceInfo = parseUserAgent(req.headers['user-agent']);
    const loginTime = formatPhnomPenhTime();

    const user = await existingAuthAdapter.authenticateCredentials(req.body.email, req.body.password);
    if (!user) {
      sendLoginAlert({
        eventType: 'security_login_failed',
        header: '⚠️ Failed Login Attempt',
        fields: [`Email: ${String(req.body.email || '').trim().toLowerCase() || '—'}`],
        rawIp: ip,
        gpsLocation: req.body.location || null,
        deviceInfo,
        loginTime,
      });
      throw new UnauthorizedError('Invalid email or password');
    }

    const role = await db.findById('roles', user.roleId);
    const allBranches = await db.findAll('branches');
    const isSuperAdmin = role?.code === 'SUPER_ADMIN';
    const assignedBranches = isSuperAdmin
      ? allBranches
      : allBranches.filter((b) => (user.branchIds || []).includes(b.id));
    const branchLabel = isSuperAdmin
      ? 'All Branches (Super Admin)'
      : assignedBranches.length > 0
      ? assignedBranches.map((b) => b.name).join(', ')
      : 'None';

    const token = signJwt({ sub: user.id, roleCode: role?.code || 'CUSTOMER' });
    await logAudit({
      req: { ...req, user: { id: user.id, email: user.email } },
      action: 'auth.login',
      module: 'auth',
      entityId: user.id,
    });

    sendLoginAlert({
      eventType: 'security_login',
      header: '🔐 Login Alert',
      fields: [
        `User: ${user.name}`,
        `Email: ${user.email}`,
        `Role: ${role?.name || role?.code || 'Staff'}`,
        `Branch: ${branchLabel}`,
      ],
      rawIp: ip,
      gpsLocation: req.body.location || null,
      deviceInfo,
      loginTime,
    });

    return sendSuccess(
      res,
      {
        token,
        user: {
          ...sanitizeUser(user, role),
          branches: assignedBranches.map((b) => ({ id: b.id, code: b.code, name: b.name })),
        },
      },
      'Login successful'
    );
  },

  async register(req, res) {
    const db = getDatabase();
    const exists = await db.findOne('users', (u) => u.email.toLowerCase() === req.body.email.toLowerCase());
    if (exists) throw new ConflictError('An account with this email already exists');

    const user = await db.insert('users', {
      name: req.body.name,
      email: req.body.email.toLowerCase(),
      phone: req.body.phone || '',
      passwordHash: hashPassword(req.body.password),
      roleId: 'role_customer',
      branchIds: [],
      warehouseIds: [],
      status: 'active',
    });

    await db.insert('customers', {
      code: `CUST-${Date.now().toString().slice(-6)}`,
      name: user.name,
      phone: user.phone,
      email: user.email,
      address: '',
      type: 'retail',
      group: 'regular',
      loyaltyPoints: 0,
      creditBalance: 0,
    });

    const role = await db.findById('roles', user.roleId);
    const token = signJwt({ sub: user.id, roleCode: role?.code || 'CUSTOMER' });
    return sendSuccess(res, { token, user: sanitizeUser(user, role) }, 'Registration successful', 201);
  },

  async logout(req, res) {
    const db = getDatabase();
    await db.insert('revokedTokens', { token: req.authToken, userId: req.user.id });
    await logAudit({ req, action: 'auth.logout', module: 'auth', entityId: req.user.id });
    return sendSuccess(res, null, 'Logged out successfully');
  },

  async me(req, res) {
    return sendSuccess(res, req.user);
  },
};
