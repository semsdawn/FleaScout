#!/usr/bin/env bash
# FleaScout 跨 Agent 平台一键安装脚本（macOS / Linux）
# 默认安装到「项目级」目录，支持自动探测或显式指定 Agent 平台：
#   auto | dsh | claude | cursor | codex | agents | antigravity | windsurf
#
# 用法示例：
#   ./install-skills.sh                                            # 自动探测项目级目录（默认推荐）
#   ./install-skills.sh --project /path/to/workspace --agent dsh   # 指定项目 + DSH
#   ./install-skills.sh --project /path/to/workspace --agent claude
#   ./install-skills.sh --project /path/to/workspace --agent cursor
#   ./install-skills.sh --global --agent dsh                       # 可选：显式安装到全局

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_ROOT="${SCRIPT_DIR}/skills"

PROJECT_DIR="$(pwd)"
AGENT="auto"
SKILL_ROOT=""
IS_GLOBAL=0
TARGET_DIR=""
ONLY_SKILLS=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --project)
      PROJECT_DIR="$2"
      shift 2
      ;;
    --agent)
      AGENT="$2"
      shift 2
      ;;
    --skill-root)
      SKILL_ROOT="$2"
      shift 2
      ;;
    --only)
      ONLY_SKILLS="$2"
      shift 2
      ;;
    --global)
      IS_GLOBAL=1
      shift
      ;;
    --target)
      TARGET_DIR="$2"
      shift 2
      ;;
    -h|--help)
      echo "用法: $0 [--project <dir>] [--agent auto|dsh|claude|cursor|codex|agents|antigravity|windsurf] [--skill-root <relpath>] [--only s1,s2] [--global] [--target <dir>]"
      exit 0
      ;;
    *)
      echo "未知参数: $1" >&2
      exit 1
      ;;
  esac
done

if [[ ! -d "$SOURCE_ROOT" ]]; then
  echo "错误: 未找到 skills 源目录: $SOURCE_ROOT" >&2
  exit 1
fi

if [[ -z "$SKILL_ROOT" ]]; then
  case "$AGENT" in
    dsh)         SKILL_ROOT=".dsh/skills" ;;
    claude)      SKILL_ROOT=".claude/skills" ;;
    cursor)      SKILL_ROOT=".cursor/skills" ;;
    codex|agents) SKILL_ROOT=".agents/skills" ;;
    antigravity) SKILL_ROOT=".agent/skills" ;;
    windsurf)    SKILL_ROOT=".windsurf/skills" ;;
    auto)
      PROBE_BASE="$PROJECT_DIR"
      [[ "$IS_GLOBAL" -eq 1 ]] && PROBE_BASE="$HOME"
      if   [[ -d "${PROBE_BASE}/.dsh" ]]; then      SKILL_ROOT=".dsh/skills"
      elif [[ -d "${PROBE_BASE}/.claude" ]]; then   SKILL_ROOT=".claude/skills"
      elif [[ -d "${PROBE_BASE}/.cursor" ]]; then   SKILL_ROOT=".cursor/skills"
      elif [[ -d "${PROBE_BASE}/.agent" ]]; then    SKILL_ROOT=".agent/skills"
      elif [[ -d "${PROBE_BASE}/.agents" ]]; then   SKILL_ROOT=".agents/skills"
      elif [[ -d "${PROBE_BASE}/.windsurf" ]]; then SKILL_ROOT=".windsurf/skills"
      else                                          SKILL_ROOT=".agents/skills"
      fi
      echo "[INFO] 自动选择 Skill 目录: ${SKILL_ROOT}"
      ;;
    *)
      echo "错误: 不支持的 --agent 值: ${AGENT}" >&2
      exit 1
      ;;
  esac
fi

if [[ -z "$TARGET_DIR" ]]; then
  if [[ "$IS_GLOBAL" -eq 1 ]]; then
    TARGET_DIR="${HOME}/${SKILL_ROOT}"
  else
    TARGET_DIR="${PROJECT_DIR}/${SKILL_ROOT}"
  fi
fi

mkdir -p "$TARGET_DIR"

count=0
for dir in "$SOURCE_ROOT"/*/; do
  name="$(basename "$dir")"
  if [[ -n "$ONLY_SKILLS" ]] && [[ ",${ONLY_SKILLS}," != *",${name},"* ]]; then
    continue
  fi
  dest="${TARGET_DIR}/${name}"
  rm -rf "$dest"
  cp -R "$dir" "$dest"
  echo "[OK] 已安装 Skill: ${name} -> ${dest}"
  count=$((count + 1))
done

scope="项目级（Project，推荐）"
[[ "$IS_GLOBAL" -eq 1 ]] && scope="全局（Global）"
echo ""
echo "✅ FleaScout 安装完成！共安装 ${count} 个 Skill（范围：${scope} -> ${TARGET_DIR}）。"
echo "⚠️  使用前请确保："
echo "   1. 已安装并启动 ego lite 浏览器，且当前 Agent 已加载 /ego-browser skill；"
echo "   2. 已在 ego lite 浏览器中手动登录需要搜索的目标平台（闲鱼必须登录；Carousell/Price/eBay 建议登录）。"
