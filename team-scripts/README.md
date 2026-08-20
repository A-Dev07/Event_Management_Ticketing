# Team push scripts — how to use

Five scripts, one per member. Each commits **only that member's files** as
several logical commits and pushes them under that member's own GitHub
account. Commit timestamps are spread across the **last ~3 days** (standard
git `GIT_AUTHOR_DATE` — if you'd rather use real time, delete the two
`GIT_*_DATE` lines near the bottom of your script).

| Step | Script | Role | OS |
|---|---|---|---|
| 1 | `run-1-BE1-backend-core.ps1` | Backend core — config, models, auth, events | Windows |
| 2 | `run-2-BE2-payments-tickets.sh` | Payments, bookings, tickets | **macOS** |
| 3 | `run-3-FE1-frontend-core.ps1` | Frontend core, design system, public pages | Windows |
| 4 | `run-4-FE2-dashboards.ps1` | User / organizer / admin dashboards | Windows |
| 5 | `run-5-DEV-devops-final.ps1` | Docker, CI, docs + final sweep | Windows |

> **The order is not optional.** Each script syncs with GitHub before adding
> its own slice. Run 1 → 2 → 3 → 4 → 5, and each member waits for the
> previous one to say "done" in the group chat before starting.

---

## One-time setup (before anyone runs anything)

1. **One member creates the repo** on GitHub — *empty*: no README, no
   .gitignore, no license.
2. That member adds the other four as **collaborators**
   (repo → Settings → Collaborators). **Everyone must accept the email
   invite** — an unaccepted invite is the #1 cause of a failed push.
3. Everyone installs **Git**:
   - Windows: https://git-scm.com/download/win (defaults are fine — this
     includes Git Credential Manager for the browser sign-in)
   - macOS: run `xcode-select --install` in Terminal, or `brew install git`
4. Everyone finds their **GitHub no-reply email**: GitHub → Settings →
   Emails → it looks like `12345678+username@users.noreply.github.com`.
   Using it is what makes the commits count on your contribution graph.
5. Share the project as a zip **with hidden files included**
   (`.gitignore`, `.github/`, `.env.example` must survive the zip).
   `node_modules/` and `client/dist/` can be excluded — they're ignored anyway.

## Running it — Windows (steps 1, 3, 4, 5)

1. Extract the zip. Open the `eventhub` folder in File Explorer.
2. Click the address bar, type `powershell`, press Enter.
3. Run your script (example for step 1):

   ```powershell
   powershell -ExecutionPolicy Bypass -File team-scripts\run-1-BE1-backend-core.ps1
   ```

4. Answer the prompts: repo URL → your name → your GitHub no-reply email.
5. The script shows its commit plan — type `YES`.
6. A browser window pops up for GitHub sign-in on the first push. Sign in, done.
7. Tell the next member to go.

## Running it — macOS (step 2, backend/payments)

1. Extract the zip. Open Terminal, `cd` into the `eventhub` folder.
2. Run:

   ```bash
   bash team-scripts/run-2-BE2-payments-tickets.sh
   ```

3. Same prompts, type `YES` at the plan.
4. Auth on Mac: when git asks for a password, paste a **Personal Access
   Token** (github.com → Settings → Developer settings → Tokens, `repo`
   scope) — your account password will not work. Or run `gh auth login`
   first if you have the GitHub CLI.

## Verify when all five are done

- Repo shows **20 commits** spread over the last ~3 days
- Insights → Contributors lists **all five members**
- No `.env`, no `node_modules/` anywhere in the repo

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Push failed` / rejected | Someone ran out of order. Run `git pull --rebase origin main` then `git push -u origin main` in the project folder. |
| `403` on push | You haven't accepted the collaborator invite — check your email. |
| "remote looks empty" warning on steps 2–5 | The previous member hasn't pushed yet. Wait, then re-run. |
| Script says `.gitignore` missing | Your zip dropped hidden files. Re-zip/re-extract with hidden files. |
| Ran it twice | Safe — already-pushed commits are skipped, nothing duplicates. |
| PowerShell blocks the script | Use the exact `-ExecutionPolicy Bypass` command above. |
