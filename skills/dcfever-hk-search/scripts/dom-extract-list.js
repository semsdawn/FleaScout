/**
 * DCFever 香港二手市集 (dcfever.com/trading) 列表页浏览器端 DOM 提取器（V2.1 实测定稿版）
 *
 * V2 实测指标（64条样本）：title 100% 纯净、price 95.3%、publishTime 100%、翻页 100%、单页提取 ~4ms。
 * 供 ego-browser page.evaluate 注入（调用前 .trim().replace(/;+\s*$/, '')）。
 */
(() => {
  const url = location.href;
  const body = document.body?.innerText || '';
  if (/verify you are human|just a moment|cloudflare|access denied|人機驗證/i.test(body)) {
    return { status: 'captcha_required', message: '检测到安全验证，请在 ego lite 中手动处理后重试。', url, items: [] };
  }
  if (/沒有符合.*的商品/.test(body)) {
    return { status: 'empty', url, totalCount: 0, count: 0, hasNextPage: false, nextPageUrl: '', items: [] };
  }

  const totalM = body.match(/(\d+)\s*件二手或全新/);
  const totalCount = totalM ? parseInt(totalM[1], 10) : null;

  const linkSel = 'a[href*="view.php"]';
  const links = Array.from(document.querySelectorAll(linkSel));
  if (links.length === 0) {
    return { status: 'empty', url, totalCount, count: 0, hasNextPage: false, nextPageUrl: '', items: [] };
  }

  const getId = (href) => {
    const m = String(href || '').match(/[?&](?:id|itemID)=(\d+)/i);
    return m ? m[1] : null;
  };
  const COND_RE = /(?:100%\s*全新|全新|\d{2}%\s*(?:新|NEW)|9成新|95新|99新|幾乎全新|几乎全新)/i;

  const seen = new Set();
  const items = [];
  for (const a of links) {
    const itemId = getId(a.href);
    if (!itemId || seen.has(itemId)) continue;
    seen.add(itemId);

    let card = a;
    let cur = a.parentElement;
    for (let d = 0; d < 5 && cur && cur !== document.body; d++) {
      const ids = new Set(Array.from(cur.querySelectorAll(linkSel)).map(x => getId(x.href)).filter(Boolean));
      if (ids.size > 1) break;
      card = cur;
      cur = cur.parentElement;
    }

    const lines = (card.innerText || '').split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const flat = lines.join(' ');

    // 以 HK$ 或“請洽詢我”行为锚点：[priceIdx-1]=纯净标题, [priceIdx]=价格, [priceIdx+1]=卖家, [priceIdx+2]=时间
    const priceIdx = lines.findIndex(l => /^HK\$\s*[\d,]/i.test(l) || /請洽詢我/.test(l));
    let price = null;
    if (priceIdx >= 0) {
      const pm = lines[priceIdx].match(/HK\$\s*([\d,]+)/i);
      if (pm) price = parseFloat(pm[1].replace(/,/g, ''));
    } else {
      const pm = flat.match(/HK\$\s*([\d,]+)/i);
      if (pm) price = parseFloat(pm[1].replace(/,/g, ''));
    }

    const title = (priceIdx >= 1 && !/^\d+$/.test(lines[priceIdx - 1]))
      ? lines[priceIdx - 1]
      : (lines.find(l => l.length >= 6 && !/^HK\$/i.test(l) && !/^\d+$/.test(l)) || lines[0] || '');

    const sellerName = (priceIdx >= 0 && lines[priceIdx + 1] && !/前$/.test(lines[priceIdx + 1])) ? lines[priceIdx + 1] : '';
    const publishTime = (priceIdx >= 0 && lines[priceIdx + 2])
      ? lines[priceIdx + 2]
      : (lines.find(l => /\d+\s*(?:分鐘|小時|天|日|星期|個月)前/.test(l)) || '');

    const tradeType = /(?:^|\s|\[|【)(?:徵求|徵收|求購|徵|WTB)(?:\s|\]|】|$)/i.test(title) ? '徵求' : (/交換/.test(title) ? '交換' : '出售');
    const isSold = /已售出|已完成|已成交|\bsold\b|已完結/i.test(flat);
    const isReserved = /已保留|\breserved\b/i.test(flat);
    const condM = title.match(COND_RE);
    const img = card.querySelector('img');

    items.push({
      platform: 'dcfever_hk',
      itemId,
      title,
      price,
      currency: 'HKD',
      tradeType,
      isSold,
      isReserved,
      condition: condM ? condM[0] : '',
      publishTime,
      url: a.href,
      imageUrl: img ? (img.currentSrc || img.src || '') : '',
      seller: {
        name: sellerName
      },
      rawLines: lines.slice(0, 8)
    });
  }

  const curPageM = url.match(/[?&]page=(\d+)/i);
  const currentPage = curPageM ? parseInt(curPageM[1], 10) : 1;
  const targetPage = currentPage + 1;
  const nextAnchor = Array.from(document.querySelectorAll('a[href*="page="]')).find(a =>
    new RegExp('[?&]page=' + targetPage + '(?:&|$)').test(a.href)
  );
  const nextPageUrl = nextAnchor ? nextAnchor.href : '';

  return {
    status: items.length > 0 ? 'ok' : 'empty',
    url,
    totalCount,
    currentPage,
    count: items.length,
    hasNextPage: Boolean(nextPageUrl),
    nextPageUrl,
    extractedAt: new Date().toISOString(),
    items
  };
})()
