#!/bin/sh
set -eu

BACKUP_REPO_URL="${BACKUP_REPO_URL:-https://github.com/jnymrks/todo_app_backup.git}"
BACKUP_WORKDIR="${BACKUP_WORKDIR:-/tmp/todo_app_backup_repo}"
BACKUP_KEEP_LOCAL="${BACKUP_KEEP_LOCAL:-false}"
MONGO_URI="${MONGO_URI:-mongodb://mongo:27017/todo_app}"
BACKUP_DATE="$(date +%F)"
ARCHIVE_NAME="todo_app_backup_${BACKUP_DATE}.tar.gz"
TMP_DIR="$(mktemp -d)"

cleanup() {
  rm -rf "$TMP_DIR"
  if [ "$BACKUP_KEEP_LOCAL" != "true" ]; then
    rm -rf "$BACKUP_WORKDIR"
  fi
}
trap cleanup EXIT

if ! command -v mongodump >/dev/null 2>&1; then
  echo "mongodump is required but was not found." >&2
  exit 1
fi

if ! command -v git >/dev/null 2>&1; then
  echo "git is required but was not found." >&2
  exit 1
fi

if [ -d "$BACKUP_WORKDIR/.git" ]; then
  git -C "$BACKUP_WORKDIR" pull --ff-only
else
  rm -rf "$BACKUP_WORKDIR"
  git clone "$BACKUP_REPO_URL" "$BACKUP_WORKDIR"
fi

mongodump --uri "$MONGO_URI" --out "$TMP_DIR/dump"
tar -czf "$BACKUP_WORKDIR/$ARCHIVE_NAME" -C "$TMP_DIR" dump

git -C "$BACKUP_WORKDIR" add "$ARCHIVE_NAME"

if git -C "$BACKUP_WORKDIR" diff --cached --quiet; then
  echo "No backup changes to commit."
  exit 0
fi

git -C "$BACKUP_WORKDIR" commit -m "Backup ${BACKUP_DATE}"
git -C "$BACKUP_WORKDIR" push

echo "Backup completed: $ARCHIVE_NAME"
