#!/bin/zsh
# Start only the local viewer. Keep the same origin for the browser's saved plans.
set -eu
cd "${0:A:h}"
url=http://127.0.0.1:8186/
if curl --silent --fail --max-time 3 "$url" | cmp -s - index.html && curl --silent --fail --max-time 3 "${url}app/studio.js" | cmp -s - app/studio.js; then
  open "$url"
  exit 0
fi
exec python3 tools/preview.py --open
