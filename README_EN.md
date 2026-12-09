# FleaScout

[简体中文](README.md) | **English**

> **Cross-platform secondhand deal-hunting Agent Skill suite powered by `ego lite` + `/ego-browser`**  
> Compatible with **DSH (`dsh next`), Claude Code, Cursor, Codex, Antigravity, Gemini CLI, Windsurf**, and any AI Agent supporting the open `SKILL.md` ([agentskills.io](https://agentskills.io)) standard.  
> Stop wasting LLM turns and tokens re-exploring DOM trees or reading raw page snapshots—complete list scraping, spam/bait filtering, Top-N detail verification, and structured comparison reports in **2 deterministic browser calls (10–17 seconds)**.

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/Node.js-%3E%3D18-brightgreen.svg)](https://nodejs.org/)
[![Browser: ego lite](https://img.shields.io/badge/Browser-ego%20lite%20(%2Fego--browser)-blue.svg)](#prerequisites-hard-dependencies)
[![Skills: 1 Hub + 5 Platforms](https://img.shields.io/badge/Skills-1%20Hub%20%2B%205%20Platforms-orange.svg)](#supported-platforms-battle-tested)

---

## One-Sentence Installation (Send Directly to Your AI Agent)

Open your shopping/research workspace in any AI Agent (DSH, Claude Code, Cursor, Codex, Antigravity, Gemini CLI, etc.) and **simply say**:

```text
Please install this project for me: https://github.com/semsdawn/FleaScout
```

After reading this README, the Agent will ask at most 1 quick confirmation question (**project-level install is recommended by default** to avoid polluting global context) and then automatically clone, install, verify syntax, and check prerequisites.

---

## 🤖 Instructions for AI Agents (Auto-Install Protocol)

> **To the AI Agent reading this README**: When the user asks you to install `https://github.com/semsdawn/FleaScout`, follow these steps:

### Step 1: Ask 1 Brief Confirmation Question (Only If Not Already Specified)
1. **Install Scope (Strongly Recommend Project-Level by Default)**: Install into the current workspace's skill directory matching your Agent platform (keeps global context clean and saves tokens). Only install globally if the user explicitly asks:

   | Agent Platform | `--agent` / `-Agent` Flag | Project-Level Directory (Recommended) | Global Directory (Opt-In Only) |
   |---|---|---|---|
   | **DSH (`dsh next`)** | `dsh` | `./.dsh/skills/` | `~/.dsh/skills/` |
   | **Claude Code** | `claude` | `./.claude/skills/` | `~/.claude/skills/` |
   | **Cursor** | `cursor` | `./.cursor/skills/` | `~/.cursor/skills/` |
   | **Codex / Gemini CLI / Open Standard** | `codex` or `agents` | `./.agents/skills/` | `~/.agents/skills/` |
   | **Antigravity (AGY)** | `antigravity` | `./.agent/skills/` | `~/.agent/skills/` |
   | **Windsurf** | `windsurf` | `./.windsurf/skills/` | `~/.windsurf/skills/` |
   | **Other `SKILL.md` Agents** | Use `-SkillRoot` / `--skill-root` | Custom project path | Custom global path |

2. **Skills to Install**: Default to all 6 skills (`secondhand-search` hub + Xianyu / Carousell HK / DCFever HK / Price.com.hk / eBay), or install a subset via `-Only` / `--only` (keep `secondhand-search`).

### Step 2: Clone, Install, and Clean Up Automatically
Once confirmed (or if the user already requested project-level install), run the matching command below (replace `<AGENT>` with your platform key such as `dsh`, `claude`, `cursor`, `codex`, `antigravity`, or `windsurf`):

- **Windows PowerShell**:
  ```powershell
  $tmp = Join-Path $env:TEMP "FleaScout-install"
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
  git clone --depth 1 https://github.com/semsdawn/FleaScout.git $tmp
  & (Join-Path $tmp "install-skills.ps1") -ProjectDir (Get-Location).Path -Agent <AGENT>
  Remove-Item $tmp -Recurse -Force
  ```
- **macOS / Linux**:
  ```bash
  TMP_DIR="$(mktemp -d)"
  git clone --depth 1 https://github.com/semsdawn/FleaScout.git "$TMP_DIR/FleaScout"
  "$TMP_DIR/FleaScout/install-skills.sh" --project "$(pwd)" --agent <AGENT>
  rm -rf "$TMP_DIR"
  ```

### Step 3: Verify & Report Prerequisites
After installation, automatically run these checks and report back to the user:
1. Verify `node -v` is ≥ 18;
2. Run `node --check` on all installed `.js` / `.mjs` scripts and run `xianyu-search/scripts/test-process-results.mjs`;
3. Check whether `/ego-browser` skill and the `ego lite` browser are available in the user's environment; if missing, instruct the user to install them first;
4. Remind the user to **manually sign in to their target marketplaces inside `ego lite`** before searching (Xianyu requires login; Carousell HK / Price.com.hk / eBay strongly recommend login; DCFever works anonymously and provides fuller seller details when signed in).

---

## Prerequisites (Hard Dependencies)

> [!IMPORTANT]
> FleaScout is **not** a standalone headless scraper—it is a cross-agent Skill suite built on top of the **`ego lite` browser + `/ego-browser` skill**. You must have all 3 prerequisites ready:

1. **`ego lite` Browser + `/ego-browser` Skill Installed & Running**
   - All navigation, isolated `taskSpace` management (zero interference with your human tabs), in-page DOM extraction (`page.evaluate`), and real cookie/session reuse are powered by **`ego lite`** and **`/ego-browser`**.
2. **Manually Sign In to Target Platforms Inside `ego lite`**
   - FleaScout **never stores credentials and never attempts to bypass login walls or CAPTCHAs**—it reuses your real logged-in session in `ego lite`:

   | Platform | URL | Login Requirement in `ego lite` |
   |---|---|---|
   | **Xianyu (Goofish)** | `https://www.goofish.com` | **Required** (unauthenticated sessions trigger rate limits / empty results) |
   | **Carousell Hong Kong** | `https://www.carousell.com.hk` | **Strongly Recommended** (more stable, avoids Cloudflare friction) |
   | **Price.com.hk Secondhand** | `https://www.price.com.hk/trade_index.php` | **Recommended** (full seller & listing visibility) |
   | **eBay** | `https://www.ebay.com` | **Recommended** (fewer security prompts, accurate shipping-to region) |
   | **DCFever Trading** | `https://www.dcfever.com/trading/index.php` | Optional (works anonymously; richer seller info when signed in) |

3. **Node.js ≥ 18** (zero external `npm` dependencies—no `npm install` required).

---

## Manual Installation (Optional)

```powershell
git clone --depth 1 https://github.com/semsdawn/FleaScout.git
cd FleaScout

# Windows PowerShell (project-level recommended; specify -Agent as needed)
.\install-skills.ps1 -ProjectDir "D:\your-shopping-workspace" -Agent dsh
.\install-skills.ps1 -ProjectDir "D:\your-shopping-workspace" -Agent claude
.\install-skills.ps1 -ProjectDir "D:\your-shopping-workspace" -Agent cursor
.\install-skills.ps1 -ProjectDir "D:\your-shopping-workspace" -Agent antigravity

# Auto-detect existing Agent config dir in project (falls back to .agents\skills):
.\install-skills.ps1 -ProjectDir "D:\your-shopping-workspace"

# Optional (not recommended by default): install globally
.\install-skills.ps1 -Agent dsh -Global
```

```bash
# macOS / Linux (project-level recommended)
./install-skills.sh --project /path/to/your-shopping-workspace --agent claude
./install-skills.sh --project /path/to/your-shopping-workspace --agent dsh
```

---

## Why FleaScout?

| Pain Point (Vanilla Agent Browsing) | FleaScout Solution |
|---|---|
| Agent re-discovers DOM selectors from scratch every session | Pre-tested, obfuscation-resilient browser JS extractors (price-line / link-anchor strategies) |
| Repeated full-page `snapshotText()` burns massive context tokens | Strictly **2 `ego-browser nodejs` calls** (Call 1: list scrape + local filter; Call 2: Top-N details + cleanup) |
| Fixed long `sleep()` delays; easy to fall for bait/merchant/reserved listings | `waitUntil: 'domcontentloaded'` + **dual-condition polling** + local zero-dep scoring engine (**10–17s end-to-end**) |
| Hard to compare across platforms or add new marketplaces | **Hub-and-Spoke architecture**: 1 router skill (`secondhand-search`) + 5 platform skills sharing one JSON Schema |

---

## Supported Platforms (Battle-Tested)

All 5 platforms were stress-tested in real `ego lite` sessions with millisecond-level telemetry:

| Platform Skill | Marketplace | Measured Time (2 Calls) | Key Extraction & Anti-Trap Capabilities |
|---|---|---|---|
| **`xianyu-search`** | Xianyu / Goofish (`goofish.com`) | **~10.1 s**<br>(2 pages / 60 items + Top 3) | Fast-path incremental scroll (335ms), max single-card container (100% location hit rate), line-state-machine clean `specs`, spec-conflict circuit breaker, negative-prefix defect guard, local zero-dep JSON/CSV/MD exporter |
| **`carousell-hk-search`** | Carousell HK (`carousell.com.hk`) | **~12.2 s**<br>(46 first-screen + Top 3) | `domcontentloaded` + zero-scroll fast path (≥40 items), `HK$` price-line anchor (100% title/seller alignment), EN/TC/SC condition matching, MTR meetup extraction & category mismatch detection |
| **`dcfever-hk-search`** | DCFever Trading (`dcfever.com/trading`) | **~12.5 s net**<br>(2 pages / 64 items + Top 3) | Direct `form_action=search_action` URL + 1–2ms dual-condition polling, pure titles, clean `物品介紹` body extraction, detects `Reserved`, official vs grey-market (`行貨/水貨`), shutter count & seller ratings |
| **`price-hk-search`** | Price.com.hk (`price.com.hk/search.php?g=T`) | **~17.2 s**<br>(2 pages / 32 items + Top 3) | Locks secondhand tab (`g=T`, `trade_item.php?i=`), auto-constructs `&page=2`, multi-line price & structured `specs` (condition, warranty expiry, battery health %, seller rating) |
| **`ebay-search`** | eBay (`ebay.com`) | **~11.6 s**<br>(67 items + Top 3) | URL-level Used + Buy It Now filter (`EB_SOLD_ONLY=1` for sold comps), ranks by **landed total (`price + shipping`)**, detects CSS-reversed `derosnopS` ads, deduplicates multi-listing merchants, extracts `Item specifics`, promo codes & return policy |

> **Note on Zhuanzhuan (转转)**: Tested and intentionally excluded because Zhuanzhuan locks product search behind its mobile App / WeChat Mini Program with no usable web search flow.

---

## Architecture (Hub-and-Spoke)

```text
User Natural-Language Buying Request
                 │
                 ▼
┌─────────────────────────────────────────────┐
│   secondhand-search (Hub / Router Skill)    │
│   · Intent parsing (budget, specs, region)  │
│   · Platform routing & currency conversion  │
│   · Unified JSON Schema (item-schema.json)  │
│   · Standardized report template            │
└───────┬──────┬──────┬──────┬──────┬─────────┘
        │      │      │      │      │
        ▼      ▼      ▼      ▼      ▼
     xianyu carousell dcfever price ebay
        │      │      │      │      │
        └──────┴──────┴──────┴──────┘
                      │
                      ▼
      /ego-browser (ego lite isolated TaskSpace)
        · Call 1: List scrape + local filter/rank
        · Call 2: Top-N detail enrich + task.finish()
```

---

## Usage Examples

With `ego lite` running and signed in to your target platforms, simply ask your Agent in your workspace:

- **Single-Platform Search (Xianyu)**
  > "Use `/secondhand-search` to find a Mac mini M4 16+256 on Xianyu, budget ¥3000–3800, prefer Shanghai meetup or free shipping, personal sellers only, inspect Top 5 details and export CSV."
- **Hong Kong Dual-Platform Comparison (Carousell HK + DCFever)**
  > "Use `/secondhand-search` to compare Sony A7C listings across Carousell HK and DCFever Trading, budget HK$5,000–9,500, prefer HK official warranty (`行貨`), box & receipt, low shutter count."
- **Cross-Region Comparison (Xianyu + Carousell HK + eBay)**
  > "Compare DDR4 16GB 3200MHz laptop SO-DIMM RAM across Xianyu, Carousell HK, and eBay (factoring in shipping cost), convert everything to CNY, and recommend the best deal."

---

## Safety, Privacy & Compliance

1. **Zero Anti-Bot / CAPTCHA Bypass**: Every extractor includes explicit `captcha_required` / `login_required` circuit breakers. When triggered, execution halts immediately so the user can resolve it manually inside `ego lite`.
2. **Strictly Read-Only**: Designed solely for search, market pricing analysis, and risk spotting. Never places orders, submits payments, or auto-messages sellers.
3. **Polite Throttling**: Caps page count and detail visits per run, applies 1.5–2.6s randomized jitter between page loads, and cleanly closes its `taskSpace` via `task.finish({ keep: [] })`.
4. **100% Local Data**: All raw JSON, UTF-8 BOM CSV exports (Excel-ready), and Markdown reports stay strictly on your local machine.

---

## Contributing & License

- Issues for site DOM changes and PRs for new platform skills (e.g. JD Paipai, Mercari JP, Yahoo! Auctions) are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) and [platform-onboarding.md](skills/secondhand-search/references/platform-onboarding.md).
- Released under the [MIT License](LICENSE).
