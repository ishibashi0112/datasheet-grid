#!/bin/bash
# 使い方: serve.sh <app|react> <dev|preview>
cd /tmp/claude-0/-home-user/5775cde4-f721-5cc1-8f9f-71429b8954a8/scratchpad/dogfood-td/T5/$1
echo "PID $$" > ../server.pid
if [ "$2" = preview ]; then exec ./node_modules/.bin/vite preview --port 5635 --strictPort; else exec ./node_modules/.bin/vite --port 5635 --strictPort; fi
