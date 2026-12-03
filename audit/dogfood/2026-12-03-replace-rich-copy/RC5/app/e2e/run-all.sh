#!/bin/sh
# 直した版で一通り回す(dev)。ログは ../logs2/
cd "$(dirname "$0")/.."
for m in signal store; do
  for t in scroll-marks select-replace scope scope-order focus-after-all reopen2 show-toggle sort-filter save-during edit-then-replace paste-back; do
    timeout 150 node e2e/$t.cjs $m > ../logs2/$t-$m.log 2>&1
    echo "$t $m $?"
  done
done
