const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 5173;
const ARTIFACTS_DIR = path.join(__dirname, 'artifacts', 'gen-era');
const INDEX_FILE = path.join(ARTIFACTS_DIR, 'index.html');
const SRC_DIR = path.join(ARTIFACTS_DIR, 'src');

// List of static file extensions
const STATIC_EXTENSIONS = ['.js', '.css', '.json', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.woff', '.woff2', '.ttf', '.eot', '.ico', '.map'];

// Comprehensive error HTML
const errorHTML = (title, message, details = '') => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body {
      margin: 0;
      padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', monospace;
      background: #1a1a1a;
      color: #f0f0f0;
      line-height: 1.6;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
    }
    h1 {
      color: #ff6b6b;
      margin-bottom: 10px;
    }
    .info-box {
      background: #2a2a2a;
      border-left: 4px solid #ff6b6b;
      padding: 20px;
      margin: 20px 0;
      border-radius: 4px;
    }
    code {
      background: #1a1a1a;
      padding: 2px 6px;
      border-radius: 3px;
      color: #4db8ff;
      font-size: 0.9em;
    }
    pre {
      background: #1a1a1a;
      border: 1px solid #333;
      padding: 15px;
      border-radius: 4px;
      overflow-x: auto;
      color: #90ee90;
    }
    .success {
      color: #51cf66;
    }
    .warning {
      color: #ffd43b;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>${title}</h1>
    <div class="info-box">
      <p>${message}</p>
      ${details ? `<pre>${details}</pre>` : ''}
    </div>
  </div>
</body>
</html>`;

// Better loading screen
const loadingHTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>GEN ERA - Loading...</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
    }
    .container {
      text-align: center;
      padding: 40px;
      background: rgba(0, 0, 0, 0.3);
      border-radius: 12px;
      backdrop-filter: blur(10px);
      box-shadow: 0 8px 32px rgba(31, 38, 135, 0.37);
    }
    h1 {
      font-size: 48px;
      margin: 0 0 20px 0;
      font-weight: 700;
      letter-spacing: -1px;
    }
    .subtitle {
      font-size: 18px;
      margin: 10px 0;
      opacity: 0.95;
    }
    .loader {
      display: inline-block;
      width: 50px;
      height: 50px;
      border: 4px solid rgba(255, 255, 255, 0.3);
      border-radius: 50%;
      border-top-color: white;
      animation: spin 1s ease-in-out infinite;
      margin: 30px 0;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    .status {
      margin-top: 30px;
      font-size: 14px;
      opacity: 0.8;
      line-height: 1.8;
    }
    .status-item {
      margin: 8px 0;
      font-family: 'Monaco', 'Menlo', monospace;
      font-size: 13px;
    }
    .building {
      color: #ffd93d;
    }
    .error {
      color: #ff6b6b;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>🏛️ GEN ERA</h1>
    <div class="subtitle">Initializing Application...</div>
    <div class="loader"></div>
    <div class="status">
      <div class="status-item">Server: <span class="success">✓ Running</span></div>
      <div class="status-item">Building: <span class="building">⟳ In Progress</span></div>
      <div class="status-item">Please wait...</div>
      <div style="margin-top: 20px; opacity: 0.6; font-size: 12px;">
        <p>For full dev server with hot reload:</p>
        <code style="color: #4db8ff;">pnpm run build && pnpm run preview</code>
      </div>
    </div>
  </div>
  <script>
    // Check if app loads
    let attempts = 0;
    const checkApp = () => {
      attempts++;
      fetch('/api/health', { method: 'HEAD' })
        .then(() => { /* Backend ready */ })
        .catch(() => { /* Ignore */ });
      
      if (attempts < 30) {
        setTimeout(checkApp, 1000);
      }
    };
    checkApp();
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  let pathname = decodeURIComponent(parsedUrl.pathname);
  
  // Normalize path
  if (pathname.endsWith('/') && pathname !== '/') {
    pathname = pathname.slice(0, -1);
  }

  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS, POST, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // API proxy
  if (pathname.startsWith('/api')) {
    proxyToBackend(req, res, pathname);
    return;
  }

  // Static files (extension-based)
  const hasStaticExtension = STATIC_EXTENSIONS.some(ext => pathname.endsWith(ext));
  if (hasStaticExtension) {
    serveStaticFile(pathname, res);
    return;
  }

  // SPA FALLBACK: All other requests → index.html
  serveSPAIndex(res);
});

function serveStaticFile(pathname, res) {
  let filePath = path.join(ARTIFACTS_DIR, pathname);
  filePath = decodeURIComponent(filePath);

  // Security: prevent directory traversal
  if (!filePath.startsWith(ARTIFACTS_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404);
      res.end(errorHTML('404 - File Not Found', 
        `The file <code>${pathname}</code> could not be found.`,
        'This is a static file request. Check if the file path is correct.'));
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.jsx': 'application/javascript; charset=utf-8',
      '.ts': 'application/typescript',
      '.tsx': 'text/typescript',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml; charset=utf-8',
      '.woff': 'font/woff',
      '.woff2': 'font/woff2',
      '.ttf': 'font/ttf',
      '.eot': 'application/vnd.ms-fontobject',
      '.ico': 'image/x-icon',
      '.map': 'application/json',
    };

    const contentType = mimeTypes[ext] || 'application/octet-stream';
    res.writeHead(200, { 
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=3600'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

function serveSPAIndex(res) {
  fs.readFile(INDEX_FILE, 'utf8', (err, content) => {
    if (err) {
      res.writeHead(500);
      res.end(errorHTML('500 - Server Error', 
        'Could not load index.html',
        err.message));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(content);
  });
}

function proxyToBackend(req, res, pathname) {
  const apiUrl = 'http://localhost:3001' + pathname;
  const http = require('http');
  
  const options = {
    method: req.method,
    headers: req.headers,
  };
  
  const proxyReq = http.request(apiUrl, options, (apiRes) => {
    res.writeHead(apiRes.statusCode, apiRes.headers);
    apiRes.pipe(res);
  });

  proxyReq.on('error', () => {
    res.writeHead(503);
    res.end(errorHTML('503 - Backend Unavailable',
      'The API server on port 3001 is not responding.',
      'Make sure to start the backend server with: pnpm --filter @workspace/api-server dev'));
  });

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    req.pipe(proxyReq);
  } else {
    proxyReq.end();
  }
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`
╔════════════════════════════════════════════════════════════════╗
║                 🏛️  GEN ERA - DEV SERVER                       ║
╠════════════════════════════════════════════════════════════════╣
║                                                                ║
║  📍 Local:   http://localhost:${PORT}/                         ║
║  📍 Network: http://0.0.0.0:${PORT}/                           ║
║                                                                ║
║  ⚙️  SPA Routing:  ✓ Enabled                                   ║
║  🔌 API Proxy:    ✓ /api → localhost:3001                     ║
║  📦 Static Files: ✓ Serving from artifacts/gen-era            ║
║                                                                ║
╠════════════════════════════════════════════════════════════════╣
║  To start backend:                                             ║
║  $ pnpm --filter @workspace/api-server dev                    ║
║                                                                ║
║  To build and run Vite dev server:                            ║
║  $ pnpm --filter @workspace/gen-era dev                       ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
  `);
});

process.on('SIGTERM', () => {
  console.log('Server shutting down...');
  server.close();
  process.exit(0);
});

