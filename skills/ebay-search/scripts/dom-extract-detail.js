/**
 * eBay (ebay.com/itm/) 商品详情页浏览器端 DOM 提取器（V2 实测定稿版）
 *
 * V2 关键修复：
 * 1. specs 限定在 .x-about-this-item / #viTabs_0_is 容器内，彻底隔离价格摘要区，精准抓取 Item specifics；
 * 2. condition 优先取 .x-item-condition-text / [data-testid="x-item-condition"]，不再只抓到 "Condition:"；
 * 3. 单独保留优惠码/折后估价 promoInfo，清洗 shippingText 与 sellerText 尾部 UI 噪音。
 */
(() => {
  const url = location.href;
  const itemId = (url.match(/\/itm\/(?:[^/]+\/)?(\d{9,15})/) || [])[1] || '';
  const body = document.body?.innerText || '';
  if (/verify yourself|security measure|captcha|pardon our interruption/i.test(body.slice(0, 1200))) {
    return { status: 'captcha_required', itemId, url };
  }
  if (/This listing has ended|This item is out of stock/i.test(body.slice(0, 1500))) {
    return { status: 'unavailable', itemId, url };
  }

  const lines = body.split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const parseMoney = (str) => {
    if (!str) return null;
    const m = String(str).match(/(?:US\s*\$|HK\s*\$|£|€|\$)\s*([\d,]+(?:\.\d{1,2})?)/i);
    return m ? parseFloat(m[1].replace(/,/g, '')) : null;
  };

  const titleEl = document.querySelector('h1.x-item-title__mainTitle, h1[class*="title"], h1');
  const title = (titleEl?.innerText || document.title || '').trim();

  const priceEl = document.querySelector('.x-price-primary, [data-testid="x-price-primary"]');
  const priceText = (priceEl?.innerText || lines.find(l => /(?:US\s*\$|HK\s*\$|\$)\s*[\d,]/i.test(l)) || '').replace(/\s+/g, ' ').trim();
  const price = parseMoney(priceText);

  const shipEl = document.querySelector('.ux-labels-values--shipping, [data-testid="x-shipping-info"]');
  const rawShip = (shipEl?.innerText || lines.find(l => /Shipping:|Free\s+(?:shipping|delivery)/i.test(l)) || '').replace(/\s+/g, ' ').trim();
  const shippingText = rawShip.split(/Located in:/i)[0].trim().slice(0, 140);
  const freeShipping = /free/i.test(shippingText);
  const shippingFee = freeShipping ? 0 : parseMoney(shippingText);

  const locM = body.match(/Located in:\s*([^\n]{2,60})/i);
  const itemLocation = locM ? locM[1].trim() : '';

  const retEl = document.querySelector('.ux-labels-values--returns');
  const returnsText = (retEl?.innerText || lines.find(l => /Returns:/i.test(l)) || '')
    .replace(/\s+/g, ' ')
    .replace(/See details.*$/i, '')
    .trim()
    .slice(0, 120);

  const sellerEl = document.querySelector('.x-sellercard-atf__info, [data-testid="x-sellercard-atf"]');
  const sellerText = (sellerEl?.innerText || '')
    .replace(/\s+/g, ' ')
    .replace(/Seller's other items.*$/i, '')
    .trim()
    .slice(0, 120);

  // 1. 精准提取 Condition（优先专用节点）
  const condEl = document.querySelector('.x-item-condition-text .ux-textspans, [data-testid="x-item-condition"] .ux-textspans, .x-item-condition-value');
  let condition = (condEl?.innerText || '').replace(/\s+/g, ' ').trim();

  // 2. 精准提取 Item specifics（限定在 .x-about-this-item / #viTabs_0_is，排除价格/运费/退货摘要）
  const specs = {};
  const specScope = document.querySelector('.x-about-this-item, #viTabs_0_is, [data-testid="x-about-this-item"]');
  if (specScope) {
    const rows = Array.from(specScope.querySelectorAll('.ux-labels-values, dl'));
    for (const row of rows) {
      if (/--shipping|--returns|--payments|--discounts/i.test(row.className || '')) continue;
      const k = (row.querySelector('.ux-labels-values__labels, dt')?.innerText || '').replace(/[:：]\s*$/, '').trim();
      const v = (row.querySelector('.ux-labels-values__values, dd')?.innerText || '').replace(/\s+/g, ' ').trim();
      if (k && v && k.length <= 36 && !specs[k]) {
        specs[k] = v.slice(0, 140);
      }
    }
  }
  if (!condition && specs['Condition']) {
    condition = specs['Condition'].split(/\s*An item that/i)[0].trim();
  }

  // 3. 优惠码 / 折后估价信息（如 NURTECHFALL26）
  const promoInfo = {};
  const discountRows = Array.from(document.querySelectorAll('.ux-labels-values--discounts, [data-testid="ux-labels-values"]'));
  for (const row of discountRows) {
    const k = (row.querySelector('.ux-labels-values__labels')?.innerText || '').replace(/[:：]\s*$/, '').trim();
    const v = (row.querySelector('.ux-labels-values__values')?.innerText || '').replace(/\s+/g, ' ').trim();
    if (/^(?:Discounts|Estimated total|Was)$/i.test(k) && v && !promoInfo[k]) {
      promoInfo[k] = v;
    }
  }

  return {
    status: 'ok',
    itemId,
    url,
    title,
    price,
    shippingFee,
    freeShipping,
    totalPrice: (price !== null && shippingFee !== null) ? Number((price + shippingFee).toFixed(2)) : price,
    priceText,
    shippingText,
    itemLocation,
    condition,
    returnsText,
    sellerText,
    promoInfo,
    specs,
    extractedAt: new Date().toISOString()
  };
})()
