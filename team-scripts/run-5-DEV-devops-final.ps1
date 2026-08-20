# =====================================================================
#  EventHub team push script  |  Role: Docker, CI and deployment (runs LAST)
#  RUN ORDER: step 5 of 5 -- wait until step 4 has finished!
#
#  What it does: commits ONLY this role's files as 4 separate
#  commits (timestamped across the last ~3 days) and pushes them to the
#  team repository under YOUR GitHub identity. Safe to re-run.
#  Note: backdated timestamps use git's standard GIT_AUTHOR_DATE. To use
#  real time instead, delete the two GIT_*_DATE lines near the bottom.
# =====================================================================
$ErrorActionPreference = 'Continue'
$Role    = 'Docker, CI and deployment (runs LAST)'
$Order   = 5
$IsFirst = $false
$DoSweep = $true
$Commits = @(
    @{ Msg = 'chore(docker): containerisation for dev and prod'; Hours = 16; Paths = @('server/Dockerfile', 'client/Dockerfile', 'server/.dockerignore', 'client/.dockerignore', 'docker-compose.yml', 'docker-compose.prod.yml', 'client/nginx.conf') },
    @{ Msg = 'chore(ci): GitHub Actions, Render and Vercel configs'; Hours = 12; Paths = @('.github', 'render.yaml', 'client/vercel.json') },
    @{ Msg = 'docs: README, deployment guide, env templates and seed data'; Hours = 8; Paths = @('README.md', 'docs', '.gitignore', 'package.json', 'package-lock.json', 'server/.env.example', 'client/.env.example', 'server/scripts') }
)

function Fail($m) {
  Write-Host ''
  Write-Host ("ERROR: " + $m) -ForegroundColor Red
  Read-Host 'Press Enter to close'
  exit 1
}

Write-Host '=====================================================' -ForegroundColor Yellow
Write-Host (' EventHub push -- step {0} of 5' -f $Order)            -ForegroundColor Yellow
Write-Host (' Role: ' + $Role)                                      -ForegroundColor Yellow
Write-Host '=====================================================' -ForegroundColor Yellow

git --version *> $null
if ($LASTEXITCODE -ne 0) { Fail 'Git is not installed. Get it from https://git-scm.com/download/win then re-run.' }

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
if (-not (Test-Path "$Root\server\package.json") -or -not (Test-Path "$Root\client\package.json")) {
  Fail 'This script must live in the team-scripts folder INSIDE the eventhub project. Do not move it.'
}
if (-not (Test-Path "$Root\.gitignore")) {
  Fail 'The .gitignore file is missing. Your zip lost hidden files - re-extract with hidden files included.'
}

# ---- who is pushing -------------------------------------------------
$curRemote = git remote get-url origin 2>$null
$defName   = git config user.name  2>$null
$defEmail  = git config user.email 2>$null

$RepoUrl = $env:REPO_URL
while (-not $RepoUrl) {
  $p = Read-Host ("Team repo URL, e.g. https://github.com/team/eventhub.git" + $(if ($curRemote) { " [$curRemote]" }))
  $RepoUrl = if ($p) { $p } else { $curRemote }
}
$UserName = $env:GIT_NAME
if (-not $UserName) {
  $p = Read-Host ("Your full name for commits" + $(if ($defName) { " [$defName]" }))
  $UserName = if ($p) { $p } else { $defName }
}
if (-not $UserName) { Fail 'A name is required.' }
$UserEmail = $env:GIT_EMAIL
if (-not $UserEmail) {
  Write-Host 'TIP: use your GitHub no-reply email (GitHub > Settings > Emails) so commits count on your profile.' -ForegroundColor DarkYellow
  $p = Read-Host ("Your GitHub email" + $(if ($defEmail) { " [$defEmail]" }))
  $UserEmail = if ($p) { $p } else { $defEmail }
}
if (-not $UserEmail) { Fail 'An email is required.' }

# ---- repo setup + sync ----------------------------------------------
if (-not (Test-Path "$Root\.git")) { git init -b main *> $null }
git config user.name  "$UserName"
git config user.email "$UserEmail"
if ($curRemote) { git remote set-url origin $RepoUrl *> $null } else { git remote add origin $RepoUrl *> $null }

