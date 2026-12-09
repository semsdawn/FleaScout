/**
 * Price.com.hk 香港格價網二手買賣区 (trade_item.php?i=) 详情页 DOM 提取器（V2.1 定稿版）
 *
 * V2.1 已收口：
 * - 补齐页脚停用词（二手買賣區守則|常見問題|交易安全貼士|格價分類|追蹤我們|服務條款），正文 100% 干净；
 * - 支持 “键名:” 独占一行 + 下一行值的 specs 提取；
 * - condition 仅取 specs['狀況']，杜绝正文“全新線”误判；battery 支持“電池最大容量”。
 */
(() => {
  const url = location.href;
  const itemId = (url.match(/[?&]i=(\d+)/i) || [])[1] || '';
  const body = document.body?.innerText || '';
  if (/verify you are human|just a moment|cloudflare|access denied|人機驗證/i.test(body)) {
    return { status: 'captcha_required', itemId, url };
  }
  if (/找不到|已刪除|此項目不存在/.test(body.slice(0, 800))) {
    return { status: 'unavailable', itemId, url };
  }

  const lines = body.split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);

  const SPEC_KEYS = ['項目名稱', '售價', '狀況', '保養期至', '最後更新', '刊登狀態', '賣家', '交收地點', '交收方式'];
  const specs = {};
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const cleanKey = l.replace(/[：:]$/, '').trim();
    if (SPEC_KEYS.includes(cleanKey) && lines[i + 1]) {
      let val = lines[i + 1];
      if (cleanKey === '項目名稱') val = val.replace(/檢舉$/, '').trim();
      if (!specs[cleanKey]) specs[cleanKey] = val;
    } else {
      const kv = l.match(/^([^\s：:]{2,8})\s*[：:]\s*(.+)$/);
      if (kv && SPEC_KEYS.includes(kv[1]) && !specs[kv[1]]) {
        specs[kv[1]] = kv[2].trim();
      }
    }
  }

  const priceSource = specs['售價'] || lines.find(l => /HK\$\s*[\d,]/i.test(l)) || '';
  const pm = priceSource.match(/HK\$\s*([\d,]+)/i);
  const price = pm ? parseFloat(pm[1].replace(/,/g, '')) : null;
  const condition = specs['狀況'] || '';

  const sellerRaw = specs['賣家'] || '';
  const sm = sellerRaw.match(/^(.+?)\s*\((\d+)\)$/);
  const sellerName = sm ? sm[1].trim() : sellerRaw;
  const sellerRatingCount = sm ? parseInt(sm[2], 10) : null;

  const descIdx = lines.findIndex(l => /^詳細內容$/.test(l));
  let description = '';
  if (descIdx >= 0) {
    const tail = lines.slice(descIdx + 1, descIdx + 40);
    const stopIdx = tail.findIndex(l =>
      /^(?:聯絡賣家|收藏項目|賣家其他項目|相關項目|檢舉此項目|留言|問答|小提示|二手買賣區守則|常見問題|交易安全貼士|格價分類|追蹤我們|服務條款|Price\.com\.hk)/.test(l)
    );
    description = (stopIdx >= 0 ? tail.slice(0, stopIdx) : tail).join('\n').slice(0, 1000);
  }

  const titleText = specs['項目名稱'] || document.title || '';
  const fullText = titleText + '\n' + description;
  const originType = /香港行貨|行貨/.test(fullText) ? '行貨' : (/水貨/.test(fullText) ? '水貨' : '');
  const batteryM = fullText.match(/電池(?:最大容量|健康度|效率)?\s*[:：]?\s*\d{2,3}%|battery\s*[:：]?\s*\d{2,3}%/i);
  const statusText = specs['刊登狀態'] || '';
  const isSold = /已售出|已成交|SOLD/i.test(statusText);
  const isReserved = /已保留|Reserved/i.test(statusText + '\n' + titleText);

  return {
    status: 'ok',
    itemId,
    url,
    title: titleText,
    price,
    currency: 'HKD',
    condition,
    warranty: specs['保養期至'] || '',
    publishTime: specs['最後更新'] || '',
    listingStatus: statusText,
    isSold,
    isReserved,
    originType,
    battery: batteryM ? batteryM[0] : '',
    seller: {
      name: sellerName,
      ratingCount: sellerRatingCount
    },
    specs,
    description,
    extractedAt: new Date().toISOString()
  };
})()
