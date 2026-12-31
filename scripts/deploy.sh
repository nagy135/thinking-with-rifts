#!/usr/bin/env bash
# Publishes the committed game and its relay: builds this commit on the server and switches the release in one step.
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
administrator=root@91.99.204.136
site=portal.infiniter.tech
api=portal-api.infiniter.tech
unit=thinking-with-rifts-api.service
lock=/var/www/portal/.deploy-lock
previous=
switch_attempted=false
restart_attempted=false

restart_relay() {
  ssh "$administrator" "systemctl restart $unit"
}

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
    if select_release "$previous"; then
      if [[ "$restart_attempted" == true ]]; then
        restart_relay || echo "Restarting the previous relay failed. Check $unit." >&2
      fi
    else
      echo 'Restoring failed. Check /var/www/portal/current.' >&2
    fi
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

# The relay runs from the release, so its unit has to be there before anything is pushed or switched.
unit_state=$(ssh "$administrator" "systemctl show $unit --property=LoadState --value")
if [[ "$unit_state" != loaded ]]; then
  echo "$unit does not exist on the server yet. Activate modules/services/thinking-with-rifts.nix from nix-hosts first. Nothing was changed." >&2
  exit 1
fi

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
npm run test:coop --if-present
npm run build
npm run build:relay
npm run test:relay -- dist-relay/server.mjs
release=$(mktemp -d "/var/www/portal/releases/$(git rev-parse --short HEAD)-$(date -u +%Y%m%d%H%M%S)-XXXXXX")
cp -R dist/. "$release/"
# Run by systemd. nginx answers 404 for /api/.
mkdir "$release/api"
cp dist-relay/server.mjs "$release/api/server.mjs"
printf '{"commit":"%s"}\n' "$expected_commit" > "$release/version.json"
chmod -R a+rX "$release"
[[ -s "$release/index.html" && -s "$release/lightmaps/l01/station.bin" && -s "$release/api/server.mjs" ]]
printf '%s\n' "$release" >&3
REMOTE
)
[[ "$release" == /var/www/portal/releases/* ]]
switch_attempted=true
select_release "$release"

# Rooms live in the relay's memory: it restarts only for a new bundle, or when it is not running.
if ssh "$runtime" "cmp -s -- '$previous/api/server.mjs' '$release/api/server.mjs' && systemctl is-active --quiet $unit"; then
  echo 'The relay is unchanged and keeps running.'
else
  restart_attempted=true
  restart_relay
fi
ssh "$runtime" "curl --fail --silent --show-error --output /dev/null --retry 5 --retry-connrefused --retry-delay 1 --max-time 15 http://127.0.0.1:8790/health && systemctl is-active --quiet $unit"

# Straight to the server with normal TLS checks, so a stale DNS answer cannot hide a bad release.
live=$(curl --fail --silent --show-error --retry 2 --connect-timeout 10 --max-time 30 --resolve "$site:443:91.99.204.136" "https://$site/version.json")
[[ "$live" == *"\"$commit\""* ]] || { echo 'The live release is not the pushed commit.' >&2; exit 1; }
relay=$(curl --fail --silent --show-error --retry 2 --connect-timeout 10 --max-time 30 --resolve "$api:443:91.99.204.136" "https://$api/health")
[[ "$relay" == *'"ok":true'* ]] || { echo 'The relay does not answer as expected.' >&2; exit 1; }
echo "Live at https://$site, relay at wss://$api/ws ($commit)"
