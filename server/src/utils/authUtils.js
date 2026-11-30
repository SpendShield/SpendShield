import crypto from 'crypto';

const JWT_SECRET = process.env.JWT_SECRET || 'subguard-dev-secret-change-in-prod';

let bcrypt = null;
try {
  const mod = await import('bcryptjs');
  bcrypt = mod.default || mod;
} catch (e) {
  // Will use native crypto fallback if bcryptjs is not yet installed in node_modules
}

let jwt = null;
try {
  const mod = await import('jsonwebtoken');
  jwt = mod.default || mod;
} catch (e) {
  // Will use native crypto fallback if jsonwebtoken is not yet installed in node_modules
}

// Helpers for native base64url and HMAC
function base64UrlEncode(str) {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64').toString('utf8');
}

export async function hashPassword(password) {
  if (bcrypt) {
    return await bcrypt.hash(password, 10);
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return `pbkdf2$${salt}$${hash}`;
}

export async function comparePassword(password, hash) {
  if (!hash) return false;
  if (bcrypt && (hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$'))) {
    return await bcrypt.compare(password, hash);
  }
  if (hash.startsWith('pbkdf2$')) {
    const [, salt, originalHash] = hash.split('$');
    const computedHash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
    try {
      return crypto.timingSafeEqual(Buffer.from(originalHash, 'hex'), Buffer.from(computedHash, 'hex'));
    } catch (e) {
      return false;
    }
  }
  if (bcrypt) {
    try {
      return await bcrypt.compare(password, hash);
    } catch (e) {
      return false;
    }
  }
  return false;
}

export function signToken(payload) {
  if (jwt) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
  }
  const header = { alg: 'HS256', typ: 'JWT' };
  const exp = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60; // 7 days
  const tokenPayload = { ...payload, exp };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(tokenPayload));
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

export function verifyToken(token) {
  if (jwt) {
    return jwt.verify(token, JWT_SECRET);
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token format');
  }
  const [encodedHeader, encodedPayload, signature] = parts;
  const expectedSignature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  if (signature !== expectedSignature) {
    throw new Error('Invalid token signature');
  }

  const payload = JSON.parse(base64UrlDecode(encodedPayload));
  if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) {
    throw new Error('Token expired');
  }
  return payload;
}
