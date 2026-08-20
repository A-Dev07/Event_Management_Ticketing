#!/usr/bin/env bash
# =====================================================================
#  EventHub team push script (macOS)  |  Role: Payments, bookings and tickets
#  RUN ORDER: step 2 of 5 -- wait until step 1 (BE1) has finished!
#
#  Commits ONLY this role's files as 4 separate commits, timestamped
#  across the last ~3 days, and pushes them under YOUR GitHub identity.
#  Safe to re-run. Backdating uses git's standard GIT_AUTHOR_DATE; for
#  real-time stamps delete the two export GIT_*_DATE lines below.
# =====================================================================
set -u
ROLE="Payments, bookings and tickets"; ORDER=2

MSGS=("feat(bookings): booking engine with atomic seat reservation" "feat(payments): Stripe integration and webhook fulfilment" "feat(tickets): signed QR codes, PDF tickets and email delivery" "feat(reports): organizer and admin analytics with CSV export")
HOURS=(50 47 44 41)
PATHS_0="server/models/Booking.js server/models/Coupon.js server/services/seat.service.js server/validators/booking.validator.js server/controllers/booking.controller.js server/routes/booking.routes.js server/controllers/coupon.controller.js server/routes/coupon.routes.js"
PATHS_1="server/models/Payment.js server/services/stripe.service.js server/services/payment.service.js server/controllers/payment.controller.js server/routes/payment.routes.js"
PATHS_2="server/services/qr.service.js server/services/pdf.service.js server/services/mail.service.js"
PATHS_3="server/controllers/report.controller.js server/routes/report.routes.js"

fail() { echo; echo "ERROR: $1"; exit 1; }

command -v git >/dev/null 2>&1 || fail "Git is not installed. Run: xcode-select --install"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
[ -f server/package.json ] && [ -f client/package.json ] || fail "Run this from inside the eventhub project (keep it in team-scripts/)."
[ -f .gitignore ] || fail ".gitignore is missing - your zip lost hidden files; re-extract."

echo "====================================================="
echo " EventHub push -- step $ORDER of 5"
echo " Role: $ROLE"
echo "====================================================="

CUR_REMOTE="$(git remote get-url origin 2>/dev/null || true)"
DEF_NAME="$(git config user.name 2>/dev/null || true)"
DEF_EMAIL="$(git config user.email 2>/dev/null || true)"

REPO_URL="${REPO_URL:-}"
while [ -z "$REPO_URL" ]; do
  read -r -p "Team repo URL, e.g. https://github.com/team/eventhub.git ${CUR_REMOTE:+[$CUR_REMOTE]}: " a
  REPO_URL="${a:-$CUR_REMOTE}"
done
GIT_NAME="${GIT_NAME:-}"
if [ -z "$GIT_NAME" ]; then
  read -r -p "Your full name for commits ${DEF_NAME:+[$DEF_NAME]}: " a; GIT_NAME="${a:-$DEF_NAME}"
fi
[ -n "$GIT_NAME" ] || fail "A name is required."
GIT_EMAIL="${GIT_EMAIL:-}"
if [ -z "$GIT_EMAIL" ]; then
  echo "TIP: use your GitHub no-reply email (GitHub > Settings > Emails) so commits count on your profile."
  read -r -p "Your GitHub email ${DEF_EMAIL:+[$DEF_EMAIL]}: " a; GIT_EMAIL="${a:-$DEF_EMAIL}"
fi
[ -n "$GIT_EMAIL" ] || fail "An email is required."

[ -d .git ] || git init -b main >/dev/null 2>&1
git config user.name  "$GIT_NAME"
git config user.email "$GIT_EMAIL"
if [ -n "$CUR_REMOTE" ]; then git remote set-url origin "$REPO_URL"; else git remote add origin "$REPO_URL"; fi

echo; echo "Syncing with the team repository..."
if git fetch origin main >/dev/null 2>&1; then
  git reset --mixed FETCH_HEAD >/dev/null 2>&1
else
  echo "WARNING: remote looks empty but this is step 2 - did BE1 push first?"
  read -r -p "Type YES to continue anyway: " go; [ "$go" = "YES" ] || exit 1
fi

git rm -r --cached --ignore-unmatch server/.env client/.env >/dev/null 2>&1

# BSD date on macOS, GNU date elsewhere.
stamp() {
  local h=$1 m=$2
  if date -v-1H >/dev/null 2>&1; then date -v-"$h"H -v-"$m"M "+%Y-%m-%d %H:%M:%S"
  else date -d "-$h hours -$m minutes" "+%Y-%m-%d %H:%M:%S"; fi
}

STAMPS=()
echo; echo "About to create these commits as $GIT_NAME <$GIT_EMAIL>:"
for i in "${!MSGS[@]}"; do
  s="$(stamp "${HOURS[$i]}" "$(( (RANDOM % 52) + 3 ))")"
  STAMPS+=("$s")
  echo "  [$s]  ${MSGS[$i]}"
done
echo
if [ -z "${EH_YES:-}" ]; then
  read -r -p "Type YES to commit and push: " ok; [ "$ok" = "YES" ] || { echo Aborted.; exit 0; }
fi

for i in "${!MSGS[@]}"; do
  pvar="PATHS_$i"
  for p in ${!pvar}; do git add -- "$p" 2>/dev/null || true; done
  if ! git diff --cached --quiet; then
    export GIT_AUTHOR_DATE="${STAMPS[$i]}" GIT_COMMITTER_DATE="${STAMPS[$i]}"
    git commit --quiet -m "${MSGS[$i]}"
    echo "  [ OK ] ${MSGS[$i]}"
  else
    echo "  [skip] ${MSGS[$i]} (already pushed)"
  fi
done
unset GIT_AUTHOR_DATE GIT_COMMITTER_DATE

echo; echo "Pushing to GitHub (you may be asked to sign in)..."
if ! git push -u origin main; then
  fail "Push failed. Usual causes: (1) a later member pushed first - run: git pull --rebase origin main && git push -u origin main  (2) you have not accepted the collaborator invite  (3) auth: create a Personal Access Token (github.com/settings/tokens, 'repo' scope) and use it as the password, or run 'gh auth login'."
fi

echo; echo "SUCCESS - pushed. Recent history:"
git log --pretty=format:'  %h  %ad  %an  %s' --date=format:'%d %b %H:%M' -n 10
echo; echo "Now tell FE1 (step 3) to run their script."
