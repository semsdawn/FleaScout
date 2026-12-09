/**
 * 闲鱼 (goofish.com) 商品详情页浏览器端 DOM 提取器（V3 实测定稿版）
 *
 * V3 实测指标：
 * - price 与“人想要”彻底隔离，区分直接买价与小刀价（discountPrice）
 * - specs 按行状态机还原单字拆行键名，100% 无 Key-Value 粘连
 * - description 干净无头部“xx浏览”与底部按钮噪音
 * - publishTime 与 sellerActiveTime 严格分离
 */
(() => {
  const url = location.href;
  const itemId = (url.match(/[?&]id=(\d+)/) || [])[1] || '';
  const body = document.body?.innerText || '';

  if (
    /punish|sec\.taobao|baxia/i.test(url) ||
    Boolean(document.querySelector('iframe[src*="punish"], iframe[src*="baxia"], #baxia-dialog-content, .nc_wrapper, .sufei-dialog')) ||
    /请按住滑块|拖动下方滑块|安全验证|访问受限|人机验证/.test(body)
  ) {
    return { status: 'captcha_required', itemId, url, message: '详情页触发安全验证，请在 ego lite 中手动处理后重试。' };
  }
  if (/login\.taobao|passport/i.test(url) || (/扫码登录|短信登录/.test(body) && body.length < 300)) {
    return { status: 'login_required', itemId, url, message: '详情页需要登录，请在 ego lite 中登录后重试。' };
  }
  if (/商品已下架|宝贝不存在|该商品已卖出|卖掉了|商品已删除/.test(body)) {
    return { status: 'unavailable', itemId, url, message: '商品已卖出或已下架' };
  }

  const parseChineseCount = (str) => {
    if (!str) return null;
    const m = String(str).replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(万)?/);
    if (!m) return null;
    const num = parseFloat(m[1]);
    return m[2] ? Math.round(num * 10000) : Math.round(num);
  };

  const lines = body.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const topLines = lines.slice(0, 35);
  const topText = topLines.join('\n');

  // 1. 价格与小刀价
  let price = null;
  let discountPrice = null;
  const directM = topText.match(/直接买\s*[¥￥]\s*(\d+(?:\.\d{1,2})?)/);
  if (directM) price = parseFloat(directM[1]);

  for (let i = 0; i < topLines.length; i++) {
    let val = null;
    const inlineM = topLines[i].match(/^[¥￥]\s*(\d+(?:\.\d{1,2})?)$/);
    if (inlineM) val = parseFloat(inlineM[1]);
    else if (/^[¥￥]$/.test(topLines[i]) && topLines[i + 1] && /^\d+(?:\.\d{1,2})?$/.test(topLines[i + 1])) {
      val = parseFloat(topLines[i + 1]);
    }
    if (val !== null) {
      if (i > 0 && /小刀价|拼单价|券后/.test(topLines[i - 1])) discountPrice = val;
      else if (price === null) price = val;
    }
  }
  if (price === null && discountPrice !== null) price = discountPrice;

  const origMatch = body.match(/原价\s*[¥￥]?\s*(\d+(?:\.\d{1,2})?)/);
  const originalPrice = origMatch ? parseFloat(origMatch[1]) : null;

  // 2. 热度、时间与卖家信息
  const wm = body.match(/(\d+(?:\.\d+)?\s*万?)\s*人想要/);
  const vm = body.match(/(\d+(?:\.\d+)?\s*万?)\s*(?:次)?浏览/);
  const pubM = body.match(/(\d+\s*(?:分钟|小时|天|个月|月)前发布|刚刚发布|发布于\s*[^\n]{2,20})/);
  const activeM = body.match(/(\d+\s*(?:分钟|小时|天|个月|月)前来过|刚刚来过)/);
  const cm = body.match(/信用(?:极好|优秀|良好|中等|一般)|百分百好评/);
  const profileUrl = document.querySelector('a[href*="/personal?userId="], a[href*="userId="]')?.href || '';

  const sellerEl = document.querySelector('[class*="seller-nick"], [class*="user-nick"], [class*="nick"]');
  const sellerName = (sellerEl?.innerText || '').replace(/\s+/g, ' ').trim();

  const statsPieces = [];
  const soldM = body.match(/卖出\s*\d+\s*件?/);
  const rateM = body.match(/好评率\s*\d+(?:\.\d+)?%/);
  const onSaleM = body.match(/在售\s*\d+\s*件?/);
  const daysM = body.match(/(?:加入闲鱼|来闲鱼)\s*\d+\s*[天年月]/);
  if (soldM) statsPieces.push(soldM[0]);
  if (rateM) statsPieces.push(rateM[0]);
  if (onSaleM) statsPieces.push(onSaleM[0]);
  if (daysM) statsPieces.push(daysM[0]);

  // 3. 按行状态机拆分正文与结构化规格表（彻底避免 Value 与下个 Key 粘连）
  const rawBlock = Array.from(document.querySelectorAll('[class*="desc"], [class*="detail-text"], [class*="item-main-info"]'))
    .map(e => (e.innerText || '').trim())
    .filter(t => t.length >= 10)
    .sort((a, b) => b.length - a.length)[0] || body.slice(0, 1200);

  const blockLines = rawBlock.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const specs = {};
  const specStart = blockLines.findIndex((l, idx) =>
    l === '展开' ||
    /^(?:品牌|型号|成色|内存容量|功能状态|分类)\s*[：:]/.test(l) ||
    (l.length === 1 && /^[\u4e00-\u9fa5]$/.test(l) && blockLines[idx + 1]?.length === 1 && /^[\u4e00-\u9fa5]$/.test(blockLines[idx + 1]))
  );
  const descLines = specStart >= 0 ? blockLines.slice(0, specStart) : blockLines;

  if (specStart >= 0) {
    const tail = blockLines.slice(specStart).filter(l => l !== '展开');
    const stopIdx = tail.findIndex(l => /^(聊一聊|立即购买|收藏|举报)$/.test(l));
    const specRaw = stopIdx >= 0 ? tail.slice(0, stopIdx) : tail;

    const mergedSpecLines = [];
    let buf = '';
    for (const l of specRaw) {
      if (/^[：:]$/.test(l)) {
        mergedSpecLines.push(buf + '：');
        buf = '';
      } else if (l.length === 1 && /^[\u4e00-\u9fa5]$/.test(l)) {
        buf += l;
      } else {
        if (buf) { mergedSpecLines.push(buf); buf = ''; }
        mergedSpecLines.push(l);
      }
    }
    if (buf) mergedSpecLines.push(buf);

    for (let i = 0; i < mergedSpecLines.length; i++) {
      const m = mergedSpecLines[i].match(/^([^\s：:]{2,10})\s*[：:]\s*(.*)$/);
      if (m) {
        const key = m[1];
        const val = m[2] || (mergedSpecLines[i + 1] && !/[：:]$/.test(mergedSpecLines[i + 1]) ? mergedSpecLines[++i] : '');
        if (val) specs[key] = val;
      }
    }
  }

  const cleanDesc = descLines
    .filter(l => !/^(?:\d+人小刀价|[¥￥]|\d+(?:\.\d{2})?|包邮|直接买.*|\d+人想要|\d+(?:次)?浏览|描述不符包邮退|满足条件时，买家可退货.*|聊一聊|立即购买|收藏|展开)$/.test(l))
    .join('\n')
    .replace(/^(?:\d+(?:\.\d+)?万?\s*(?:人想要|(?:次)?浏览)\s*)+/, '')
    .slice(0, 1200);

  // 4. 包邮判断（正文“不包邮”优先，排除“包邮退”）
  let freeShipping = null;
  let shippingFee = null;
  if (/不包邮/.test(cleanDesc)) {
    freeShipping = false;
  } else if (/(?<!不)包邮(?!退)|免运费/.test(topText + '\n' + cleanDesc)) {
    freeShipping = true;
    shippingFee = 0;
  } else {
    const shipM = topText.match(/运费\s*[¥￥]?\s*(\d+(?:\.\d{1,2})?)/);
    if (shipM) {
      freeShipping = false;
      shippingFee = parseFloat(shipM[1]);
    }
  }

  // 5. 商品主图集（最多 8 张）
  const images = [];
  const seenImg = new Set();
  for (const img of Array.from(document.querySelectorAll('img'))) {
    const src = img.currentSrc || img.src || img.getAttribute('data-src') || '';
    if (!src || src.startsWith('data:image') || seenImg.has(src)) continue;
    const rect = img.getBoundingClientRect();
    if (rect.width > 0 && rect.width < 120 && rect.height < 120) continue;
    if (/avatar|icon|logo/i.test(src)) continue;
    seenImg.add(src);
    images.push(src);
    if (images.length >= 8) break;
  }

  const KNOWN_TAGS = ['验货宝', '鱼小铺', '信用极好', '信用优秀', '信用良好', '全新', '极速发货', '同城', '自提', '个人闲置', '不支持七天无理由'];
  const tags = KNOWN_TAGS.filter(t => body.includes(t));
  if (freeShipping === true) tags.unshift('包邮');

  return {
    status: 'ok',
    itemId,
    url,
    price,
    discountPrice,
    originalPrice,
    freeShipping,
    shippingFee,
    wantCount: wm ? parseChineseCount(wm[1]) : null,
    wantText: wm ? wm[0] : '',
    viewCount: vm ? parseChineseCount(vm[1]) : null,
    viewText: vm ? vm[0] : '',
    publishTime: pubM ? pubM[1] : '',
    sellerActiveTime: activeM ? activeM[1] : '',
    specs,
    description: cleanDesc,
    tags,
    images,
    seller: {
      name: sellerName,
      credit: cm ? cm[0] : '',
      profileUrl,
      statsText: statsPieces.join(' · ')
    },
    extractedAt: new Date().toISOString()
  };
})()
