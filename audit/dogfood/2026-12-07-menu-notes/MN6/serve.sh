#!/bin/bash
# serve.sh <dir> <dev|preview>
cd /tmp/dogfood-mn/MN6/$1
if [ "$2" = preview ]; then
  exec node node_modules/vite/bin/vite.js preview --port 5786 --strictPort --host 127.0.0.1
else
  exec node node_modules/vite/bin/vite.js --port 5786 --strictPort --host 127.0.0.1
fi
