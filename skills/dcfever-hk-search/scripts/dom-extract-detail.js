/**
 * DCFever 香港二手市集 (dcfever.com/trading) 详情页浏览器端 DOM 提取器（V2.1 实测定稿版）
 *
 * V2.1 已收口：
 * 1. 停止词兼容 “顯示圖片” 与 “顯示 N 張圖片”，description 100% 干净无尾巴；
 * 2. 避免内部反引号模板字面量，便于被任意脚本原样内联或读取注入；
 * 3. 精准提取 isReserved / isFixedPrice / originType / hasReceipt / hasBox / shutterCount / seller.ratingCount。
 */
(() => {
  const url = location.href;
  const itemId = (url.match(/[?&](?:id|itemID)=(\d+)/i) || [])[1] || '';
  const body = document.body?.innerText || '';
  if (/verify you are human|just a moment|cloudflare|access denied|人機驗證/i.test(body)) {
    return { status: 'captcha_required', itemId, url };
  }
  if (/找不到此物品|物品已刪除/.test(body.slice(0, 800))) {
    return { status: 'unavailable', itemId, url };
  }

  const lines = body.split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const introIdx = lines.findIndex(l => /^物品介紹$/.test(l));
  const sellerIdx = lines.findIndex(l => /^賣家$/.test(l));
  const headerStart = Math.max(0, (sellerIdx >= 8 ? sellerIdx - 8 : 0));
  const headerLines = lines.slice(headerStart, introIdx >= 0 ? introIdx : headerStart + 25);
  const headerText = headerLines.join('\n');

  const priceLine = headerLines.find(l => /HK\$\s*[\d,]/i.test(l)) || '';
  const pm = priceLine.match(/HK\$\s*([\d,]+)/i);
  const price = pm ? parseFloat(pm[1].replace(/,/g, '')) : null;
  const isFixedPrice = /不議價/.test(headerText);
  const isSold = /已售出|交易已完成|已成交/.test(headerText);
  const isReserved = /已保留/.test(headerText);
  const itemState = headerLines.find(l => /^(全新|二手|新品)$/.test(l)) || '';
  const tradeType = /^徵求/.test(headerLines.find(l => /^(出售|徵求|交換)/.test(l)) || '') ? '徵求' : '出售';

  const sellerRaw = (sellerIdx >= 0 && lines[sellerIdx + 1]) ? lines[sellerIdx + 1] : '';
  const sellerM = sellerRaw.match(/^(.+?)\s*\((\d+)\)$/);
  const sellerName = sellerM ? sellerM[1].trim() : sellerRaw;
  const ratingCountFromSeller = sellerM ? parseInt(sellerM[2], 10) : null;
  const ratingAllM = body.match(/查看全部\s*(\d+)\s*個信用評價/);
  const sellerRatingCount = ratingAllM ? parseInt(ratingAllM[1], 10) : ratingCountFromSeller;
  const regLine = headerLines.find(l => /注冊了|註冊了/.test(l)) || '';
  const profileUrl = document.querySelector('a[href*="profile.php"]')?.href || '';

  const specs = {};
  for (const k of ['瀏覽次數', '查詢次數', '刊登日期', '最後更新']) {
    const idx = lines.findIndex(l => l === k);
    if (idx >= 0 && lines[idx + 1]) specs[k] = lines[idx + 1];
  }

  let description = '';
  if (introIdx >= 0) {
    const tail = lines.slice(introIdx + 1, introIdx + 45);
    const stopIdx = tail.findIndex(l => /^(?:顯示\s*\d*\s*張?圖片|小提醒|公開查詢|賣家其他物品|檢舉此物品|交易安全提示)/.test(l));
    description = (stopIdx >= 0 ? tail.slice(0, stopIdx) : tail).join('\n').slice(0, 1000);
  }

  const fullInfo = headerText + '\n' + description;
  const originType = /香港行貨|行貨/.test(fullInfo) ? '行貨' : (/水貨/.test(fullInfo) ? '水貨' : '');
  const shutterM = fullInfo.match(/(?:快門|shutter|\bsc\b)\s*[數数count約约~～:：]*\s*([\d,]{1,6}(?:\s*[kK+萬万千百幾余餘內内]+)?)/i);
  const hasReceipt = /有單|單據/.test(description) && !/無單|冇單/.test(description);
  const hasBox = /有盒|齊盒|全套/.test(description) && !/無盒|冇盒/.test(description);

  return {
    status: 'ok',
    itemId,
    url,
    price,
    currency: 'HKD',
    tradeType,
    itemState,
    isFixedPrice,
    isSold,
    isReserved,
    originType,
    hasReceipt,
    hasBox,
    shutterCount: shutterM ? shutterM[0].trim() : '',
    seller: {
      name: sellerName,
      ratingCount: sellerRatingCount,
      registered: regLine,
      profileUrl
    },
    specs,
    description,
    extractedAt: new Date().toISOString()
  };
})()
