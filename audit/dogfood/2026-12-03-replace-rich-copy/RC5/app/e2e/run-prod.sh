#!/bin/sh
# 直した版の本番ビルド(vite preview)で一通り回す。ログは ../logs-prod2/
cd "$(dirname "$0")/.."
L=../logs-prod2
for m in signal store; do
  for t in replace-basic scroll-marks select-replace scope scope-order focus-after-all reopen2 show-toggle sort-filter save-during edit-then-replace paste-back; do
    timeout 150 node e2e/$t.cjs $m > $L/$t-$m.log 2>&1
    echo "$t $m $?"
  done
done
timeout 60 node e2e/unmounted-handle.cjs > $L/unmounted-handle.log 2>&1; echo "unmounted $?"
timeout 150 node e2e/copy.cjs solid2-prod > $L/copy.log 2>&1; echo "copy $?"
timeout 200 node e2e/rapid2.cjs http://localhost:5665 signal "0,33,100" > $L/rapid2.log 2>&1; echo "rapid2 $?"
timeout 300 node e2e/perf.cjs signal 50000 > $L/perf-signal.log 2>&1; echo "perf signal $?"
timeout 300 node e2e/perf.cjs store 50000 > $L/perf-store.log 2>&1; echo "perf store $?"
timeout 150 node e2e/visual.cjs http://localhost:5665 prod2 > $L/visual.log 2>&1; echo "visual $?"
echo DONE
