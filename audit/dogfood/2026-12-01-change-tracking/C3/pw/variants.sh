#!/bin/bash
cd /tmp/claude-0/-home-user/5775cde4-f721-5cc1-8f9f-71429b8954a8/scratchpad/dogfood-ct/C3
mkvariant() {
cat > app/employees/grid.ts <<EOT
'use client';

import { createSpreadsheetGrid, standardFeatures$2 } from '@ishibashi0112/spreadsheet-grid/lite';

export const EmployeeGrid = createSpreadsheetGrid({
  features: $1,
});
EOT
}
run() {
  NEXT_TELEMETRY_DISABLED=1 npx next build > build-$1.log 2>&1 || { echo build failed; tail build-$1.log; return; }
  NEXT_TELEMETRY_DISABLED=1 npx next start -p 3623 > start-$1.log 2>&1 &
  for i in $(seq 1 30); do grep -q "Ready" start-$1.log 2>/dev/null && break; sleep 1; done
  node pw/measure.cjs $1 > size-$1-a.json
  node pw/measure.cjs $1 > size-$1-b.json
  python3 -c "import json; a=json.load(open('size-$1-a.json')); b=json.load(open('size-$1-b.json')); print(a['label'], 'total', a['totalGzKB'], b['totalGzKB'], 'chunks>5KB', [c for c in a['chunks'] if c[1]>5])"
  bash pw/stop.sh > /dev/null; sleep 2
}
mkvariant "{ ...standardFeatures, contextMenu: contextMenuFeature }" ", contextMenuFeature"; run V0-std+ctx
mkvariant "standardFeatures" ""; run V2-std
mkvariant "{ ...standardFeatures, changeTracking: changeTrackingFeature }" ", changeTrackingFeature"; run V3-std+ct
cp app/employees/grid.V1.ts.txt app/employees/grid.ts; run V1-std+ct+ctx
