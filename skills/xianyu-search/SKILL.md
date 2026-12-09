---
name: xianyu-search
description: 闲鱼 (goofish.com) 二手商品高效标准化检索与分析 Skill（V3 实测定稿版）。配合 /ego-browser 在 2 次工具调用（约 10 秒）内完成列表批量抓取、反引流/商贩过滤、Top N 详情与结构化规格核验以及 Markdown/JSON/CSV 三格式导出。通常由 secondhand-search 总控 Skill 调度，也可在明确指定闲鱼时直接触发。
version: 1.3.0
tags:
  - xianyu
  - goofish
  - secondhand
  - ego-browser
---

# Xianyu Search（闲鱼标准化找货 Skill · V3 定稿版）

本 Skill 将闲鱼网页版（`https://www.goofish.com`）的找货流程固化为 **“2 次浏览器调用 + 本地零依赖清洗引擎”** 流水线（V3 实测：2 页 60 条 + Top 3 详情端到端约 **10.1 秒**，`location` 100% 命中、`specs` 100% 干净）。

## 前置依赖
- **浏览器执行层**：依赖已安装的 `/ego-browser` Skill（连接 `ego lite` 浏览器，复用已登录的闲鱼 Cookie）。
- **本地运行环境**：Node.js ≥ 18（零第三方 npm 依赖）。

## 核心纪律（What NOT to Do）
1. **严格控制在 2 次 `ego-browser nodejs` 调用内完成**：
   - 第 1 次：列表抓取（默认 2~3 页）+ 落盘；
   - 第 2 次：Top N 详情补全 + `task.finish({ keep: [] })` 干净关闭空间。
   - Windows PowerShell 下推荐使用 `ego-browser nodejs -e "await import('file:///...')"` 避免 heredoc 兼容问题。
2. **禁止自行重写 DOM 选择器或逐条读整页 `snapshotText()`**：必须原样注入 `scripts/dom-extract-list.js` 与 `scripts/dom-extract-detail.js`（注入 `page.evaluate` 前务必执行 `.trim().replace(/;+\s*$/, '')`）。
3. **禁止固定长 sleep 死等**：使用条件轮询（卡片就绪 / 页码变更 / 详情“聊一聊”出现即提）+ 增量快通道滚动（≥28 卡且分页器可见时仅滚底 1 次等待 150ms）。
4. **否定前缀防误杀 & 规格冲突熔断**：
   - 过滤坏件/故障词前必须先剥离否定前缀（`无维修 / 无拆修 / 无拆无修 / 无暗病 / 无故障 / 不坏 / 无磕碰`）；
   - 详情页 `specs`（如 `内存容量: 8GB`）与用户核心规格（如 `16G`）冲突时必须标红警告，**不得列为首选推荐**。
5. **风控红线**：返回 `captcha_required` 或 `login_required` 时**立即停止**，提示用户在 `ego lite` 中手动处理，绝不尝试绕过。详情页切换保持 1.8~2.6 秒随机抖动。

---

## 标准化 3 步执行流水线

> 假设本 Skill 目录为 `<SKILL_DIR>`，输出目录为 `<OUT_DIR>`（默认 `./outputs`）。

### 第 1 步：列表页批量抓取（第 1 次 `ego-browser nodejs` 调用）
运行 `scripts/ego-search-template.js`（自动使用 `taskSpace('xianyu-search')`、增量快通道滚动、`button[class*="search-pagination-arrow-container"] >> nth=1` 翻页、轮询页码 `+1`）：
```powershell
$env:XY_KEYWORD="DDR4 笔记本 16G 内存条"
$env:XY_MAX_PAGES="2"
$env:XY_RAW_OUTPUT="<OUT_DIR>\xianyu-raw-list.json"
ego-browser nodejs -e "await import('file:///<SKILL_DIR_SLASH>/scripts/ego-search-template.js')"
```

### 第 2 步：本地初筛、反引流与性价比排序（0 LLM Token）
运行本地零依赖引擎 `scripts/process-results.mjs`：
```powershell
node "<SKILL_DIR>\scripts\process-results.mjs" `
  --input "<OUT_DIR>\xianyu-raw-list.json" `
  --keyword "DDR4 笔记本 16G 内存条" `
  --min-price 200 --max-price 400 `
  --include "16G" --exclude "台式机,服务器,ECC,DDR3,DDR5,坏的,报废" `
  --out-dir "<OUT_DIR>" --prefix "stage1-ranked"
```

### 第 3 步：Top N 详情补全 + 最终合并导出（第 2 次 `ego-browser nodejs` 调用）
对 `stage1-ranked.json` 排名前 `TOP_N`（默认 3~6 条）批量提取详情（自动合并结构化 `specs`、区分直接买价与小刀价、完成后自动 `task.finish({ keep: [] })`）：
```powershell
$env:XY_CANDIDATES_JSON="<OUT_DIR>\stage1-ranked.json"
$env:XY_TOP_N="5"
$env:XY_DETAILS_OUTPUT="<OUT_DIR>\xianyu-details.json"
ego-browser nodejs -e "await import('file:///<SKILL_DIR_SLASH>/scripts/ego-detail-template.js')"
```
随后再次调用 `process-results.mjs` 传入 `--details` 生成最终的 `.json` / `.csv`（UTF-8 BOM）/ `.md`：
```powershell
node "<SKILL_DIR>\scripts\process-results.mjs" `
  --input "<OUT_DIR>\xianyu-raw-list.json" `
  --details "<OUT_DIR>\xianyu-details.json" `
  --keyword "DDR4 笔记本 16G 内存条" `
  --min-price 200 --max-price 400 `
  --include "16G" --exclude "台式机,服务器,ECC,DDR3,DDR5,坏的,报废" `
  --top 10 --out-dir "<OUT_DIR>" --prefix "xianyu-final"
```

---

## 最终点评要求
结合 [xianyu-rules.md](references/xianyu-rules.md) 与最终产出的 `*.md` / `*.json`：
1. 给出市场行情概览（样本数、过滤明细、最低价 / P25 / 中位价 / P75）；
2. 给出 Top 候选对比表（明确标注规格核验结果与风险提示，规格冲突项标 ⛔ 且不列首选）；
3. 给出首选推荐理由、备选权衡，以及 **2 条直击要害的拍前必问话术**；
4. 附上导出的 JSON / CSV / Markdown 文件路径。
