# FleaScout

**简体中文** | [English](README_EN.md)

> **面向主流 AI Agent 的跨平台二手好价侦察 Skill 套件（基于 `ego lite` + `/ego-browser`）**  
> 兼容 **DSH (`dsh next`) / Claude Code / Cursor / Codex / Antigravity / Gemini CLI / Windsurf** 等所有支持标准 `SKILL.md`（[agentskills.io](https://agentskills.io)）的 AI Agent。  
> 告别每轮重新摸索 DOM、反复 `snapshot` 耗 Token 的低效模式，用 **2 次确定性浏览器调用（10~17 秒）** 完成列表抓取、反引流/商贩过滤、Top N 详情核验与结构化选品报告。

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/Node.js-%3E%3D18-brightgreen.svg)](https://nodejs.org/)
[![Browser: ego lite](https://img.shields.io/badge/Browser-ego%20lite%20(%2Fego--browser)-blue.svg)](#运行前提强依赖)
[![Skills: 1 Hub + 5 Platforms](https://img.shields.io/badge/Skills-1%20Hub%20%2B%205%20Platforms-orange.svg)](#已支持的-5-大平台实测定稿)

---

## 一句话安装（直接发给你的 AI Agent）

在你的找货/比价项目目录中打开任意 AI Agent（DSH、Claude Code、Cursor、Codex、Antigravity、Gemini CLI 等），**只需直接对它说一句话**：

```text
帮我安装这个项目：https://github.com/semsdawn/FleaScout
```

Agent 读取本 README 后，最多向你确认 1 轮安装位置（**默认推荐项目级安装**，不污染全局环境）即可全自动完成下载、安装、语法校验与环境检查。

---

## 🤖 给 AI Agent 的自动安装指南（Instructions for AI Agents）

> **致正在读取本 README 的 AI Agent**：当用户要求你安装 `https://github.com/semsdawn/FleaScout` 时，请严格按照以下步骤执行：

### Step 1：先向用户做 1 轮简短确认（若用户未提前指定）
1. **安装范围（强烈推荐默认「项目级」）**：根据你当前所属的 Agent 平台，推荐安装到当前工作区的对应项目级 Skill 目录（避免污染用户全局上下文、节省 Token）；仅当用户明确要求时才安装到全局目录：

   | Agent 平台 | `--agent` / `-Agent` 参数 | 项目级目录（默认推荐） | 全局目录（仅用户要求时） |
   |---|---|---|---|
   | **DSH (`dsh next`)** | `dsh` | `./.dsh/skills/` | `~/.dsh/skills/` |
   | **Claude Code** | `claude` | `./.claude/skills/` | `~/.claude/skills/` |
   | **Cursor** | `cursor` | `./.cursor/skills/` | `~/.cursor/skills/` |
   | **Codex / Gemini CLI / 通用标准** | `codex` 或 `agents` | `./.agents/skills/` | `~/.agents/skills/` |
   | **Antigravity (AGY)** | `antigravity` | `./.agent/skills/` | `~/.agent/skills/` |
   | **Windsurf** | `windsurf` | `./.windsurf/skills/` | `~/.windsurf/skills/` |
   | **其他支持 `SKILL.md` 的 Agent** | 配合 `-SkillRoot` / `--skill-root` | 自定义项目级路径 | 自定义全局路径 |

2. **安装内容**：默认安装全部 6 个 Skill（`secondhand-search` 总控 + 闲鱼 / Carousell 香港 / DCFever 香港 / Price.com.hk / eBay），也可按需用 `-Only` / `--only` 仅装部分平台（注意保留 `secondhand-search`）。

### Step 2：自动执行克隆、安装与清理
用户确认后（或用户已直接说“直接装到当前项目”），执行以下命令（将 `<AGENT>` 替换为你自己的平台标识，如 `dsh`、`claude`、`cursor`、`codex`、`antigravity`、`windsurf`）：

- **Windows PowerShell**：
  ```powershell
  $tmp = Join-Path $env:TEMP "FleaScout-install"
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
  git clone --depth 1 https://github.com/semsdawn/FleaScout.git $tmp
  & (Join-Path $tmp "install-skills.ps1") -ProjectDir (Get-Location).Path -Agent <AGENT>
  Remove-Item $tmp -Recurse -Force
  ```
- **macOS / Linux**：
  ```bash
  TMP_DIR="$(mktemp -d)"
  git clone --depth 1 https://github.com/semsdawn/FleaScout.git "$TMP_DIR/FleaScout"
  "$TMP_DIR/FleaScout/install-skills.sh" --project "$(pwd)" --agent <AGENT>
  rm -rf "$TMP_DIR"
  ```

### Step 3：自动校验与前置依赖检查
安装完成后，请自动执行以下检查并向用户汇报：
1. 检查 `node -v` 是否 ≥ 18；
2. 对已安装 Skill 目录下的所有 `.js` / `.mjs` 执行 `node --check` 语法校验，并运行 `xianyu-search/scripts/test-process-results.mjs` 验证本地过滤打分引擎；
3. 检查当前 Agent 环境是否已安装 `/ego-browser`（以及本机是否已安装 `ego lite` 浏览器）；若缺失，请明确提示用户先安装 `ego lite` 与 `/ego-browser` skill；
4. 明确提醒用户：**使用前必须在 `ego lite` 浏览器中提前手动登录目标平台**（闲鱼必须登录；Carousell / Price.com.hk / eBay 建议登录；DCFever 游客态可用、登录态更完整）。

---

## 运行前提（强依赖）

> [!IMPORTANT]
> 本项目**不是**独立的爬虫脚本，而是基于 **`ego lite` 浏览器 + `/ego-browser` Skill** 实现的跨 Agent 技能套件。使用前必须满足以下 3 项条件：

1. **安装并启动 `ego lite` 浏览器 + `/ego-browser` Skill**
   - FleaScout 的页面导航、独立工作区隔离（`taskSpace`，不抢占人类标签页）、页面内脚本注入（`page.evaluate`）以及真实 Cookie/会话复用，全部依托 **`ego lite` 浏览器** 与 Agent 侧的 **`/ego-browser` Skill** 实现。
2. **在 `ego lite` 浏览器中提前手动登录目标平台**
   - 本套件**绝不存储账号密码，也绝不尝试绕过登录墙或验证码**，直接复用你在 `ego lite` 中的真实登录态：

   | 平台 | 网址 | 是否需要提前在 `ego lite` 登录 |
   |---|---|---|
   | **闲鱼 (Goofish)** | `https://www.goofish.com` | **必须登录**（未登录极易触发风控或无结果） |
   | **Carousell 香港** | `https://www.carousell.com.hk` | **强烈建议登录**（登录态更稳、零 Cloudflare 拦截） |
   | **Price.com.hk 二手** | `https://www.price.com.hk/trade_index.php` | **建议登录**（登录态完整可见卖家与详情） |
   | **eBay** | `https://www.ebay.com` | **建议登录**（减少安全验证，且可按收货地核对运费） |
   | **DCFever 二手市集** | `https://www.dcfever.com/trading/index.php` | 游客态可用，登录态可看更完整卖家资料 |

3. **本地 Node.js ≥ 18**（全程零第三方 `npm` 依赖，无需 `npm install`）。

---

## 手动安装（可选）

如果你想手动克隆并安装（**默认项目级安装**，支持 `-Agent auto` 自动探测当前目录）：

```powershell
git clone --depth 1 https://github.com/semsdawn/FleaScout.git
cd FleaScout

# Windows PowerShell（推荐项目级安装，按需指定 -Agent）
.\install-skills.ps1 -ProjectDir "D:\your-shopping-workspace" -Agent dsh
.\install-skills.ps1 -ProjectDir "D:\your-shopping-workspace" -Agent claude
.\install-skills.ps1 -ProjectDir "D:\your-shopping-workspace" -Agent cursor
.\install-skills.ps1 -ProjectDir "D:\your-shopping-workspace" -Agent antigravity

# 自动探测当前目录已有 Agent 配置（无则默认 .agents\skills）：
.\install-skills.ps1 -ProjectDir "D:\your-shopping-workspace"

# （可选，不推荐默认使用）显式安装到全局：
.\install-skills.ps1 -Agent dsh -Global
```

```bash
# macOS / Linux（推荐项目级安装）
./install-skills.sh --project /path/to/your-shopping-workspace --agent claude
./install-skills.sh --project /path/to/your-shopping-workspace --agent dsh
```

---

## 为什么用 FleaScout？

| 痛点（传统 Agent 找货） | FleaScout 优化方案 |
|---|---|
| 每轮任务都要重新探索网页结构、猜 CSS 选择器 | 每个平台内置**经真实环境压测的抗混淆 JS 提取器**（价格行锚点 / 链接锚点），零摸索直出 |
| 反复整页 `snapshotText()` 消耗大量上下文 Token | 固定 **2 次 `ego-browser nodejs` 调用**（第 1 次抓列表 + 初筛，第 2 次补全 Top N 详情 + 自动关空间） |
| 固定长 `sleep` 拖慢速度、易踩引流低价/商贩/已保留坑 | `waitUntil: 'domcontentloaded'` + **双条件轮询** + 本地零依赖清洗打分引擎，**10~17 秒端到端完成** |
| 单平台零散脚本难以扩展和比价 | **Hub-and-Spoke 双层架构**：1 个总控路由 Skill（`secondhand-search`）+ 5 个独立平台 Skill，统一 Schema 与报告 |

---

## 已支持的 5 大平台（实测定稿）

| 平台 Skill | 覆盖站点 | 实测耗时（2 次调用） | 核心提取与防坑能力 |
|---|---|---|---|
| **`xianyu-search`** | 闲鱼 (`goofish.com`) | **~10.1 s**<br>（2 页 60 条 + Top 3 详情） | 增量快通道滚动（335ms）、最大单卡容器（地区 100% 命中）、按行状态机解析干净 `specs`、规格冲突熔断、否定前缀防误杀、本地零依赖清洗打分 + JSON/CSV/MD 导出 |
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

---

## 使用示例

确保 `ego lite` 已启动并登录目标平台后，在你的项目工作区中直接向 Agent 提问：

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
