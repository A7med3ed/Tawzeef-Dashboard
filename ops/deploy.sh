#!/usr/bin/env bash
set -Eeuo pipefail
sha=${1:?} archive=${2:?}
[[ "$sha" =~ ^[a-f0-9]{40}$ ]]
exec 9>/var/lock/landaskab-release.lock
flock -w 1800 9
base=/var/www/landaskab-admin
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
# tarfile's data filter omits directory modes; the CI gateway uses a private umask.
# Every member here is a validated public dist file or directory.
from pathlib import Path
release = Path(sys.argv[2])
for path in [release, *release.rglob('*')]:
    if path.is_symlink():
        raise SystemExit('Unexpected dist symlink')
    path.chmod(0o755 if path.is_dir() else 0o644)
PY
test -s "$release/index.html"
previous=$(readlink -f "$base/current" || true)
ln -sfn "$release" "$base/current.next"
mv -Tf "$base/current.next" "$base/current"
if ! python3 - 'https://admin.landaskab-job.com' <<'ASSET_CHECK'
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen
import sys

base = sys.argv[1]
class Assets(HTMLParser):
    paths = set()
    def handle_starttag(self, tag, attributes):
        for name, value in attributes:
            if name in ('src', 'href') and value:
                url = urljoin(base, value)
                if urlsplit(url).netloc == urlsplit(base).netloc and urlsplit(url).path.startswith('/assets/'):
                    self.paths.add(url)
with urlopen(base, timeout=30) as response:
    document = response.read().decode('utf-8')
parser = Assets()
parser.feed(document)
if not parser.paths:
    raise SystemExit('No production assets found in HTML')
for url in parser.paths:
    with urlopen(Request(url, method='HEAD'), timeout=30) as response:
        if response.status != 200 or 'text/html' in response.headers.get('Content-Type', ''):
            raise SystemExit('Invalid production asset response')
print(f'HTML and {len(parser.paths)} production assets are ready.')
ASSET_CHECK
then
    if test -n "$previous"; then ln -sfn "$previous" "$base/current.next"; mv -Tf "$base/current.next" "$base/current"; fi
    exit 1
fi
printf '%s %s\n' "$(date -u +%FT%TZ)" "$sha" >> "$base/releases/history"
