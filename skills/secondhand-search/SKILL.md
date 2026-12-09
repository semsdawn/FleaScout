---
name: secondhand-search
description: 跨平台二手商品智能找货总控 Skill。负责解析购买需求、路由并调度对应平台的专用检索 Skill（当前支持闲鱼 xianyu-search），统一过滤标准、性价比评估与结构化报告/JSON/CSV 导出。当用户要求在二手平台找货、比价、蹲好价或筛选商品时优先触发。
version: 1.0.0
tags:
  - secondhand
  - shopping
  - router
  - ego-browser
---

# Secondhand Search（跨平台二手找货总控 Skill）

本 Skill 是多平台二手商品检索的**总控调度层（Hub）**，负责将模糊的购买意图转化为标准化检索参数，调度对应平台的专用 Skill 完成高效抓取，并按统一的数据契约输出可比价、可追踪的选品报告。

## 1. 已支持平台路由表

| 平台 | 触发词 / 场景 | 对应子 Skill | 状态 |
|---|---|---|---|
| **闲鱼 (Goofish)** | 闲鱼、goofish、国内二手、未指定平台时的默认选项 | `xianyu-search` | ✅ 已就绪（V3 实测定稿） |
| **Carousell 香港** | Carousell、旋轉拍賣、香港二手、HK 二手 | `carousell-hk-search` | ✅ 已就绪（V2 实测定稿） |
| **DCFever 二手市集** | DCFever、香港相机/镜头/数码二手 | `dcfever-hk-search` | ✅ 已就绪（V2.1 实测定稿） |
| **Price.com.hk 二手** | Price、香港格價網、香港手机/硬件二手 | `price-hk-search` | ✅ 已就绪（V2.1 实测定稿） |
| **eBay** | eBay、海外二手、历史成交价 | `ebay-search` | ✅ 已就绪（V2 实测定稿） |
| 京东拍拍二手 | 拍拍、京东二手、国内官方质检二手 | `paipai-search` | 🚧 待扩展 |

> 注：转转因强制要求 App/小程序、不支持网页搜索，已从浏览器自动化路线中移除。新增平台时请遵循 [platform-onboarding.md](references/platform-onboarding.md) 的接入规范。

---

## 2. 标准化工作流（4 阶段）

### 阶段 1：需求结构化（Intent Parsing）
收到用户的找货需求后，先提取以下字段；若**关键条件缺失且会显著影响搜索范围**（例如只说了“帮我找个相机”而无预算/型号），先用 1 轮简短提问补齐；若用户已给出明确型号和大致预算，直接进入阶段 2，不要过度追问。

```yaml
target:
  product: "商品名称/核心型号（如 Mac mini M4 16+256）"
  keywords: ["主搜索词", "可选同义/补充搜索词"]
  platforms: ["xianyu"]          # 默认 xianyu；支持多平台并行或依次调度
  price_min: null                # 最低有效价（用于过滤低价引流贴）
  price_max: null                # 预算上限
  include_keywords: []           # 必须包含的规格/关键词（如 ["16G", "国行"]）
  exclude_keywords: []           # 排除词（如 ["坏的", "零件机", "锁", "美版"]）
  condition: "不限"              # 全新 / 几乎全新 / 轻微使用 / 不限
  location: ""                   # 同城优先或指定省市（如 "上海"）
  prefer_personal_seller: true   # 默认优先个人闲置、降低商贩权重
  top_n_details: 8               # 列表初筛后进入详情页深挖的候选数量（默认 5~10）
  export_dir: "./outputs"        # JSON / CSV / Markdown 报告输出目录
```

### 阶段 2：路由并加载平台 Skill
1. 根据 `target.platforms` 确定要调用的平台子 Skill（当前默认调用 `xianyu-search`）。
2. 读取对应平台子 Skill 的 `SKILL.md`，**严格按照平台子 Skill 提供的固定脚本与抓取 SOP 执行**。
3. **禁止行为**：
   - 不要跳过平台子 Skill 直接手动一页页 `snapshot` 盲找；
   - 不要用 LLM 逐条手工整理几十条原始商品文本，必须交给本地处理脚本完成去重、过滤、打分与格式化。

### 阶段 3：统一质量校验与深挖策略
各平台子 Skill 返回的清洗结果必须符合 [item-schema.json](references/item-schema.json)。总控层需确认：
1. **已剔除明显噪音**：低价占位/引流贴、求购/回收贴、明显无关配件、重复铺货商贩贴。
2. **行情锚点清晰**：已计算出有效样本的 `median`（中位价）、`p25`（偏低好价线）、`p75`（偏高线）。
3. **Top N 已做详情补全**：对综合排名前 `top_n_details`（默认 5~8 个）的候选商品，已完成详情页深度字段提取（完整描述、卖家信用、发货/自提方式、发布时间、瑕疵说明）。

### 阶段 4：统一输出交付
每次检索任务完成后，必须同时交付两类产物：
1. **对话内结构化选品报告**：严格遵循 [report-template.md](references/report-template.md)，包含：
   - 市场行情概览（样本数、过滤掉的噪音数、P25 / 中位价 / P75）；
   - Top 推荐清单对比表（含价格、成色/核心卖点、卖家画像、风险提示、直达链接）；
   - 避坑建议与下一步可执行的筛选指令（如“按同城过滤”“调低预算”“继续盯盘”）。
2. **落盘数据文件**（保存在 `export_dir` 下，文件名带平台+关键词+时间戳）：
   - `*.json`：完整标准化数据（符合 `item-schema.json`，便于后续增量对比/监控）；
   - `*.csv`：UTF-8 BOM 编码表格（Windows Excel 直接打开不乱码）；
   - `*.md`：归档版 Markdown 报告。

---

## 3. 多平台汇总规则（未来多平台启用时）
当单次任务同时调度 ≥2 个平台子 Skill 时：
- 各平台分别产出符合 `item-schema.json` 的 JSON 文件；
- 统一折算为人民币（CNY）并标注原币种与运费/转运估算；
- 在报告中增加「平台」列，先分平台给出行情区间，再汇总全局 Top 推荐榜。

---

## 4. 安全与合规红线
- **绝不尝试绕过验证码/滑块/登录拦截**：一旦任何平台子 Skill 检测到登录墙、风控弹窗或滑块验证，必须立即暂停并提示用户在 `ego lite` 浏览器中手动完成后继续。
- **仅作信息检索与分析**：默认不执行下单、付款、自动发私信骚扰卖家等写操作，除非用户明确指令。
