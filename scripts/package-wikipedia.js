#!/usr/bin/env node
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const [inputDir, outputDir] = process.argv.slice(2);
if (!inputDir || !outputDir) throw Error('Usage: package-wikipedia.js RAW_API_DIR RESOURCE_CONTENT_DIR');
const assetDir = path.join(outputDir, 'wiki-assets');
fs.mkdirSync(assetDir, { recursive: true });
const pages = fs.readdirSync(inputDir).filter(name => name.endsWith('.json')).map(name => {
  const data = JSON.parse(fs.readFileSync(path.join(inputDir, name), 'utf8')).parse;
  if (!data?.title || !data?.text || !data?.revid) throw Error(`Invalid parse result: ${name}`);
  return { ...data, sourceURL: `https://en.wikipedia.org/wiki/${encodeURIComponent(data.title.replaceAll(' ', '_'))}` };
});
if (pages.length !== 14) throw Error(`Expected 14 pages, found ${pages.length}`);

function imageName(url) {
  const pathname = new URL(url).pathname;
  const parts = pathname.split('/');
  const index = parts.indexOf('thumb');
  const file = decodeURIComponent(index >= 0 ? parts[index + 3] : parts.at(-1));
  return file;
}

const records = new Map();
function remember(raw) {
  const url = new URL(raw.replace(/&amp;/g, '&'), 'https://en.wikipedia.org').href;
  const host = new URL(url).hostname;
  if (!['thumb.wikimedia.org', 'upload.wikimedia.org'].includes(host)) return;
  const file = imageName(url);
  if (host === 'upload.wikimedia.org' && !new URL(url).pathname.includes('/wikipedia/commons/')) return;
  const ext = path.extname(new URL(url).pathname).toLowerCase() || '.bin';
  const name = crypto.createHash('sha256').update(url).digest('hex').slice(0, 20) + ext;
  records.set(url, { url, file, name, local: `content/wiki-assets/${name}` });
}
for (const page of pages) {
  for (const match of page.text.matchAll(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/g)) remember(match[1]);
  for (const match of page.text.matchAll(/url\(["']?([^"')]+)["']?\)/gi)) remember(match[1]);
}

function curl(url, output) {
  execFileSync('curl', ['--fail', '--silent', '--show-error', '--location', '--max-time', '90',
    '--retry', '3', '--retry-delay', '3', '--user-agent',
    'WebCrawlerScreensaver/1.0 (offline Wikipedia artwork pack)', url, '-o', output], { stdio: 'inherit' });
}

function htmlText(value) {
  return value.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/\s+/g, ' ').trim();
}

function metadata() {
  const files = [...new Set([...records.values()].map(record => record.file))];
  const licenses = new Map();
  for (let start = 0; start < files.length; start += 35) {
    if (start) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 12000);
    const titles = files.slice(start, start + 35).map(name => `File:${name}`).join('|');
    const response = execFileSync('curl', ['--fail', '--silent', '--show-error', '--location', '--max-time', '90',
      '--retry', '5', '--retry-delay', '20', '--retry-all-errors',
      '--user-agent', 'WebCrawlerScreensaver/1.0 (offline Wikipedia artwork pack)', '-G',
      'https://commons.wikimedia.org/w/api.php', '--data-urlencode', 'action=query', '--data-urlencode',
      `titles=${titles}`, '--data-urlencode', 'prop=imageinfo', '--data-urlencode', 'iiprop=extmetadata',
      '--data-urlencode', 'format=json', '--data-urlencode', 'formatversion=2'],
    { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    const json = JSON.parse(response);
    for (const page of json.query?.pages || []) {
      const meta = page.imageinfo?.[0]?.extmetadata || {};
      const license = htmlText(meta.LicenseShortName?.value || '');
      const permitted = /CC0|Public domain|CC BY(?:-SA)?\b|GFDL/i.test(license) && !/NC|ND/i.test(license);
      licenses.set(page.title.replace(/^File:/, '').replaceAll('_', ' '), {
        license, permitted, artist: htmlText(meta.Artist?.value || meta.Credit?.value || 'Not listed'),
        url: meta.LicenseUrl?.value || `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replaceAll(' ', '_'))}`
      });
    }
  }
  for (const record of records.values()) record.license = licenses.get(record.file.replaceAll('_', ' ')) ||
    { permitted: false, license: 'Unverified' };
  return licenses;
}

const licenses = metadata();
const permitted = [...records.values()].filter(record => record.license.permitted);
console.log(`Checked ${records.size} images; ${permitted.length} have reusable free licenses.`);

async function downloadAssets() {
  let cursor = 0, failed = [];
  const workers = Array.from({ length: 3 }, async () => {
    while (cursor < permitted.length) {
      const record = permitted[cursor++];
      const target = path.join(assetDir, record.name);
      if (fs.existsSync(target) && fs.statSync(target).size > 0) continue;
      try { curl(record.url, target); }
      catch (error) { failed.push({ record, error }); }
    }
  });
  await Promise.all(workers);
  if (failed.length) throw Error(`${failed.length} Wikimedia images failed to download; first: ${failed[0].record.url}`);
}

function localPage(page) {
  const imageByURL = new Map([...records.values()].map(record => [record.url, record]));
  let html = page.text.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<(video|audio)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '<span class="wiki-media-omitted">[Media omitted offline]</span>')
    .replace(/<(iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<embed\b[^>]*\/?\s*>/gi, '')
    .replace(/<(?:source|track)\b[^>]*>/gi, '');
  html = html.replace(/<img\b[^>]*>/gi, tag => {
    const source = tag.match(/\bsrc="([^"]+)"/i)?.[1];
    const url = source ? new URL(source.replace(/&amp;/g, '&'), 'https://en.wikipedia.org').href : '';
    const record = imageByURL.get(url);
    if (!record?.license.permitted) return `<span class="wiki-image-omitted">${tag.match(/\balt="([^"]*)"/i)?.[1] || 'Image omitted'}</span>`;
    return tag.replace(/\bsrc="[^"]*"/i, `src="${record.local}"`)
      .replace(/\s+(?:srcset|loading|decoding)="[^"]*"/gi, '')
      .replace(/\s+width="\d+"/i, '').replace(/\s+height="\d+"/i, '');
  });
  html = html.replace(/url\(["']?([^"')]+)["']?\)/gi, (whole, source) => {
    const url = new URL(source.replace(/&amp;/g, '&'), 'https://en.wikipedia.org').href;
    const record = imageByURL.get(url);
    return record?.license.permitted ? `url("${record.local}")` : 'none';
  });
  html = html.replace(/@import\s+[^;]+;/gi, '');
  html = html.replace(/\s+srcset="[^"]*"/gi, '');
  html = html.replace(/\bhref="(?:https?:)?\/\/[^\"]*"/gi, 'href="#"');
  html = html.replace(/\bhref="https?:[^\"]*"/gi, 'href="#"');
  html = html.replace(/\baction="[^"]*"/gi, '');
  return html;
}

