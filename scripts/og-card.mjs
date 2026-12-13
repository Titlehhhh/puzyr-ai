/**
 * Снимок карточки для превью ссылки (og:image).
 *
 * Карточка — обычная HTML-страница tools/og-card.html: она сама считает
 * остаток, давление и индекс из data/market.json. Скрипт поднимает локальный
 * сервер, снимает страницу в 1200×630 и кладёт готовый og.png в корень.
 * Запускать вручную после смены оформления или раз в несколько месяцев.
 *
 * Запуск:  node scripts/og-card.mjs
 */
import { createServer } from 'node:http';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'og.png');
const WIDTH = 1200;
const HEIGHT = 630;

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].filter(Boolean);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

async function findChrome() {
  for (const path of CANDIDATES) {
    try {
      const info = await stat(path);
      if (info.isFile()) return path;
    } catch { /* пробуем следующий */ }
  }
  throw new Error('Не найден Chrome или Edge. Укажи путь в CHROME_PATH.');
}

function serve() {
  const server = createServer(async (req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    const file = join(ROOT, url === '/' ? 'tools/og-card.html' : url);
    if (!file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((done) => {
    server.listen(0, '127.0.0.1', () => done({ server, port: server.address().port }));
  });
}

const chrome = await findChrome();
const { server, port } = await serve();
const url = `http://127.0.0.1:${port}/tools/og-card.html`;

const args = [
  '--headless=new',
  '--disable-gpu',
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
  '--force-device-scale-factor=1',
  `--window-size=${WIDTH},${HEIGHT}`,
  '--virtual-time-budget=6000',
  `--screenshot=${OUT}`,
  url
];

// На CI песочница Chrome не поднимается: контейнер без user namespaces.
if (process.env.CI) args.unshift('--no-sandbox');

await new Promise((done, fail) => {
  const child = spawn(chrome, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let log = '';
  child.stderr.on('data', (chunk) => { log += chunk.toString(); });
  child.on('exit', (code) => (code === 0 ? done() : fail(new Error(`chrome exit ${code}\n${log}`))));
});
server.close();

const info = await stat(OUT);
if (info.size < 20000) throw new Error(`og.png подозрительно мал: ${info.size} байт`);
console.log(`og.png: ${WIDTH}×${HEIGHT}, ${Math.round(info.size / 1024)} КБ`);
