---
name: commit
description: Create a local conventional commit for WorkshopHub with the Jira number (e.g. WH-2) taken from the branch name. Use when the user asks to commit, save their work to git, or write a commit message. Never pushes.
---

# Commit

Create one local commit that the user has approved, then stop.

## Hard rules

- Never commit on `main`.
- Never push, even if the branch has an upstream.
- Never use `--no-verify` or `-n`, or bypass the hooks in any other way.
- Never commit secrets.
- Never commit without the user's approval of both the message and the file list.

## Steps

### 1. Check the branch

```sh
git branch --show-current
```

If the output is `main` or empty (detached HEAD), refuse and stop. Explain why, and suggest a branch named `wh-<number>-<description>`, such as `wh-2-session-registration`. Do not create it unless the user asks.

### 2. Find the Jira number

Look for `wh-<number>` in the branch name, ignoring case, and write it in uppercase: `wh-2-session-registration` gives `WH-2`.

If there is none (for example `wh-fix-login`), ask the user for it. Never guess or invent one.

### 3. Show the changes

```sh
git status --short --branch
git diff --stat
git diff --cached --stat
```

If there is nothing to commit, say so and stop. Otherwise read the full diff and any untracked files you may include, then give the user a summary of one to three lines.

Do not open files that are likely to hold secrets (see step 4).

### 4. Choose the files

- If files are already staged, commit exactly those. Mention any unstaged changes that will be left out.
- If nothing is staged, pick the files that belong to one logical change. If the changes are unrelated, propose separate commits.
- Leave out anything unrelated or unclear, and tell the user.

Never include:

- `.env` or `.env.*` files, except `.env.example` with placeholder values
- `*.pem`, `*.key`, `*.p12`, or credential files
- `*.sqlite` databases
- any file containing a real token, password, API key, or private key. Check config files such as `.mcp.json` closely.

If a secret is already staged, stop and tell the user the file and line, without repeating the value.

### 5. Suggest a message and confirm

Format:

```
<type>(<optional scope>): WH-<number> <subject>
```

- Types: `feat`, `fix`, `bug`, `chore` only. The message must start with one of them (team norm 4 in `CLAUDE.md`).
- Scope: `api` or `app` when only that package changes; otherwise leave it out
- The Jira number comes first in the description, right after the type, as a prefix of the subject.
- Subject: imperative, starts in lowercase, no final period
- First line: 72 characters or fewer
- Add a body only when the reason for the change is not obvious
- Do not add `Co-Authored-By` or other Claude attribution lines. The commit carries only the user's identity.

Example: `feat(app): WH-2 show session capacity as a fraction`

Show the user the exact message, including any body or trailers, and the exact file list. Wait for approval. If either one changes, confirm again.

### 6. Stage and check for secrets

Stage only the approved files, by path. Never use `git add .`, `git add -A`, or `git commit -a`. Skip `git add` if the files were already staged.

```sh
git add -- <path> <path>
git diff --cached --name-only
```

The list must match what the user approved. Review the staged diff for secrets. If `gitleaks` is installed, also run:

```sh
gitleaks protect --staged --config security/.gitleaks.toml --redact
```

If anything looks like a secret, stop and do not commit.

### 7. Commit

Run `git commit` with the approved message.

The pre-commit hook checks the branch name and the structure of `spdd/prompt/` files. If it fails, show the error and stop. Suggest a fix, but do not bypass the hook or change unrelated files to make it pass.

### 8. Stop

```sh
git log -1 --stat
git status --short --branch
```

Report the commit hash and message, and say that nothing was pushed. Do not push or open a pull request.
