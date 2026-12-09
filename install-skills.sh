#!/usr/bin/env bash
# FleaScout 一键安装脚本（macOS / Linux）
# 默认安装到「项目级」目录（./.dsh/skills），推荐优先使用项目级安装以避免污染全局环境。
#
# 用法示例：
#   ./install-skills.sh                              # 安装到当前目录 ./.dsh/skills（默认推荐）
#   ./install-skills.sh --project /path/to/workspace # 安装到指定项目目录
#   ./install-skills.sh --skill-root .agents/skills  # 安装到项目级 .agents/skills
#   ./install-skills.sh --global                     # 可选：显式安装到全局 ~/.dsh/skills

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_ROOT="${SCRIPT_DIR}/skills"

PROJECT_DIR="$(pwd)"
SKILL_ROOT=".dsh/skills"
IS_GLOBAL=0
TARGET_DIR=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --project)
      PROJECT_DIR="$2"
      shift 2
      ;;
    --skill-root)
      SKILL_ROOT="$2"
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
      echo "用法: $0 [--project <dir>] [--skill-root <.dsh/skills|.agents/skills>] [--global] [--target <dir>]"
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
  dest="${TARGET_DIR}/${name}"
  rm -rf "$dest"
  cp -R "$dir" "$dest"
  echo "[OK] 已安装 Skill: ${name} -> ${dest}"
  count=$((count + 1))
done

scope="项目级（Project，推荐）"
[[ "$IS_GLOBAL" -eq 1 ]] && scope="全局（Global）"
echo ""
echo "✅ FleaScout 安装完成！共安装 ${count} 个 Skill（范围：${scope}）。"
echo "⚠️  使用前请确保："
echo "   1. 已安装并启动 ego lite 浏览器，且当前 Agent 已加载 /ego-browser skill；"
echo "   2. 已在 ego lite 浏览器中手动登录需要搜索的目标平台（如闲鱼、Carousell、eBay 等）。"
