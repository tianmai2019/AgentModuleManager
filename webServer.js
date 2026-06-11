const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const appService = require('./appService');

const PORT = parseInt(process.env.PORT, 10) || 3456;
const HOST = '127.0.0.1';
const MAX_BODY_SIZE = 64 * 1024;
const CSRF_TOKEN = crypto.randomBytes(24).toString('hex');

const HTML_PATH = path.join(__dirname, 'index.html');
const INDEX_HTML = fs.readFileSync(HTML_PATH, 'utf8');

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function isAllowedHost(req) {
  const host = req.headers.host;
  return host === `${HOST}:${PORT}` || host === `localhost:${PORT}`;
}

function isValidPostRequest(req) {
  const origin = req.headers.origin;
  const expectedOrigins = [`http://${HOST}:${PORT}`, `http://localhost:${PORT}`];
  const hasValidOrigin = !origin || expectedOrigins.includes(origin);
  return hasValidOrigin && req.headers['x-csrf-token'] === CSRF_TOKEN;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let received = 0;
    req.on('data', (chunk) => {
      received += chunk.length;
      if (received > MAX_BODY_SIZE) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      resolve(raw);
    });
    req.on('error', reject);
  });
}

function parseJsonBody(req) {
  return readBody(req).then((raw) => {
    if (!raw) {
      throw new Error('Request body is empty');
    }
    try {
      return JSON.parse(raw);
    } catch {
      throw new Error('Invalid JSON in request body');
    }
  });
}

const GET_ROUTES = {
  '/api/config': () => ({ success: true, data: { csrfToken: CSRF_TOKEN } }),
  '/api/provider-options': () => ({ success: true, data: appService.getProviderOptions() }),
  '/api/current-provider': () => ({ success: true, data: appService.getCurrentProvider() }),
  '/api/current-model': () => ({ success: true, data: appService.getCurrentModel() }),
  '/api/claude-hooks-status': () => ({ success: true, data: appService.getClaudeHooksStatus() })
};

const POST_ROUTES = {
  '/api/provider': (body) => {
    if (!body || typeof body.providerId !== 'string' || body.providerId.length === 0) {
      return { statusCode: 400, result: { success: false, message: '请选择有效的提供商' } };
    }
    const modelSelection = Object.prototype.hasOwnProperty.call(body, 'modelSelection')
      ? body.modelSelection
      : Object.prototype.hasOwnProperty.call(body, 'modelKey')
        ? body.modelKey
        : null;
    const authToken = Object.prototype.hasOwnProperty.call(body, 'authToken') ? body.authToken : null;
    const baseUrl = Object.prototype.hasOwnProperty.call(body, 'baseUrl') ? body.baseUrl : null;
    const result = appService.updateProvider(body.providerId, modelSelection, authToken, baseUrl);
    return { statusCode: result.success ? 200 : 400, result };
  },
  '/api/provider/test-connection': async (body) => {
    if (!body || typeof body.providerId !== 'string' || body.providerId.length === 0) {
      return { statusCode: 400, result: { success: false, message: '请选择有效的提供商' } };
    }
    const modelSelection = Object.prototype.hasOwnProperty.call(body, 'modelSelection')
      ? body.modelSelection
      : Object.prototype.hasOwnProperty.call(body, 'modelKey')
        ? body.modelKey
        : null;
    const authToken = Object.prototype.hasOwnProperty.call(body, 'authToken') ? body.authToken : null;
    const baseUrl = Object.prototype.hasOwnProperty.call(body, 'baseUrl') ? body.baseUrl : null;
    const result = await appService.testProviderConnection(body.providerId, modelSelection, authToken, baseUrl);
    return { statusCode: result.success ? 200 : 400, result };
  },
  '/api/claude-hooks-enabled': (body) => {
    if (!body || typeof body.enabled !== 'boolean') {
      return { statusCode: 400, result: { success: false, message: 'enabled 必须是布尔值 (true/false)' } };
    }
    const result = appService.setClaudeHooksEnabled(body.enabled);
    return { statusCode: result.success ? 200 : 400, result };
  }
};

const server = http.createServer(async (req, res) => {
  const urlPath = req.url.split('?')[0];

  if (!isAllowedHost(req)) {
    sendJson(res, 403, { success: false, message: 'Forbidden host header' });
    return;
  }

  // Serve index.html for the root page
  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': Buffer.byteLength(INDEX_HTML),
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'"
    });
    res.end(INDEX_HTML);
    return;
  }

  // GET API routes
  if (req.method === 'GET' && GET_ROUTES[urlPath]) {
    try {
      const result = GET_ROUTES[urlPath]();
      sendJson(res, 200, result);
    } catch (error) {
      console.error('GET API route failed:', error);
      sendJson(res, 500, { success: false, message: '读取配置失败' });
    }
    return;
  }

  // POST API routes
  if (req.method === 'POST' && POST_ROUTES[urlPath]) {
    if (!isValidPostRequest(req)) {
      sendJson(res, 403, { success: false, message: '请求验证失败，请刷新页面后重试' });
      return;
    }

    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('application/json')) {
      sendJson(res, 400, { success: false, message: 'Content-Type must be application/json' });
      return;
    }
    try {
      const body = await parseJsonBody(req);
      const { statusCode, result } = await POST_ROUTES[urlPath](body);
      sendJson(res, statusCode, result);
    } catch (error) {
      console.error('POST API route failed:', error);
      const message = error.message === 'Request body too large'
        ? '请求内容过大'
        : error.message === 'Invalid JSON in request body'
          ? '请求 JSON 格式无效'
          : '请求处理失败';
      sendJson(res, 400, { success: false, message });
    }
    return;
  }

  // 404 for everything else
  sendJson(res, 404, { success: false, message: `Unknown route: ${urlPath}` });
});

server.on('error', (error) => {
  console.error(`Web server failed to start: ${error.message}`);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`Claude Model Switcher Web Server`);
  console.log(`  Local:   http://${HOST}:${PORT}`);
  console.log(`  Config:  ${appService.getCurrentModel()}`);
  console.log(`Press Ctrl+C to stop.`);
});
