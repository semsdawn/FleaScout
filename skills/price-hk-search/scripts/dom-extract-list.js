/**
 * Price.com.hk 香港格價網二手買賣区 (price.com.hk/search.php?g=T) 列表页 DOM 提取器（V2.1 定稿版）
 *
 * V2 实测：列表 2 页 32 条零重复、title/price/publishTime 100% 命中、单页提取 ~45ms。
 * 供 ego-browser page.evaluate 注入（调用前 .trim().replace(/;+\s*$/, '')）。
 */
(() => {
  const url = location.href;
  const body = document.body?.innerText || '';
  if (/verify you are human|just a moment|cloudflare|access denied|人機驗證/i.test(body)) {
    return { status: 'captcha_required', message: '检测到安全验证，请在 ego lite 中手动处理后重试。', url, items: [] };
  }
  if (/沒有找到|沒有相關|二手\s*\(\s*0\s*\)/.test(body.slice(0, 1200))) {
    return { status: 'empty', url, totalCount: 0, count: 0, hasNextPage: false, nextPageUrl: '', items: [] };
  }

  const totalM = body.match(/二手\s*\(\s*(\d+)\s*\)/);
  const totalCount = totalM ? parseInt(totalM[1], 10) : null;

  const linkSel = 'a[href*="trade_item.php?i="]';
  const links = Array.from(document.querySelectorAll(linkSel));
  if (links.length === 0) {
    return { status: 'empty', url, totalCount, count: 0, hasNextPage: false, nextPageUrl: '', items: [] };
  }

  const getId = (href) => {
    const m = String(href || '').match(/[?&]i=(\d+)/i);
    return m ? m[1] : null;
  };
  const COND_RE = /(?:100%\s*全新|全新|\d{2}%\s*(?:新|NEW)|幾乎全新|几乎全新|9成新|95新|99新)/i;

  const seen = new Set();
  const items = [];
  for (const a of links) {
    const itemId = getId(a.href);
    if (!itemId || seen.has(itemId)) continue;
    seen.add(itemId);

    const lines = (a.innerText || '').split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const flat = lines.join(' ');

    // 兼容 “HK$” 独立行 + 下一行数字，以及同行 “HK$5,100”
    let price = null;
    for (let i = 0; i < lines.length; i++) {
      const mInline = lines[i].match(/^HK\$\s*([\d,]+)$/i);
      if (mInline) { price = parseFloat(mInline[1].replace(/,/g, '')); break; }
      if (/^HK\$$/i.test(lines[i]) && lines[i + 1] && /^[\d,]+$/.test(lines[i + 1])) {
        price = parseFloat(lines[i + 1].replace(/,/g, ''));
        break;
      }
    }
    if (price === null) {
      const pm = flat.match(/HK\$\s*([\d,]+)/i);
      if (pm) price = parseFloat(pm[1].replace(/,/g, ''));
    }

    const title = lines.find(l => l.length >= 2 && !/^HK\$/i.test(l) && !/^[\d,]+$/.test(l) && !/^最後更新/.test(l)) || lines[0] || '';
    const dateM = flat.match(/(\d{4}-\d{2}-\d{2})/);
    const originType = /香港行貨|行貨/.test(title) ? '行貨' : (/水貨/.test(title) ? '水貨' : '');
    const condM = title.match(COND_RE);
    const img = a.querySelector('img');

    items.push({
      platform: 'price_hk',
      itemId,
      title,
      price,
      currency: 'HKD',
      originType,
      condition: condM ? condM[0] : '',
      publishTime: dateM ? dateM[1] : '',
      isSold: /已售出|已成交|SOLD|已保留|Reserved/i.test(flat),
      url: a.href.split('#')[0],
      imageUrl: img ? (img.currentSrc || img.src || '') : '',
      rawLines: lines.slice(0, 8)
    });
  }

  const curPageM = url.match(/[?&]page=(\d+)/i);
  const currentPage = curPageM ? parseInt(curPageM[1], 10) : 1;
  const pageSize = items.length || 16;
  const hasNextBtn = Array.from(document.querySelectorAll('button, a')).some(el =>
    /^(下一頁|下頁)$/.test((el.innerText || '').trim()) && !el.disabled
  );
  const hasNextPage = hasNextBtn || (totalCount !== null && currentPage * pageSize < totalCount);
  let nextPageUrl = '';
  if (hasNextPage) {
    const u = new URL(url);
    u.searchParams.set('page', String(currentPage + 1));
    nextPageUrl = u.toString();
  }

  return {
    status: items.length > 0 ? 'ok' : 'empty',
    url,
    totalCount,
    currentPage,
    count: items.length,
    hasNextPage,
    nextPageUrl,
    extractedAt: new Date().toISOString(),
    items
  };
})()
