/**
 * ego-browser nodejs eBay 列表页批量抓取模板（V2 实测定稿版）
 *
 * Windows PowerShell 调用方式：
 *   $env:EB_KEYWORD="DDR4 16GB laptop RAM SODIMM"
 *   ego-browser nodejs -e "await import('file:///d:/project/SH_search/skills/ebay-search/scripts/ego-search-template.js')"
 *
 * V1 实测：单页 67 条仅 2.17s（LH_ItemCondition=3000 仅二手 + LH_BIN=1 一口价）。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const KEYWORD = process.env.EB_KEYWORD || 'DDR4 16GB laptop RAM SODIMM';
const SOLD_ONLY = process.env.EB_SOLD_ONLY === '1';
const EXTRACTOR_PATH = process.env.EB_LIST_EXTRACTOR || path.resolve(__dirname, 'dom-extract-list.js');
const OUTPUT_PATH = process.env.EB_RAW_OUTPUT || path.resolve(process.cwd(), 'outputs', 'ebay-raw-list.json');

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
const task = await taskSpace('ebay-search');
const page = task.page('p1');
timings.spaceReadyMs = Date.now() - t;

const extraParams = SOLD_ONLY ? '&LH_Sold=1&LH_Complete=1' : '&LH_BIN=1';
const searchUrl = `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(KEYWORD)}&LH_ItemCondition=3000${extraParams}&_pgn=1`;

t = Date.now();
await page.goto(searchUrl, { waitUntil: 'domcontentloaded' });
timings.gotoSearchMs = Date.now() - t;

t = Date.now();
await waitUntil(async () => {
  return await page.evaluate(`(() => {
    const txt = document.body?.innerText || '';
    if (/No exact matches found|0 results for|pardon our interruption|captcha/i.test(txt.slice(0, 1500))) return true;
    return document.querySelectorAll('a[href*="/itm/"]').length >= 8;
  })()`);
}, 8000, 200);
timings.pollMs = Date.now() - t;

t = Date.now();
const res = await page.evaluate(extractorCode);
timings.extractMs = Date.now() - t;
timings.totalMs = Date.now() - tTotal;

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
const payload = {
  meta: {
    platform: 'ebay',
    keyword: KEYWORD,
    soldOnly: SOLD_ONLY,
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
