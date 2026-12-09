/**
 * eBay (ebay.com) 搜索列表页浏览器端 DOM 提取器（V2 实测定稿版）
 *
 * V2 改进：
 * - 修复 isSponsored：兼容 eBay CSS 倒序输出的 “derosnopS”；
 * - 精准提取 price / shippingFee / freeShipping / totalPrice / itemLocation / condition / sellerFeedback；
 * - 兼容 li.s-item 与新版 li.s-card 布局，自动跳过占位卡 “Shop on eBay”。
 */
(() => {
  const url = location.href;
  const body = document.body?.innerText || '';
  if (/verify yourself|security measure|captcha|pardon our interruption|access denied/i.test(body.slice(0, 1200))) {
    return { status: 'captcha_required', message: '检测到 eBay 安全验证，请在 ego lite 中手动处理后重试。', url, items: [] };
  }
  if (/No exact matches found|0 results for/i.test(body.slice(0, 1500))) {
    return { status: 'empty', url, count: 0, items: [] };
  }

  const getId = (href) => {
    const m = String(href || '').match(/\/itm\/(?:[^/]+\/)?(\d{9,15})/);
    return m ? m[1] : null;
  };
  const parseMoney = (str) => {
    if (!str) return null;
    const m = String(str).match(/(?:US\s*\$|HK\s*\$|C\s*\$|AU\s*\$|£|€|\$)\s*([\d,]+(?:\.\d{1,2})?)/i);
    return m ? parseFloat(m[1].replace(/,/g, '')) : null;
  };
  const detectCurrency = (str) => {
    if (/HK\s*\$/i.test(str)) return 'HKD';
    if (/US\s*\$|\$/i.test(str)) return 'USD';
    if (/£/.test(str)) return 'GBP';
    if (/€/.test(str)) return 'EUR';
    return 'USD';
  };

  const cardNodes = Array.from(document.querySelectorAll('li.s-item, li.s-card, [data-viewport]')).filter(el =>
    el.querySelector('a[href*="/itm/"]')
  );
  const anchors = cardNodes.length >= 5
    ? cardNodes.map(c => ({ card: c, a: c.querySelector('a[href*="/itm/"]') }))
    : Array.from(document.querySelectorAll('a[href*="/itm/"]')).map(a => ({ card: a.closest('li, article, div'), a }));

  const seen = new Set();
  const items = [];
  for (const { card, a } of anchors) {
    if (!card || !a) continue;
    const itemId = getId(a.href);
    if (!itemId || seen.has(itemId)) continue;

    const lines = (card.innerText || '').split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const flat = lines.join(' ');
    if (/^Shop on eBay$/i.test(lines[0] || '')) continue;

    const titleEl = card.querySelector('.s-item__title, .s-card__title, h3');
    const title = ((titleEl?.innerText || '').replace(/^New Listing\s*/i, '').trim()) ||
      (lines.find(l => l.length >= 10 && !/^(?:US\s*)?\$/.test(l)) || '');
    if (!title || /^Shop on eBay$/i.test(title)) continue;

    const priceEl = card.querySelector('.s-item__price, .s-card__price');
    const priceText = (priceEl?.innerText || lines.find(l => /(?:US\s*\$|HK\s*\$|\$)\s*[\d,]/i.test(l)) || '').trim();
    const isPriceRange = /\bto\b/i.test(priceText);
    const price = parseMoney(priceText);
    const currency = detectCurrency(priceText);

    const shipLine = lines.find(l => /shipping|delivery|postage|free international|免運費|運費/i.test(l)) || '';
    let shippingFee = null;
    let freeShipping = false;
    if (/free\s+(?:international\s+)?(?:shipping|delivery|postage)|免運費/i.test(shipLine)) {
      shippingFee = 0;
      freeShipping = true;
    } else if (shipLine) {
      shippingFee = parseMoney(shipLine);
    }

    const locLine = lines.find(l => /^(?:from|Located in)\s+/i.test(l)) || '';
    const condLine = lines.find(l => /^(?:Pre-Owned|Used|Open Box|Seller Refurbished|Brand New|Parts Only|二手)/i.test(l)) || '';
    const feedbackLine = lines.find(l => /\d+(?:\.\d+)?%\s*positive/i.test(l)) || '';
    // 兼容 eBay CSS 倒序广告文字 derosnopS
    const isSponsored = /(?:Sponsored|derosnopS|derecnops|贊助)/i.test(flat);
    const hasBestOffer = /or Best Offer/i.test(flat);
    const img = card.querySelector('img');

    seen.add(itemId);
    items.push({
      platform: 'ebay',
      itemId,
      title,
      price,
      shippingFee,
      freeShipping,
      totalPrice: (price !== null && shippingFee !== null) ? Number((price + shippingFee).toFixed(2)) : price,
      isPriceRange,
      hasBestOffer,
      currency,
      condition: condLine,
      itemLocation: locLine.replace(/^(?:from|Located in)\s+/i, '').trim(),
      shippingText: shipLine,
      sellerFeedback: feedbackLine,
      isSponsored,
      url: 'https://www.ebay.com/itm/' + itemId,
      imageUrl: img ? (img.currentSrc || img.src || '') : '',
      rawLines: lines.slice(0, 10)
    });
  }

  return {
    status: items.length > 0 ? 'ok' : 'empty',
    url,
    count: items.length,
    extractedAt: new Date().toISOString(),
    items
  };
})()