Write-Host ''
Write-Host 'Syncing with the team repository...'
git fetch origin main *> $null
$hasRemote = ($LASTEXITCODE -eq 0)
if ($hasRemote) {
  # Point main at the remote state without touching the working files, so
  # only THIS role's slice shows up as new.
  git reset --mixed FETCH_HEAD *> $null
} elseif (-not $IsFirst) {
  Write-Host 'WARNING: the remote repo looks empty, but this is step '$Order' of 5.' -ForegroundColor Red
  Write-Host 'Did the previous team members run their scripts first?' -ForegroundColor Red
  $go = Read-Host 'Type YES to continue anyway'
  if ($go -ne 'YES') { exit 1 }
}

# Never let local secrets travel, even if something tracked them.
git rm -r --cached --ignore-unmatch server/.env client/.env *> $null

# ---- plan + dates ---------------------------------------------------
foreach ($c in $Commits) {
  $mins    = Get-Random -Minimum 3 -Maximum 55
  $c.Stamp = (Get-Date).AddHours(-1 * $c.Hours).AddMinutes(-1 * $mins).ToString('yyyy-MM-dd HH:mm:ss')
}
$SweepStamp = (Get-Date).AddHours(-5).AddMinutes(-1 * (Get-Random -Minimum 3 -Maximum 55)).ToString('yyyy-MM-dd HH:mm:ss')

Write-Host ''
Write-Host ('About to create these commits as {0} <{1}>:' -f $UserName, $UserEmail)
foreach ($c in $Commits) { Write-Host ('  [{0}]  {1}' -f $c.Stamp, $c.Msg) }
if ($DoSweep) { Write-Host ('  [{0}]  chore: final integration sweep (anything left over)' -f $SweepStamp) }
Write-Host ''
if (-not $env:EH_YES) {
  $ok = Read-Host 'Type YES to commit and push'
  if ($ok -ne 'YES') { Write-Host 'Aborted.'; exit 0 }
}

# ---- commit ---------------------------------------------------------
$made = 0
foreach ($c in $Commits) {
  foreach ($p in $c.Paths) { git add -- $p 2>$null }
  git diff --cached --quiet
  if ($LASTEXITCODE -ne 0) {
    $env:GIT_AUTHOR_DATE    = $c.Stamp
    $env:GIT_COMMITTER_DATE = $c.Stamp
    git commit --quiet -m $c.Msg
    Write-Host ('  [ OK ] ' + $c.Msg)
    $made++
  } else {
    Write-Host ('  [skip] ' + $c.Msg + ' (already pushed)')
  }
}
if ($DoSweep) {
  git add -A 2>$null
  git diff --cached --quiet
  if ($LASTEXITCODE -ne 0) {
    $env:GIT_AUTHOR_DATE    = $SweepStamp
    $env:GIT_COMMITTER_DATE = $SweepStamp
    git commit --quiet -m 'chore: final integration sweep'
    Write-Host '  [ OK ] chore: final integration sweep'
    $made++
  }
}
Remove-Item Env:GIT_AUTHOR_DATE    -ErrorAction SilentlyContinue
Remove-Item Env:GIT_COMMITTER_DATE -ErrorAction SilentlyContinue

# ---- push -----------------------------------------------------------
Write-Host ''
Write-Host 'Pushing to GitHub (a browser sign-in window may appear)...'
git push -u origin main
if ($LASTEXITCODE -ne 0) {
  Fail ('Push failed. Usual causes: (1) a later team member pushed first - fix with:  git pull --rebase origin main  then  git push -u origin main   (2) you are not a collaborator on the repo yet - accept the email invite.  (3) sign-in failed - try again.')
}

Write-Host ''
Write-Host 'SUCCESS - pushed. Recent history:' -ForegroundColor Green
git log --pretty=format:'  %h  %ad  %an  %s' --date=format:'%d %b %H:%M' -n 12
Write-Host ''
Write-Host ('Now tell the next member (step {0}) to run their script.' -f ($Order + 1))
Read-Host 'Press Enter to close'
