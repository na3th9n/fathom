# How we work on Fathom

This applies to people and AI sessions alike.

## Set up once

1. `npm install` (this also turns on the git hooks), then `npx playwright install chromium` for the browser tests.
2. `brew install gitleaks`. Commits are refused without it.
3. Use your GitHub noreply address for commits: `git config user.email <id>+<name>@users.noreply.github.com`.
4. Install Claude Code and sign in. The review before each push uses it.

## Every change

1. **One task per session, one session per branch.** Before starting, `git fetch` and check that `main` hasn't moved. Two sessions must not work on the same files.
2. **Bugs start with a failing test.** Write a test that shows the bug, watch it fail, then fix it.
3. **Run the checks:** `npm run build`, `npm test` and `npm run test:browser` (several minutes). For anything visible, also look at it at desktop and phone width (375x812).
4. **Commit.** The pre-commit hook checks for secrets, private files and personal emails.
5. **Review.** `npm run review`, or just push and it runs by itself. Fix every 🟥. 🟨 and ⬜ can wait, but mention them in the summary.
6. **Push, then wait for CI to be green** before merging to `main`. `main` is what players get.
7. **Report briefly:** what works now, what to try, what is risky or untested. Update `AGENTS.md` if a rule or the layout changed.

## What runs when

| When | What | If it fails |
|---|---|---|
| Every commit | `.githooks/pre-commit` and `commit-msg`: secrets, private files, personal emails (in the change, the message and the commit author) | The commit is refused |
| Every push | `.githooks/pre-push`: independent review by Opus (`.claude/agents/code-reviewer.md`) | The push is refused |
| Every push, on GitHub | `.github/workflows/ci.yml`: build, unit tests, browser tests, dependency audit, full-history secret and privacy scan, test of the hook itself | Red mark on GitHub; don't merge |

- **The review runs on your computer**, on your Claude subscription. No API key is stored on GitHub. A commit range that passed is remembered, so pushing it again is instant.
- **AI sessions:** run `npm run review` first with a long timeout, then `git push`.
- **Emergency skip:** `SKIP_REVIEW=1 git push`. Say so in the summary. Never skip the pre-commit hook with `--no-verify`.

## Tests

| Kind | Where | Covers |
|---|---|---|
| Unit | `tests/*.test.ts`, `npm test` | Map data, hit-testing, distances |
| Browser | `tests/browser/*.spec.ts`, `npm run test:browser` | Spyglass glow and charging, leaving or restarting mid-run, the last life in Master, corrupt saved settings, every deck played to the end (`tests/play-all.js`) |
| By hand | `tests/smoke-browser.js`, pasted into the console | Playing a deck, progress total |

The browser tests start their own dev server on port 5299 and draw the map in software, so they are slow. Run one with `npx playwright test -g "part of its name"`. Phone width and sound are still checked by hand.

## Private notes

Plans that shouldn't be public go in `docs/private/`, which is gitignored and blocked by the hook. They exist only on your computer, so back them up. Everything else in this repo, including GitHub issues, is public.