downloadAssets().then(() => {
  const data = pages.map(page => ({ title: page.title, revision: String(page.revid), sourceURL: page.sourceURL,
    fetched: new Date().toISOString().slice(0, 10), html: localPage(page) }));
  fs.writeFileSync(path.join(outputDir, 'wikipedia-pages.js'),
    `'use strict';\nCrawler.wikipediaPages = ${JSON.stringify(data)};\n`, 'utf8');
  const articleDirectory = path.join(outputDir, 'wikipedia-articles');
  fs.mkdirSync(articleDirectory, { recursive: true });
  const articleIndex = data.map((page, index) => {
    const slug = page.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const file = `wikipedia-articles/${String(index + 1).padStart(2, '0')}-${slug}.html`;
    fs.writeFileSync(path.join(outputDir, file), page.html, 'utf8');
    return { title: page.title, file };
  });
  fs.writeFileSync(path.join(outputDir, 'wikipedia-index.json'), JSON.stringify(articleIndex), 'utf8');
  const rows = [...records.values()].filter(record => record.license.permitted)
    .map(record => `| ${record.file.replaceAll('|', '\\|')} | ${record.name} | ${record.license.license} | ${record.license.artist.replaceAll('|', '\\|')} | [File page](https://commons.wikimedia.org/wiki/${encodeURIComponent(record.file.replaceAll(' ', '_'))}) | [License](${record.license.url}) |`);
  fs.writeFileSync(path.join(outputDir, 'WIKIMEDIA_MEDIA_ATTRIBUTION.md'),
    `# Bundled Wikimedia Commons media attribution\n\n${records.size} image URLs were inspected. ${permitted.length} freely licensed Commons images are bundled. Unverified or restrictive items are omitted from the page snapshots.\n\n| Commons file | Bundled path | License | Artist or credit | Source | License terms |\n|---|---|---|---|---|---|\n${rows.join('\n')}\n`, 'utf8');
  const articleRows = data.map(page => `| ${page.title} | ${page.revision} | ${page.fetched} | [Article](${page.sourceURL}) |`);
  fs.writeFileSync(path.resolve(__dirname, '..', 'WIKIPEDIA_CONTENT_LICENSE.md'),
    `# Offline Wikipedia article snapshots\n\nThe bundle contains full parsed snapshots for 14 English Wikipedia pages. Snapshots retain article sections, tables, captions and images whose Commons license metadata permits reuse. Unverified, restrictive and non-Commons images are omitted. Article HTML and image files are local; the screensaver makes no network requests.\n\nArticle text is licensed under Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0). Changes to these snapshots are offered under the same terms. Article URLs, revision IDs and capture dates follow.\n\n| Article | Revision | Captured | Source |\n|---|---:|---|---|\n${articleRows.join('\n')}\n\nImage-by-image author, source and license records are in [WIKIMEDIA_MEDIA_ATTRIBUTION.md](Resources/web/content/WIKIMEDIA_MEDIA_ATTRIBUTION.md).\n\nLicense text: https://creativecommons.org/licenses/by-sa/4.0/\n`, 'utf8');
  console.log(`Packaged ${data.length} complete article snapshots and ${permitted.length} licensed images.`);
}).catch(error => { console.error(error); process.exitCode = 1; });
