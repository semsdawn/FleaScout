---
name: carousell-hk-search
description: Carousell 旋轉拍賣香港 (carousell.com.hk) 二手商品高效标准化检索与分析 Skill（V2 实测定稿版）。配合 /ego-browser 在 2 次调用（约 12 秒）内完成首屏 46+ 条批量抓取、港币行情分析、Top N 详情与港铁面交/卖家评分核验。通常由 secondhand-search 总控 Skill 调度，也可在明确指定香港/Carousell 时直接触发。
version: 1.0.0
tags:
  - carousell
  - hongkong
  - secondhand
  - ego-browser
---

# Carousell HK Search（Carousell 香港标准化找货 Skill · V2 定稿版）

本 Skill 将 Carousell 香港（`https://www.carousell.com.hk`）的找货流程固化为 **“2 次 `ego-browser` 调用 + 零滚动首屏快通道”** 流水线（V2 实测：首屏 46 条 + Top 3 详情端到端 **12.2 秒**，`title/sellerName` 100% 归位，零 Cloudflare 拦截）。

## 核心执行纪律
1. **严格 2 次 `ego-browser nodejs` 调用**（Windows 推荐 `ego-browser nodejs -e "await import('file:///...')"`）：
   - **第 1 次**：`taskSpace('carousell-hk-search')` → `page.goto(searchUrl, { waitUntil: 'domcontentloaded' })` → 条件轮询 ≥12 卡 → 首屏 ≥40 条直接 0 滚动提取 → 本地过滤排序落盘；
   - **第 2 次**：复用同一空间 → 对 Top N 详情页逐条 `goto(..., { waitUntil: 'domcontentloaded' })` + 条件轮询就绪即提（页间随机 1.8~2.5s）→ 合并终审 → `task.finish({ keep: [] })` 关闭空间。
2. **关键词策略（香港区特性）**：Carousell 香港英文/繁体召回远高于简体中文，搜索数码/硬件品类时优先使用**英文型号 + 简短关键词**（如 `DDR4 16GB laptop RAM`、`Mac mini M4`、`Sony A7C2`），必要时补充繁体词。
3. **禁止重写选择器**：原样注入 `scripts/dom-extract-list.js` 与 `scripts/dom-extract-detail.js`（注入 `page.evaluate` 前执行 `.trim().replace(/;+\s*$/, '')`）。
4. **类目与形态冲突熔断**：
   - 详情页 `category`（或 `specs['分类']`）若出现 `桌上電腦 / Desktop`、`硬碟及儲存器` 等明显错配类目，必须标红预警；
   - 内存/显卡等硬件务必在详情正文核实是否为**单条 vs 套条（如 2×8GB）**，不可仅看标题“16GB”就列为首选。
5. **风控红线**：遇 Cloudflare 人机验证或登录墙（`captcha_required` / `login_required`）**立即停止**，提示用户在 `ego lite` 中手动处理，绝不尝试绕过。

---

## 标准化执行命令（PowerShell 示例）

### 第 1 步：列表批量抓取（第 1 次 `ego-browser nodejs` 调用）
```powershell
$env:CS_KEYWORD="DDR4 16GB laptop RAM"
$env:CS_RAW_OUTPUT="<OUT_DIR>\carousell-raw-list.json"
ego-browser nodejs -e "await import('file:///<SKILL_DIR_SLASH>/scripts/ego-search-template.js')"
```

### 第 2 步：初筛与过滤
在本地对 `carousell-raw-list.json` 执行过滤：
- 剔除 `isSoldOrReserved === true`（已售出/已預留）；
- 否定前缀先剥离（`no defect / no repair / working fine / 無暗病 / 無維修 / 无维修`），再剔除坏件（`broken / faulty / for parts / 壞 / 零件`）；
- 剔除求购/回收贴（`WTB / 高價回收 / 收購 / 徵`）、超出预算区间、关键词不符的条目；
- 计算有效样本的 HK$ 行情分位（最低 / P25 / 中位 / P75），并附人民币参考价（`× 0.91` 或当下汇率）。

### 第 3 步：Top N 详情补全（第 2 次 `ego-browser nodejs` 调用）
```powershell
$env:CS_CANDIDATES_JSON="<OUT_DIR>\carousell-stage1.json"
$env:CS_TOP_N="3"
$env:CS_DETAILS_OUTPUT="<OUT_DIR>\carousell-details.json"
ego-browser nodejs -e "await import('file:///<SKILL_DIR_SLASH>/scripts/ego-detail-template.js')"
```

---

## 输出与点评要求
结合 [carousell-rules.md](references/carousell-rules.md) 输出：
1. **行情概览**：HK$ 价格带 + 折合人民币参考 + 供给密度判断；
2. **Top 候选对比表**：价格（HK$ / ≈RMB）、成色、卖家评分（如 `5.0 (32)`）、港铁面交地点、规格/类目核验结论、直达链接；
3. **首选推荐 + 港铁面交/拍前必问 2 个问题**（含验机与现金/PayMe/FPS 当面交收建议）。
