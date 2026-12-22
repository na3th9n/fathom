#!/usr/bin/env bash
# Finds private files and personal email addresses.
#   --staged    the commit being made (pre-commit hook)
#   --message F the commit message in file F (commit-msg hook)
#   --history   every commit and every tracked file (CI)
# Never prints the address it found: CI logs are public.
set -euo pipefail
mode=${1:?use --staged, --message or --history}
private='(^|/)\.env($|\.)|^docs/private/|^\.claude/(launch|settings\.local)\.json$|(^|/)CLAUDE\.local\.md$'
example='(^|/)\.env\.(example|sample|template)$'
mail='[A-Za-z0-9._%+-]+@(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|proton|protonmail)\.[A-Za-z.]{2,}'
safe='(@users\.noreply\.github\.com|^noreply@(github|anthropic)\.com)$'
fail=0
bad() { echo "privacy check: $1" >&2; fail=1; }

if [ "$mode" = --staged ]; then
  files=$(git diff --cached --name-only --diff-filter=ACMR | grep -E "$private" | grep -vE "$example" || true)
  [ -z "$files" ] || bad "private files must not be committed: $files"
  hits=$(git diff --cached -U0 --no-color | grep -E '^\+' | grep -ciE "$mail" || true)
  [ "$hits" = 0 ] || bad "a personal email address is in the staged changes. Remove it."
  for who in GIT_AUTHOR_IDENT GIT_COMMITTER_IDENT; do
    addr=$(git var "$who" | sed -E 's/.*<(.*)>.*/\1/')
    echo "$addr" | grep -qE "$safe" || { bad "this commit would publish your real email. Use your GitHub noreply address (GitHub > Settings > Emails), then: git config user.email <that address>"; break; }
  done
elif [ "$mode" = --message ]; then
  if grep -v '^#' "$2" | grep -qiE "$mail"; then bad "a personal email address is in the commit message. Remove it."; fi
else
  files=$(git log --format= --name-only HEAD | sort -u | grep -E "$private" | grep -vE "$example" | grep -vxF '.claude/launch.json' || true)   # launch.json: harmless, in early history
  [ -z "$files" ] || bad "private files are in the history: $files"
  hits=$(git log -p -m -U0 --no-color --format='commit %h%n%B' HEAD -- . ':!package-lock.json' | awk '/^commit [0-9a-f]+$/ { c = $2 } { print c " " $0 }' | grep -iE "$mail" | cut -d' ' -f1 | sort -u | tr '\n' ' ' || true)
  [ -z "$hits" ] || bad "a personal email address appears in commit(s): $hits"
  while read -r sha author committer; do
    for addr in "$author" "$committer"; do
      echo "$addr" | grep -qE "$safe" || { bad "commit $sha uses an email that isn't a noreply address"; break; }
    done
  done < <(git log --format='%h %ae %ce' HEAD)
fi
exit $fail
