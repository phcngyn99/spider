'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function test() {
  const root = path.resolve(__dirname, '..');
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'crawler-chromium-'));
  const chrome = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ['--headless', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
      '--disable-component-update', '--disable-sync', '--disable-breakpad', '--remote-debugging-port=0',
      '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  await new Promise((resolve, reject) => {
    chrome.once('spawn', resolve);
    chrome.once('error', reject);
  });
  let socket;
  try {
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    let port;
    for (let i = 0; i < 80 && !port && chrome.exitCode === null && chrome.signalCode === null; i++) {
      await pause(125);
      try { [port] = (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n'); } catch {}
    }
    assert.ok(port, 'Chrome debugger did not start');
    const response = await fetch('http://127.0.0.1:' + port + '/json/list');
    const [tab] = await response.json();
    socket = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    let next = 0;
    const pending = new Map();
    const requests = [], exceptions = [];
    socket.addEventListener('message', event => {
      const msg = JSON.parse(event.data);
      if (msg.id) {
        const request = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) request.reject(Error(msg.error.message));
        else request.resolve(msg.result);
      }
      if (msg.method === 'Network.requestWillBeSent') requests.push(msg.params.request.url);
      if (msg.method === 'Runtime.exceptionThrown') exceptions.push(msg.params.exceptionDetails);
    });
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++next;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async expression => {
      const result = await send('Runtime.evaluate', { expression, returnByValue: true });
      if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
      return result.result.value;
    };
    const until = async (expression, limit = 35) => {
      for (let i = 0; i < limit * 5; i++) {
        await pause(200);
        const result = await evaluate(expression);
        if (result) return result;
      }
      throw Error('Condition timed out: ' + expression);
    };
    const viewport = (width, height, ratio) => send('Emulation.setDeviceMetricsOverride',
      { width, height, deviceScaleFactor: ratio, mobile: false });
    const screenshot = async name => {
      const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      await fs.writeFile(path.join(root, 'dist', name), Buffer.from(data, 'base64'));
    };
    await send('Page.enable');
    await send('Network.enable');
    await send('Runtime.enable');
    if (process.env.WEB_CRAWLER_REFERENCE === '1') {
      await viewport(1440, 900, 1);
      await send('Page.navigate', { url: 'https://fredfokan.github.io/web-crawler/' });
      await until(`Boolean(document.querySelector('#demo'))`, 15);
      await evaluate(`document.querySelector('#demo').click()`);
      await until(`Boolean(document.querySelector('canvas'))`, 10);
      await pause(2600);
      await screenshot('reference-preview.png');
      requests.length = 0;
      exceptions.length = 0;
    }
    await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await viewport(1440, 900, 2);
    const entry = pathToFileURL(path.join(root, 'Resources/web/index.html')).href;
    await send('Page.navigate', { url: entry + '?debug=1&seed=9247&test=1' });
    await until(`document.querySelectorAll('.wiki-page').length === 1 &&
      document.querySelectorAll('.wiki-crawl-target').length > 25 && document.querySelector('table')`);
    assert.ok(await evaluate(`document.querySelectorAll('.wiki-content img[src^="content/wiki-assets/"]').length > 0`));
    assert.ok(await evaluate(`document.querySelectorAll('.wiki-content table').length > 0`));
    assert.equal(await evaluate(`document.querySelector('canvas').width`), 2880);
    await until(`document.querySelector('.grip')?.textContent`);
    await screenshot('browser-wikipedia-attachment.png');
    await until(`document.querySelector('.fragment')?.textContent &&
                  document.querySelector('.torn')?.textContent.includes(document.querySelector('.fragment').textContent) &&
                  document.querySelector('.fragment').textContent.length <= 38`);
    await screenshot('browser-wikipedia-extraction.png');
    const idle = await until(`document.querySelector('#debug').textContent.includes('1 revisions') &&
      !document.querySelector('.fragment') && document.querySelector('#debug').textContent`);
    console.log('Desktop debug:', idle.replace(/\n/g, ' | '));
    await viewport(280, 180, 2);
    await until(`document.querySelector('canvas').width === 560 && document.querySelectorAll('[data-crawl-target]').length > 5`);
    const small = await until(`/^[0-9]+ FPS/.test(document.querySelector('#debug').textContent) &&
      document.querySelector('#debug').textContent`);
    await screenshot('browser-small-preview.png');
    console.log('Small preview:', small.replace(/\n/g, ' | '));
    for (let i = 0; i < 3; i++) {
      assert.equal(await evaluate(`crawlerPreview.stop(); document.querySelector('main').childElementCount`), 0);
      await evaluate(`crawlerPreview.start({ count: 3, fps: 15, density: 'high', theme: 'graphite', glitch: 'off',
        speed: 1.35, size: 1.24, silk: false, fragments: 1, content: 'data' }, 9247);
        crawlerPreview.start({}, 2);`);
      await until(`document.querySelector('main').childElementCount > 0`);
    }
    await until(`document.querySelector('#debug').textContent.split(' / ').length === 3`);
    const config = await evaluate(`({graphite:document.documentElement.classList.contains('graphite'),
      marks:document.querySelectorAll('[data-crawl-target]').length, debug:document.querySelector('#debug').textContent})`);
    assert.equal(config.graphite, true);
    assert.match(config.debug, /^(14|15|16) FPS/);
    assert.match(config.debug, /0 silk/);
    assert.ok(config.marks > 5);
    await send('Page.navigate', { url: entry + '?seed=9247' });
    await until(`document.querySelectorAll('.wiki-crawl-target').length > 4`);
    assert.ok(await evaluate(`document.querySelector('#debug').hidden`));
    assert.deepEqual(exceptions, []);
    assert.equal(requests.filter(url => !url.startsWith('file:') && url !== 'about:blank').length, 0);
    console.log('PASS local full pages, zero network requests, Retina canvas, Wikimedia images and tables, attachment, extraction, page rotation, compact viewport, settings and repeated starts/stops.');
  } finally {
    if (socket) socket.close();
    const closed = new Promise(resolve => chrome.once('close', resolve));
    if (chrome.exitCode === null && chrome.signalCode === null) {
      chrome.kill();
      await closed;
    }
    await fs.rm(profile, { recursive: true, force: true });
  }
}

test().catch(error => { console.error(error); process.exitCode = 1; });
