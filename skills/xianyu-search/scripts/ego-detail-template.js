/**
 * ego-browser nodejs 闲鱼 Top N 候选商品详情页批量补全模板（V3 实测定稿版）
 *
 * Windows PowerShell 推荐调用方式：
 *   $env:XY_CANDIDATES_JSON="outputs/stage1-ranked.json"; $env:XY_TOP_N="5"
 *   ego-browser nodejs -e "await import('file:///d:/project/SH_search/skills/xianyu-search/scripts/ego-detail-template.js')"
 *
 * V3 核心优化：
 * - 复用同一 taskSpace('xianyu-search')，零重建成本（~8ms）
 * - 条件轮询检测“聊一聊/立即购买”出现即提取（~1~2ms），页间保持 1.8~2.6s 随机防风控抖动
 * - 完成后默认调用 task.finish({ keep: [] }) 干净关闭空间（可通过 XY_KEEP_SPACE=1 保留）
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CANDIDATES_JSON = process.env.XY_CANDIDATES_JSON || path.resolve(process.cwd(), 'outputs', 'stage1-ranked.json');
const TOP_N = Math.min(parseInt(process.env.XY_TOP_N || '5', 10), 10);
const EXTRACTOR_PATH = process.env.XY_DETAIL_EXTRACTOR || path.resolve(__dirname, 'dom-extract-detail.js');
const OUTPUT_PATH = process.env.XY_DETAILS_OUTPUT || path.resolve(process.cwd(), 'outputs', 'xianyu-details.json');
const KEEP_SPACE = process.env.XY_KEEP_SPACE === '1';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jitter = (minMs, maxMs) => minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
const stripTailSemi = (code) => code.trim().replace(/;+\s*$/, '');

async function waitUntil(fn, timeoutMs = 4000, intervalMs = 200) {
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
const task = await taskSpace('xianyu-search');
const page = task.page('p1');
timings.spaceReclaimMs = Date.now() - t;

const details = [];
let stopReason = 'completed';

for (let i = 0; i < targets.length; i++) {
  const item = targets[i];
  const itemTiming = { itemId: item.itemId };

  t = Date.now();
  await page.goto(item.url);
  itemTiming.gotoMs = Date.now() - t;

  t = Date.now();
  await waitUntil(async () => {
    return await page.evaluate(`(() => {
      const txt = document.body?.innerText || '';
      return txt.length > 150 && /聊一聊|立即购买|商品已下架|宝贝不存在|已卖出|安全验证|扫码登录/.test(txt);
    })()`);
  }, 4000, 200);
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
    const gap = jitter(1800, 2600);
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
