/**
 * Carousell 香港 (carousell.com.hk) 商品详情页浏览器端 DOM 提取器（V2.1 实测定稿版）
 *
 * 已收口 V2 实测中发现的 3 个站点版式细节：
 * 1. specs['分类'] 遇到 “分类 → 在/in → 实际类目” 时自动取下一行真实类目，并回填 category；
 * 2. publishTime 自动剥离尾部 “由 / by”；
 * 3. meetupInfo 遇到 “浏览卖家页面 / View seller” 立即截断，保持干净。
 */
(() => {
  const url = location.href;
  const itemId = (url.match(/-(\d+)(?:\/|\?|$)/) || [])[1] || '';
  const body = document.body?.innerText || '';
  if (/verify you are human|just a moment|cloudflare|access denied/i.test(body)) {
    return { status: 'captcha_required', itemId, url };
  }
  if (/listing is no longer available|item has been sold|已售出|此商品已下架/i.test(body.slice(0, 800))) {
    return { status: 'unavailable', itemId, url };
  }

  const lines = body.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const priceLineIdx = lines.findIndex(l => /^HK\$\s*[\d,]/i.test(l));
  const contentStart = priceLineIdx >= 2 ? priceLineIdx - 2 : 0;
  const contentLines = lines.slice(contentStart);
  const contentText = contentLines.join('\n');

  const pm = (priceLineIdx >= 0 ? lines[priceLineIdx] : contentText).match(/HK\$\s*([\d,]+(?:\.\d{1,2})?)/i);
  const COND_RE = /(?:Brand new|Like new|Lightly used|Well used|Heavily used|几乎全新|幾乎全新|状况良好|狀況良好|轻微使用痕迹|輕微使用痕跡|轻度使用|輕度使用|中度使用|明显使用痕迹|明顯使用痕跡|全新)/i;
  const condM = contentText.slice(0, 1200).match(COND_RE);
  const ratingM = body.match(/(\d\.\d)\s*\((\d+)\)/) || body.match(/(\d\.\d)\s*(?:reviews?|則評價|条评价)/i);
  const sellerRating = ratingM ? ratingM[0].replace(/\s+/g, ' ').trim() : '';
  const profileUrl = document.querySelector('a[href*="/u/"]')?.href || '';

  // 提取结构化 specs（兼容“分类 -> 在 -> 类目名”与“刊登时间 -> 昨天 由”）
  const SPEC_KEYS = ['商品状况', '商品狀況', 'Condition', '品牌', 'Brand', '刊登时间', '刊登時間', 'Posted', '类型', '類型', 'Type', '分类', '分類', 'Category'];
  const specs = {};
  for (let i = 0; i < contentLines.length - 1; i++) {
    const key = contentLines[i];
    if (SPEC_KEYS.includes(key)) {
      let val = contentLines[i + 1];
      if (/^(?:分类|分類|Category)$/i.test(key) && /^(?:在|in)$/i.test(val) && contentLines[i + 2]) {
        val = contentLines[i + 2];
      }
      if (/^(?:刊登时间|刊登時間|Posted)$/i.test(key)) {
        val = val.replace(/\s*(?:由|by)\s*$/i, '').trim();
      }
      if (!specs[key] && val) specs[key] = val;
    }
  }

  const breadcrumb = Array.from(document.querySelectorAll('nav a, [aria-label*="breadcrumb"] a'))
    .map(a => (a.innerText || '').trim())
    .filter(t => t && t.length <= 24)
    .slice(0, 6)
    .join(' › ');
  const category = specs['分类'] || specs['分類'] || specs['Category'] || breadcrumb;

  // 精准提取交易方式 / 港铁站（遇到“浏览卖家页面”立即截断）
  const dealIdx = contentLines.findIndex(l => /^(交易方式|Deal method|交收方式)$/i.test(l));
  let meetupInfo = '';
  if (dealIdx >= 0) {
    const dealSlice = contentLines.slice(dealIdx + 1, dealIdx + 10);
    const stop = dealSlice.findIndex(l => /^(浏览卖家页面|瀏覽賣家頁面|View seller|Similar listings|相關商品|相关商品|Reviews|評價|评价|关于卖家|關於賣家|Meet the seller)$/i.test(l));
    meetupInfo = (stop >= 0 ? dealSlice.slice(0, stop) : dealSlice).join(' · ').replace(/\s+/g, ' ').trim();
  }

  // 提取正文描述
  const descIdx = contentLines.findIndex(l => /^(Description|商品描述|詳情|详情)$/i.test(l));
  let description = '';
  if (descIdx >= 0) {
    const tail = contentLines.slice(descIdx + 1, descIdx + 30);
    const stopIdx = tail.findIndex(l => /^(查看更多|Show more|交易方式|Deal method|交收方式|Similar listings|相關商品|Reviews)$/i.test(l));
    description = (stopIdx >= 0 ? tail.slice(0, stopIdx) : tail).join('\n').slice(0, 900);
  } else {
    const postIdx = contentLines.findIndex(l => /^(刊登时间|刊登時間|Posted)$/i.test(l));
    const start = postIdx >= 0 ? postIdx + 3 : 6;
    const tail = contentLines.slice(start, start + 25);
    const stopIdx = tail.findIndex(l => /^(查看更多|Show more|交易方式|Deal method|交收方式|Similar listings|分类|分類)$/i.test(l));
    description = (stopIdx >= 0 ? tail.slice(0, stopIdx) : tail)
      .filter(l => !/^(已下架广告|广告|分类|分類|在)$/.test(l))
      .join('\n')
      .slice(0, 900);
  }

  return {
    status: 'ok',
    itemId,
    url,
    price: pm ? parseFloat(pm[1].replace(/,/g, '')) : null,
    currency: 'HKD',
    condition: specs['商品状况'] || specs['商品狀況'] || specs['Condition'] || (condM ? condM[0] : ''),
    publishTime: specs['刊登时间'] || specs['刊登時間'] || specs['Posted'] || '',
    category,
    breadcrumb,
    specs,
    meetupInfo,
    description,
    seller: {
      credit: sellerRating,
      profileUrl
    },
    extractedAt: new Date().toISOString()
  };
})()
