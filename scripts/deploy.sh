#!/usr/bin/env bash
# Publishes the committed game: builds this commit on the server and switches the release in one step.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
  echo 'Commit changes before deploying.' >&2
  exit 1
fi
if [[ "$(git branch --show-current)" != master ]]; then
  echo 'Deploy from master.' >&2
  exit 1
fi

runtime=infiniter@91.99.204.136
site=portal.infiniter.tech
lock=/var/www/portal/.deploy-lock
previous=
switch_attempted=false

select_release() {
  ssh "$runtime" bash -s -- "$1" <<'REMOTE'
set -euo pipefail
target=${1:-}
current=/var/www/portal/current
if [[ -z "$target" ]]; then
  rm -f -- "$current"
  exit
fi
[[ "$target" == /var/www/portal/releases/* && -s "$target/index.html" ]]
scratch=$(mktemp -d /var/www/portal/.switch.XXXXXX)
trap 'rm -rf -- "$scratch"' EXIT
ln -s "$target" "$scratch/current"
mv -Tf "$scratch/current" "$current"
REMOTE
}

cleanup() {
  status=$?
  trap - EXIT INT TERM
  if [[ "$status" -ne 0 && "$switch_attempted" == true ]]; then
    echo 'Deployment failed. Restoring the previous release.' >&2
    select_release "$previous" || echo 'Restoring failed. Check /var/www/portal/current.' >&2
  fi
  ssh "$runtime" "rmdir -- $lock" || echo 'Could not release the deployment lock.' >&2
  exit "$status"
}

if ! ssh "$runtime" "mkdir -- $lock"; then
  echo 'Could not acquire the deployment lock.' >&2
  exit 1
fi
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

previous=$(ssh "$runtime" 'if test -L /var/www/portal/current; then readlink -f /var/www/portal/current; fi')

git push origin master
commit=$(git rev-parse HEAD)
release=$(ssh "$runtime" bash -s -- "$commit" <<'REMOTE'
set -euo pipefail
expected_commit=$1
# Build logs go to stderr. Stdout returns the staged release directory.
exec 3>&1 1>&2
checkout=/home/infiniter/services/thinking-with-rifts
if [[ ! -d "$checkout/.git" ]]; then
  git clone --branch master https://github.com/nagy135/thinking-with-rifts.git "$checkout"
fi
cd "$checkout"
if [[ -n "$(git status --porcelain)" ]]; then
  echo 'The checkout on the server has local changes; deployment stopped.' >&2
  exit 1
fi
[[ "$(git branch --show-current)" == master ]]
git pull --ff-only origin master
[[ "$(git rev-parse HEAD)" == "$expected_commit" ]]
npm ci --no-audit --no-fund
npm run typecheck
npm test
npm run build
release=$(mktemp -d "/var/www/portal/releases/$(git rev-parse --short HEAD)-$(date -u +%Y%m%d%H%M%S)-XXXXXX")
cp -R dist/. "$release/"
printf '{"commit":"%s"}\n' "$expected_commit" > "$release/version.json"
chmod -R a+rX "$release"
[[ -s "$release/index.html" && -s "$release/lightmaps/l01/station.bin" ]]
printf '%s\n' "$release" >&3
REMOTE
)
[[ "$release" == /var/www/portal/releases/* ]]
switch_attempted=true
select_release "$release"

# Straight to the server with normal TLS checks, so a stale DNS answer cannot hide a bad release.
live=$(curl --fail --silent --show-error --retry 2 --connect-timeout 10 --max-time 30 --resolve "$site:443:91.99.204.136" "https://$site/version.json")
[[ "$live" == *"\"$commit\""* ]] || { echo 'The live release is not the pushed commit.' >&2; exit 1; }
echo "Live at https://$site ($commit)"
