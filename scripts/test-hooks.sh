#!/usr/bin/env bash
# Proves the pre-commit hook blocks what it should and lets a clean commit through.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
git init -q; git config user.name test; git config user.email 1+test@users.noreply.github.com; git config commit.gpgsign false
mkdir -p .githooks scripts; cp "$root/.gitleaks.toml" .; cp "$root"/.githooks/{pre-commit,commit-msg} .githooks/; cp "$root/scripts/check-privacy.sh" scripts/
git config core.hooksPath .githooks
git add . && git commit -qm init

fail=0
# expect <blocked|allowed> <name> <file> <content>
expect() {
  mkdir -p "$(dirname "$3")"; printf '%s\n' "$4" > "$3"; git add -f "$3"
  if git commit -qm test >/dev/null 2>&1; then got=allowed; git reset -q --soft HEAD~1; else got=blocked; fi
  if [ "$got" = "$1" ]; then echo "ok: $2 $got"; else echo "FAIL: $2 was $got, expected $1"; fail=1; fi
  git reset -q -- "$3"; rm -f "$3"
}
# Fakes are put together at run time so this file never contains one.
rand() { LC_ALL=C tr -dc "$1" < <(head -c 20000 /dev/urandom) | cut -c1-"$2"; }
at='@'
expect blocked "AWS key" leak.ts "const k = \"AKIA$(rand 'A-Z2-7' 16)\";"
expect blocked "GitHub token" leak.ts "const t = \"ghp_$(rand 'A-Za-z0-9' 36)\";"
expect blocked "personal email" leak.ts "// ask someone${at}gmail.com"
expect blocked ".env file" .env.local "X=1"
expect blocked "private doc" docs/private/plan.md "secret plan"
expect allowed ".env.example" .env.example "KEY="
expect allowed "clean file" ok.ts "export const x = 1;"
echo 1 > m.ts; git add m.ts
if git commit -qm "thanks someone${at}gmail.com" >/dev/null 2>&1; then echo "FAIL: email in message was allowed"; fail=1; else echo "ok: email in message blocked"; fi
git reset -q -- m.ts; rm -f m.ts
git config user.email "someone${at}example.com"
expect blocked "real email as commit author" ok.ts "export const x = 1;"
exit $fail
