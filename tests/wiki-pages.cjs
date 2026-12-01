'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const context = vm.createContext({ Crawler: {} });
vm.runInContext(fs.readFileSync(path.join(root, 'Resources/web/content/wikipedia-pages.js'), 'utf8'), context);
const pages = context.Crawler.wikipediaPages;
const articleIndex = JSON.parse(fs.readFileSync(path.join(root, 'Resources/web/content/wikipedia-index.json'), 'utf8'));
assert.equal(pages.length, 14, 'all selected pages are bundled');
assert.equal(new Set(pages.map(page => page.title)).size, 14, 'page titles are unique');
assert.equal(articleIndex.length, pages.length, 'native article index covers the complete pack');
const assets = new Set();
for (const page of pages) {
  const indexed = articleIndex.find(entry => entry.title === page.title);
  assert.ok(indexed, `native article index contains ${page.title}`);
  assert.equal(fs.readFileSync(path.join(root, 'Resources/web/content', indexed.file), 'utf8'), page.html,
    `${page.title} has a standalone offline HTML page`);
  assert.ok(page.title && page.sourceURL.startsWith('https://en.wikipedia.org/wiki/'), 'article source is recorded');
  assert.ok(Number(page.revision) > 0 && page.fetched, 'revision and capture date are recorded');
  assert.ok(page.html.length > 100_000, 'full article snapshot is present');
  assert.match(page.html, /<table\b/i, `${page.title} contains its article tables`);
  assert.match(page.html, /<img\b/i, `${page.title} contains article images`);
  assert.doesNotMatch(page.html, /<(?:script|iframe|object|embed|video|audio)\b/i, 'active or remote media is removed');
  assert.doesNotMatch(page.html, /(?:src|href)="(?:https?:)?\/\//i, 'page assets do not point off-device');
  assert.doesNotMatch(page.html, /url\(["']?(?:https?:)?\/\//i, 'style assets do not point off-device');
  for (const match of page.html.matchAll(/src="(content\/wiki-assets\/[^\"]+)"/g)) {
    const asset = path.join(root, 'Resources/web', match[1]);
    assert.ok(fs.statSync(asset).size > 0, `bundled image exists: ${match[1]}`);
    assets.add(match[1]);
  }
}
assert.ok(assets.size >= 300, `licensed image set is broad (${assets.size})`);
const credits = fs.readFileSync(path.join(root, 'Resources/web/content/WIKIMEDIA_MEDIA_ATTRIBUTION.md'), 'utf8');
for (const asset of assets) assert.ok(credits.includes(path.basename(asset)), `attribution entry exists: ${asset}`);
console.log(`Wikipedia snapshots: ${pages.length} complete pages, ${assets.size} local licensed image files, tables and attribution verified.`);
