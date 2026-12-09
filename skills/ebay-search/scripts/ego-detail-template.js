/**
 * ego-browser nodejs eBay Top N 详情页批量补全模板（V2 实测定稿版）
 *
 * Windows PowerShell 调用方式：
 *   $env:EB_CANDIDATES_JSON="outputs/ebay-stage1.json"; $env:EB_TOP_N="3"
 *   ego-browser nodejs -e "await import('file:///d:/project/SH_search/skills/ebay-search/scripts/ego-detail-template.js')"
 *
 * V1 实测：3 个详情页约 9.4s（含 2 次随机防风控间隔），完成后自动关闭空间。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CANDIDATES_JSON = process.env.EB_CANDIDATES_JSON || path.resolve(process.cwd(), 'outputs', 'ebay-stage1.json');
const TOP_N = Math.min(parseInt(process.env.EB_TOP_N || '3', 10), 10);
const EXTRACTOR_PATH = process.env.EB_DETAIL_EXTRACTOR || path.resolve(__dirname, 'dom-extract-detail.js');
const OUTPUT_PATH = process.env.EB_DETAILS_OUTPUT || path.resolve(process.cwd(), 'outputs', 'ebay-details.json');
const KEEP_SPACE = process.env.EB_KEEP_SPACE === '1';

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

const tTotal = Date.now();
const ranked = JSON.parse(fs.readFileSync(CANDIDATES_JSON, 'utf8'));
const targets = (ranked.items || []).slice(0, TOP_N);
const extractorCode = stripTailSemi(fs.readFileSync(EXTRACTOR_PATH, 'utf8'));

const timings = { items: [] };
let t = Date.now();
const task = await taskSpace('ebay-search');
const page = task.page('p1');
timings.spaceReclaimMs = Date.now() - t;

const details = [];
let stopReason = 'completed';

for (let i = 0; i < targets.length; i++) {
  const item = targets[i];
  const it = { itemId: item.itemId };

  t = Date.now();
  await page.goto(item.url, { waitUntil: 'domcontentloaded' });
  it.gotoMs = Date.now() - t;

  t = Date.now();
  await waitUntil(async () => {
    return await page.evaluate(`(() => {
      const txt = document.body?.innerText || '';
      return /Item specifics|Shipping:|This listing has ended|pardon our interruption|captcha/i.test(txt);
    })()`);
  }, 6000, 200);
  it.pollMs = Date.now() - t;

  t = Date.now();
  const detail = await page.evaluate(extractorCode);
  it.extractMs = Date.now() - t;

  if (!detail || detail.status === 'captcha_required') {
    stopReason = detail ? detail.status : 'unknown_error';
    timings.items.push(it);
    break;
  }

  details.push(detail);

  if (i < targets.length - 1) {
    const gap = jitter(1800, 2500);
    await sleep(gap);
    it.jitterMs = gap;
  }
  timings.items.push(it);
}

if (!KEEP_SPACE && typeof task.finish === 'function') {
  t = Date.now();
  await task.finish({ keep: [] });
  timings.finishMs = Date.now() - t;
}

timings.totalMs = Date.now() - tTotal;

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
fs.writeFileSync(OUTPUT_PATH, JSON.stringify({
  extractedAt: new Date().toISOString(),
  stopReason,
  count: details.length,
  timings,
  details
}, null, 2), 'utf8');

console.log(JSON.stringify({
  status: stopReason === 'completed' || details.length > 0 ? 'ok' : stopReason,
  completed: details.length,
  totalTargets: targets.length,
  outputPath: OUTPUT_PATH,
  timings
}, null, 2));
