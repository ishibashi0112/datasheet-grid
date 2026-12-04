#!/bin/bash
# $1 = dev | preview
cd "$(dirname "$0")/.."
echo $$ > logs/server.pid
if [ "$1" = "preview" ]; then
  exec node node_modules/vite/bin/vite.js preview --port 5683 --strictPort > logs/preview-server.log 2>&1
else
  exec node node_modules/vite/bin/vite.js --port 5683 --strictPort > logs/dev-server.log 2>&1
fi
