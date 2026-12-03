import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { scenarios } from './scenarios';

const qs = new URLSearchParams(location.search);
const s = qs.get('s') ?? 'selectmissing';
if (qs.get('font') === 'mantine') document.body.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji"';
const sc = scenarios[s]!;

function App() {
  const [rows, setRows] = useState<any[]>(sc.rows);
  const ref = useRef<SpreadsheetGridHandle<any>>(null);
  (window as any).__min = { rows: () => rowsRef.rows, grid: () => ref.current, log: logArr };
  rowsRef.rows = rows;
  return (
    <div style={{ height: 500, padding: 8 }}>
      <SpreadsheetGrid
        ref={ref}
        rows={rows}
        onRowsChange={(n) => { logArr.push(n); setRows(n); }}
        columns={sc.columns as GridColumn<any>[]}
        rowKeyGetter={(r: any) => r.id}
        height="100%"
        {...(sc.props ?? {})}
      />
    </div>
  );
}
const rowsRef: { rows: any[] } = { rows: [] };
const logArr: any[] = [];
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
