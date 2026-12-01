#!/usr/bin/env node
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = process.argv[2] || path.join(require('node:os').homedir(), 'Library/Application Support/Web Crawler/Wikipedia');
const port = Number(process.argv[3] || 8765);
const csp = "default-src 'none'; img-src 'self' data: blob:; style-src 'unsafe-inline' 'self'; " +
  "font-src 'self' data:; media-src 'self'; form-action 'none'; base-uri 'none'";

const nightCSS = fs.readFileSync(path.join(__dirname, '..', 'Resources', 'web', 'overlay', 'vector-night.css'));

const mimes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.json': 'application/json', '.txt': 'text/plain'
};

function sniffCss(data) {
  const head = data.subarray(0, 512).toString('utf8');
  return /(^|[\s;}])(@charset|@media|@supports|:root|\.[a-z-]+\s*\{|#[a-z-]+\s*\{)/i.test(head);
}

function harden(html) {
  const stripped = html.replace(/(\s)srcset\s*=\s*("[^"]*"|'[^']*')/g, '');
  const meta = `<meta http-equiv="Content-Security-Policy" content="${csp}">`;
  const head = /<head[^>]*>/i.exec(stripped);
  let body = head ? stripped.slice(0, head.index + head[0].length) + meta + stripped.slice(head.index + head[0].length)
                  : meta + stripped;
  const night = '<link rel="stylesheet" href="/overlay/vector-night.css">';
  const end = /<\/head>/i.exec(body);
  return end ? body.slice(0, end.index) + night + body.slice(end.index) : body + night;
}

http.createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1');
  if (url.pathname === '/overlay/all.js') {
    const dir = path.join(__dirname, '..', 'Resources', 'web');
    const body = ['config.js', 'content/documents.js', 'content/wikipedia.js', 'engine/ik.js', 'engine/spider.js', 'engine/scene.js', 'engine/renderer.js', 'overlay/overlay.js']
      .map(file => fs.readFileSync(path.join(dir, file), 'utf8')).join('\n;\n');
    response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    response.end(body);
    return;
  }
  if (url.pathname.startsWith('/harness/') && url.pathname.endsWith('.html')) {
    const articleFile = path.resolve(root, decodeURIComponent(url.pathname.slice('/harness/'.length)));
    if (!articleFile.startsWith(path.resolve(root) + path.sep)) { response.writeHead(403); response.end(); return; }
    fs.readFile(articleFile, (error, data) => {
      if (error) { response.writeHead(404); response.end(); return; }
      const devCsp = "default-src 'none'; img-src 'self' data: blob:; style-src 'unsafe-inline' 'self'; " +
        "font-src 'self' data:; media-src 'self'; script-src 'self' 'unsafe-inline'; form-action 'none'; base-uri 'none'";
      const html = data.toString('utf8')
        .replace(/(\s)srcset\s*=\s*("[^"]*"|'[^']*')/g, '')
        .replace(/<head[^>]*>/i, head =>
          head + `<meta http-equiv="Content-Security-Policy" content="${devCsp}">` +
          '<link rel="stylesheet" href="/overlay/vector-night.css">' +
          (url.searchParams.has('bare') ? '' :
          '<script>window.crawlerOptions={"count":' + (url.searchParams.has('spiders') ? Number(url.searchParams.get('spiders')) : 1) +
          ',"size":' + (url.searchParams.has('size') ? Number(url.searchParams.get('size')) : 1) +
          ',"fps":30,"scroll":1,"speed":1,"theme":"dark","glitch":"subtle"};window.crawlerSeed=4242;' +
          (url.searchParams.has('eggfast') ? 'window.crawlerEggFast=true;' : '') +
          (url.searchParams.has('imgfast') ? 'window.crawlerImageFast=true;' : '') +
          (url.searchParams.has('wordfast') ? 'window.crawlerWordFast=true;' : '') +
          'document.documentElement.className=document.documentElement.className.replace(/skin-theme-clientpref-(day|os)/,"skin-theme-clientpref-night");<\/script>' +
          '<script src="/overlay/all.js"><\/script>'));
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(html);
    });
    return;
  }
  if (url.pathname === '/overlay/vector-night.css') {
    response.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
    response.end(nightCSS);
    return;
  }
  if (url.pathname === '/quit') { response.end('bye'); process.exit(0); }
  const relative = decodeURIComponent(url.pathname).replace(/^\/+/, '').replace(/^harness\//, '');
  const file = path.resolve(root, relative);
  if (!file.startsWith(path.resolve(root) + path.sep) && file !== path.resolve(root)) {
    response.writeHead(403); response.end(); return;
  }
  fs.readFile(file, (error, data) => {
    if (error) { response.writeHead(404); response.end(); return; }
    let type = mimes[path.extname(file).toLowerCase()] || 'application/octet-stream';
    let body = data;
    if (type === 'application/octet-stream' && sniffCss(data)) type = 'text/css';
    if (type.startsWith('text/html') && url.searchParams.has('hardened')) body = Buffer.from(harden(data.toString('utf8')), 'utf8');
    response.writeHead(200, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
    response.end(body);
  });
}).listen(port, '127.0.0.1', () => console.log(`dev-serve ${root} on ${port}`));
