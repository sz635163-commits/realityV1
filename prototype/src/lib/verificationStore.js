import crypto from 'node:crypto';

const SESSION_SECRET = process.env.SESSION_SECRET || 'dev-secret';

export function createPendingLead(payload) {
  const code = generateCode();
  const record = {
    code,
    createdAt: Date.now(),
    expiresAt: Date.now() + 10 * 60 * 1000,
    contact: payload.contact,
    property: payload.property,
  };
  const token = signPayload(record);
  return { code, expiresAt: record.expiresAt, token };
}

export function verifyCode(pendingToken, submittedCode) {
  const entry = verifyToken(pendingToken);
  if (!entry) {
    return { ok: false, reason: 'missing' };
  }
  if (Date.now() > entry.expiresAt) {
    return { ok: false, reason: 'expired' };
  }
  if (entry.code !== submittedCode) {
    return { ok: false, reason: 'invalid' };
  }
  const sessionToken = signPayload({
    contact: entry.contact,
    property: entry.property,
    verifiedAt: Date.now(),
  });
  return { ok: true, token: sessionToken, payload: entry };
}

export function getLeadByToken(token) {
  if (!token) {
    return null;
  }
  const payload = verifyToken(token);
  if (!payload || !payload.contact || !payload.property) {
    return null;
  }
  return payload;
}

function signPayload(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('hex');
  return `${body}.${signature}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [body, signature] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('hex');
  if (!timingSafeEqual(signature, expected)) {
    return null;
  }
  try {
    const json = Buffer.from(body, 'base64url').toString('utf8');
    return JSON.parse(json);
  } catch (error) {
    return null;
  }
}

function timingSafeEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateCode() {
  return crypto.randomInt(100000, 999999).toString();
}
