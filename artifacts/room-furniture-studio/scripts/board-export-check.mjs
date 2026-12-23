import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:net';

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
const printPhotoMarker = { red: 18, green: 230, blue: 171 };
const printPhotoSource = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2210%22 height=%2210%22%3E%3Crect width=%2210%22 height=%2210%22 fill=%22%2312e6ab%22/%3E%3C/svg%3E';
const printSwatchColors = ['#1F77B4', '#E4572E', '#2E8B57', '#7B2CBF', '#F2C14E', '#D1495B'];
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
const multiPageFixture = {
  ...fixture,
  id: 'board-export-multi-page-check',
  name: 'Multi-page print check',
  items: [
    ...Array.from({ length: 6 }, (_, index) => ({
      id: `print-photo-${index + 1}`,
      type: 'photo',
      fileName: `Print check photo ${String(index + 1).padStart(2, '0')}.svg`,
      src: printPhotoSource,
    })),
    ...Array.from({ length: 6 }, (_, index) => ({
      id: `print-color-${index + 1}`,
      type: 'color',
      label: `Print check color ${String(index + 1).padStart(2, '0')}`,
      hex: printSwatchColors[index],
    })),
    ...['lowline-console', 'window-seat', 'maker-desk', 'hall-tree', 'record-shelf', 'bedside-nest'].map((conceptId) => ({
      id: `print-concept-${conceptId}`,
      type: 'product',
      conceptId,
    })),
    ...['glostad-sofa', 'billy-bookcase', 'kallax-shelf-unit', 'ranarp-floor-lamp', 'lack-coffee-table'].map((productId) => ({
      id: `print-shop-${productId}`,
      type: 'buyable-product',
      productId,
    })),
  ],
};
const printConceptDetails = {
  'lowline-console': 'Storage · Natural hardwax oil',
  'window-seat': 'Seating · Chalky clay paint',
  'maker-desk': 'Surface · Clear matte varnish',
  'hall-tree': 'Storage · Smoked tung oil',
  'record-shelf': 'Display · Satin oil',
  'bedside-nest': 'Surface · Natural soap finish',
};
const printConceptNames = {
  'lowline-console': 'Lowline Console',
  'window-seat': 'Window Seat',
  'maker-desk': 'Maker Desk',
  'hall-tree': 'Hall Tree',
  'record-shelf': 'Record Shelf',
  'bedside-nest': 'Bedside Nest',
};
const printShopDetails = {
  'glostad-sofa': 'IKEA Canada',
  'billy-bookcase': 'IKEA Canada',
  'kallax-shelf-unit': 'IKEA Canada',
  'ranarp-floor-lamp': 'IKEA Canada',
  'lack-coffee-table': 'IKEA',
};

let browser;
let cdp;
let browserSession;
let firefoxDriver;
let firefoxSessionId;
let firefoxWebDriverOrigin;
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

async function firefoxRequest(method, endpoint, body) {
  const response = await fetch(`${firefoxWebDriverOrigin}${endpoint}`, {
    method,
    ...(body ? {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    } : {}),
  });
  const result = await response.json();
  if (!response.ok || result.value?.error) {
    throw new Error(`Firefox WebDriver ${method} ${endpoint} failed: ${result.value?.message ?? response.statusText}`);
  }
  return result.value;
}

async function firefoxEvaluate(script, args = []) {
  return firefoxRequest('POST', `/session/${firefoxSessionId}/execute/sync`, {
    script,
    args,
  });
}

