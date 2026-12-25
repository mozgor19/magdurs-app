#!/bin/bash
set -eu
umask 077
mkdir -p .local
if [ ! -f .local/test.vars ]; then
 python3 - <<'PY' >.local/test.vars
import secrets
for key in ('INSTANCE_SECRET','CREATE_CODE'):
    print(key+'='+secrets.token_hex(32))
PY
fi
exec ./node_modules/.bin/wrangler dev --local --ip 127.0.0.1 --port 8787 --persist-to .local/data --env-file .local/test.vars --show-interactive-dev-session=false > .local/dev.log 2>&1
