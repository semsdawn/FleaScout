# 新增平台 Skill 接入规范

当需要为 `secondhand-search` 扩展新平台（如转转 `zhuanzhuan-search`、煤炉 `mercari-search`、eBay `ebay-search`）时，请按以下规范构建独立子 Skill：

## 1. 目录命名与结构
```text
skills/<platform>-search/
├── SKILL.md                     # 平台专属 SOP、风控红线、调用命令
├── references/
│   └── <platform>-rules.md      # 平台特有黑话、防骗规则、筛选参数
└── scripts/
    ├── dom-extract-list.js      # 纯浏览器端 IIFE：列表页批量提取
    ├── dom-extract-detail.js    # 纯浏览器端 IIFE：详情页深度提取
    └── process-results.mjs      # 本地清洗/过滤/打分/导出脚本（输出符合 item-schema.json）
```

## 2. 必须满足的 4 项契约
1. **复用 `/ego-browser` 独立 TaskSpace**：每个平台使用固定命名的 TaskSpace（如 `mercari-search`），不干扰人类标签页，自动继承浏览器登录态。
2. **固定脚本替代每轮摸索**：列表提取与详情提取必须固化为独立 JS 脚本，禁止让 Agent 每次临时编写选择器或靠多轮 `snapshotText()` 手工抄写列表。
3. **统一输出 Schema**：最终产出的 JSON 必须符合 `secondhand-search/references/item-schema.json`，以便总控 Skill 做跨平台比价与合并展示。
4. **风控与验证码显式熔断**：页面提取脚本必须返回 `status: "ok" | "login_required" | "captcha_required" | "empty"`，遇拦截时立刻停止并提示用户人工介入。

## 3. 注册到总控 Skill
完成新平台 Skill 后，在 `skills/secondhand-search/SKILL.md` 的「已支持平台路由表」中将状态更新为 `✅ 已就绪` 即可。
