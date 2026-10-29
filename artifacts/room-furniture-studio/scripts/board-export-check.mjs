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
const longSpacedBoardName = 'A Beautifully Considered Living Room With Carefully Chosen Natural Materials';
const longUnbrokenPhotoName = `${'windowseatreference'.repeat(8)}.svg`;
const longSpacedColorLabel = 'A softly layered warm neutral palette for the north-facing reading corner';
const fixture = {
  id: 'board-export-check',
  name: longSpacedBoardName,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  items: [
    {
      id: 'photo-reference',
      type: 'photo',
      fileName: longUnbrokenPhotoName,
      src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2210%22 height=%2210%22%3E%3Crect width=%2210%22 height=%2210%22 fill=%22%23c8795c%22/%3E%3C/svg%3E',
    },
    { id: 'studio-concept', type: 'product', conceptId: 'window-seat' },
    { id: 'buyable-product', type: 'buyable-product', productId: 'billy-bookcase' },
    { id: 'color-reference', type: 'color', label: longSpacedColorLabel, hex: '#c8795c' },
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
      const capture = { downloads: [], pngSizes: [], clipboardImages: [], clipboardFailure: false, svg: '', printCalls: 0, blobs: new Map() };
      window.__boardExportCapture = capture;
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          write: async (items) => {
            if (capture.clipboardFailure) throw new DOMException('Clipboard permission denied.', 'NotAllowedError');
            const blob = await items[0].getType('image/png');
            capture.clipboardImages.push({ type: blob.type, size: blob.size });
          },
        },
      });
      const createObjectURL = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => {
        const url = createObjectURL(blob);
        capture.blobs.set(url, blob);
        if (blob.type.includes('image/svg+xml')) blob.text().then((text) => { capture.svg = text; });
        return url;
      };
      const canvasToBlob = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function(callback, ...args) {
        const size = { width: this.width, height: this.height };
        return canvasToBlob.call(this, (blob) => {
          capture.pngSizes.push(size);
          callback(blob);
        }, ...args);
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
  const pngWidths = [1200, 1920, 3200];
  let pngDetails;
  for (const [index, width] of pngWidths.entries()) {
    await evaluate('document.querySelector("[data-testid=button-export-board]").click()');
    await waitFor('the export options', async () => evaluate(
      'Boolean(document.querySelector("[data-testid=button-download-board-png]"))',
    ));
    await evaluate(`document.querySelector("[data-testid=button-png-size-${width}]").click()`);
    await evaluate('document.querySelector("[data-testid=button-download-board-png]").click()');
    await waitFor(`the ${width}px PNG export to finish`, async () => evaluate(
      `window.__boardExportCapture?.downloads.filter((download) => download.type === "image/png").length === ${index + 1} && window.__boardExportCapture?.pngSizes.length === ${index + 1}`,
    ));

    const result = await evaluate(`(() => {
      const downloads = window.__boardExportCapture.downloads.filter((download) => download.type === "image/png");
      return { download: downloads[${index}], dimensions: window.__boardExportCapture.pngSizes[${index}] };
    })()`);
    const expectedFilename = `${fixture.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}-${width}px.png`;
    assert.equal(result.download.filename, expectedFilename, `The ${width}px PNG filename does not identify its chosen size.`);
    assert.ok(result.download.size > 1000, `The ${width}px PNG is unexpectedly empty.`);
    assert.equal(result.dimensions.width, width, `The ${width}px PNG has the wrong output width.`);
    if (index > 0) {
      const previous = await evaluate(`window.__boardExportCapture.pngSizes[${index - 1}]`);
      const currentRatio = result.dimensions.height / result.dimensions.width;
      const previousRatio = previous.height / previous.width;
      assert.ok(Math.abs(currentRatio - previousRatio) < 0.001, 'PNG size choices changed the board aspect ratio.');
    }
    if (width === 3200) pngDetails = result.download;
  }
  const pngSvg = await waitFor('the SVG source used to create the PNG', async () => evaluate(
    'window.__boardExportCapture.svg || null',
  ));
  const svgReferences = await evaluate(`(() => {
    const svg = new DOMParser().parseFromString(${JSON.stringify(pngSvg)}, 'image/svg+xml');
    return {
      title: svg.querySelector('.name')?.parentElement?.getAttribute('data-full-text') ?? '',
      text: svg.documentElement.textContent ?? '',
      fullText: Array.from(svg.querySelectorAll('[data-full-text]'), (node) => node.getAttribute('data-full-text') ?? ''),
      layout: (() => {
        const mountedSvg = document.importNode(svg.documentElement, true);
        const host = document.createElement('div');
        host.setAttribute('aria-hidden', 'true');
        host.style.cssText = 'position:fixed;left:-10000px;top:0;visibility:hidden;';
        host.append(mountedSvg);
        document.body.append(host);
        const titleLines = Array.from(mountedSvg.querySelectorAll('.name'), (node) => {
          const box = node.getBBox();
          return { x: box.x, right: box.x + box.width, bottom: box.y + box.height };
        });
        const cards = Array.from(mountedSvg.querySelectorAll('[data-export-card]'), (group) => {
          const rect = group.querySelector('rect.card');
          const bounds = rect.getBBox();
          const titleLines = Array.from(group.querySelectorAll('.title'), (node) => {
            const box = node.getBBox();
            return { x: box.x, right: box.x + box.width, bottom: box.y + box.height };
          });
          return {
            label: group.getAttribute('data-full-label'),
            bounds: { x: bounds.x, right: bounds.x + bounds.width, bottom: bounds.y + bounds.height },
            titleLines,
          };
        });
        const dimensions = {
          width: Number(mountedSvg.getAttribute('width')),
          height: Number(mountedSvg.getAttribute('height')),
        };
        host.remove();
        return { dimensions, titleLines, cards };
      })(),
      photoHref: svg.querySelector('image')?.getAttribute('href') ?? '',
      rectFills: Array.from(svg.querySelectorAll('rect')).map((rect) => rect.getAttribute('fill')),
    };
  })()`);
  assert.equal(svgReferences.title, fixture.name, 'PNG source is missing the board name.');
  assert.ok(svgReferences.fullText.includes(longUnbrokenPhotoName), 'PNG source is missing the full unbroken photo label.');
  assert.ok(svgReferences.fullText.includes(longSpacedColorLabel), 'PNG source is missing the full spaced color label.');
  assert.ok(svgReferences.photoHref.includes('data:image/svg+xml'), 'PNG source is missing the photo image.');
  for (const label of ['Window Seat', 'Chalky clay paint', 'Studio concept reference', 'BILLY Bookcase with height extension unit', 'IKEA Canada', '$140.00', 'https://www.ikea.com/ca/en/p/billy-bookcase-with-height-extension-unit-s89581887']) {
    assert.ok(svgReferences.fullText.some((text) => text.includes(label)), `PNG source is missing "${label}".`);
  }
  assert.ok(svgReferences.text.includes('#C8795C'), 'PNG source is missing the color value.');
  assert.ok(svgReferences.layout.titleLines.length > 1, 'The long spaced board name did not wrap in the PNG.');
  for (const line of svgReferences.layout.titleLines) {
    assert.ok(line.x >= 0 && line.right <= svgReferences.layout.dimensions.width, 'A PNG board-title line extends beyond the image bounds.');
    assert.ok(line.bottom < svgReferences.layout.dimensions.height, 'A PNG board-title line extends beyond the image height.');
  }
  assert.equal(svgReferences.layout.cards.length, fixture.items.length, 'PNG source is missing an export card.');
  for (const card of svgReferences.layout.cards) {
    assert.ok(card.label, 'A PNG export card is missing its complete label.');
    for (const line of card.titleLines) {
      assert.ok(line.x >= card.bounds.x && line.right <= card.bounds.right, `PNG label "${card.label}" extends beyond its card width.`);
      assert.ok(line.bottom <= card.bounds.bottom, `PNG label "${card.label}" extends beyond its card height.`);
    }
  }
  assert.ok(svgReferences.rectFills.some((fill) => fill?.toLowerCase().startsWith('#d7d2c1')), 'PNG source is missing the buyable product swatch.');
  assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(boardStorageKey)})`), savedBoardBeforeExport, 'PNG export changed the saved board.');

  currentStage = 'clipboard image copy';
  await evaluate('document.querySelector("[data-testid=button-export-board]").click()');
  await waitFor('the clipboard copy option', async () => evaluate(
    'Boolean(document.querySelector("[data-testid=button-copy-board-png]"))',
  ));
  await evaluate('document.querySelector("[data-testid=button-png-size-1200]").click()');
  await evaluate('document.querySelector("[data-testid=button-copy-board-png]").click()');
  await waitFor('the copied board image confirmation', async () => evaluate(
    'Boolean(document.querySelector("[data-testid=status-board-export-success]"))',
  ));
  const copiedImage = await evaluate('window.__boardExportCapture.clipboardImages[0]');
  assert.equal(copiedImage.type, 'image/png', 'The copied board image is not a PNG.');
  assert.ok(copiedImage.size > 1000, 'The copied PNG image is unexpectedly empty.');
  const copiedPngSize = await evaluate('window.__boardExportCapture.pngSizes.at(-1)');
  assert.equal(copiedPngSize.width, 1200, 'The clipboard image did not use the selected PNG width.');
  assert.equal(await evaluate('window.__boardExportCapture.downloads.filter((download) => download.type === "image/png").length'), pngWidths.length, 'Copying the board unexpectedly triggered a PNG download.');
  assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(boardStorageKey)})`), savedBoardBeforeExport, 'Copying the board changed the saved board.');

  await evaluate('window.__boardExportCapture.clipboardFailure = true');
  await evaluate('document.querySelector("[data-testid=button-copy-board-png]").click()');
  await waitFor('the clipboard permission error', async () => evaluate(
    'document.querySelector("[data-testid=status-board-export-error]")?.textContent?.includes("browser blocked clipboard access")',
  ));
  assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(boardStorageKey)})`), savedBoardBeforeExport, 'A clipboard permission failure changed the saved board.');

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
      titleOverflowWrap: getComputedStyle(sheet.querySelector('h1')).overflowWrap,
      titleScrolls: sheet.querySelector('h1').scrollWidth > sheet.querySelector('h1').clientWidth,
      titleInsideSheet: sheet.querySelector('h1').getBoundingClientRect().right <= sheet.getBoundingClientRect().right,
      labels: Array.from(sheet.querySelectorAll('.board-print-card h2'), (heading) => ({
        text: heading.textContent ?? '',
        overflowWrap: getComputedStyle(heading).overflowWrap,
        scrolls: heading.scrollWidth > heading.clientWidth,
        insideCard: heading.getBoundingClientRect().right <= heading.closest('.board-print-card').getBoundingClientRect().right,
      })),
    };
  })()`);
  assert.equal(printReferences.display, 'block', 'Print stylesheet does not reveal the print board.');
  assert.equal(printReferences.visibility, 'visible', 'Print stylesheet hides the printable board.');
  assert.equal(printReferences.title, fixture.name, 'Print/PDF preparation is missing the board name.');
  assert.equal(printReferences.titleOverflowWrap, 'anywhere', 'Print/PDF board title does not wrap long text.');
  assert.equal(printReferences.titleScrolls, false, 'Print/PDF board title overflows its container.');
  assert.equal(printReferences.titleInsideSheet, true, 'Print/PDF board title extends beyond the page sheet.');
  assert.equal(printReferences.cards, fixture.items.length, 'Print/PDF preparation is missing a board item.');
  assert.equal(printReferences.photoName, fixture.items[0].fileName, 'Print/PDF preparation is missing the photo reference.');
  assert.ok(printReferences.photoSrc.startsWith('data:image/svg+xml'), 'Print/PDF preparation is missing the photo image.');
  assert.match(printReferences.colorStyle, /rgb\(200,\s*121,\s*92\)/i, 'Print/PDF preparation is missing the color swatch.');
  for (const label of ['Window Seat', 'Chalky clay paint', 'Studio concept reference', 'BILLY Bookcase with height extension unit', 'IKEA Canada', '$140.00', 'https://www.ikea.com/ca/en/p/billy-bookcase-with-height-extension-unit-s89581887', longSpacedColorLabel, '#C8795C']) {
    assert.ok(printReferences.text.includes(label), `Print/PDF preparation is missing "${label}".`);
  }
  assert.ok(printReferences.text.includes(longUnbrokenPhotoName), 'Print/PDF is missing the full unbroken photo label.');
  assert.ok(printReferences.text.includes(longSpacedColorLabel), 'Print/PDF is missing the full spaced color label.');
  for (const label of [longUnbrokenPhotoName, longSpacedColorLabel]) {
    assert.ok(printReferences.labels.some((entry) => entry.text === label), `Print/PDF is missing a complete heading for "${label}".`);
  }
  for (const entry of printReferences.labels) {
    assert.equal(entry.overflowWrap, 'anywhere', `Print/PDF label "${entry.text}" does not wrap long text.`);
    assert.equal(entry.scrolls, false, `Print/PDF label "${entry.text}" overflows its container.`);
    assert.equal(entry.insideCard, true, `Print/PDF label "${entry.text}" extends beyond its card.`);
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

  console.log(`Board export check passed: all ${pngWidths.join(', ')}px PNG sizes, clipboard copy and permission feedback, and print/PDF contain all ${fixture.items.length} mixed-board references, with localStorage unchanged.`);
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
