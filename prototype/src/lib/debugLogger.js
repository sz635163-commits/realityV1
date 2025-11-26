/**
 * Ultimátní debug logger pro všechny API volání
 */

const DEBUG_MODE = process.env.DEBUG === 'true' || process.env.NODE_ENV === 'development';

class DebugLogger {
  constructor() {
    this.logs = [];
    this.maxLogs = 100; // Max počet logů v paměti
  }

  log(step, data) {
    if (!DEBUG_MODE) return;

    const logEntry = {
      timestamp: new Date().toISOString(),
      step,
      data: this.sanitizeData(data),
    };

    this.logs.push(logEntry);
    
    // Omezíme počet logů
    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    // Console log s barvami
    console.log(`\n${this.getColor('cyan')}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${this.getColor('reset')}`);
    console.log(`${this.getColor('yellow')}🔍 DEBUG [${step}]${this.getColor('reset')} ${new Date().toLocaleTimeString()}`);
    console.log(`${this.getColor('cyan')}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${this.getColor('reset')}`);
    console.log(JSON.stringify(data, null, 2));
    console.log(`${this.getColor('cyan')}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${this.getColor('reset')}\n`);
  }

  logRequest(service, url, method, headers, body) {
    this.log(`REQUEST [${service}]`, {
      service,
      url,
      method,
      headers: this.sanitizeHeaders(headers),
      body: body ? (typeof body === 'string' ? body : JSON.stringify(body)) : null,
    });
  }

  logResponse(service, status, headers, body) {
    this.log(`RESPONSE [${service}]`, {
      service,
      status,
      statusText: this.getStatusText(status),
      headers: this.sanitizeHeaders(headers),
      body: body ? (typeof body === 'string' ? body : JSON.stringify(body, null, 2)) : null,
      bodyLength: body ? (typeof body === 'string' ? body.length : JSON.stringify(body).length) : 0,
    });
  }

  logError(service, error, context = {}) {
    this.log(`ERROR [${service}]`, {
      service,
      error: {
        message: error.message,
        stack: error.stack,
        name: error.name,
      },
      context,
    });
  }

  logStep(step, description, data = {}) {
    this.log(`STEP [${step}]`, {
      description,
      ...data,
    });
  }

  sanitizeData(data) {
    if (!data) return null;
    
    // Odstraníme citlivé údaje
    const sanitized = JSON.parse(JSON.stringify(data));
    
    if (sanitized.headers) {
      sanitized.headers = this.sanitizeHeaders(sanitized.headers);
    }
    
    if (sanitized.apiKey) {
      sanitized.apiKey = '***HIDDEN***';
    }
    
    if (sanitized.authorization) {
      sanitized.authorization = '***HIDDEN***';
    }

    return sanitized;
  }

  sanitizeHeaders(headers) {
    if (!headers) return null;
    
    const sanitized = { ...headers };
    
    if (sanitized['Authorization']) {
      sanitized['Authorization'] = 'Bearer ***HIDDEN***';
    }
    
    if (sanitized['X-API-Key']) {
      sanitized['X-API-Key'] = '***HIDDEN***';
    }
    
    if (sanitized['api-key']) {
      sanitized['api-key'] = '***HIDDEN***';
    }

    return sanitized;
  }

  getStatusText(status) {
    const statusTexts = {
      200: 'OK',
      201: 'Created',
      202: 'Accepted',
      400: 'Bad Request',
      401: 'Unauthorized',
      403: 'Forbidden',
      404: 'Not Found',
      429: 'Too Many Requests',
      500: 'Internal Server Error',
    };
    return statusTexts[status] || 'Unknown';
  }

  getColor(color) {
    if (!process.stdout.isTTY) return '';
    
    const colors = {
      reset: '\x1b[0m',
      cyan: '\x1b[36m',
      yellow: '\x1b[33m',
      green: '\x1b[32m',
      red: '\x1b[31m',
      blue: '\x1b[34m',
      magenta: '\x1b[35m',
    };
    
    return colors[color] || '';
  }

  getAllLogs() {
    return this.logs;
  }

  clearLogs() {
    this.logs = [];
  }

  getLogsByService(service) {
    return this.logs.filter(log => log.step.includes(`[${service}]`));
  }
}

export const debugLogger = new DebugLogger();

