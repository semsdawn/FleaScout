/**
 * ego-browser nodejs Carousell 香港 Top N 详情页批量补全模板（V2 实测定稿版）
 *
 * Windows PowerShell 调用方式：
 *   $env:CS_CANDIDATES_JSON="outputs/carousell-stage1.json"; $env:CS_TOP_N="3"
 *   ego-browser nodejs -e "await import('file:///d:/project/SH_search/skills/carousell-hk-search/scripts/ego-detail-template.js')"
 *
 * V2 实测耗时：3 个详情页合计约 9.5s（含 2 次 ~2.1s 防风控随机间隔），完成后自动关闭空间。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CANDIDATES_JSON = process.env.CS_CANDIDATES_JSON || path.resolve(process.cwd(), 'outputs', 'carousell-stage1.json');
const TOP_N = Math.min(parseInt(process.env.CS_TOP_N || '5', 10), 10);
const EXTRACTOR_PATH = process.env.CS_DETAIL_EXTRACTOR || path.resolve(__dirname, 'dom-extract-detail.js');
const OUTPUT_PATH = process.env.CS_DETAILS_OUTPUT || path.resolve(process.cwd(), 'outputs', 'carousell-details.json');
const KEEP_SPACE = process.env.CS_KEEP_SPACE === '1';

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
const task = await taskSpace('carousell-hk-search');
const page = task.page('p1');
timings.spaceReclaimMs = Date.now() - t;

const details = [];
let stopReason = 'completed';

for (let i = 0; i < targets.length; i++) {
  const item = targets[i];
  const itemTiming = { itemId: item.itemId };

  t = Date.now();
  await page.goto(item.url, { waitUntil: 'domcontentloaded' });
  itemTiming.gotoMs = Date.now() - t;

  t = Date.now();
  await waitUntil(async () => {
    return await page.evaluate(`(() => {
      const txt = document.body?.innerText || '';
      return txt.length > 200 && (/HK\\$/i.test(txt) || /sold|unavailable|cloudflare|已售出/i.test(txt));
    })()`);
  }, 6000, 200);
  itemTiming.waitReadyMs = Date.now() - t;

  t = Date.now();
  const detail = await page.evaluate(extractorCode);
  itemTiming.extractMs = Date.now() - t;

  if (!detail || detail.status === 'captcha_required' || detail.status === 'login_required') {
    stopReason = detail ? detail.status : 'unknown_error';
    timings.items.push(itemTiming);
    break;
  }

  details.push(detail);

  if (i < targets.length - 1) {
    const gap = jitter(1800, 2500);
    await sleep(gap);
    itemTiming.jitterMs = gap;
  }
  timings.items.push(itemTiming);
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
