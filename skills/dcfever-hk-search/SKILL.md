---
name: dcfever-hk-search
description: DCFever 香港二手市集 (dcfever.com/trading) 高效标准化检索与分析 Skill（V2.1 实测定稿版）。配合 /ego-browser 在 2 次调用（净作业约 12.5 秒）内完成列表多页抓取、纯净标题与翻页提取、Top N 详情补全（行/水货、有单有盒、快门数、已保留检测、卖家正评数）。适合香港相机、镜头、手机、电脑等数码二手检索，可由 secondhand-search 总控 Skill 调度或直接触发。
version: 1.0.0
tags:
  - dcfever
  - hongkong
  - camera
  - secondhand
  - ego-browser
---

# DCFever HK Search（DCFever 香港二手市集 Skill · V2.1 定稿版）

本 Skill 将 DCFever 二手市集（`https://www.dcfever.com/trading/`）固化为 **“2 次 `ego-browser` 调用 + 双条件零空转轮询”** 流水线（V2 实测：2 页 64 条 + Top 3 详情净作业 **12.57 秒**，`title` 100% 纯净，零 Cloudflare、游客态直出）。

## 核心执行纪律
1. **搜索 URL 必带隐藏表单参数**：
   - `https://www.dcfever.com/trading/search.php?keyword=<encodeURIComponent(关键词)>&form_action=search_action&search_btn=%E6%90%9C%E5%B0%8B`
   - 缺少 `form_action=search_action` 会直接渲染 0 结果；第 2 页由提取器返回 `nextPageUrl`（含 `&page=2`）直接 `goto`。
2. **双条件轮询防空转**：等待 `a[href*="view.php"] >= 5` **或** 正文含 `沒有符合.*的商品` 立刻返回（实测 1–2ms 命中，彻底杜绝空结果页 12s 死等）。
3. **严格 2 次 `ego-browser nodejs` 调用**（Windows 推荐 `ego-browser nodejs -e "await import('file:///...')"`）：
   - **第 1 次**：`taskSpace('dcfever-hk-search')` → 抓 2 页列表（页间 1.2~1.8s 抖动）→ 过滤排序落盘；
   - **第 2 次**：复用同一空间 → 抓 Top N 详情（页间 1.5~2.2s 抖动）→ 合并终审 → `task.finish({ keep: [] })` 关闭空间。
4. **禁止重写选择器**：原样注入 `scripts/dom-extract-list.js` 与 `scripts/dom-extract-detail.js`（注入 `page.evaluate` 前执行 `.trim().replace(/;+\s*$/, '')`）。
5. **已保留 & 配件误召回熔断**：
   - 详情页检出 `isReserved: true`（已保留）或 `isSold: true`（已售出）必须降级警告，**不得列为首选**；
   - 搜机身时注意排除标题形如 `Sony FE 50mm F1.2 GM: Sony A7C...`（冒号/逗号后才出现目标机身型号）的纯镜头/配件误召回。

---

## 标准化执行命令（PowerShell 示例）

### 第 1 步：列表批量抓取（第 1 次 `ego-browser nodejs` 调用）
```powershell
$env:DF_KEYWORD="Sony A7C"
$env:DF_MAX_PAGES="2"
$env:DF_RAW_OUTPUT="<OUT_DIR>\dcfever-raw-list.json"
ego-browser nodejs -e "await import('file:///<SKILL_DIR_SLASH>/scripts/ego-search-template.js')"
```

### 第 2 步：初筛过滤与分档统计
在本地对 `dcfever-raw-list.json` 执行过滤：
- 仅保留 `tradeType === '出售'` 且 `isSold === false` 且 `isReserved === false`；
- 按需区分同系列不同代次（如 A7C 一代 vs A7C II / A7CR）分档计算 HK$ 行情分位（附人民币参考 `× 0.92`）。

### 第 3 步：Top N 详情补全（第 2 次 `ego-browser nodejs` 调用）
```powershell
$env:DF_CANDIDATES_JSON="<OUT_DIR>\dcfever-stage1.json"
$env:DF_TOP_N="3"
$env:DF_DETAILS_OUTPUT="<OUT_DIR>\dcfever-details.json"
ego-browser nodejs -e "await import('file:///<SKILL_DIR_SLASH>/scripts/ego-detail-template.js')"
```

---

## 输出与点评要求
结合 [dcfever-rules.md](references/dcfever-rules.md) 输出：
1. **行情概览**：分代次/型号给出 HK$ 价格带 + 人民币参考；
2. **Top 候选对比表**：标价、行/水货、有单/有盒/保修、快门数、卖家正评与注册年限、交收地、风险提示、直达链接；
3. **首选推荐 + 港铁/到店面交验机必问 2 个问题**（含 EXIF 快门数、CMOS 坏点/霉点、原厂电池验机要点）。
