---
name: price-hk-search
description: Price.com.hk 香港格價網二手買賣区 (price.com.hk/search.php?g=T) 高效标准化检索与分析 Skill（V2.1 实测定稿版）。配合 /ego-browser 在 2 次调用（约 17 秒）内完成二手区 2 页抓取、分行价格与结构化 specs（狀況/保養期至/電池最大容量/賣家評分）提取。可由 secondhand-search 总控 Skill 调度，也可在指定 Price.com.hk 时直接触发。
version: 1.0.0
tags:
  - price-hk
  - hongkong
  - secondhand
  - ego-browser
---

# Price.com.hk Search（香港格價網二手買賣 Skill · V2.1 定稿版）

本 Skill 将 Price.com.hk 二手買賣区（`search.php?g=T`）固化为 **“2 次 `ego-browser` 调用 + 自动构造分页 URL”** 流水线（V2 实测：列表 2 页 32 条仅 **3.83 秒**，加上 Top 3 详情总计 **17.17 秒**，7 项结构化字段 100% 准确）。

## 核心执行纪律
1. **直连真实二手搜索入口（禁止走废弃空壳 `secondhand.php`）**：
   - 第 1 页：`https://www.price.com.hk/search.php?g=T&q=<encodeURIComponent(关键词)>&header_type=T`
   - 第 2 页：基于 `totalCount` 直接构造 `&page=2`（站内分页按钮无 `href`）。
2. **锁定二手详情链接锚点**：只抓 `a[href*="trade_item.php?i="]`（`i=` 参数），严禁混入一手目录页 `product.php`。
3. **详情就绪轮询条件**：等待正文出现 `售價:` 或 `詳細內容`（禁止用 `body.length > 800`，避免空转）。
4. **严格 2 次 `ego-browser nodejs` 调用**（Windows 推荐 `ego-browser nodejs -e "await import('file:///...')"`），原样注入 `scripts/dom-extract-list.js` 与 `scripts/dom-extract-detail.js`（注入前 `.trim().replace(/;+\s*$/, '')`）。
5. **配件过滤词表（中英双语）**：排查手机/数码整机时，排除词需同时覆盖 `保護殼 / 保護貼 / 保護套 / 原裝套 / 玻璃貼 / case / Casetify / 轉換器 / 充電器 / 線`。

---

## 标准化执行命令（PowerShell 示例）

### 第 1 步：列表批量抓取（第 1 次 `ego-browser nodejs` 调用）
```powershell
$env:PR_KEYWORD="iPhone 15"
$env:PR_MAX_PAGES="2"
$env:PR_RAW_OUTPUT="<OUT_DIR>\price-raw-list.json"
ego-browser nodejs -e "await import('file:///<SKILL_DIR_SLASH>/scripts/ego-search-template.js')"
```

### 第 2 步：初筛与过滤
对 `price-raw-list.json` 执行过滤：
- 剔除 `isSold === true`、纯配件与求购回收贴；
- 标记明显异常低价（低于同配置中位价 40% 且无描述/0 评价）；
- 分型号/容量计算 HK$ 行情分位（附人民币参考 `× 0.92`）。

### 第 3 步：Top N 详情补全（第 2 次 `ego-browser nodejs` 调用）
```powershell
$env:PR_CANDIDATES_JSON="<OUT_DIR>\price-stage1.json"
$env:PR_TOP_N="3"
$env:PR_DETAILS_OUTPUT="<OUT_DIR>\price-details.json"
ego-browser nodejs -e "await import('file:///<SKILL_DIR_SLASH>/scripts/ego-detail-template.js')"
```

---

## 输出与点评要求
结合 [price-rules.md](references/price-rules.md) 输出：
1. **行情概览**：分型号/容量给出 HK$ 价格带 + 人民币参考；
2. **Top 候选对比表**：价格、成色（`specs['狀況']`）、行/水货、电池健康度、保养期（需核对是否已过期）、卖家评价数、直达链接；
3. **首选推荐 + 港铁面交验机必问 2 个问题**。
