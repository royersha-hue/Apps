import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const requestedUrl = process.argv.slice(2).find((argument) => argument !== '--');
const baseUrl = requestedUrl
  ?? process.env.BOARD_EXPORT_CHECK_URL
  ?? `http://127.0.0.1:${process.env.PORT ?? 80}`;
const chromeBinary = process.env.CHROME_BIN ?? 'chromium';
const workDir = await mkdtemp(path.join(os.tmpdir(), 'board-export-check-'));
const downloadsDir = path.join(workDir, 'downloads');
const profileDir = path.join(workDir, 'profile');
const fixture = {
  id: 'board-export-check',
  name: 'Living Room Reference Board',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  items: [
    {
      id: 'photo-reference',
      type: 'photo',
      fileName: 'window-seat-reference.svg',
      src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2210%22 height=%2210%22%3E%3Crect width=%2210%22 height=%2210%22 fill=%22%23c8795c%22/%3E%3C/svg%3E',
    },
    { id: 'studio-concept', type: 'product', conceptId: 'window-seat' },
    { id: 'buyable-product', type: 'buyable-product', productId: 'billy-bookcase' },
    { id: 'color-reference', type: 'color', label: 'Evening Clay', hex: '#c8795c' },
  ],
};

let browser;
let cdp;
let browserSession;
let currentStage = 'setup';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(description, check, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const value = await check();
      if (value) return value;
    } catch (error) {
      if (!(error instanceof Error) || !error.message.includes('Inspected target navigated or closed')) {
        throw error;
      }
    }
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

async function openCdp(port) {
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const socket = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (!message.id) return;
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.error) request.reject(new Error(`${request.method} failed: ${message.error.message}`));
    else request.resolve(message.result);
  });
  return {
    socket,
    call(method, params = {}, sessionId) {
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject, method });
        socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
      });
    },
  };
}

