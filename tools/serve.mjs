/**
 * tools/serve.mjs — 零依赖本地静态服务器
 *
 * 用法：
 *   node tools/serve.mjs                 # 默认 http://127.0.0.1:8080/
 *   node tools/serve.mjs 8090            # 指定端口
 *   node tools/serve.mjs --no-open       # 不自动打开浏览器
 *   node tools/serve.mjs 8090 --no-open
 *
 * 端口被占用时会自动尝试下一个端口（直到 65535）。
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let port = 8080;
let shouldOpen = true;
for (const arg of process.argv.slice(2)) {
  if (arg === '--no-open') shouldOpen = false;
  else if (/^\d+$/.test(arg)) port = Number(arg);
  else if (arg.startsWith('--port=')) port = Number(arg.slice(7));
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('端口无效，请使用 1–65535 之间的数字。');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
};

function send(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(text);
}

function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  } catch {
    send(res, 400, 'Bad Request');
    return;
  }

  if (pathname === '/') pathname = '/index.html';

  const target = path.resolve(ROOT, `.${pathname}`);
  if (target !== ROOT && !target.startsWith(`${ROOT}${path.sep}`)) {
    send(res, 403, 'Forbidden');
    return;
  }

  fs.stat(target, (err, stat) => {
    if (err || !stat.isFile()) {
      send(res, 404, '404 Not Found');
      return;
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-store',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(target);
    stream.on('error', () => {
      if (!res.headersSent) send(res, 500, 'Internal Server Error');
      else res.destroy();
    });
    stream.pipe(res);
  });
}

function openBrowser(url) {
  if (!shouldOpen) return;
  try {
    const command = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
    const child = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', () => {});
    child.unref();
  } catch {
    /* 打不开浏览器时用户仍可手动访问终端打印的地址 */
  }
}

function start(serverPort) {
  const server = http.createServer(handler);
  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE' && serverPort < 65535) {
      console.warn(`端口 ${serverPort} 已被占用，尝试 ${serverPort + 1}…`);
      start(serverPort + 1);
      return;
    }
    console.error(`服务器启动失败：${error.message}`);
    process.exit(1);
  });
  server.listen(serverPort, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${serverPort}/`;
    console.log('');
    console.log('  角动量实验室 · 本地服务器');
    console.log(`  地址：${url}`);
    console.log('  按 Ctrl+C 停止服务');
    console.log('');
    openBrowser(url);
  });
}

start(port);
