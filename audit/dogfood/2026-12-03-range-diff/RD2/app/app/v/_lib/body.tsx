'use client';
// 機能の部品の組み合わせ違いのグリッドを同じ props で描く(開発時の警告とバンドルの大きさを比べる)
import { useRef, useState, type ComponentType } from 'react';
import type { SpreadsheetGridHandle, SpreadsheetGridProps } from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import type { Item } from '@/lib/inventory';
import { columns, rowKey } from '../../columns';

type GridComponent = ComponentType<SpreadsheetGridProps<Item> & { ref?: React.Ref<SpreadsheetGridHandle<Item>> }>;

export function VariantBody({ Grid, november, december, name }: { Grid: GridComponent; november: Item[]; december: Item[]; name: string }) {
  const [rows, setRows] = useState(december);
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  return (
    <div className="flex h-dvh flex-col gap-2 p-3">
      <p className="text-sm" data-testid="variant">
        Variant: {name}
        <button type="button" className="ml-3 rounded border px-2" data-testid="next" onClick={() => console.log('goToNextChange ->', gridRef.current?.goToNextChange())}>
          Next change
        </button>
        <button type="button" className="ml-3 rounded border px-2" data-testid="changes" onClick={() => console.log('getChanges ->', JSON.stringify(gridRef.current?.getChanges()).slice(0, 300))}>
          getChanges
        </button>
      </p>
      <div className="min-h-0 flex-1">
        <Grid
          ref={gridRef}
          rows={rows}
          onRowsChange={setRows}
          columns={columns}
          rowKeyGetter={rowKey}
          height="100%"
          theme="class"
          localeText={localeTextEn}
          trackChanges={{ baseline: november, showRemoved: true }}
          rangeDecorations={[{ id: 'review', rowKeys: ['SKU-0003', 'SKU-0004'], columnKeys: ['qty', 'unitPrice'], label: 'Review', fill: true }]}
        />
      </div>
    </div>
  );
}
