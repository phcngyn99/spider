#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DEFAULT_TITLES = [
  'JavaScript', 'Python (programming language)', 'Operating system', 'Internet',
  'Artificial intelligence', 'Machine learning', 'Quantum computing', 'Solar System',
  'DNA', 'Black hole', 'Photosynthesis', 'Roman Empire', 'World War II',
  'Ancient Egypt', 'Renaissance', 'Industrial Revolution', 'The Beatles',
  'Star Wars', 'Game of Thrones',
  'Physics', 'Quantum mechanics', 'Evolution', 'Deep learning', 'Robotics',
  'Semiconductor', 'Impressionism', 'Vincent van Gogh', 'The Starry Night'
];
const titles = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_TITLES;
const library = process.env.WEB_CRAWLER_WIKIPEDIA_DIR || path.join(os.homedir(), 'Library/Application Support/Web Crawler/Wikipedia');
const UA = 'WebCrawlerSaver/1.0 (offline personal screensaver; contact: local)';
const cookie = 'enwikimwclientpreferences=skin-theme-clientpref-night';

function fetch(url, binary = false) {
  return fetchRemote(url).then(res => {
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return binary ? res.arrayBuffer() : res.text();
  });
}
function fetchRemote(url) {
  return fetch_(url);
}
function fetch_(url) {
  return globalThis.fetch(url, { headers: { 'User-Agent': UA, Cookie: cookie } });
}

const decodeEntities = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'");

function safeName(title) {
  return title.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim();
}

function absolute(url, base = 'https://en.wikipedia.org') {
  if (url.startsWith('//')) return 'https:' + url;
  if (url.startsWith('/')) return base + url;
  if (url.startsWith('http')) return url;
  return null;
}

function pickBestSrcset(srcset) {
  const parts = srcset.split(',').map(part => {
    const [url, descriptor] = part.trim().split(/\s+/);
    const x = descriptor && descriptor.endsWith('x') ? parseFloat(descriptor) : (descriptor && descriptor.endsWith('w') ? parseFloat(descriptor) / 100 : 1);
    return { url, score: isFinite(x) ? x : 1 };
  }).filter(p => p.url);
  parts.sort((a, b) => b.score - a.score);
  return parts[0]?.url || null;
}

async function downloadInto(dir, url, fallbackName) {
  const name = fallbackName || decodeURIComponent(url.split('/').pop().split('?')[0]) || 'asset';
  const target = path.join(dir, name);
  let buffer;
  for (let attempt = 0; ; attempt++) {
    try {
      buffer = Buffer.from(await fetch(url, true));
      break;
    } catch (error) {
      if (attempt >= 2 || !/429|503/.test(error.message)) throw error;
      await new Promise(ok => setTimeout(ok, 4000 * (attempt + 1)));
    }
  }
  fs.writeFileSync(target, buffer);
  return name;
}

async function saveArticle(title) {
  const slug = decodeURIComponent(title.replace(/ /g, '_'));
  const html = await fetch(`https://en.wikipedia.org/wiki/${encodeURI(slug)}`);
  const baseName = `${safeName(title)} - Wikipedia`;
  const dir = path.join(library, `${baseName}_files`);
  fs.mkdirSync(dir, { recursive: true });

  const downloads = new Map();
  let fileCounter = 0;
  const localName = async (remote, ext, prefix) => {
    if (downloads.has(remote)) return downloads.get(remote);
    fileCounter += 1;
    const name = `${prefix}${fileCounter > 1 ? `(${fileCounter})` : ''}${ext}`;
    try {
      await downloadInto(dir, remote, name);
      downloads.set(remote, name);
      return name;
    } catch (error) {
      console.warn(`  skip ${remote}: ${error.message}`);
      return null;
    }
  };

  let out = html.replace(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi, (tag, href) => {
    const remote = absolute(decodeEntities(href));
    if (!remote || !remote.includes('load.php')) return tag;
    const index = downloads.size;
    const name = index === 0 ? 'load.php' : `load(${index}).php`;
    downloads.set(remote, name);
    return tag.replace(href, `./${baseName}_files/${name}`);
  });

  for (const [remote, name] of [...downloads]) {
    try {
      let css = await fetch(remote);
      const urls = [...css.matchAll(/url\((['"]?)([^'")]+)\1\)/g)].map(m => m[2]).filter(u => !u.startsWith('data:'));
      for (const raw of urls) {
        const resolved = absolute(decodeEntities(raw), remote);
        if (!resolved) continue;
        const local = await localName(resolved, path.extname(new URL(resolved).pathname).split('?')[0] || '.svg', 'asset-');
        if (local) css = css.split(raw).join(`./${local}`);
      }
      fs.writeFileSync(path.join(dir, name), css);
    } catch (error) {
      console.warn(`  stylesheet ${name}: ${error.message}`);
    }
  }

  const imageJobs = [];
  out = out.replace(/<img\b[^>]*>/gi, tag => {
    const srcMatch = /src="([^"]+)"/.exec(tag);
    const srcsetMatch = /srcset="([^"]+)"/.exec(tag);
    const candidate = srcsetMatch ? pickBestSrcset(decodeEntities(srcsetMatch[1])) : null;
    const raw = decodeEntities(candidate || (srcMatch ? srcMatch[1] : ''));
    const remote = absolute(raw);
    if (!remote || remote.startsWith('data:')) return tag.replace(/\ssrcset="[^"]*"/g, '');
    const srcRaw = srcMatch ? decodeEntities(srcMatch[1]) : null;
    imageJobs.push({ remote, raw, srcRaw: srcRaw && absolute(srcRaw) ? srcRaw : null });
    return tag;
  });
  for (const { remote, raw, srcRaw } of imageJobs) {
    const ext = (path.extname(new URL(remote).pathname) || '.jpg').toLowerCase() || '.jpg';
    const local = await localName(remote, ext, 'asset-');
    if (!local) continue;
    const localRef = `./${baseName}_files/${local}`;
    for (const form of new Set([remote, raw, srcRaw, raw.replace(/&/g, '&amp;'), remote.replace(/&/g, '&amp;'),
                                srcRaw ? srcRaw.replace(/&/g, '&amp;') : null])) {
      if (form && form !== localRef) out = out.split(form).join(localRef);
    }
  }
  out = out.replace(/(<img\b[^>]*?)\ssrcset="[^"]*"/gi, '$1');

  const marker = `<!-- saved from url=(00${48 + slug.length})https://en.wikipedia.org/wiki/${slug} -->`;
  out = out.replace(/^(<!DOCTYPE html>\s*)/i, `$1${marker}\n`);

  fs.writeFileSync(path.join(library, `${baseName}.html`), out);
  console.log(`saved ${baseName}.html (${(out.length / 1024).toFixed(0)} KB html, ${downloads.size} assets)`);
}

(async () => {
  fs.mkdirSync(library, { recursive: true });
  for (const title of titles) {
    try {
      await saveArticle(title);
    } catch (error) {
      console.error(`FAILED ${title}: ${error.message}`);
    }
  }
})();
