#!/usr/bin/env node
/**
 * 闲鱼 (goofish.com) 本地零依赖清洗、过滤、打分与多格式导出引擎
 *
 * 输出严格遵循 secondhand-search/references/item-schema.json，
 * 同时导出 JSON、UTF-8 BOM CSV（Windows Excel 直接打开不乱码）和 Markdown 对比表。
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const BAIT_RE = /非实价|私聊报价|拍前联系|拍前咨询|定金|补差价|邮费链接|专拍链接|看主页|引流|勿拍|乱拍不发|标价非实价|咨询报价|议价勿拍/;
const BUYBACK_RENT_RE = /高价回收|专业回收|长期回收|上门回收|求购|诚心收|收一台|收一个|出租|租赁|日租|月租|代拍|代购|维修服务|换屏服务/;
const MERCHANT_RE = /实体店|线下门店|门店自提|批发|大量现货|批量出|支持分期|质保一年|店保|全国联保|库存机|一手货源|同行价|档口|工作室出/;
const NEGATIVE_PREFIX_RE = /无维修|无拆修|无拆无修|无暗病|无故障|不坏|无磕碰|无划痕|没修过|没拆过/g;
const DEFECT_PATTERNS = [
  { re: /拆修|修过|换过屏|换过电池|动过主板/, label: '有拆修/更换部件记录' },
  { re: /暗病|故障|坏的|点不亮|报废|无法开机|不触发|进水|烧屏|断触|黑屏/, label: '存在功能缺陷/暗病风险' },
  { re: /磕碰|划痕|掉漆|战损|伊拉克/, label: '外观有明显磕碰/划痕' },
  { re: /ID锁|监管锁|绕过|卡贴/, label: '疑似有锁/监管机风险' },
  { re: /不退不换|售出不退|概不退换/, label: '卖家声明不退不换' }
];

function parseArgs(argv) {
  const opts = {
    input: '',
    details: '',
    keyword: '',
    minPrice: null,
    maxPrice: null,
    include: [],
    exclude: [],
    location: '',
    strictLocation: false,
    excludeMerchants: false,
    top: 15,
    outDir: path.resolve(process.cwd(), 'outputs'),
    prefix: ''
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => argv[++i];
    switch (arg) {
      case '--input': case '-i': opts.input = next(); break;
      case '--details': case '-d': opts.details = next(); break;
      case '--keyword': case '-k': opts.keyword = next(); break;
      case '--min-price': opts.minPrice = parseFloat(next()); break;
      case '--max-price': opts.maxPrice = parseFloat(next()); break;
      case '--include': opts.include = next().split(/[,，]/).map(s => s.trim()).filter(Boolean); break;
      case '--exclude': opts.exclude = next().split(/[,，]/).map(s => s.trim()).filter(Boolean); break;
      case '--location': opts.location = next().trim(); break;
      case '--strict-location': opts.strictLocation = true; break;
      case '--exclude-merchants': opts.excludeMerchants = true; break;
      case '--top': opts.top = Math.max(1, parseInt(next(), 10) || 15); break;
      case '--out-dir': case '-o': opts.outDir = next(); break;
      case '--prefix': opts.prefix = next(); break;
      case '--help': case '-h':
        console.log(`用法: node process-results.mjs --input <raw.json> [选项]
选项:
  --details <file>       详情页提取 JSON（可选，自动按 itemId 合并）
  --keyword <text>       搜索关键词（用于元信息与文件命名）
  --min-price <num>      最低预算价
  --max-price <num>      最高预算价
  --include "a,b"        必须包含的关键词（逗号分隔，全部满足）
  --exclude "x,y"        排除关键词（逗号分隔，命中任意即剔除）
  --location <city>      偏好地区（默认加分；加 --strict-location 强制过滤）
  --exclude-merchants    直接剔除疑似商贩/批量铺货卖家（默认仅降权+标记）
  --top <n>              Markdown 表格展示的 Top N 数量（默认 15）
  --out-dir <dir>        输出目录（默认 ./outputs）
  --prefix <name>        输出文件名前缀`);
        process.exit(0);
    }
  }

  if (!opts.input) {
    throw new Error('缺少必需参数 --input <raw-list.json>');
  }
  return opts;
}

function percentile(sortedNums, p) {
  if (!sortedNums.length) return null;
  const idx = (sortedNums.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return Number(sortedNums[lo].toFixed(2));
  const val = sortedNums[lo] + (sortedNums[hi] - sortedNums[lo]) * (idx - lo);
  return Number(val.toFixed(2));
}

function sanitizeFileSlug(text) {
  return (text || 'search')
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 40) || 'search';
}

function csvEscape(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function processItems(rawPayload, detailPayload, opts) {
  const rawItems = Array.isArray(rawPayload) ? rawPayload : (rawPayload.items || []);
  const rawMeta = Array.isArray(rawPayload) ? {} : (rawPayload.meta || {});
  const keyword = opts.keyword || rawMeta.keyword || '';

  // 1. 构建详情映射表
  const detailMap = new Map();
  if (detailPayload) {
    const list = Array.isArray(detailPayload) ? detailPayload : (detailPayload.details || []);
    for (const d of list) {
      if (d && d.itemId) detailMap.set(String(d.itemId), d);
    }
  }

  // 2. 按 itemId 去重并合并详情
  const deduped = [];
  const seen = new Set();
  const filterBreakdown = {};
  const addFiltered = (reason) => {
    filterBreakdown[reason] = (filterBreakdown[reason] || 0) + 1;
  };

  for (const raw of rawItems) {
    const id = String(raw.itemId || '').trim();
    if (!id || seen.has(id)) {
      if (id) addFiltered('duplicate');
      continue;
    }
    seen.add(id);

    const detail = detailMap.get(id);
    if (detail && detail.status === 'unavailable') {
      addFiltered('unavailable');
      continue;
    }

    const mergedTags = Array.from(new Set([
      ...(Array.isArray(raw.tags) ? raw.tags : []),
      ...(detail && Array.isArray(detail.tags) ? detail.tags : [])
    ]));

    const price = (detail && typeof detail.price === 'number' && !Number.isNaN(detail.price))
      ? detail.price
      : (typeof raw.price === 'number' && !Number.isNaN(raw.price) ? raw.price : null);

    deduped.push({
      platform: raw.platform || 'xianyu',
      itemId: id,
      title: (raw.title || detail?.pageTitle || '').trim(),
      description: (detail?.description || raw.description || '').trim(),
      specs: detail?.specs || raw.specs || {},
      price,
      discountPrice: detail?.discountPrice ?? raw.discountPrice ?? null,
      originalPrice: detail?.originalPrice ?? raw.originalPrice ?? null,
      currency: raw.currency || 'CNY',
      shippingFee: detail?.shippingFee ?? raw.shippingFee ?? null,
      freeShipping: detail?.freeShipping ?? raw.freeShipping ?? (mergedTags.includes('包邮') ? true : null),
      wantCount: detail?.wantCount ?? raw.wantCount ?? null,
      viewCount: detail?.viewCount ?? raw.viewCount ?? null,
      location: (detail?.location || raw.location || '').trim(),
      publishTime: (detail?.publishTime || raw.publishTime || '').trim(),
      sellerActiveTime: (detail?.sellerActiveTime || raw.sellerActiveTime || '').trim(),
      url: raw.url || `https://www.goofish.com/item?id=${id}`,
      imageUrl: raw.imageUrl || (detail?.images?.[0] || ''),
      images: detail?.images || (raw.imageUrl ? [raw.imageUrl] : []),
      tags: mergedTags,
      seller: {
        name: (detail?.seller?.name || raw.seller?.name || '').trim(),
        credit: (detail?.seller?.credit || raw.seller?.credit || mergedTags.find(t => t.startsWith('信用')) || '').trim(),
        isMerchantLikely: false,
        listingCountInBatch: 1,
        profileUrl: detail?.seller?.profileUrl || raw.seller?.profileUrl || '',
        statsText: detail?.seller?.statsText || raw.seller?.statsText || ''
      },
      detailEnriched: Boolean(detail && detail.status === 'ok'),
      score: 0,
      scoreReasons: [],
      riskFlags: []
    });
  }

  // 3. 统计同批次卖家出现频次（用于识别批量铺货商贩）
  const sellerCounts = new Map();
  for (const item of deduped) {
    if (item.seller.name) {
      sellerCounts.set(item.seller.name, (sellerCounts.get(item.seller.name) || 0) + 1);
    }
  }
  for (const item of deduped) {
    const count = item.seller.name ? (sellerCounts.get(item.seller.name) || 1) : 1;
    item.seller.listingCountInBatch = count;
    const text = `${item.title} ${item.description}`;
    const hasMerchantTag = item.tags.some(t => ['鱼小铺', '品牌直卖', '闲鱼严选'].includes(t));
    item.seller.isMerchantLikely = count >= 3 || hasMerchantTag || MERCHANT_RE.test(text);
  }

  // 4. 计算粗略价格中位数（用于识别极端低价引流占位贴）
  const positivePrices = deduped
    .map(i => i.price)
    .filter(p => typeof p === 'number' && p > 0)
    .sort((a, b) => a - b);
  const roughMedian = percentile(positivePrices, 0.5);

  // 5. 逐条过滤
  const validItems = [];
  for (const item of deduped) {
    if (item.price === null || item.price <= 0) {
      addFiltered('missing_price');
      continue;
    }

    const fullText = `${item.title} ${item.description} ${item.tags.join(' ')}`;
    const fullTextLower = fullText.toLowerCase();

    if (BUYBACK_RENT_RE.test(item.title)) {
      addFiltered('buyback_or_rent');
      continue;
    }

    const isLowBaitPrice =
      (roughMedian !== null && roughMedian >= 80 && item.price <= 10) ||
      (roughMedian !== null && roughMedian >= 200 && opts.minPrice === null && item.price < roughMedian * 0.2);

    if (BAIT_RE.test(item.title) || isLowBaitPrice) {
      addFiltered('bait_or_placeholder');
      continue;
    }

    if (opts.minPrice !== null && !Number.isNaN(opts.minPrice) && item.price < opts.minPrice) {
      addFiltered('below_min_price');
      continue;
    }
    if (opts.maxPrice !== null && !Number.isNaN(opts.maxPrice) && item.price > opts.maxPrice) {
      addFiltered('above_max_price');
      continue;
    }

    if (opts.include.length > 0) {
      const missingInc = opts.include.some(kw => !fullTextLower.includes(kw.toLowerCase()));
      if (missingInc) {
        addFiltered('missing_include_keyword');
        continue;
      }
    }

    if (opts.exclude.length > 0) {
      const hitExc = opts.exclude.some(kw => fullTextLower.includes(kw.toLowerCase()));
      if (hitExc) {
        addFiltered('hit_exclude_keyword');
        continue;
      }
    }

    if (opts.strictLocation && opts.location && !item.location.includes(opts.location)) {
      addFiltered('location_mismatch');
      continue;
    }

    if (opts.excludeMerchants && item.seller.isMerchantLikely) {
      addFiltered('merchant_excluded');
      continue;
    }

    validItems.push(item);
  }

  // 6. 计算有效样本行情分位数
  const validPrices = validItems.map(i => i.price).sort((a, b) => a - b);
  const stats = {
    currency: 'CNY',
    minPrice: validPrices.length ? validPrices[0] : null,
    p25Price: percentile(validPrices, 0.25),
    medianPrice: percentile(validPrices, 0.5),
    p75Price: percentile(validPrices, 0.75),
    maxPrice: validPrices.length ? validPrices[validPrices.length - 1] : null,
    filterBreakdown
  };

  // 7. 透明化打分与风险标注
  for (const item of validItems) {
    let score = 60;
    const reasons = [];
    const risks = [];
    const fullText = `${item.title} ${item.description}`;

    if (stats.p25Price !== null && item.price <= stats.p25Price) {
      score += 18;
      reasons.push('低于P25好价线');
    } else if (stats.medianPrice !== null && item.price <= stats.medianPrice) {
      score += 10;
      reasons.push('低于中位价');
    } else if (stats.p75Price !== null && item.price > stats.p75Price) {
      score -= 10;
      reasons.push('高于P75偏贵');
    }

    if (item.seller.credit.includes('极好')) {
      score += 10;
      reasons.push('信用极好');
    } else if (item.seller.credit.includes('优秀')) {
      score += 5;
      reasons.push('信用优秀');
    }

    if (item.seller.isMerchantLikely) {
      score -= 12;
      risks.push(`疑似商贩/批量铺货(本批${item.seller.listingCountInBatch}条)`);
    } else {
      score += 8;
      reasons.push('疑似个人闲置');
    }

    if (item.freeShipping) {
      score += 3;
      reasons.push('包邮');
    }
    if (item.tags.includes('验货宝')) {
      score += 4;
      reasons.push('支持验货宝');
    }
    if (typeof item.wantCount === 'number' && item.wantCount >= 5) {
      score += 3;
      reasons.push(`${item.wantCount}人想要`);
    }
    if (item.detailEnriched && item.description.length >= 40) {
      score += 4;
      reasons.push('已核验详情描述');
    }
    if (opts.location && item.location.includes(opts.location)) {
      score += 8;
      reasons.push(`匹配地区:${opts.location}`);
    }

    const sanitizedForDefect = fullText.replace(NEGATIVE_PREFIX_RE, '');
    for (const pat of DEFECT_PATTERNS) {
      if (pat.re.test(sanitizedForDefect)) {
        risks.push(pat.label);
        score -= 8;
      }
    }

    item.score = Math.max(0, Math.min(100, Math.round(score)));
    item.scoreReasons = reasons;
    item.riskFlags = risks;
  }

  // 按综合评分降序、同分按价格升序
  validItems.sort((a, b) => (b.score - a.score) || (a.price - b.price));

  const filteredCount = Object.values(filterBreakdown).reduce((a, b) => a + b, 0);

  return {
    meta: {
      platform: rawMeta.platform || 'xianyu',
      keyword,
      searchedAt: rawMeta.searchedAt || new Date().toISOString(),
      filters: {
        minPrice: opts.minPrice,
        maxPrice: opts.maxPrice,
        include: opts.include,
        exclude: opts.exclude,
        location: opts.location || null,
        strictLocation: opts.strictLocation,
        excludeMerchants: opts.excludeMerchants
      },
      pagesScraped: rawMeta.pagesScraped || 1,
      rawCount: rawItems.length,
      filteredCount,
      validCount: validItems.length
    },
    stats,
    items: validItems
  };
}

function renderCsv(items) {
  const headers = [
    '排名', '综合分', '商品ID', '价格(CNY)', '原价', '是否包邮', '标题',
    '想要人数', '浏览数', '地区', '发布时间', '卖家昵称', '卖家信用',
    '疑似商贩', '标签', '风险提示', '已补全详情', '链接'
  ];
  const rows = [headers.map(csvEscape).join(',')];
  items.forEach((item, idx) => {
    rows.push([
      idx + 1,
      item.score,
      item.itemId,
      item.price,
      item.originalPrice ?? '',
      item.freeShipping === true ? '是' : (item.freeShipping === false ? '否' : ''),
      item.title,
      item.wantCount ?? '',
      item.viewCount ?? '',
      item.location,
      item.publishTime,
      item.seller.name,
      item.seller.credit,
      item.seller.isMerchantLikely ? '是' : '否',
      item.tags.join('|'),
      item.riskFlags.join('; '),
      item.detailEnriched ? '是' : '否',
      item.url
    ].map(csvEscape).join(','));
  });
  return '\uFEFF' + rows.join('\r\n');
}

function renderMarkdown(result, topN) {
  const { meta, stats, items } = result;
  const f = meta.filters || {};
  const fb = stats.filterBreakdown || {};
  const fbText = Object.entries(fb).map(([k, v]) => `${k}:${v}`).join(' / ') || '无';

  const lines = [
    `## 🔍 搜索概览：${meta.keyword || '未命名搜索'}（闲鱼）`,
    '',
    `- **检索条件**：预算 ${f.minPrice ?? '不限'}~${f.maxPrice ?? '不限'} 元 ｜ 必含：${(f.include && f.include.length) ? f.include.join('、') : '不限'} ｜ 排除：${(f.exclude && f.exclude.length) ? f.exclude.join('、') : '无'} ｜ 地区：${f.location || '不限'}`,
    `- **样本统计**：原始抓取 ${meta.rawCount} 条 → 自动过滤 ${meta.filteredCount} 条（${fbText}）→ **有效候选 ${meta.validCount} 条**`,
    `- **市场行情参考**：最低 ¥${stats.minPrice ?? '-'} ｜ **好价线 (P25) ¥${stats.p25Price ?? '-'}** ｜ **中位价 ¥${stats.medianPrice ?? '-'}** ｜ 偏高线 (P75) ¥${stats.p75Price ?? '-'}`,
    '',
    '---',
    '',
    `## 🏆 Top ${Math.min(topN, items.length)} 候选商品`,
    '',
    '| 排名 | 价格 | 标题与核心信息 | 热度 | 地区与卖家画像 | 评分与风险提示 | 链接 |',
    '|---:|---:|---|---:|---|---|---|'
  ];

  items.slice(0, topN).forEach((item, idx) => {
    const safeTitle = item.title.replace(/\|/g, '｜').replace(/\r?\n/g, ' ').slice(0, 52);
    const sellerType = item.seller.isMerchantLikely ? '商贩?' : '个人';
    const sellerCol = [item.location || '未知', sellerType, item.seller.credit].filter(Boolean).join(' · ');
    const riskText = item.riskFlags.length ? `⚠️ ${item.riskFlags.join('；')}` : '✅ 无明显风险';
    const scoreCol = `${item.score}分 · ${riskText}`;
    const heat = item.wantCount !== null ? `${item.wantCount}人想要` : '-';
    lines.push(`| ${idx + 1} | ¥${item.price} | ${safeTitle} | ${heat} | ${sellerCol} | ${scoreCol} | [查看](${item.url}) |`);
  });

  lines.push('');
  return lines.join('\n');
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const rawPayload = JSON.parse(fs.readFileSync(opts.input, 'utf8'));
  const detailPayload = opts.details && fs.existsSync(opts.details)
    ? JSON.parse(fs.readFileSync(opts.details, 'utf8'))
    : null;

  const result = processItems(rawPayload, detailPayload, opts);

  fs.mkdirSync(opts.outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const slug = opts.prefix || `xianyu-${sanitizeFileSlug(result.meta.keyword)}-${stamp}`;

  const jsonPath = path.join(opts.outDir, `${slug}.json`);
  const csvPath = path.join(opts.outDir, `${slug}.csv`);
  const mdPath = path.join(opts.outDir, `${slug}.md`);

  fs.writeFileSync(jsonPath, JSON.stringify(result, null, 2), 'utf8');
  fs.writeFileSync(csvPath, renderCsv(result.items), 'utf8');
  fs.writeFileSync(mdPath, renderMarkdown(result, opts.top), 'utf8');

  console.log(JSON.stringify({
    status: 'ok',
    meta: result.meta,
    stats: result.stats,
    outputs: { jsonPath, csvPath, mdPath },
    topPreview: result.items.slice(0, 5).map((item, i) => ({
      rank: i + 1,
      itemId: item.itemId,
      price: item.price,
      score: item.score,
      title: item.title,
      riskFlags: item.riskFlags,
      url: item.url
    }))
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
