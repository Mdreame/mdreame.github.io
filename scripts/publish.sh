#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "==> 初始化 Git 仓库"
  git init -b main
  git remote add origin git@github.com:Mdreame/mdreame.github.io.git
fi

if ! git remote get-url origin >/dev/null 2>&1; then
  echo "错误：尚未关联 GitHub 远端仓库，请执行："
  echo "  git remote add origin git@github.com:Mdreame/mdreame.github.io.git"
  exit 1
fi

if [ -z "$(git status --porcelain)" ]; then
  echo "==> 没有新的改动，直接推送"
else
  git add -A
  message="${1:-更新笔记 $(date '+%Y-%m-%d %H:%M')}"
  git commit -m "$message"
fi

echo "==> 推送到 GitHub（之后由 GitHub Actions 自动构建发布）"
git push -u origin main

REMOTE_URL="$(git remote get-url origin)"
REPO_SLUG="$(echo "$REMOTE_URL" | sed -E 's#.*github\.com[:/]([^/]+/[^/]+)$#\1#' | sed -E 's#\.git$##')"
if [ "$REPO_SLUG" = "Mdreame/mdreame.github.io" ]; then
  SITE_URL="https://mdreame.github.io/"
else
  SITE_URL="https://mdreame.github.io/${REPO_SLUG#*/}/"
fi

echo ""
echo "发布已触发："
echo "  构建进度  https://github.com/$REPO_SLUG/actions"
echo "  网站地址  $SITE_URL"
