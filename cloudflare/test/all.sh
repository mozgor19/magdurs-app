#!/bin/bash
# Every test gets its own port and empty database, so the daily group limit and leftovers do not interfere.
set -u
cd "$(dirname "$0")/.."
node stage.mjs || exit 1
work=$(mktemp -d); pids=()
printf 'INSTANCE_SECRET=%s\nFIRST_DAY=2026-01-01\nTEST_PAGES=http://127.0.0.1:8899\n' "$(openssl rand -hex 32)" > "$work/vars"
one(){
 local name=$1 port=$2 dir=$work/$1 rc=1 dev
 mkdir "$dir"
 ./node_modules/.bin/wrangler d1 migrations apply DB --local --persist-to "$dir/data" > "$dir/log" 2>&1 || { cat "$dir/log"; return 1; }
 # The name of the admin account is only ever written by hand, here as in production.
 ./node_modules/.bin/wrangler d1 execute DB --local --persist-to "$dir/data" --command "INSERT INTO admins(slug) VALUES('admin')" >> "$dir/log" 2>&1 || { cat "$dir/log"; return 1; }
 if [ -f test/$name.seed.mjs ]; then
  node test/$name.seed.mjs "$work/vars" > "$dir/seed.sql" && ./node_modules/.bin/wrangler d1 execute DB --local --persist-to "$dir/data" --file "$dir/seed.sql" >> "$dir/log" 2>&1 || { cat "$dir/log"; return 1; }
 fi
 # Suites with a fixed calendar may write to its days. The others meet the real rule: only today.
 # The security suite serves its own pages, so it does not meet those of the games suite.
 local open= vars=$work/vars; [ $name = security ] && { vars=$dir/vars; sed 's/:8899/:8898/' "$work/vars" > "$vars"; }
 case $name in smoke|poll|scenario|login|shared|stats) open='--var OPEN_DAYS:1';; esac
 setsid ./node_modules/.bin/wrangler dev $open --local --ip 127.0.0.1 --port $port --inspector-port $((port+100)) --persist-to "$dir/data" --env-file "$vars" --show-interactive-dev-session=false >> "$dir/log" 2>&1 &
 dev=$!
 for _ in $(seq 60); do curl -sf -o /dev/null "http://127.0.0.1:$port/" && break; sleep .5; done
 BASE=http://127.0.0.1:$port timeout 90 node test/$name.mjs > "$dir/out" 2>&1; rc=$?
 kill -- -$dev 2>/dev/null; wait $dev 2>/dev/null
 echo "== $name: $([ $rc = 0 ] && echo geçti || echo KALDI)"; cat "$dir/out"
 [ $rc = 0 ] || tail -20 "$dir/log"
 return $rc
}
port=8801; bad=0
for t in ${@:-smoke poll scenario login shared stats ideas games void paste past admin security lab}; do
 # At most eight at once: more of them slow each other down until time limits inside the Worker are met.
 while [ "$(jobs -rp | wc -l)" -ge 8 ]; do sleep .2; done
 one $t $port & pids+=($!); port=$((port+1))
done
for p in "${pids[@]}"; do wait $p || bad=1; done
rm -rf "$work"; exit $bad
