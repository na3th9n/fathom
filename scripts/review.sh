#!/usr/bin/env bash
# Independent review (Opus) of the commits about to be pushed.
#   npm run review              origin/main..HEAD
#   scripts/review.sh BASE TIP  any range
# Exit 0 = passed, 1 = blocked or could not run. A passed range is remembered, so pushing it again is instant.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
tip=$(git rev-parse "${2:-HEAD}^{commit}")
base=$(git merge-base "${1:-origin/main}" "$tip")
[ "$base" != "$tip" ] || { echo "review: nothing new to review"; exit 0; }

done_file="$(git rev-parse --git-path reviewed-ranges)"
# Same tip, reviewed from the same or an earlier starting point: already covered.
while IFS= read -r line; do
  [ "${line#*..}" = "$tip" ] || continue
  if git merge-base --is-ancestor "${line%%..*}" "$base" 2>/dev/null; then echo "review: already passed for ${tip:0:7}"; exit 0; fi
done < <(cat "$done_file" 2>/dev/null || true)

if ! command -v claude >/dev/null 2>&1; then
  echo "review: the claude command is not installed, so the review can't run. To push without it: SKIP_REVIEW=1 git push" >&2; exit 1
fi
echo "review: Opus is reviewing ${base:0:7}..${tip:0:7} (usually a few minutes)..." >&2
if ! out=$(claude -p "Review the commit range $base..$tip. The working tree may differ from what is being pushed: confirm findings with git show $tip:<path>." --agent code-reviewer --model opus \
  --allowedTools "Read" "Grep" "Glob" "Bash(git diff:*)" "Bash(git log:*)" "Bash(git show:*)" \
  --disallowedTools "Edit" "Write" "NotebookEdit" "Bash(git * --output*)" </dev/null); then
  echo "$out" >&2; echo "review: the reviewer could not finish. Try again, or push without it: SKIP_REVIEW=1 git push" >&2; exit 1
fi
echo "$out"
if [ "$(printf '%s\n' "$out" | grep -v '^[[:space:]]*$' | tail -1 | tr -d '*` \r')" = "VERDICT:PASS" ]; then echo "$base..$tip" >> "$done_file"; exit 0; fi
echo "review: not passed. Fix the red findings and commit, then push again. To push anyway: SKIP_REVIEW=1 git push" >&2
exit 1
