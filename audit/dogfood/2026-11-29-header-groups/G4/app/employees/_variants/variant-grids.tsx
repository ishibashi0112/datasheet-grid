'use client';

import { useEffect, useRef, useState } from 'react';
import {
  createSpreadsheetGrid,
  standardFeatures,
  columnGroupsFeature,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid/lite';
import type { Employee } from '@/lib/types';
import { employeeColumnGroups, employeeColumns } from '../columns';

// 列のグループの部品なし
const GridNoCG = createSpreadsheetGrid({ features: standardFeatures });
// 列のグループあり・列の並べ替えなし
const GridNoReorder = createSpreadsheetGrid({ features: { ...standardFeatures, columnGroups: columnGroupsFeature } });

export function VariantGrid({ variant }: { variant: 'nocg' | 'noreorder' }) {
  const ref = useRef<SpreadsheetGridHandle<Employee>>(null);
  const [rows, setRows] = useState<Employee[]>([]);
  const [columns, setColumns] = useState(employeeColumns);
  useEffect(() => {
    fetch('/api/employees?delay=0').then((r) => r.json()).then((d) => setRows(d.rows));
  }, []);
  useEffect(() => {
    (window as unknown as { __grid: unknown }).__grid = ref.current;
  });
  const Grid = variant === 'nocg' ? GridNoCG : GridNoReorder;
  return (
    <div className="h-[600px]">
      <Grid
        ref={ref}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        onColumnsChange={setColumns}
        rowKeyGetter={(r) => r.id}
        height="100%"
        columnGroups={employeeColumnGroups}
        initialState={{ closedColumnGroups: ['contact'] }}
        onColumnGroupOpenChange={(p) => console.log('onColumnGroupOpenChange', JSON.stringify(p))}
      />
    </div>
  );
}
