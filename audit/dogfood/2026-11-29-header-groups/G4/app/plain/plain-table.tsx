'use client';

import { useEffect, useState } from 'react';

export function PlainTable() {
  const [rows, setRows] = useState<number[]>([]);
  useEffect(() => {
    setRows(Array.from({ length: 150 }, (_, i) => i));
  }, []);
  return (
    <table className="text-xs">
      <tbody>
        {rows.map((r) => (
          <tr key={r} onClick={() => console.log(r)}>
            {Array.from({ length: 12 }, (_, c) => (
              <td key={c} onMouseEnter={() => {}}>
                {r}-{c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
