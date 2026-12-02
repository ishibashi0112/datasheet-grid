#!/bin/bash
# ポート 5646 で待つ自分のサーバー(cwd が E6 の下)だけを PID で止める
for pid in $(lsof -t -iTCP:5646 -sTCP:LISTEN 2>/dev/null); do
  cwd=$(readlink /proc/$pid/cwd)
  case "$cwd" in
    /tmp/claude-0/-home-user/2381fbf4-8146-5fa0-b73b-1ea35d75346b/scratchpad/dogfood-er/E6/*) kill $pid && echo "stopped $pid ($cwd)";;
    *) echo "not mine: $pid $cwd";;
  esac
done
sleep 1
lsof -iTCP:5646 -sTCP:LISTEN >/dev/null 2>&1 && echo "still busy" || echo "5646 free"
