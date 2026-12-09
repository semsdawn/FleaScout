/**
 * ego-browser nodejs Carousell 香港列表页批量抓取模板（V2 实测定稿版）
 *
 * Windows PowerShell 调用方式：
 *   $env:CS_KEYWORD="DDR4 16GB laptop RAM"
 *   ego-browser nodejs -e "await import('file:///d:/project/SH_search/skills/carousell-hk-search/scripts/ego-search-template.js')"
 *
 * V2 实测耗时：约 2.35s（waitUntil: 'domcontentloaded' + 首屏 ≥40 条 0 滚动直提）。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const KEYWORD = process.env.CS_KEYWORD || 'DDR4 16GB laptop RAM';
const EXTRACTOR_PATH = process.env.CS_LIST_EXTRACTOR || path.resolve(__dirname, 'dom-extract-list.js');
const OUTPUT_PATH = process.env.CS_RAW_OUTPUT || path.resolve(process.cwd(), 'outputs', 'carousell-raw-list.json');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stripTailSemi = (code) => code.trim().replace(/;+\s*$/, '');

async function waitUntil(fn, timeoutMs = 8000, intervalMs = 200) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await fn();
    if (val) return val;
    await sleep(intervalMs);
  }
  return false;
}

const timings = {};
const tTotal = Date.now();
const extractorCode = stripTailSemi(fs.readFileSync(EXTRACTOR_PATH, 'utf8'));

let t = Date.now();
const task = await taskSpace('carousell-hk-search');
const page = task.page('p1');
timings.spaceReadyMs = Date.now() - t;

const searchUrl = `https://www.carousell.com.hk/search/${encodeURIComponent(KEYWORD)}`;
t = Date.now();
await page.goto(searchUrl, { waitUntil: 'domcontentloaded' });
timings.gotoSearchMs = Date.now() - t;

t = Date.now();
await waitUntil(async () => {
  return await page.evaluate(`(() => {
    const txt = document.body?.innerText || '';
    if (/verify you are human|just a moment|cloudflare/i.test(txt)) return true;
    return document.querySelectorAll('a[href*="/p/"]').length >= 12;
  })()`);
}, 8000, 200);
timings.waitCardsMs = Date.now() - t;

// 首屏快通道：≥40 条直接提取，无需空转滚动
t = Date.now();
const initialCount = await page.evaluate(`(() => document.querySelectorAll('a[href*="/p/"]').length)()`);
if (initialCount < 40) {
  for (let i = 0; i < 2; i++) {
    await page.evaluate(`(() => { window.scrollBy(0, 1400); return true; })()`);
    await sleep(200);
  }
}
timings.scrollMs = Date.now() - t;

t = Date.now();
const res = await page.evaluate(extractorCode);
timings.extractMs = Date.now() - t;
timings.totalMs = Date.now() - tTotal;

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
const payload = {
  meta: {
    platform: 'carousell_hk',
    keyword: KEYWORD,
    searchedAt: new Date().toISOString(),
    rawCount: (res?.items || []).length,
    status: res?.status || 'error',
    timings
  },
  items: res?.items || []
};
fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload, null, 2), 'utf8');

console.log(JSON.stringify({
  status: res?.status || 'error',
  rawCount: payload.meta.rawCount,
  outputPath: OUTPUT_PATH,
  timings
}, null, 2));
