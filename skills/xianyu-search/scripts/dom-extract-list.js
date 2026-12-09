/**
 * 闲鱼 (goofish.com) 搜索列表页浏览器端 DOM 提取器（V3 实测定稿版）
 *
 * V3 实测指标（60条样本）：location 100%、credit 81.7%、翻页检测 100%、单页提取 ~5ms。
 * 注意：供 ego-browser page.evaluate 注入时，末尾不含分号（或调用方 .trim().replace(/;+\s*$/, '')）。
 */
(() => {
  const url = location.href;
  const bodyText = document.body?.innerText || '';

  // 1. 风控 / 验证码检测
  if (
    /punish|sec\.taobao|baxia/i.test(url) ||
    Boolean(document.querySelector('iframe[src*="punish"], iframe[src*="baxia"], #baxia-dialog-content, .nc_wrapper, .sufei-dialog')) ||
    /请按住滑块|拖动下方滑块|安全验证|访问受限|人机验证|您的访问过于频繁/.test(bodyText)
  ) {
    return { status: 'captcha_required', message: '检测到闲鱼安全验证/滑块，请在 ego lite 中手动处理后重试。', url, items: [] };
  }

  // 2. 商品链接锚点定位
  const linkSel = 'a[href*="/item?id="], a[href*="item.htm?id="], a[href*="goofish.com/item"]';
  const links = Array.from(document.querySelectorAll(linkSel));
  if (links.length === 0) {
    if (/login\.taobao|passport/i.test(url) || /扫码登录|密码登录|短信登录|请先登录/.test(bodyText)) {
      return { status: 'login_required', message: '检测到闲鱼需要登录，请在 ego lite 中登录后重试。', url, items: [] };
    }
    return { status: 'empty', message: '未提取到商品卡片', url, bodyPreview: bodyText.slice(0, 300), items: [] };
  }

  const LOC_RE = /^(北京|上海|天津|重庆|广东|江苏|浙江|四川|湖北|湖南|河南|河北|山东|山西|福建|安徽|辽宁|吉林|黑龙江|陕西|云南|贵州|广西|江西|海南|甘肃|青海|宁夏|新疆|西藏|内蒙古|香港|澳门|台湾|深圳|广州|杭州|成都|武汉|南京|苏州|西安|长沙|郑州|东莞|佛山|青岛|宁波|无锡|厦门|合肥|福州|昆明|大连|沈阳|哈尔滨|济南|石家庄)(?:[\s·-].{0,12})?$/;
  const CREDIT_RE = /(?:卖家)?信用(?:极好|优秀|良好|中等)|百分百好评|好评率\d+(?:\.\d+)?%/;
  const OTHER_TAGS = ['验货宝', '鱼小铺', '全新', '极速发货', '同城', '自提', '个人闲置', '闲鱼严选', '品牌直卖'];

  const getId = (href) => (String(href || '').match(/[?&]id=(\d+)/) || [])[1] || null;
  const parseChineseCount = (str) => {
    if (!str) return null;
    const m = String(str).replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(万)?/);
    if (!m) return null;
    const num = parseFloat(m[1]);
    return m[2] ? Math.round(num * 10000) : Math.round(num);
  };
  const pickMainImage = (card) => {
    const imgs = Array.from(card.querySelectorAll('img'));
    let bestSrc = '';
    let bestArea = 0;
    for (const img of imgs) {
      const src = img.currentSrc || img.src || img.getAttribute('data-src') || '';
      if (!src || src.startsWith('data:image')) continue;
      const rect = img.getBoundingClientRect();
      if (rect.width > 0 && rect.width < 60 && rect.height < 60) continue;
      const area = (rect.width || img.naturalWidth || 0) * (rect.height || img.naturalHeight || 0);
      if (area >= bestArea) {
        bestArea = area;
        bestSrc = src;
      }
    }
    return bestSrc || (imgs[0]?.currentSrc || imgs[0]?.src || '');
  };

  const seen = new Set();
  const items = [];

  for (const a of links) {
    const itemId = getId(a.href);
    if (!itemId || seen.has(itemId)) continue;
    seen.add(itemId);

    // 向上取“仅包含当前 1 个 itemId 的最大卡片容器”，确保包进底部地区与信用栏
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

    // 安全价格提取（按行匹配，防止与“1人想要”粘连）
    let price = null;
    for (let i = 0; i < lines.length; i++) {
      const mInline = lines[i].match(/^[¥￥]\s*(\d+(?:\.\d{1,2})?)$/);
      if (mInline) { price = parseFloat(mInline[1]); break; }
      if (/^[¥￥]$/.test(lines[i]) && lines[i + 1] && /^\d+(?:\.\d{1,2})?$/.test(lines[i + 1])) {
        const dec = (lines[i + 2] && /^\.\d{1,2}$/.test(lines[i + 2])) ? lines[i + 2] : '';
        price = parseFloat(lines[i + 1] + dec);
        break;
      }
    }
    if (price === null) {
      const pm = flat.match(/[¥￥]\s*(\d+(?:\.\d{1,2})?)(?!\s*人想要)/);
      if (pm) price = parseFloat(pm[1]);
    }

    const wm = flat.match(/(\d+(?:\.\d+)?\s*万?)\s*人想要/);
    const wantText = wm ? wm[0] : '';
    const wantCount = wm ? parseChineseCount(wm[1]) : null;
    const publishTime = lines.find(l => /(\d+\s*(?:分钟|小时|天|月)前发布|刚刚发布|今天\s*\d{2}:\d{2})/.test(l)) || '';
    const location = lines.find(l => l.length <= 16 && LOC_RE.test(l)) || '';
    const creditMatch = flat.match(CREDIT_RE);
    const credit = creditMatch ? creditMatch[0].replace(/^卖家/, '') : '';

    // 准确包邮判断：排除“不包邮”与“描述不符包邮退”
    const freeShipping = /不包邮/.test(flat) ? false : (/(?<!不)包邮(?!退)|免运费/.test(flat) ? true : null);
    const tags = OTHER_TAGS.filter(t => flat.includes(t));
    if (freeShipping === true) tags.unshift('包邮');
    if (credit) tags.push(credit);

    const titleEl = card.querySelector('[class*="row1-wrap-title"], [class*="title"], h3, h4');
    const title = (
      titleEl?.innerText ||
      lines.find(l => l.length >= 6 && !/^[¥￥]/.test(l) && !/人想要/.test(l) && !LOC_RE.test(l)) ||
      lines[0] || ''
    ).replace(/\s+/g, ' ').trim();

    items.push({
      platform: 'xianyu',
      itemId,
      title,
      price,
      currency: 'CNY',
      freeShipping,
      wantCount,
      wantText,
      publishTime,
      location,
      url: `https://www.goofish.com/item?id=${itemId}`,
      imageUrl: pickMainImage(card),
      tags,
      seller: {
        name: '',
        credit
      },
      rawLines: lines.slice(0, 10)
    });
  }

  // 3. 分页检测（兼容纯图标箭头按钮 + 页码高亮）
  const activePageEl = document.querySelector('[class*="search-pagination-page-box-active"]');
  const currentPage = activePageEl ? parseInt((activePageEl.innerText || '').trim(), 10) || 1 : 1;
  const arrows = Array.from(document.querySelectorAll('button[class*="search-pagination-arrow-container"]'));
  const nextBtn = (arrows.length >= 2 ? arrows[1] : null) ||
    Array.from(document.querySelectorAll('button, a')).find(el => /^(下一页|下页)$/.test((el.innerText || el.getAttribute('title') || '').trim()));
  const hasNextPage = Boolean(
    nextBtn &&
    !nextBtn.disabled &&
    nextBtn.getAttribute('aria-disabled') !== 'true' &&
    !/disabled/i.test(nextBtn.className || '')
  );

  return {
    status: items.length > 0 ? 'ok' : 'empty',
    url,
    currentPage,
    count: items.length,
    hasNextPage,
    extractedAt: new Date().toISOString(),
    items
  };
})()
