# FleaScout

> **面向 `dsh next` + `ego lite` 的跨平台二手好价侦察 Agent Skill 套件**  
> 让 AI Agent 告别每轮重新摸索 DOM、反复 `snapshot` 耗 Token 的低效模式，用 **2 次确定性浏览器调用（10~17 秒）** 完成列表抓取、反引流/商贩过滤、Top N 详情核验与结构化选品报告。

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/Node.js-%3E%3D18-brightgreen.svg)](https://nodejs.org/)
[![Browser: ego lite](https://img.shields.io/badge/Browser-ego%20lite%20(%2Fego--browser)-blue.svg)](#运行前提强依赖)
[![Skills: 1 Hub + 5 Platforms](https://img.shields.io/badge/Skills-1%20Hub%20%2B%205%20Platforms-orange.svg)](#已支持的-5-大平台实测定稿)

---

## 为什么用 FleaScout？

| 痛点（传统 Agent 找货） | FleaScout 优化方案 |
|---|---|
| 每轮任务都要重新探索网页结构、猜 CSS 选择器 | 每个平台内置**经过真实环境实测的抗混淆 JS 提取器**（价格行锚点 / 链接锚点），零摸索直出 |
| 反复整页 `snapshotText()` 消耗大量上下文 Token | 固定 **2 次 `ego-browser nodejs` 调用**（第 1 次抓列表 + 初筛，第 2 次补全 Top N 详情 + 自动关空间） |
| 固定长 `sleep` 拖慢速度、容易被引流低价/商贩/已保留坑到 | `waitUntil: 'domcontentloaded'` + **双条件轮询** + 本地零依赖清洗打分引擎，**10~17 秒端到端完成** |
| 单平台零散脚本难以扩展和比价 | **Hub-and-Spoke 双层架构**：1 个总控路由 Skill（`secondhand-search`）+ 5 个独立平台 Skill，统一 JSON Schema 与对比报告 |

---

## 运行前提（强依赖）

> [!IMPORTANT]
> 本项目**不是**独立的爬虫脚本，而是基于 **`ego lite` 浏览器 + `/ego-browser` Skill** 实现的 Agent Skill 插件套件。使用前必须满足以下 3 项条件：

1. **安装并启动 `ego lite` 浏览器 + `/ego-browser` Skill**
   - FleaScout 的所有页面访问、独立工作区隔离（`taskSpace`，不干扰人类正常浏览标签页）、页面内脚本注入（`page.evaluate`）以及 Cookie/会话复用，全部依托 **`ego lite` 浏览器** 与 Agent 侧已安装的 **`/ego-browser` Skill** 实现。
2. **在 `ego lite` 浏览器中提前手动登录目标平台账号**
   - 本套件**绝不存储账号密码，也不尝试绕过登录墙或验证码**，直接复用你在 `ego lite` 中已登录的真实浏览态：

   | 平台 | 网址 | 是否需要提前在 `ego lite` 登录 |
   |---|---|---|
   | **闲鱼 (Goofish)** | `https://www.goofish.com` | **必须登录**（未登录极易触发风控或无结果） |
   | **Carousell 香港** | `https://www.carousell.com.hk` | **强烈建议登录**（登录态更稳、零 Cloudflare 拦截） |
   | **Price.com.hk 二手** | `https://www.price.com.hk/trade_index.php` | **建议登录**（登录态完整可见卖家与详情） |
   | **eBay** | `https://www.ebay.com` | **建议登录**（减少安全验证，且可按收货地核对运费） |
   | **DCFever 二手市集** | `https://www.dcfever.com/trading/index.php` | 游客态可用，登录态可看更完整卖家资料 |

3. **本地 Node.js ≥ 18**（全程零第三方 `npm` 依赖，无需 `npm install`）。

---

## 快速安装（默认推荐「项目级安装」）

> [!TIP]
> **为什么推荐安装到项目级（`./.dsh/skills`）而不是全局？**  
> 项目级安装仅在你的找货/比价工作区生效，不会把 6 个二手检索 Skill 注入到你日常写代码的全局上下文中，既省 Token 又便于按项目升级与管理。

### 方式一：直接把仓库链接交给 Agent 自动安装（推荐）

打开你打算用来找货的工作区，在 `dsh next`（或其他支持 `SKILL.md` 的 Agent）中**直接复制以下提示词**即可自动完成安装：

````markdown
请帮我把开源 Skill 套件 FleaScout 自动安装到当前项目的【项目级】Skill 目录（默认 ./.dsh/skills；如果当前环境使用的是 .agents/skills 则装到 ./.agents/skills），不要安装到全局目录。

仓库地址：https://github.com/semsdawn/FleaScout.git

请按以下步骤自动完成：
1. 将上述仓库克隆到系统临时目录（使用 --depth 1）；
2. 运行仓库内的安装脚本，将 skills/ 下全部 Skill 安装到当前工作区的项目级目录：
   - Windows PowerShell: `.\install-skills.ps1 -ProjectDir "<当前项目绝对路径>"`
   - macOS / Linux: `./install-skills.sh --project "<当前项目绝对路径>"`
3. 删除临时克隆目录，保持当前项目干净；
4. 对已安装目录内的所有 `.js` / `.mjs` 脚本执行 `node --check` 语法校验，并运行 `xianyu-search/scripts/test-process-results.mjs` 验证本地引擎；
5. 检查当前环境是否已具备 `/ego-browser` skill 与 `node >= 18`，最后汇总已安装的 Skill 清单，并提醒我在 `ego lite` 浏览器中登录需要使用的二手平台。
````

### 方式二：手动安装

```powershell
# 1. 克隆仓库
git clone --depth 1 https://github.com/semsdawn/FleaScout.git FleaScout
cd FleaScout

# 2. Windows PowerShell：默认安装到指定项目的 .dsh\skills（项目级，推荐）
.\install-skills.ps1 -ProjectDir "D:\your-shopping-workspace"

# 若你的 Agent 读取项目级 .agents\skills：
.\install-skills.ps1 -ProjectDir "D:\your-shopping-workspace" -SkillRoot ".agents\skills"

# （可选，不作为默认推荐）显式安装到全局 ~/.dsh/skills：
.\install-skills.ps1 -Global
```

```bash
# macOS / Linux：默认安装到指定项目的 .dsh/skills（项目级，推荐）
./install-skills.sh --project /path/to/your-shopping-workspace

# 若需要 .agents/skills：
./install-skills.sh --project /path/to/your-shopping-workspace --skill-root .agents/skills
```

---

## 已支持的 5 大平台（实测定稿）

所有平台均经过 `dsh next + ego lite` 真实环境多轮压测与字段核验：

| 平台 Skill | 覆盖站点 | 实测耗时（2 次调用） | 核心提取与防坑能力 |
|---|---|---|---|
| **`xianyu-search`** | 闲鱼 (`goofish.com`) | **~10.1 s**<br>（2 页 60 条 + Top 3 详情） | 增量快通道滚动（335ms）、抗混淆最大单卡容器（地区 100% 命中）、按行状态机解析干净 `specs`、规格冲突熔断、否定前缀防误杀、本地零依赖清洗打分 + JSON/CSV/MD 导出 |
| **`carousell-hk-search`** | Carousell 香港 (`carousell.com.hk`) | **~12.2 s**<br>（首屏 46 条 + Top 3 详情） | `domcontentloaded` + 首屏 ≥40 条 0 滚动直提、价格行锚点 100% 归位标题/卖家名、简繁英三语成色、港铁面交地点与类目错配检测 |
| **`dcfever-hk-search`** | DCFever 二手市集 (`dcfever.com/trading`) | **~12.5 s 净作业**<br>（2 页 64 条 + Top 3 详情） | `form_action=search_action` 直连 + 双条件 1-2ms 轮询、纯净标题、精准截取 `物品介紹`、自动识别 `已保留` / `行貨水貨` / `不議價` / `快門數` / `正評數` |
| **`price-hk-search`** | Price.com.hk 二手 (`price.com.hk/search.php?g=T`) | **~17.2 s**<br>（2 页 32 条 + Top 3 详情） | 锁定二手区 `g=T` 与 `trade_item.php?i=`、自动构造 `&page=2` 分页、分行价格与结构化 `specs`（狀況 / 保養期至 / 電池最大容量 / 賣家評分） |
| **`ebay-search`** | eBay (`ebay.com`) | **~11.6 s**<br>（单页 67 条 + Top 3 详情） | URL 级锁定二手一口价（支持 `EB_SOLD_ONLY=1` 查历史成交价）、强制按**裸价+运费到手总价**排序、识别倒序广告 `derosnopS`、同卖家重复铺货去重、提取 `Item specifics` / 优惠码 / 退货政策 |

> **关于转转（Zhuanzhuan）的说明**：经实测，转转已将商品搜索与浏览流完全锁死在 App / 微信小程序内，网页端强制引导下载 App，不适合浏览器自动化，故未收录。

---

## 架构设计（Hub-and-Spoke）

```text
用户自然语言购买需求
        │
        ▼
┌─────────────────────────────────────────┐
│  secondhand-search（总控调度 Skill）     │
│  · 需求结构化（预算/规格/排除词/地区）   │
│  · 平台路由与跨平台汇率折算             │
│  · 统一数据契约 (item-schema.json)      │
│  · 统一选品报告模板 (report-template)   │
└───────┬──────┬──────┬──────┬──────┬─────┘
        │      │      │      │      │
        ▼      ▼      ▼      ▼      ▼
     xianyu carousell dcfever price ebay
        │      │      │      │      │
        └──────┴──────┴──────┴──────┘
                      │
                      ▼
       /ego-browser (ego lite 独立 TaskSpace)
         · 第 1 次调用：列表抓取 + 本地初筛
         · 第 2 次调用：Top N 详情补全 + 自动关闭空间
```

### 仓库目录结构

```text
FleaScout/
├── README.md
├── LICENSE                                        # MIT 协议
├── CONTRIBUTING.md                                # 新平台接入与测试闭环指南
├── .gitignore
├── install-skills.ps1                             # Windows 安装脚本（默认项目级）
├── install-skills.sh                              # macOS / Linux 安装脚本（默认项目级）
└── skills/
    ├── secondhand-search/                         # 【总控 Skill】跨平台需求解析、路由与报告规范
    │   ├── SKILL.md
    │   └── references/
    │       ├── item-schema.json                   # 跨平台统一商品 JSON Schema
    │       ├── report-template.md                 # 标准化 Markdown 选品报告模板
    │       └── platform-onboarding.md             # 新增平台接入规范
    ├── xianyu-search/                             # 【闲鱼 Skill】V3 定稿（含本地清洗/打分/CSV 引擎）
    ├── carousell-hk-search/                       # 【Carousell 香港 Skill】V2.1 定稿
    ├── dcfever-hk-search/                         # 【DCFever 香港 Skill】V2.1 定稿
    ├── price-hk-search/                           # 【Price.com.hk 二手 Skill】V2.1 定稿
    └── ebay-search/                               # 【eBay 海外 Skill】V2 定稿
```

---

## 使用示例

确保 `ego lite` 已启动并登录目标平台后，在你的工作区中直接向 Agent 提问：

- **单平台找货（闲鱼）**
  > “用 `/secondhand-search` 在闲鱼找一台 Mac mini M4 16+256，预算 3000~3800，优先上海同城或包邮、个人闲置，排除商贩和磕碰机，筛前 5 个详细对比并导出 CSV。”
- **香港本地双平台比价（Carousell + DCFever）**
  > “用 `/secondhand-search` 同时查 Carousell 香港和 DCFever 二手市集的 Sony A7C，预算 HK$5,000~9,500，优先香港行货、有单有盒、快门数低，合并出一张按人民币折算的对比表。”
- **内地 + 香港 + 海外全网横向比价**
  > “帮我同时对比闲鱼、Carousell 香港和 eBay 的 DDR4 笔记本 16G 3200MHz 内存条，把 eBay 的运费也算进到手价，告诉我哪个平台最划算。”

---

## 安全、隐私与风控合规声明

1. **绝不绕过安全验证**：所有提取器内置 `captcha_required` / `login_required` 熔断检测；遇到滑块、Cloudflare 或登录拦截时立即暂停，交由用户在 `ego lite` 浏览器内手动处理。
2. **严格只读、不触发交易写操作**：本套件仅用于信息检索、行情统计与避坑分析，默认绝不执行自动下单、付款或群发私信骚扰卖家。
3. **内置温和节流**：限制单次翻页与详情抓取规模，页面跳转间保持 1.5~2.6 秒随机抖动，完成后自动调用 `task.finish({ keep: [] })` 释放标签页。
4. **数据 100% 本地化**：抓取的原始 JSON、清洗后的 CSV（UTF-8 BOM，Windows Excel 直接打开不乱码）与 Markdown 报告仅保存在你的本地目录，不上传任何第三方服务器。

---

## 贡献与开源协议

- 欢迎提 Issue 反馈平台前端改版，或按 [CONTRIBUTING.md](CONTRIBUTING.md) 提交新平台 Skill PR（如京东拍拍二手、煤炉 Mercari、Yahoo! Auctions 等）。
- 本项目基于 [MIT License](LICENSE) 开源。