async function evaluate(expression) {
  const response = await cdp.call('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  }, browserSession);
  if (response.exceptionDetails) {
    throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
  }
  return response.result.value;
}

try {
  await mkdir(downloadsDir);
  browser = spawn(chromeBinary, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-allow-origins=*',
    '--remote-debugging-port=0',
    `--user-data-dir=${profileDir}`,
    'about:blank',
  ], { stdio: 'ignore' });

  const activePortFile = path.join(profileDir, 'DevToolsActivePort');
  const devtoolsPort = await waitFor('Chromium remote debugging', async () => {
    try {
      return Number((await readFile(activePortFile, 'utf8')).split('\n')[0]);
    } catch {
      return null;
    }
  });
  cdp = await openCdp(devtoolsPort);
  const target = await cdp.call('Target.createTarget', { url: 'about:blank' });
  browserSession = (await cdp.call('Target.attachToTarget', {
    targetId: target.targetId,
    flatten: true,
  })).sessionId;
  await cdp.call('Page.enable', {}, browserSession);
  await cdp.call('Runtime.enable', {}, browserSession);
  await cdp.call('Browser.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: downloadsDir,
    eventsEnabled: true,
  });
  await cdp.call('Page.navigate', { url: new URL('/board', baseUrl).href }, browserSession);
  await waitFor('the design board controls', async () => evaluate(
    'Boolean(document.querySelector("[data-testid=button-export-board]"))',
  ));

  currentStage = 'load mixed board fixture';
  const fixtureJson = JSON.stringify(fixture);
  await evaluate(`localStorage.setItem('room-furniture-studio-board', ${JSON.stringify(fixtureJson)});`);
  await cdp.call('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const capture = { downloads: [], svg: '', printCalls: 0, blobs: new Map() };
      window.__boardExportCapture = capture;
      const createObjectURL = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => {
        const url = createObjectURL(blob);
        capture.blobs.set(url, blob);
        if (blob.type.includes('image/svg+xml')) blob.text().then((text) => { capture.svg = text; });
        return url;
      };
      const anchorClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function() {
        const blob = capture.blobs.get(this.href);
        if (this.download && blob) {
          capture.downloads.push({ filename: this.download, type: blob.type, size: blob.size });
        }
        return anchorClick.call(this);
      };
      window.print = () => { capture.printCalls += 1; };
    })();`,
  }, browserSession);
  await cdp.call('Page.reload', { ignoreCache: true }, browserSession);
  await waitFor('the saved mixed board to render', async () => evaluate(
    'document.querySelectorAll("[data-testid^=card-board-item-]").length === 4',
  ));
  const boardStorageKey = 'room-furniture-studio-board';
  const savedBoardBeforeExport = await evaluate(`localStorage.getItem(${JSON.stringify(boardStorageKey)})`);
  assert.equal(savedBoardBeforeExport, fixtureJson, 'The browser did not load the expected saved fixture.');

  currentStage = 'PNG export';
  await evaluate('document.querySelector("[data-testid=button-export-board]").click()');
  await waitFor('the export options', async () => evaluate(
    'Boolean(document.querySelector("[data-testid=button-download-board-png]"))',
  ));
  await evaluate('document.querySelector("[data-testid=button-download-board-png]").click()');
  await waitFor('the PNG export to finish', async () => evaluate(
    'window.__boardExportCapture?.downloads.some((download) => download.type === "image/png")',
  ));

  const pngDetails = await evaluate('window.__boardExportCapture.downloads.find((download) => download.type === "image/png")');
  assert.equal(pngDetails.filename, 'living-room-reference-board.png');
  assert.ok(pngDetails.size > 1000, 'The exported PNG is unexpectedly empty.');
  const pngSvg = await waitFor('the SVG source used to create the PNG', async () => evaluate(
    'window.__boardExportCapture.svg || null',
  ));
  const svgReferences = await evaluate(`(() => {
    const svg = new DOMParser().parseFromString(${JSON.stringify(pngSvg)}, 'image/svg+xml');
    return {
      title: svg.querySelector('.name')?.textContent ?? '',
      text: svg.documentElement.textContent ?? '',
      photoHref: svg.querySelector('image')?.getAttribute('href') ?? '',
      rectFills: Array.from(svg.querySelectorAll('rect')).map((rect) => rect.getAttribute('fill')),
    };
  })()`);
  assert.equal(svgReferences.title, fixture.name, 'PNG source is missing the board name.');
  assert.ok(svgReferences.text.includes(fixture.items[0].fileName), 'PNG source is missing the photo label.');
  assert.ok(svgReferences.photoHref.includes('data:image/svg+xml'), 'PNG source is missing the photo image.');
  for (const label of ['Window Seat', 'Chalky clay paint', 'Studio concept reference', 'BILLY Bookcase with height extension unit', 'IKEA Canada', '$140.00', 'https://www.ikea.com/ca/en/p/billy-bookcase-with-height-extension-unit-s89581887', 'Evening Clay', '#C8795C']) {
    assert.ok(svgReferences.text.includes(label), `PNG source is missing "${label}".`);
  }
  assert.ok(svgReferences.rectFills.some((fill) => fill?.toLowerCase().startsWith('#d7d2c1')), 'PNG source is missing the buyable product swatch.');
  assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(boardStorageKey)})`), savedBoardBeforeExport, 'PNG export changed the saved board.');

  currentStage = 'print/PDF preparation';
  await evaluate('document.querySelector("[data-testid=button-export-board]").click()');
  await waitFor('the print option', async () => evaluate(
    'Boolean(document.querySelector("[data-testid=button-print-board]"))',
  ));
  await cdp.call('Emulation.setEmulatedMedia', { media: 'print' }, browserSession);
  const printReferences = await evaluate(`(() => {
    const sheet = document.querySelector('.board-print-sheet');
    const style = getComputedStyle(sheet);
    return {
      title: sheet.querySelector('h1')?.textContent ?? '',
      text: sheet.textContent ?? '',
      cards: sheet.querySelectorAll('.board-print-card').length,
      photoName: sheet.querySelector('img')?.alt ?? '',
      photoSrc: sheet.querySelector('img')?.getAttribute('src') ?? '',
      colorStyle: sheet.querySelector('.board-print-swatch')?.getAttribute('style') ?? '',
      display: style.display,
      visibility: style.visibility,
    };
  })()`);
  assert.equal(printReferences.display, 'block', 'Print stylesheet does not reveal the print board.');
  assert.equal(printReferences.visibility, 'visible', 'Print stylesheet hides the printable board.');
  assert.equal(printReferences.title, fixture.name, 'Print/PDF preparation is missing the board name.');
  assert.equal(printReferences.cards, fixture.items.length, 'Print/PDF preparation is missing a board item.');
  assert.equal(printReferences.photoName, fixture.items[0].fileName, 'Print/PDF preparation is missing the photo reference.');
  assert.ok(printReferences.photoSrc.startsWith('data:image/svg+xml'), 'Print/PDF preparation is missing the photo image.');
  assert.match(printReferences.colorStyle, /rgb\(200,\s*121,\s*92\)/i, 'Print/PDF preparation is missing the color swatch.');
  for (const label of ['Window Seat', 'Chalky clay paint', 'Studio concept reference', 'BILLY Bookcase with height extension unit', 'IKEA Canada', '$140.00', 'https://www.ikea.com/ca/en/p/billy-bookcase-with-height-extension-unit-s89581887', 'Evening Clay', '#C8795C']) {
    assert.ok(printReferences.text.includes(label), `Print/PDF preparation is missing "${label}".`);
  }

  await cdp.call('Emulation.setEmulatedMedia', { media: 'screen' }, browserSession);
  await evaluate('document.querySelector("[data-testid=button-print-board]").click()');
  await waitFor('the print preparation action', async () => evaluate(
    'window.__boardExportCapture.printCalls === 1',
  ));
  assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(boardStorageKey)})`), savedBoardBeforeExport, 'Print/PDF preparation changed the saved board.');

  currentStage = 'downloaded PNG file';
  await waitFor('the downloaded PNG file', async () => {
    try {
      const files = await readdir(downloadsDir);
      return files.includes(pngDetails.filename) ? true : null;
    } catch {
      return null;
    }
  });
  const pngFile = await stat(path.join(downloadsDir, pngDetails.filename));
  assert.ok(pngFile.size > 1000, 'The downloaded PNG file is unexpectedly empty.');

  console.log(`Board export check passed: PNG and print/PDF contain all ${fixture.items.length} mixed-board references, and localStorage stayed unchanged.`);
} catch (error) {
  throw new Error(`${currentStage}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
} finally {
  cdp?.socket.close();
  if (browser && browser.exitCode === null) {
    const exited = new Promise((resolve) => browser.once('exit', resolve));
    browser.kill('SIGTERM');
    await Promise.race([exited, sleep(3000)]);
  }
  await rm(workDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}
