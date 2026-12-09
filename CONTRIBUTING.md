# 贡献指南（Contributing to FleaScout）

欢迎为 **FleaScout** 扩展新的二手平台 Skill 或优化现有平台的提取规则与防坑策略！

## 1. 新平台接入标准
在提交新平台 PR 前，请先阅读总控 Skill 的接入规范：[platform-onboarding.md](skills/secondhand-search/references/platform-onboarding.md)。

每个平台子 Skill 必须满足：
1. **目录独立**：位于 `skills/<platform>-search/`，包含 `SKILL.md`、`references/<platform>-rules.md` 与 `scripts/`。
2. **严格 2 次 `ego-browser` 调用架构**：
   - 第 1 次：列表页抓取 + 本地去重初筛；
   - 第 2 次：Top N 详情补全 + `task.finish({ keep: [] })` 关闭空间。
3. **固定 DOM 提取器 + 零固定长 sleep**：
   - 浏览器端提取逻辑独立成 `dom-extract-list.js` / `dom-extract-detail.js`（纯原生 JS IIFE，零外部依赖）；
   - 使用 `waitUntil: 'domcontentloaded'` + 双条件轮询替代固定死等。
4. **安全与风控红线**：
   - 必须内置 `captcha_required` / `login_required` 检测，遇拦截立刻停止并交由人工在 `ego lite` 处理，**严禁任何绕过验证码或反爬破解代码**；
   - 页面切换保持合理随机防风控抖动（1.5~2.6 秒）。

## 2. 推荐的迭代测试方法（V1 → V2 闭环）
1. 在任意支持 `SKILL.md` 与 `/ego-browser` 的 Agent（DSH / Claude Code / Cursor / Codex / Antigravity 等）中，先用 V1 探测脚本在真实 `ego lite` 环境下抓取 1~2 页列表 + Top 3 详情，记录每步毫秒级耗时与字段非空率；
2. 根据原始 JSON 样本修复选择器漂移、价格粘连、误判与性能瓶颈；
3. 跑通“零报错、零改写”的 V2 终验后，将脚本同步到 `skills/<platform>-search/` 并更新 `skills/secondhand-search/SKILL.md` 路由表与根目录 `README.md`。

## 3. 提交前自检
```powershell
# 校验全部 JS/MJS 语法
Get-ChildItem .\skills -Recurse -Include *.js, *.mjs | ForEach-Object { node --check $_.FullName }

# 运行本地处理引擎单元测试
node .\skills\xianyu-search\scripts\test-process-results.mjs
```
