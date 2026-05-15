#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cd "$TMP"
git init >/dev/null
git config user.email "smoke@example.com"
git config user.name "Smoke Test"

cat > package.json <<'JSON'
{
  "name": "smoke-project",
  "version": "1.0.0",
  "scripts": {
    "typecheck": "node -e \"process.exit(0)\"",
    "build": "node -e \"process.exit(0)\"",
    "test": "node -e \"process.exit(0)\""
  }
}
JSON

mkdir -p src
echo "console.log('hello');" > src/index.js
git add .
git commit -m "initial" >/dev/null

node "$ROOT/dist/cli.js" init
echo "console.log('updated');" > src/index.js
node "$ROOT/dist/cli.js" verify

test -f AGENT_TASK_VERIFICATION_REPORT.md
test -f agent-task-verification-report.json

node "$ROOT/dist/cli.js" verify --base definitely-not-a-ref
node -e "const r=require('./agent-task-verification-report.json'); if (!r.warnings.some((w) => w.includes('Base ref could not be resolved: definitely-not-a-ref. Review the base ref and rerun verification.'))) process.exit(1);"

echo "Smoke test passed"
