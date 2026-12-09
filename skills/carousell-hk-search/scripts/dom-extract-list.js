/**
 * Carousell 香港 (carousell.com.hk) 搜索列表页浏览器端 DOM 提取器（V2 实测定稿版）
 *
 * V2 实测指标（46条样本）：title/sellerName 100% 归位、price 100%、condition 简繁英三语精准识别、单次提取 ~15ms。
 * 供 ego-browser page.evaluate 注入（调用前 .trim().replace(/;+\s*$/, '')）。
 */
(() => {
  const url = location.href;
  const body = document.body?.innerText || '';
  if (/verify you are human|just a moment|cloudflare|access denied|安全驗證|人機驗證/i.test(body)) {
    return { status: 'captcha_required', message: '检测到安全验证，请在 ego lite 中手动处理后重试。', url, items: [] };
  }

  const linkSel = 'a[href*="/p/"]';
  const links = Array.from(document.querySelectorAll(linkSel));
  if (links.length === 0) {
    return { status: 'empty', url, title: document.title, bodyPreview: body.slice(0, 350), items: [] };
  }

  const getId = (href) => {
    const m = String(href || '').match(/-(\d+)(?:\/|\?|$)/);
    return m ? m[1] : null;
  };

  // 长词优先 + 简繁英三语覆盖（防止“几乎全新”被截断成“全新”）
  const COND_RE = /(?:Brand new|Like new|Lightly used|Well used|Heavily used|几乎全新|幾乎全新|状况良好|狀況良好|轻微使用痕迹|輕微使用痕跡|轻度使用|輕度使用|中度使用|明显使用痕迹|明顯使用痕跡|全新)/i;
  const TIME_RE = /(\d+\s*(?:mins?|minutes?|hours?|hrs?|days?|weeks?|months?|years?)\s*ago|\d+\s*(?:分鐘|分钟|小時|小时|天|日|週|周|星期|個月|个月|年)\s*前|Yesterday|昨天|超过\s*\d+\s*年|超過\s*\d+\s*年)/i;

  const seen = new Set();
  const items = [];
  for (const a of links) {
    const itemId = getId(a.href);
    if (!itemId || seen.has(itemId)) continue;
    seen.add(itemId);

    let card = a;
    let cur = a.parentElement;
    for (let d = 0; d < 6 && cur && cur !== document.body; d++) {
      const ids = new Set(Array.from(cur.querySelectorAll(linkSel)).map(x => getId(x.href)).filter(Boolean));
      if (ids.size > 1) break;
      card = cur;
      cur = cur.parentElement;
    }

    const lines = (card.innerText || '').split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const flat = lines.join(' ');

    // 以 HK$ 价格行为锚点：[0]=卖家, [1]=时间, [priceIdx-1]=标题, [priceIdx]=HK$, [priceIdx+1]=成色, [priceIdx+2]=点赞
    const priceIdx = lines.findIndex(l => /^HK\$\s*[\d,]/i.test(l));
    let price = null;
    if (priceIdx >= 0) {
      const pm = lines[priceIdx].match(/HK\$\s*([\d,]+(?:\.\d{1,2})?)/i);
      if (pm) price = parseFloat(pm[1].replace(/,/g, ''));
    } else {
      const pm = flat.match(/HK\$\s*([\d,]+(?:\.\d{1,2})?)/i);
      if (pm) price = parseFloat(pm[1].replace(/,/g, ''));
    }

    const title = (priceIdx >= 1 && !TIME_RE.test(lines[priceIdx - 1]))
      ? lines[priceIdx - 1]
      : (lines.find((l, idx) => idx > 0 && l.length >= 6 && !/^HK\$/i.test(l) && !TIME_RE.test(l) && !COND_RE.test(l)) || '');

    const sellerName = (lines[0] && lines[0] !== title && !/^HK\$/i.test(lines[0]) && !TIME_RE.test(lines[0]))
      ? lines[0]
      : '';

    const timeLine = lines.find(l => TIME_RE.test(l)) || '';
    const condM = (priceIdx >= 0 && lines[priceIdx + 1] && COND_RE.test(lines[priceIdx + 1]))
      ? lines[priceIdx + 1].match(COND_RE)
      : flat.match(COND_RE);
    const likes = (priceIdx >= 0 && lines[priceIdx + 2] && /^\d+$/.test(lines[priceIdx + 2]))
      ? parseInt(lines[priceIdx + 2], 10)
      : null;

    const img = card.querySelector('img');
    const imageUrl = img ? (img.currentSrc || img.src || '') : '';

    items.push({
      platform: 'carousell_hk',
      itemId,
      title,
      price,
      currency: 'HKD',
      condition: condM ? condM[0] : '',
      publishTime: timeLine,
      wantCount: likes,
      url: a.href.split('?')[0],
      imageUrl,
      isSoldOrReserved: /\b(Sold|Reserved)\b|已售出|已預留|已预留/i.test(flat),
      isPromoted: /\b(Spotlight|Bump|Ad)\b|推廣|推广/i.test(flat),
      seller: {
        name: sellerName
      },
      rawLines: lines.slice(0, 8)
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
