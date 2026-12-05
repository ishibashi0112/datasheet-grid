'use client';

// SSRM(サーバーサイド行モデル)のデモ: 50,000 行を Route Handler(/api/ssrm)から
// ブロック取得する。遅延・失敗はトグルでシミュレートでき、組み込みのエラーバー /
// 保存失敗バー(ロールバック)を実際に確認できる。
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type ServerSideDataSource,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';
import type { OrderRow } from '@/lib/ssrm-data';

const CATEGORY_OPTIONS = ['家電', '食品', '衣料', '書籍', '雑貨'].map((v) => ({
  label: v,
  value: v,
}));
const STATUS_OPTIONS = ['受注', '出荷準備', '出荷済', 'キャンセル'].map((v) => ({
  label: v,
  value: v,
}));

const columns: GridColumn<OrderRow>[] = [
  { key: 'id', title: 'ID', width: 90, align: 'right' },
  { key: 'code', title: '受注番号', width: 150, filterType: 'text' },
  { key: 'customer', title: '取引先', width: 170, filterType: 'text' },
  {
    key: 'category',
    title: 'カテゴリ',
    width: 120,
    // SSRM ではクライアントが全行を持たないため、set / select の候補は静的指定が必要
    filterType: 'set',
    filterOptions: CATEGORY_OPTIONS,
  },
  {
    key: 'status',
    title: '状態',
    width: 130,
    filterType: 'set',
    filterOptions: STATUS_OPTIONS,
    editable: true,
    editor: {
      type: 'select',
      options: STATUS_OPTIONS,
    },
  },
  {
    key: 'qty',
    title: '数量',
    width: 100,
    align: 'right',
    filterType: 'number',
    editable: true,
    editor: { type: 'number', min: 0, step: 1 },
  },
  {
    key: 'price',
    title: '単価',
    width: 130,
    align: 'right',
    filterType: 'number',
    valueFormatter: numberFormatter(),
    editable: true,
    editor: { type: 'number', min: 0 },
  },
  { key: 'orderedAt', title: '受注日', width: 140, filterType: 'date' },
];

const selectClass = 'rounded-md border bg-transparent px-2 py-1 text-sm';

export function SSRMDemo() {
  const { lang, t } = useT();
  const [latencyMs, setLatencyMs] = useState(300);
  const [failRead, setFailRead] = useState(false);
  const [failWrite, setFailWrite] = useState(false);
  // セル単位の保存状態(保存中の斜線 + スピナー → ✓ / 失敗の揺れ + ✕)。既定 true。
  const [showSaveStatus, setShowSaveStatus] = useState(true);
  // 追加(1.5.0): 取り直しの間の見せ方(skeleton = 読み込み中の行 / keep = 前の行を薄く見せる)。
  const [refetch, setRefetch] = useState<'skeleton' | 'keep'>('skeleton');
  const [lastEvent, setLastEvent] = useState('');
  const gridRef = useRef<SpreadsheetGridHandle<OrderRow>>(null);

  // dataSource は安定参照のまま、最新のトグル値を ref 経由で読む(effect で同期)
  const controlsRef = useRef({ latencyMs, failRead, failWrite });
  useEffect(() => {
    controlsRef.current = { latencyMs, failRead, failWrite };
  }, [latencyMs, failRead, failWrite]);

  const dataSource = useMemo<ServerSideDataSource<OrderRow>>(
    () => ({
      getRows: async ({ startIndex, endIndex, query, signal }) => {
        const { latencyMs, failRead } = controlsRef.current;
        const res = await fetch('/api/ssrm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            startIndex,
            endIndex,
            query,
            latencyMs,
            fail: failRead,
            lang,
          }),
          signal,
        });
        if (!res.ok) throw new Error(lang === 'en' ? `Fetch failed (HTTP ${res.status})` : `取得失敗 (HTTP ${res.status})`);
        return res.json();
      },
      updateRows: async ({ updates }) => {
        const { latencyMs, failWrite } = controlsRef.current;
        const res = await fetch('/api/ssrm/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ updates, latencyMs, fail: failWrite, lang }),
        });
        if (!res.ok) throw new Error(lang === 'en' ? `Save failed (HTTP ${res.status})` : `保存失敗 (HTTP ${res.status})`);
      },
      initialRowCount: 50_000,
      blockSize: 100,
    }),
    [lang],
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1">
          {t('遅延:', 'Latency:')}
          <select
            className={selectClass}
            value={latencyMs}
            onChange={(e) => setLatencyMs(Number(e.target.value))}
          >
            <option value={0}>{t('なし', 'None')}</option>
            <option value={300}>300ms</option>
            <option value={1500}>1500ms</option>
          </select>
        </label>
        <label className="flex items-center gap-1">
          {t('取り直しの見せ方:', 'While refetching:')}
          <select
            className={selectClass}
            value={refetch}
            onChange={(e) => setRefetch(e.target.value as 'skeleton' | 'keep')}
          >
            <option value="skeleton">{t('読み込み中の行(skeleton)', 'Loading rows (skeleton)')}</option>
            <option value="keep">{t('前の行を薄く(keep)', 'Dim the previous rows (keep)')}</option>
          </select>
        </label>
        <label className="flex items-center gap-1">
          <input
            type="checkbox"
            checked={failRead}
            onChange={(e) => setFailRead(e.target.checked)}
          />
          {t('取得を失敗させる', 'Make fetching fail')}
        </label>
        <label className="flex items-center gap-1">
          <input
            type="checkbox"
            checked={failWrite}
            onChange={(e) => setFailWrite(e.target.checked)}
          />
          {t('保存を失敗させる', 'Make saving fail')}
        </label>
        <label className="flex items-center gap-1">
          <input
            type="checkbox"
            checked={showSaveStatus}
            onChange={(e) => setShowSaveStatus(e.target.checked)}
          />
          {t('保存状態の印(showSaveStatus)', 'Save status marks (showSaveStatus)')}
        </label>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.refreshServerSide()}
        >
          {t('再読み込み', 'Reload')}
        </button>
      </div>
      <SpreadsheetGrid
        dataSource={dataSource}
        columns={trDeep(lang, columns)}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        height={380}
        theme="class"
        ref={gridRef}
        showSaveStatus={showSaveStatus}
        serverSideRefetch={refetch}
        onServerSideLoadError={(_error, params) =>
          setLastEvent(
            lang === 'en'
              ? `onServerSideLoadError: failed to fetch rows ${params.startIndex}–${params.endIndex - 1}`
              : `onServerSideLoadError: 行 ${params.startIndex}〜${params.endIndex - 1} の取得に失敗`,
          )
        }
        onServerSideWriteError={(_error, params) =>
          setLastEvent(
            lang === 'en'
              ? `onServerSideWriteError: failed to save ${params.updates.length} rows (rolled back)`
              : `onServerSideWriteError: ${params.updates.length} 行の保存に失敗(ロールバック済み)`,
          )
        }
      />
      <p className="text-sm text-fd-muted-foreground min-h-5">
        {lastEvent || t('イベント通知はここに表示されます', 'Event notifications show up here')}
      </p>
    </div>
  );
}