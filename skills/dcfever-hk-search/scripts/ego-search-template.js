/**
 * ego-browser nodejs DCFever 香港二手市集列表页批量抓取模板（V2 实测定稿版）
 *
 * Windows PowerShell 调用方式：
 *   $env:DF_KEYWORD="Sony A7C"; $env:DF_MAX_PAGES="2"
 *   ego-browser nodejs -e "await import('file:///d:/project/SH_search/skills/dcfever-hk-search/scripts/ego-search-template.js')"
 *
 * V2 实测：双条件轮询 1-2ms 命中，2 页 64 条（含 1.5s 页间间隔）约 7.8s。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const KEYWORD = process.env.DF_KEYWORD || 'Sony A7C';
const MAX_PAGES = Math.min(parseInt(process.env.DF_MAX_PAGES || '2', 10), 5);
const EXTRACTOR_PATH = process.env.DF_LIST_EXTRACTOR || path.resolve(__dirname, 'dom-extract-list.js');
const OUTPUT_PATH = process.env.DF_RAW_OUTPUT || path.resolve(process.cwd(), 'outputs', 'dcfever-raw-list.json');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jitter = (minMs, maxMs) => minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
const stripTailSemi = (code) => code.trim().replace(/;+\s*$/, '');

async function waitUntil(fn, timeoutMs = 6000, intervalMs = 200) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await fn();
    if (val) return val;
    await sleep(intervalMs);
  }
  return false;
}

const timings = { pages: [] };
const tTotal = Date.now();
const extractorCode = stripTailSemi(fs.readFileSync(EXTRACTOR_PATH, 'utf8'));

let t = Date.now();
const task = await taskSpace('dcfever-hk-search');
const page = task.page('p1');
timings.spaceReadyMs = Date.now() - t;

// 必须携带 form_action=search_action&search_btn=搜尋
let currentUrl = `https://www.dcfever.com/trading/search.php?keyword=${encodeURIComponent(KEYWORD)}&form_action=search_action&search_btn=%E6%90%9C%E5%B0%8B`;

const allItems = [];
const seen = new Set();
let pagesScraped = 0;
let totalCount = null;
let stopReason = 'completed';

for (let pageNo = 1; pageNo <= MAX_PAGES; pageNo++) {
  const pt = { pageNo };
  t = Date.now();
  await page.goto(currentUrl, { waitUntil: 'domcontentloaded' });
  pt.gotoMs = Date.now() - t;

  t = Date.now();
  await waitUntil(async () => {
    return await page.evaluate(`(() => {
      const txt = document.body?.innerText || '';
      if (/沒有符合.*的商品|cloudflare|人機驗證/i.test(txt)) return true;
      return document.querySelectorAll('a[href*="view.php"]').length >= 5;
    })()`);
  }, 6000, 200);
  pt.pollMs = Date.now() - t;

  t = Date.now();
  const res = await page.evaluate(extractorCode);
  pt.extractMs = Date.now() - t;

  if (!res || res.status === 'captcha_required') {
    stopReason = res ? res.status : 'unknown_error';
    timings.pages.push(pt);
    break;
  }

  if (pageNo === 1 && res.totalCount !== null) totalCount = res.totalCount;
  pagesScraped++;

  for (const item of res.items || []) {
    if (item.itemId && !seen.has(item.itemId)) {
      seen.add(item.itemId);
      allItems.push(item);
    }
  }

  if (pageNo >= MAX_PAGES || !res.hasNextPage || !res.nextPageUrl) {
    timings.pages.push(pt);
    break;
  }

  const gap = jitter(1200, 1800);
  await sleep(gap);
  pt.jitterMs = gap;
  timings.pages.push(pt);
  currentUrl = res.nextPageUrl;
}

timings.totalMs = Date.now() - tTotal;

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
const payload = {
  meta: {
    platform: 'dcfever_hk',
    keyword: KEYWORD,
    searchedAt: new Date().toISOString(),
    totalCount,
    pagesScraped,
    stopReason,
    rawCount: allItems.length,
    timings
  },
  items: allItems
};
fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload, null, 2), 'utf8');

console.log(JSON.stringify({
  status: stopReason === 'completed' || allItems.length > 0 ? 'ok' : stopReason,
  totalCount,
  pagesScraped,
  rawCount: allItems.length,
  outputPath: OUTPUT_PATH,
  timings
}, null, 2));