function parsePpm(ppm) {
  let offset = 0;
  const readToken = () => {
    while (offset < ppm.length) {
      if (ppm[offset] === 35) {
        while (offset < ppm.length && ppm[offset] !== 10) offset += 1;
      } else if ([9, 10, 12, 13, 32].includes(ppm[offset])) {
        offset += 1;
      } else {
        break;
      }
    }
    const tokenStart = offset;
    while (offset < ppm.length && ![9, 10, 12, 13, 32].includes(ppm[offset])) offset += 1;
    return ppm.toString('ascii', tokenStart, offset);
  };
  assert.equal(readToken(), 'P6', 'The printed page could not be rasterized for color verification.');
  const width = Number(readToken());
  const height = Number(readToken());
  assert.equal(readToken(), '255', 'The printed page raster uses an unsupported color depth.');
  if (ppm[offset] === 13 && ppm[offset + 1] === 10) offset += 2;
  else offset += 1;
  const pixels = ppm.subarray(offset);
  assert.equal(pixels.length, width * height * 3, 'The printed page raster is incomplete.');
  return { width, height, pixels };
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
  const multiPageFixtureJson = JSON.stringify(multiPageFixture);
  await evaluate(`localStorage.setItem(${JSON.stringify(boardStorageKey)}, ${JSON.stringify(multiPageFixtureJson)});`);
  await cdp.call('Page.reload', { ignoreCache: true }, browserSession);
  await waitFor('the multi-row mixed board to render', async () => evaluate(
    `document.querySelectorAll(".board-print-card").length === ${multiPageFixture.items.length}`,
  ));
  const savedMultiPageBoardBeforePrint = await evaluate(`localStorage.getItem(${JSON.stringify(boardStorageKey)})`);
  assert.equal(savedMultiPageBoardBeforePrint, multiPageFixtureJson, 'The browser did not load the expected multi-page board fixture.');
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
      cards: sheet.querySelectorAll('.board-print-card').length,
      display: style.display,
      visibility: style.visibility,
      titleOverflowWrap: getComputedStyle(sheet.querySelector('h1')).overflowWrap,
      titleScrolls: sheet.querySelector('h1').scrollWidth > sheet.querySelector('h1').clientWidth,
      titleInsideSheet: sheet.querySelector('h1').getBoundingClientRect().right <= sheet.getBoundingClientRect().right,
      labels: Array.from(sheet.querySelectorAll('.board-print-card h2'), (heading) => heading.textContent ?? ''),
    };
  })()`);
  assert.equal(printReferences.display, 'block', 'Print stylesheet does not reveal the print board.');
  assert.equal(printReferences.visibility, 'visible', 'Print stylesheet hides the printable board.');
  assert.equal(printReferences.title, multiPageFixture.name, 'Print/PDF preparation is missing the multi-page board name.');
  assert.equal(printReferences.titleOverflowWrap, 'anywhere', 'Print/PDF board title does not wrap long text.');
  assert.equal(printReferences.titleScrolls, false, 'Print/PDF board title overflows its container.');
  assert.equal(printReferences.titleInsideSheet, true, 'Print/PDF board title extends beyond the page sheet.');
  assert.equal(printReferences.cards, multiPageFixture.items.length, 'Print/PDF preparation is missing a multi-page board item.');
  assert.equal(printReferences.labels.length, multiPageFixture.items.length, 'Print/PDF preparation is missing a complete item heading.');

  const pdfResult = await cdp.call('Page.printToPDF', {
    printBackground: true,
    paperWidth: 11.69,
    paperHeight: 8.27,
    preferCSSPageSize: false,
    displayHeaderFooter: false,
  }, browserSession);
  const printPdfPath = path.join(workDir, 'multi-page-board.pdf');
  await writeFile(printPdfPath, Buffer.from(pdfResult.data, 'base64'));
  const pdfInfo = execFileSync('pdfinfo', [printPdfPath], { encoding: 'utf8' });
  const pageCount = Number(pdfInfo.match(/^Pages:\s+(\d+)/m)?.[1] ?? 0);
  assert.ok(pageCount > 1, `The ${multiPageFixture.items.length}-card print board should span multiple pages.`);
  const textBoundsOutput = execFileSync('pdftotext', ['-bbox-layout', printPdfPath, '-'], { encoding: 'utf8' });
  const decodeXmlText = (text) => text
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'");
  const pdfPages = Array.from(textBoundsOutput.matchAll(/<page\b[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"[^>]*>([\s\S]*?)<\/page>/g), (pageMatch) => {
    const pageWidth = Number(pageMatch[1]);
    const pageHeight = Number(pageMatch[2]);
    const words = Array.from(pageMatch[3].matchAll(/<word\b([^>]*)>([\s\S]*?)<\/word>/g), (wordMatch) => {
      const wordText = decodeXmlText(wordMatch[2]);
      const bounds = Object.fromEntries(Array.from(wordMatch[1].matchAll(/(xMin|yMin|xMax|yMax)="([\d.]+)"/g), ([, key, value]) => [key, Number(value)]));
      assert.ok(bounds.xMin >= 0 && bounds.yMin >= 0 && bounds.xMax <= pageWidth && bounds.yMax <= pageHeight, 'Printed text extends beyond a PDF page edge.');
      return wordText;
    });
    return words.join(' ');
  });
  assert.equal(pdfPages.length, pageCount, 'The printed PDF text could not be mapped to every page.');
  const normalizePdfText = (text) => text.replace(/\s+/g, ' ').trim();
  const expectedPrintCards = multiPageFixture.items.map((item) => {
    if (item.type === 'photo') return { title: item.fileName, detail: 'Room photo' };
    if (item.type === 'color') return { title: item.label, detail: item.hex.toUpperCase() };
    if (item.type === 'product') {
      return {
        title: printConceptNames[item.conceptId],
        detail: printConceptDetails[item.conceptId],
      };
    }
    const titleByProduct = {
      'glostad-sofa': 'GLOSTAD Sofa, Knisa dark gray',
      'billy-bookcase': 'BILLY Bookcase with height extension unit',
      'kallax-shelf-unit': 'KALLAX Shelf unit, white, 77x147 cm',
      'ranarp-floor-lamp': 'RANARP Floor/reading lamp, black',
      'lack-coffee-table': 'LACK Coffee table, black-brown, 35 3/8x21 5/8 in',
    };
    return { title: titleByProduct[item.productId], detail: printShopDetails[item.productId] };
  });
  for (const { title, detail } of expectedPrintCards) {
    const normalizedTitle = normalizePdfText(title);
    const matchingPages = pdfPages.filter((page) => normalizePdfText(page).includes(normalizedTitle));
    assert.equal(matchingPages.length, 1, `Printed card "${title}" is missing or appears on multiple pages.`);
    assert.ok(normalizePdfText(matchingPages[0]).includes(normalizePdfText(detail)), `Printed card "${title}" is clipped or missing its detail "${detail}".`);
  }
  const photoTitles = multiPageFixture.items.filter((item) => item.type === 'photo').map((item) => item.fileName);
  const printedSwatches = multiPageFixture.items.filter((item) => item.type === 'color');
  const swatchPagesByColor = new Map(printedSwatches.map((item) => [item.hex.toUpperCase(), new Set()]));
  const expectedSwatchColors = printedSwatches.map((item) => ({
    hex: item.hex.toUpperCase(),
    rgb: [1, 3, 5].map((start) => Number.parseInt(item.hex.slice(start, start + 2), 16)),
  }));
  for (const [pageIndex, page] of pdfPages.entries()) {
    const pageImagePrefix = path.join(workDir, `printed-page-${pageIndex + 1}`);
    execFileSync('pdftoppm', [
      '-f', String(pageIndex + 1),
      '-l', String(pageIndex + 1),
      '-singlefile',
      '-r', '72',
      printPdfPath,
      pageImagePrefix,
    ]);
    const ppm = await readFile(`${pageImagePrefix}.ppm`);
    const { pixels: raster } = parsePpm(ppm);
    const colorPixelCounts = new Map(printedSwatches.map((item) => [item.hex.toUpperCase(), 0]));
    let markerPixels = 0;
    for (let pixel = 0; pixel < raster.length; pixel += 3) {
      if (
        Math.abs(raster[pixel] - printPhotoMarker.red) <= 2
        && Math.abs(raster[pixel + 1] - printPhotoMarker.green) <= 2
        && Math.abs(raster[pixel + 2] - printPhotoMarker.blue) <= 2
      ) markerPixels += 1;
      for (const { hex, rgb } of expectedSwatchColors) {
        if (
          Math.abs(raster[pixel] - rgb[0]) <= 4
          && Math.abs(raster[pixel + 1] - rgb[1]) <= 4
          && Math.abs(raster[pixel + 2] - rgb[2]) <= 4
        ) {
          colorPixelCounts.set(hex, colorPixelCounts.get(hex) + 1);
        }
      }
    }
    if (photoTitles.some((title) => normalizePdfText(page).includes(normalizePdfText(title)))) {
      assert.ok(markerPixels > 100, `The photo image on printed page ${pageIndex + 1} is missing or clipped.`);
    }
    for (const [hex, count] of colorPixelCounts) {
      if (count > 100) swatchPagesByColor.get(hex).add(pageIndex + 1);
    }
  }
  for (const item of printedSwatches) {
    const pages = swatchPagesByColor.get(item.hex.toUpperCase());
    assert.ok(pages.size > 0, `Printed color chip "${item.label}" is missing its saved color ${item.hex}.`);
  }
  const pagesWithColorChips = new Set([...swatchPagesByColor.values()].flatMap((pages) => [...pages]));
  assert.ok(pagesWithColorChips.size > 1, 'Printed color chips are not visible across multiple PDF pages.');
  assert.ok(
    pdfPages.every((page) => expectedPrintCards.some(({ title }) => normalizePdfText(page).includes(normalizePdfText(title)))),
    `A printed page contains no expected board cards. Page text: ${pdfPages.map((page, index) => `${index + 1}: ${normalizePdfText(page).slice(0, 180)}`).join(' | ')}`,
  );

  currentStage = 'Firefox multi-page print/PDF';
  const portServer = createServer();
  await new Promise((resolve, reject) => {
    portServer.once('error', reject);
    portServer.listen(0, '127.0.0.1', resolve);
  });
  const firefoxPort = portServer.address().port;
  await new Promise((resolve, reject) => {
    portServer.close((error) => error ? reject(error) : resolve());
  });
  firefoxWebDriverOrigin = `http://127.0.0.1:${firefoxPort}`;
  firefoxDriver = spawn(process.env.GECKODRIVER_BIN ?? 'geckodriver', [
    '--host', '127.0.0.1',
    '--port', String(firefoxPort),
  ], { stdio: 'ignore' });
  await waitFor('Firefox WebDriver', async () => {
    if (firefoxDriver.exitCode !== null) throw new Error(`geckodriver exited with code ${firefoxDriver.exitCode}.`);
    try {
      const status = await fetch(`${firefoxWebDriverOrigin}/status`);
      return status.ok ? true : null;
    } catch {
      return null;
    }
  });
  const firefoxBinary = process.env.FIREFOX_BIN
    ?? execFileSync('which', ['firefox'], { encoding: 'utf8' }).trim();
  const firefoxSession = await firefoxRequest('POST', '/session', {
    capabilities: {
      alwaysMatch: {
        browserName: 'firefox',
        'moz:firefoxOptions': {
          binary: firefoxBinary,
          args: ['-headless'],
          prefs: {
            'print.print_bgcolor': true,
            'print.print_backgrounds': true,
          },
        },
      },
    },
  });
  firefoxSessionId = firefoxSession.sessionId;
  const firefoxBoardUrl = new URL('/board', baseUrl).href;
  await firefoxRequest('POST', `/session/${firefoxSessionId}/url`, { url: firefoxBoardUrl });
  await firefoxEvaluate(
    'localStorage.setItem(arguments[0], arguments[1]);',
    [boardStorageKey, multiPageFixtureJson],
  );
  await firefoxRequest('POST', `/session/${firefoxSessionId}/refresh`, {});
  await waitFor('the saved multi-page board in Firefox', async () => (
    await firefoxEvaluate(
      'return document.readyState === "complete" && document.querySelectorAll(".board-print-card").length === arguments[0];',
      [multiPageFixture.items.length],
    )
  ));
  assert.equal(
    await firefoxEvaluate('return localStorage.getItem(arguments[0]);', [boardStorageKey]),
    multiPageFixtureJson,
    'Firefox did not load the same saved multi-page fixture as Chromium.',
  );
  const firefoxPdfResult = await firefoxRequest('POST', `/session/${firefoxSessionId}/print`, {
    background: true,
    orientation: 'landscape',
    page: {
      width: 11.69,
      height: 8.27,
      margin: { top: 0.55, right: 0.55, bottom: 0.55, left: 0.55 },
    },
  });
  const firefoxPdfPath = path.join(workDir, 'firefox-multi-page-board.pdf');
  await writeFile(firefoxPdfPath, Buffer.from(firefoxPdfResult, 'base64'));
  const firefoxPdfInfo = execFileSync('pdfinfo', [firefoxPdfPath], { encoding: 'utf8' });
  const firefoxPageCount = Number(firefoxPdfInfo.match(/^Pages:\s+(\d+)/m)?.[1] ?? 0);
  assert.ok(firefoxPageCount > 1, 'Firefox should print the saved board across multiple pages.');
  const firefoxTextBounds = execFileSync('pdftotext', ['-bbox-layout', firefoxPdfPath, '-'], { encoding: 'utf8' });
  const firefoxPdfPages = Array.from(
    firefoxTextBounds.matchAll(/<page\b[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"[^>]*>([\s\S]*?)<\/page>/g),
    (pageMatch) => {
      const pageWidth = Number(pageMatch[1]);
      const pageHeight = Number(pageMatch[2]);
      const words = Array.from(pageMatch[3].matchAll(/<word\b([^>]*)>([\s\S]*?)<\/word>/g), (wordMatch) => {
        const wordText = decodeXmlText(wordMatch[2]);
        const bounds = Object.fromEntries(Array.from(
          wordMatch[1].matchAll(/(xMin|yMin|xMax|yMax)="([\d.]+)"/g),
          ([, key, value]) => [key, Number(value)],
        ));
        assert.ok(
          bounds.xMin >= 0 && bounds.yMin >= 0 && bounds.xMax <= pageWidth && bounds.yMax <= pageHeight,
          'Firefox print text extends beyond a PDF page edge.',
        );
        return wordText;
      });
      return words.join(' ');
    },
  );
  assert.equal(firefoxPdfPages.length, firefoxPageCount, 'Firefox PDF text could not be mapped to every page.');
  const firefoxSwatchPagesByColor = new Map(printedSwatches.map((item) => [item.hex.toUpperCase(), new Set()]));
  for (let pageIndex = 0; pageIndex < firefoxPageCount; pageIndex += 1) {
    const pageImagePrefix = path.join(workDir, `firefox-printed-page-${pageIndex + 1}`);
    execFileSync('pdftoppm', [
      '-f', String(pageIndex + 1),
      '-l', String(pageIndex + 1),
      '-singlefile',
      '-r', '72',
      firefoxPdfPath,
      pageImagePrefix,
    ]);
    const { pixels: raster } = parsePpm(await readFile(`${pageImagePrefix}.ppm`));
    const colorPixelCounts = new Map(printedSwatches.map((item) => [item.hex.toUpperCase(), 0]));
    for (let pixel = 0; pixel < raster.length; pixel += 3) {
      for (const { hex, rgb } of expectedSwatchColors) {
        if (
          Math.abs(raster[pixel] - rgb[0]) <= 4
          && Math.abs(raster[pixel + 1] - rgb[1]) <= 4
          && Math.abs(raster[pixel + 2] - rgb[2]) <= 4
        ) {
          colorPixelCounts.set(hex, colorPixelCounts.get(hex) + 1);
        }
      }
    }
    for (const [hex, count] of colorPixelCounts) {
      if (count > 100) firefoxSwatchPagesByColor.get(hex).add(pageIndex + 1);
    }
  }
  for (const item of printedSwatches) {
    const pages = firefoxSwatchPagesByColor.get(item.hex.toUpperCase());
    assert.ok(pages.size > 0, `Firefox is missing saved color chip "${item.label}" (${item.hex}).`);
  }
  const firefoxPagesWithColorChips = new Set(
    [...firefoxSwatchPagesByColor.values()].flatMap((pages) => [...pages]),
  );
  assert.ok(
    firefoxPagesWithColorChips.size > 1,
    'Firefox color chips are not visible across multiple PDF pages.',
  );

  const printLayouts = [
    { name: 'Letter landscape', width: 11, height: 8.5 },
    { name: 'Letter portrait', width: 8.5, height: 11 },
  ];
  for (const layout of printLayouts) {
    currentStage = `${layout.name} PDF layout`;
    const result = await cdp.call('Page.printToPDF', {
      printBackground: true,
      paperWidth: layout.width,
      paperHeight: layout.height,
      preferCSSPageSize: false,
      displayHeaderFooter: false,
    }, browserSession);
    const layoutPdfPath = path.join(workDir, `${layout.name.toLowerCase().replaceAll(' ', '-')}.pdf`);
    await writeFile(layoutPdfPath, Buffer.from(result.data, 'base64'));
    const layoutPdfInfo = execFileSync('pdfinfo', [layoutPdfPath], { encoding: 'utf8' });
    const layoutPageCount = Number(layoutPdfInfo.match(/^Pages:\s+(\d+)/m)?.[1] ?? 0);
    assert.ok(layoutPageCount > 1, `${layout.name} should produce a multi-page printout.`);
    const layoutText = execFileSync('pdftotext', ['-bbox-layout', layoutPdfPath, '-'], { encoding: 'utf8' });
    const layoutPages = Array.from(layoutText.matchAll(/<page\b[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"[^>]*>([\s\S]*?)<\/page>/g), (pageMatch) => {
      const pageWidth = Number(pageMatch[1]);
      const pageHeight = Number(pageMatch[2]);
      assert.ok(Math.abs(pageWidth - layout.width * 72) < 1, `${layout.name} PDF page has the wrong width (${pageWidth}pt).`);
      assert.ok(Math.abs(pageHeight - layout.height * 72) < 1, `${layout.name} PDF page has the wrong height (${pageHeight}pt).`);
      const words = Array.from(pageMatch[3].matchAll(/<word\b([^>]*)>([\s\S]*?)<\/word>/g), (wordMatch) => {
        const wordText = decodeXmlText(wordMatch[2]);
        const bounds = Object.fromEntries(Array.from(wordMatch[1].matchAll(/(xMin|yMin|xMax|yMax)="([\d.]+)"/g), ([, key, value]) => [key, Number(value)]));
        assert.ok(bounds.xMin >= 0 && bounds.yMin >= 0 && bounds.xMax <= pageWidth && bounds.yMax <= pageHeight, `${layout.name} printed text extends beyond a PDF page edge.`);
        return wordText;
      });
      return words.join(' ');
    });
    assert.equal(layoutPages.length, layoutPageCount, `${layout.name} text could not be mapped to every PDF page.`);
    assert.ok(layoutPages.every((page) => normalizePdfText(page).length > 0), `${layout.name} contains a blank page.`);
    for (const { title, detail } of expectedPrintCards) {
      const normalizedTitle = normalizePdfText(title);
      const matchingPages = layoutPages.filter((page) => normalizePdfText(page).includes(normalizedTitle));
      assert.equal(matchingPages.length, 1, `${layout.name} card "${title}" is missing or split across pages.`);
      assert.ok(normalizePdfText(matchingPages[0]).includes(normalizePdfText(detail)), `${layout.name} card "${title}" is incomplete or clipped.`);
    }
    assert.ok(
      layoutPages.every((page) => expectedPrintCards.some(({ title }) => normalizePdfText(page).includes(normalizePdfText(title)))),
      `${layout.name} contains a page without board cards.`,
    );
  }

  await cdp.call('Emulation.setEmulatedMedia', { media: 'screen' }, browserSession);
  await evaluate('document.querySelector("[data-testid=button-print-board]").click()');
  await waitFor('the print preparation action', async () => evaluate(
    'window.__boardExportCapture.printCalls === 1',
  ));
  assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(boardStorageKey)})`), savedMultiPageBoardBeforePrint, 'Print/PDF preparation changed the saved board.');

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

  console.log(`Board export check passed: all ${pngWidths.join(', ')}px PNG sizes, clipboard copy and permission feedback, Chromium A4 landscape and Letter landscape/portrait print layouts with every card complete and all page text in bounds, and all ${printedSwatches.length} saved swatch colors matching within 4 RGB levels across ${pagesWithColorChips.size} Chromium A4 pages and ${firefoxPagesWithColorChips.size} Firefox A4 pages; localStorage remained unchanged.`);
} catch (error) {
  throw new Error(`${currentStage}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
} finally {
  if (firefoxSessionId && firefoxWebDriverOrigin) {
    try {
      await fetch(`${firefoxWebDriverOrigin}/session/${firefoxSessionId}`, { method: 'DELETE' });
    } catch {
      // The driver may already have exited after a failed browser launch.
    }
  }
  if (firefoxDriver && firefoxDriver.exitCode === null) {
    const exited = new Promise((resolve) => firefoxDriver.once('exit', resolve));
    firefoxDriver.kill('SIGTERM');
    await Promise.race([exited, sleep(3000)]);
  }
  cdp?.socket.close();
  if (browser && browser.exitCode === null) {
    const exited = new Promise((resolve) => browser.once('exit', resolve));
    browser.kill('SIGTERM');
    await Promise.race([exited, sleep(3000)]);
  }
  await rm(workDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}
