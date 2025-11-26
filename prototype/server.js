import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

// Načtení .env souboru
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.join(__dirname, '.env');

try {
  const envContent = readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach((line) => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...valueParts] = trimmed.split('=');
      if (key && valueParts.length > 0) {
        process.env[key.trim()] = valueParts.join('=').trim();
      }
    }
  });
} catch (error) {
  console.warn('Nepodařilo se načíst .env soubor:', error.message);
}

import { searchAddresses, formatAddress } from './src/lib/addressLookup.js';
import { fetchParcelDetails } from './src/lib/cadastralClient.js';
import { createPendingLead, verifyCode, getLeadByToken } from './src/lib/verificationStore.js';
import { estimateValue } from './src/lib/estimator.js';
import { debugLogger } from './src/lib/debugLogger.js';
import { sendPinEmail } from './src/lib/emailService.js';

const publicDir = path.join(__dirname, 'public');

const leadsArchive = [];
const API_KEY_COOKIE = 'rc_api_keys';

const server = http.createServer(requestListener);

async function requestListener(req, res) {
  try {
    if (req.url.startsWith('/api/')) {
      await handleApi(req, res);
    } else {
      await serveStatic(req, res);
    }
  } catch (error) {
    console.error('Unhandled server error', error);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Internal server error' }));
  }
}

async function serveStatic(req, res) {
  const url = new URL(req.url, 'http://localhost');
  let filePath = path.join(publicDir, url.pathname === '/' ? '/index.html' : url.pathname);
  try {
    const data = await readFile(filePath);
    const contentType = getContentType(filePath);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  } catch (error) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
}

// Pomocná funkce pro získání API klíčů z session nebo env
function getApiKeys(req) {
  const cookieKeys = readApiKeysFromCookie(req);
  return {
    mapy: cookieKeys.mapy || process.env.MAPY_CZ_API_KEY || '',
    katastr: cookieKeys.katastr || process.env.KATASTR_API_KEY || '',
    claude: cookieKeys.claude || process.env.CLAUDE_AI_API_KEY || '',
  };
}

