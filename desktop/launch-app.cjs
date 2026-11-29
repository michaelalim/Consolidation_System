const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 41731;
const HOST = '127.0.0.1';
const APP_URL = `http://localhost:${PORT}`;
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function findBrowserCommand() {
  if (process.platform === 'win32') {
    const candidates = [
      path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    ];
    for (const exe of candidates) {
      if (exe && fs.existsSync(exe)) {
        return { cmd: exe, args: [`--app=${APP_URL}`] };
      }
    }
    return { cmd: 'cmd.exe', args: ['/c', 'start', '', APP_URL] };
  }

  if (process.platform === 'darwin') {
    const macBrowsers = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ];
    for (const bin of macBrowsers) {
      if (fs.existsSync(bin)) {
        return { cmd: bin, args: [`--app=${APP_URL}`] };
      }
    }
    return { cmd: 'open', args: [APP_URL] };
  }

  return { cmd: 'xdg-open', args: [APP_URL] };
}

function openAppWindow() {
  const { cmd, args } = findBrowserCommand();
  const child = spawn(cmd, args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();
}

const server = http.createServer((req, res) => {
  const rawPath = (req.url || '/').split('?')[0];
  let relPath = decodeURIComponent(rawPath);
  if (relPath === '/' || relPath === '') {
    relPath = '/index.html';
  }

  const candidate = path.resolve(DIST_DIR, '.' + relPath);
  const isInside = candidate === DIST_DIR || candidate.startsWith(DIST_DIR + path.sep);
  const targetFile =
    isInside && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
      ? candidate
      : path.join(DIST_DIR, 'index.html');

  const ext = path.extname(targetFile).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000',
  });
  fs.createReadStream(targetFile).pipe(res);
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    // Server is already running from an earlier launch — just open a fresh app window.
    openAppWindow();
    process.exit(0);
  }
  console.error(err);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  openAppWindow();
});
