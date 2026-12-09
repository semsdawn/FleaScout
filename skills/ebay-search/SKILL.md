---
name: ebay-search
description: eBay (ebay.com) 海外二手商品高效标准化检索与分析 Skill（V2 实测定稿版）。配合 /ego-browser 在 2 次调用（约 11.5 秒）内完成单页 60+ 条二手一口价抓取、到手总价（裸价+运费）排序、同卖家重复铺货去重、以及 Top N 详情 Item specifics / 优惠码 / 退货政策核验。支持通过 EB_SOLD_ONLY=1 查询历史真实成交价。
version: 1.0.0
tags:
  - ebay
  - overseas
  - secondhand
  - ego-browser
---

# eBay Search（eBay 海外二手找货 Skill · V2 定稿版）

本 Skill 将 eBay（`https://www.ebay.com`）固化为 **“2 次 `ego-browser` 调用 + URL 级精准过滤”** 流水线（V1 实测：单页 67 条 + Top 3 详情仅 **11.56 秒**，零验证码、零报错）。

## 核心执行纪律
1. **URL 级精准锁定二手与一口价**：
   - 在售一口价二手：`https://www.ebay.com/sch/i.html?_nkw=<关键词>&LH_ItemCondition=3000&LH_BIN=1&_pgn=1`
   - 查历史真实成交价（行情锚点）：设置 `$env:EB_SOLD_ONLY="1"`（自动切换 `&LH_Sold=1&LH_Complete=1`）。
2. **严格 2 次 `ego-browser nodejs` 调用**（Windows 推荐 `ego-browser nodejs -e "await import('file:///...')"`），原样注入 `scripts/dom-extract-list.js` 与 `scripts/dom-extract-detail.js`（注入前 `.trim().replace(/;+\s*$/, '')`）。
3. **同卖家重复铺货去重**：部分大卖家会用多个 `itemId` 挂相同标题和价格，初筛时需按 `(sellerFeedback/sellerName + normalizedTitle + totalPrice)` 去重，避免一家店占满 Top 3。
4. **必须核算运费口径与优惠码**：
   - 排序与预算判断一律使用 `totalPrice = price + shippingFee`；
   - **运费口径提醒**：页面默认的 `Free delivery` 通常对应账号默认收货地（如美国境内），对香港/内地买家必须在报告中提醒核实 `Shipping to: Hong Kong` 国际运费或走美转集运；
   - 详情页若提取到 `promoInfo`（如优惠码与 `Estimated total`）及 `hasBestOffer`，必须在推荐点评中明确标出。

---

## 标准化执行命令（PowerShell 示例）

### 第 1 步：列表批量抓取（第 1 次 `ego-browser nodejs` 调用）
```powershell
$env:EB_KEYWORD="DDR4 16GB laptop RAM SODIMM"
$env:EB_RAW_OUTPUT="<OUT_DIR>\ebay-raw-list.json"
ego-browser nodejs -e "await import('file:///<SKILL_DIR_SLASH>/scripts/ego-search-template.js')"
```

### 第 2 步：初筛、去重与到手总价排序
- 剔除 `isPriceRange === true`（多选项区间价引流）与 `isSponsored === true`（含 `derosnopS` 倒序广告）；
- 按 `seller + title + totalPrice` 合并同卖家重复铺货；
- 按 `totalPrice` 过滤预算并计算 P25 / 中位价 / P75（附 HK$ 与人民币折算参考）。

### 第 3 步：Top N 详情补全（第 2 次 `ego-browser nodejs` 调用）
```powershell
$env:EB_CANDIDATES_JSON="<OUT_DIR>\ebay-stage1.json"
$env:EB_TOP_N="3"
$env:EB_DETAILS_OUTPUT="<OUT_DIR>\ebay-details.json"
ego-browser nodejs -e "await import('file:///<SKILL_DIR_SLASH>/scripts/ego-detail-template.js')"
```

---

## 输出与点评要求
结合 [ebay-rules.md](references/ebay-rules.md) 输出：
1. **行情概览**：裸价 vs 含运费到手总价（USD + HK$ / 人民币参考）；
2. **Top 候选对比表**：裸价、运费、到手总价、发货地、卖家好评率、退货政策（重点标出“Seller pays return shipping” vs “No returns”）、`specs` 核验与优惠码；
3. **首选推荐 + 下单前必查事项**（重点提醒国际运费口径、Best Offer 议价空间与退货条款）。