async function handleApi(req, res) {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');

  console.log('🔍 DEBUG: API Request', {
    method: req.method,
    pathname,
    query: searchParams.toString(),
    headers: {
      'content-type': req.headers['content-type'],
      'authorization': req.headers['authorization'] ? '***PRESENT***' : null,
    },
  });
  
  if (req.method === 'GET' && pathname === '/api/address-suggestions') {
    const query = searchParams.get('q') || '';
    const apiKeys = getApiKeys(req);
    
    // Dočasně nastavíme API klíč pro tento request
    const originalMapyKey = process.env.MAPY_CZ_API_KEY;
    if (apiKeys.mapy) {
      process.env.MAPY_CZ_API_KEY = apiKeys.mapy;
    }
    
    console.log('🔍 DEBUG: /api/address-suggestions', { 
      query,
      usingSessionKey: !!apiKeys.mapy,
    });
    
    const suggestions = await searchAddresses(query);
    
    // Obnovíme původní klíč
    if (originalMapyKey !== undefined) {
      process.env.MAPY_CZ_API_KEY = originalMapyKey;
    }
    
    console.log('🔍 DEBUG: /api/address-suggestions RESULT', {
      count: suggestions.length,
      suggestions: suggestions.map(s => ({
        label: s.label,
        city: s.meta?.city,
        source: s.meta?.source,
      })),
    });
    
    sendJson(res, { suggestions });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/send-code') {
    const payload = await readJson(req);
    const { contact, property } = payload;
    if (!isValidLead(contact, property)) {
      return sendJson(res, { message: 'Missing required fields' }, 400);
    }
    const result = createPendingLead({ contact, property });
    leadsArchive.push({ ...contact, property, requestedAt: new Date().toISOString() });
    const response = {
      message: 'PIN kód vygenerován',
      expiresAt: result.expiresAt,
      code: result.code,
      token: result.token,
    };
    console.info(`PIN kód pro ${contact.email}: ${result.code}`);
    try {
      await sendPinEmail(contact, result.code);
    } catch (emailError) {
      console.error('Chyba při odesílání e-mailu:', emailError);
    }
    return sendJson(res, response, 202);
  }

  if (req.method === 'POST' && pathname === '/api/verify-code') {
    const body = await readJson(req);
    const { code, token } = body;
    const outcome = verifyCode(token, code);
    if (!outcome.ok) {
      const messages = {
        missing: 'Ověření nenalezeno, odešlete formulář znovu.',
        expired: 'Kód vypršel, vyžádejte si nový.',
        invalid: 'Kód nesouhlasí, zkuste to znovu.',
      };
      return sendJson(res, { message: messages[outcome.reason] }, 400);
    }
    return sendJson(res, {
      message: 'E-mail ověřen',
      token: outcome.token,
      lead: {
        contact: outcome.payload.contact,
        property: outcome.payload.property,
      },
    });
  }

  if (req.method === 'POST' && pathname === '/api/cadastral/lookup') {
    const requestBody = await readJson(req);
    const apiKeys = getApiKeys(req);
    
    // Dočasně nastavíme API klíč pro tento request
    const originalKatastrKey = process.env.KATASTR_API_KEY;
    if (apiKeys.katastr) {
      process.env.KATASTR_API_KEY = apiKeys.katastr;
    }
    
    console.log('🔍 DEBUG: /api/cadastral/lookup REQUEST', {
      body: requestBody,
      address: requestBody.address,
      usingSessionKey: !!apiKeys.katastr,
      addressMeta: requestBody.addressMeta ? {
        street: requestBody.addressMeta.street,
        city: requestBody.addressMeta.city,
        latitude: requestBody.addressMeta.latitude,
        longitude: requestBody.addressMeta.longitude,
        source: requestBody.addressMeta.source,
      } : null,
    });
    
    const { address, addressMeta } = requestBody;
    if (!address) {
      console.warn('❌ DEBUG: /api/cadastral/lookup - chybí adresa');
      // Obnovíme původní klíč
      if (originalKatastrKey !== undefined) {
        process.env.KATASTR_API_KEY = originalKatastrKey;
      }
      return sendJson(res, { message: 'Address is required' }, 400);
    }
    
    const parcel = await fetchParcelDetails(address, addressMeta);
    
    // Obnovíme původní klíč
    if (originalKatastrKey !== undefined) {
      process.env.KATASTR_API_KEY = originalKatastrKey;
    }
    
    console.log('🔍 DEBUG: /api/cadastral/lookup RESULT', {
      hasParcel: !!parcel,
      parcel: parcel ? {
        cadastralArea: parcel.cadastralArea,
        suggestedFloorArea: parcel.suggestedFloorArea,
        parcelNumber: parcel.parcelNumber,
        dataSource: parcel.dataSource,
      } : null,
    });
    
    if (!parcel) {
      console.warn('❌ DEBUG: /api/cadastral/lookup - parcela nenalezena');
      return sendJson(res, { message: 'Zadaná adresa se nenašla.' }, 404);
    }
    
    console.log('✅ DEBUG: /api/cadastral/lookup - úspěch', {
      suggestedFloorArea: parcel.suggestedFloorArea,
    });
    
    return sendJson(res, { parcel });
  }

  if (req.method === 'POST' && pathname === '/api/estimate') {
    const token = extractToken(req);
    const lead = getLeadByToken(token);
    if (!lead) {
      return sendJson(res, { message: 'Session expired. Verify e-mail again.' }, 401);
    }
    const { overrides = {} } = await readJson(req);
    const result = await estimateValue({
      ...lead.property,
      ...overrides.property,
    });
    return sendJson(res, {
      estimate: result,
      meta: {
        verifiedAt: new Date().toISOString(),
        address: formatAddress(lead.property.addressMeta || {}),
      },
    });
  }

  // Debug endpoint - zobrazí všechny logy
  if (req.method === 'GET' && pathname === '/api/debug/logs') {
    const service = searchParams.get('service');
    const logs = service 
      ? debugLogger.getLogsByService(service)
      : debugLogger.getAllLogs();
    
    return sendJson(res, {
      logs,
      count: logs.length,
      service: service || 'all',
    });
  }

  // Debug endpoint - vymaže logy
  if (req.method === 'DELETE' && pathname === '/api/debug/logs') {
    debugLogger.clearLogs();
    return sendJson(res, { message: 'Logs cleared' });
  }

  // Nastavení API klíčů
  if (req.method === 'POST' && pathname === '/api/set-api-keys') {
    const { mapy, katastr, claude } = await readJson(req);
    
    console.log('🔑 DEBUG: Nastavení API klíčů', {
      hasMapy: !!mapy,
      hasKatastr: !!katastr,
      hasClaude: !!claude,
    });

    setApiKeysCookie(res, { mapy: mapy || null, katastr: katastr || null, claude: claude || null });

    return sendJson(res, { 
      message: 'API klíče uloženy',
    });
  }

  // Získání API klíčů (pro debug)
  if (req.method === 'GET' && pathname === '/api/get-api-keys') {
    const keys = getApiKeys(req);
    return sendJson(res, {
      keys: {
        mapy: keys.mapy ? `${keys.mapy.substring(0, 4)}...${keys.mapy.substring(keys.mapy.length - 4)}` : 'NENÍ',
        katastr: keys.katastr ? `${keys.katastr.substring(0, 4)}...${keys.katastr.substring(keys.katastr.length - 4)}` : 'NENÍ',
        claude: keys.claude ? `${keys.claude.substring(0, 4)}...${keys.claude.substring(keys.claude.length - 4)}` : 'NENÍ',
      },
    });
  }

  sendJson(res, { message: 'Not found' }, 404);
}

function extractToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7);
  }
  return null;
}

function isValidLead(contact, property) {
  return (
    contact &&
    contact.name &&
    contact.email &&
    contact.phone &&
    property &&
    property.address &&
    property.floorArea &&
    property.type
  );
}

async function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, payload, status = 200) {
  if (!res.headersSent) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
  }
  res.end(JSON.stringify(payload));
}

function getContentType(filePath) {
  const ext = path.extname(filePath);
  switch (ext) {
    case '.html':
      return 'text/html; charset=utf-8';
    case '.css':
      return 'text/css; charset=utf-8';
    case '.js':
      return 'application/javascript; charset=utf-8';
    case '.svg':
      return 'image/svg+xml';
    case '.json':
      return 'application/json; charset=utf-8';
    default:
      return 'text/plain; charset=utf-8';
  }
}

function parseCookies(cookieHeader = '') {
  return cookieHeader.split(';').reduce((acc, part) => {
    const [key, ...rest] = part.trim().split('=');
    if (!key) return acc;
    acc[key] = rest.join('=');
    return acc;
  }, {});
}

function readApiKeysFromCookie(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  const encoded = cookies[API_KEY_COOKIE];
  if (!encoded) {
    return {};
  }
  try {
    const json = Buffer.from(encoded, 'base64url').toString('utf8');
    return JSON.parse(json);
  } catch (error) {
    return {};
  }
}

function setApiKeysCookie(res, keys) {
  const encoded = Buffer.from(JSON.stringify(keys)).toString('base64url');
  const cookie = serializeCookie(API_KEY_COOKIE, encoded, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    maxAge: 60 * 60 * 24 * 365,
    secure: process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL),
  });
  appendSetCookie(res, cookie);
}

function serializeCookie(name, value, options = {}) {
  const segments = [`${name}=${value}`];
  if (options.maxAge) segments.push(`Max-Age=${options.maxAge}`);
  if (options.path) segments.push(`Path=${options.path}`);
  if (options.httpOnly) segments.push('HttpOnly');
  if (options.sameSite) segments.push(`SameSite=${options.sameSite}`);
  if (options.secure) segments.push('Secure');
  return segments.join('; ');
}

function appendSetCookie(res, cookie) {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', cookie);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookie]);
  } else {
    res.setHeader('Set-Cookie', [existing, cookie]);
  }
}

const PORT = process.env.PORT || 4000;

if (!process.env.VERCEL) {
  server.listen(PORT, () => {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🚀 Prototype server listening on http://localhost:${PORT}`);
    console.log(`🔍 DEBUG MODE: ${process.env.DEBUG === 'true' || process.env.NODE_ENV === 'development' ? 'ENABLED' : 'DISABLED'}`);
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`${'='.repeat(60)}\n`);
  });
}

export default requestListener;
