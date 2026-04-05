#!/usr/bin/env bash
# install-skills.sh
# Copies qa-discover and qa-execute into .claude/skills/ (project-level).
# Safe to re-run — replaces existing copies.

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TARGET="$SCRIPT_DIR/.claude/skills"

mkdir -p "$TARGET"

echo "Installing skills to $TARGET ..."

for skill in qa-discover qa-execute; do
  dest="$TARGET/$skill"
  rm -rf "$dest"
  cp -r "$SCRIPT_DIR/$skill" "$dest"
  echo "  ✓ $skill"
done

echo "Done. Skills available at .claude/skills/"
