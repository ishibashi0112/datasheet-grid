import { useMemo, useState } from 'react';
import type { StockRow } from './data';
import type { Conflict } from './fakeServer';

export type ConflictChoice = { id: string; column: string; choice: 'theirs' | 'mine' };

const COLUMN_TITLES: Record<string, string> = {
  location: '棚番',
  countQty: '実棚数',
  counter: '担当',
  checked: '確認',
  note: 'メモ',
};

const show = (v: unknown) => (v === null || v === undefined || v === '' ? '(空)' : typeof v === 'boolean' ? (v ? 'オン' : 'オフ') : String(v));

export function ConflictDialog(props: {
  conflicts: Conflict[];
  rows: StockRow[];
  onResolve: (choices: ConflictChoice[]) => void;
  onLater: () => void;
}) {
  const byId = useMemo(() => new Map(props.rows.map((r) => [r.id, r])), [props.rows]);
  const [choices, setChoices] = useState<Record<string, 'theirs' | 'mine'>>(() =>
    Object.fromEntries(props.conflicts.map((c) => [`${c.id}:${c.column}`, 'theirs'])),
  );
  const all = (v: 'theirs' | 'mine') =>
    setChoices(Object.fromEntries(props.conflicts.map((c) => [`${c.id}:${c.column}`, v])));
  return (
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="conflict-title">
        <h2 id="conflict-title">ほかの人が先に変えたセルがあります({props.conflicts.length} 件)</h2>
        <p>このセルは保存していません。どちらの値を残すか選んでください。</p>
        <div className="conflict-actions">
          <button type="button" onClick={() => all('theirs')}>
            すべてサーバーの値
          </button>
          <button type="button" onClick={() => all('mine')}>
            すべて自分の値
          </button>
        </div>
        <table className="conflicts">
          <thead>
            <tr>
              <th>倉庫 / 品番</th>
              <th>品名</th>
              <th>列</th>
              <th>直す前</th>
              <th>サーバー(ほかの人)</th>
              <th>自分</th>
              <th>残す値</th>
            </tr>
          </thead>
          <tbody>
            {props.conflicts.map((c) => {
              const key = `${c.id}:${c.column}`;
              const row = byId.get(c.id);
              return (
                <tr key={key} data-conflict={key}>
                  <td>
                    {row?.warehouse} / {row?.sku}
                  </td>
                  <td>{row?.name}</td>
                  <td>{COLUMN_TITLES[c.column] ?? c.column}</td>
                  <td>{show(c.base)}</td>
                  <td>{show(c.theirs)}</td>
                  <td>{show(c.mine)}</td>
                  <td>
                    <label>
                      <input
                        type="radio"
                        name={key}
                        checked={choices[key] === 'theirs'}
                        onChange={() => setChoices((p) => ({ ...p, [key]: 'theirs' }))}
                      />
                      サーバー
                    </label>{' '}
                    <label>
                      <input
                        type="radio"
                        name={key}
                        checked={choices[key] === 'mine'}
                        onChange={() => setChoices((p) => ({ ...p, [key]: 'mine' }))}
                      />
                      自分
                    </label>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="modal-footer">
          <button type="button" onClick={props.onLater}>
            あとで(未保存のまま残す)
          </button>
          <button
            type="button"
            className="primary"
            onClick={() =>
              props.onResolve(
                props.conflicts.map((c) => ({ id: c.id, column: c.column, choice: choices[`${c.id}:${c.column}`] ?? 'theirs' })),
              )
            }
          >
            選んだとおりにする
          </button>
        </div>
      </div>
    </div>
  );
}
