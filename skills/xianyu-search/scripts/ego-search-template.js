/**
 * ego-browser nodejs 闲鱼列表页批量抓取模板（V3 实测定稿版）
 *
 * Windows PowerShell 推荐调用方式（无 heredoc 依赖）：
 *   $env:XY_KEYWORD="DDR4 笔记本 16G 内存条"; $env:XY_MAX_PAGES="2"
 *   ego-browser nodejs -e "await import('file:///d:/project/SH_search/skills/xianyu-search/scripts/ego-search-template.js')"
 *
 * V3 核心优化：
 * - 使用 taskSpace('xianyu-search') 复用/创建独立空间，自动继承登录态
 * - 条件轮询替代固定死等 + 增量感知快通道滚动（两页滚动仅 ~335ms）
 * - 使用 button[class*="search-pagination-arrow-container"] >> nth=1 精准翻页并轮询页码变化
 * - 自动记录各子步骤毫秒级耗时
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const KEYWORD = process.env.XY_KEYWORD || 'DDR4 笔记本 16G 内存条';
const MAX_PAGES = Math.min(parseInt(process.env.XY_MAX_PAGES || '2', 10), 5);
const EXTRACTOR_PATH = process.env.XY_LIST_EXTRACTOR || path.resolve(__dirname, 'dom-extract-list.js');
const OUTPUT_PATH = process.env.XY_RAW_OUTPUT || path.resolve(process.cwd(), 'outputs', 'xianyu-raw-list.json');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stripTailSemi = (code) => code.trim().replace(/;+\s*$/, '');

async function waitUntil(fn, timeoutMs = 5000, intervalMs = 200) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await fn();
    if (val) return val;
    await sleep(intervalMs);
  }
  return false;
}

async function smartScroll(page) {
  const t0 = Date.now();
  const fastCheck = await page.evaluate(`(() => {
    const count = document.querySelectorAll('a[href*="/item?id="]').length;
    const pager = Boolean(document.querySelector('[class*="search-pagination-page-box-active"]'));
    return { count, pager };
  })()`);

  if (fastCheck.count >= 28 && fastCheck.pager) {
    await page.evaluate(`(() => { window.scrollTo(0, document.body.scrollHeight); return true; })()`);
    await sleep(150);
    return { mode: 'fast_path', ms: Date.now() - t0 };
  }

  let prev = fastCheck.count;
  let stable = 0;
  for (let i = 0; i < 5; i++) {
    await page.evaluate(`(() => { window.scrollBy(0, 1200); return true; })()`);
    await sleep(120);
    const cur = await page.evaluate(`(() => document.querySelectorAll('a[href*="/item?id="]').length)()`);
    if (cur <= prev) {
      stable++;
      if (stable >= 2) break;
    } else {
      stable = 0;
      prev = cur;
    }
  }
  return { mode: 'incremental', ms: Date.now() - t0 };
}

const timings = {};
const tTotal = Date.now();
const extractorCode = stripTailSemi(fs.readFileSync(EXTRACTOR_PATH, 'utf8'));

let t = Date.now();
const task = await taskSpace('xianyu-search');
const page = task.page('p1');
timings.spaceReadyMs = Date.now() - t;

const searchUrl = `https://www.goofish.com/search?q=${encodeURIComponent(KEYWORD)}`;
t = Date.now();
await page.goto(searchUrl);
timings.gotoSearchMs = Date.now() - t;

t = Date.now();
await waitUntil(async () => {
  return await page.evaluate(`(() => {
    const txt = document.body?.innerText || '';
    if (/请按住滑块|安全验证|访问受限|扫码登录/.test(txt)) return true;
    return document.querySelectorAll('a[href*="/item?id="]').length >= 8;
  })()`);
}, 6000, 200);
timings.waitFirstCardsMs = Date.now() - t;

const allItems = [];
const seen = new Set();
let pagesScraped = 0;
let stopReason = 'completed';
timings.pages = [];

for (let pageNo = 1; pageNo <= MAX_PAGES; pageNo++) {
  const pageTiming = { pageNo };
  const scrollRes = await smartScroll(page);
  pageTiming.scrollMode = scrollRes.mode;
  pageTiming.scrollMs = scrollRes.ms;

  t = Date.now();
  const res = await page.evaluate(extractorCode);
  pageTiming.extractMs = Date.now() - t;
  timings.pages.push(pageTiming);

  if (!res || res.status === 'captcha_required' || res.status === 'login_required') {
    stopReason = res ? res.status : 'unknown_error';
    console.log(JSON.stringify({ status: stopReason, message: res?.message || '页面异常', pageNo }));
    break;
  }

  pagesScraped++;
  for (const item of res.items || []) {
    if (item.itemId && !seen.has(item.itemId)) {
      seen.add(item.itemId);
      allItems.push(item);
    }
  }

  if (pageNo >= MAX_PAGES || !res.hasNextPage) break;

  const targetPage = (res.currentPage || pageNo) + 1;
  t = Date.now();
  await page.click('button[class*="search-pagination-arrow-container"] >> nth=1');
  pageTiming.clickNextMs = Date.now() - t;

  t = Date.now();
  const switched = await waitUntil(async () => {
    return await page.evaluate(`(() => {
      const el = document.querySelector('[class*="search-pagination-page-box-active"]');
      return el && parseInt((el.innerText || '').trim(), 10) === ${targetPage};
    })()`);
  }, 5000, 200);
  pageTiming.waitNextPageMs = Date.now() - t;

  if (!switched) {
    stopReason = 'pagination_timeout';
    break;
  }
}

timings.totalMs = Date.now() - tTotal;

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
const payload = {
  meta: {
    platform: 'xianyu',
    keyword: KEYWORD,
    searchedAt: new Date().toISOString(),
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
  pagesScraped,
  rawCount: allItems.length,
  outputPath: OUTPUT_PATH,
  timings
}, null, 2));
