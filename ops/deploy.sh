#!/usr/bin/env bash
set -Eeuo pipefail
sha=${1:?} archive=${2:?}
[[ "$sha" =~ ^[a-f0-9]{40}$ ]]
exec 9>/var/lock/tawzeef-release.lock
flock -w 1800 9
base=/var/www/tawzeef-admin
release="$base/releases/$sha"
install -d -m 755 "$release"
chmod 755 "$base" "$base/releases"
python3 - "$archive" "$release" <<'PY'
import sys, tarfile
from pathlib import PurePosixPath
with tarfile.open(sys.argv[1]) as bundle:
    for member in bundle.getmembers():
        path = PurePosixPath(member.name)
        if path.is_absolute() or '..' in path.parts or not (member.isfile() or member.isdir()):
            raise SystemExit('Unsafe dashboard artifact')
    bundle.extractall(sys.argv[2], filter='data')
PY
test -s "$release/index.html"
previous=$(readlink -f "$base/current" || true)
ln -sfn "$release" "$base/current.next"
mv -Tf "$base/current.next" "$base/current"
if ! curl --fail --silent https://admin.landaskab-job.com/ >/dev/null; then
    if test -n "$previous"; then ln -sfn "$previous" "$base/current.next"; mv -Tf "$base/current.next" "$base/current"; fi
    exit 1
fi
printf '%s %s\n' "$(date -u +%FT%TZ)" "$sha" >> "$base/releases/history"
