'use client';

// 行ドラッグ並び替えのデモ: 先頭のハンドル(⋮⋮)を掴んでタスクの優先順を入れ替える。
//   「確定」行は isRowDraggable で固定し、onRowMove の通知と moveRow() / undo() を確認できる。
//   表示方式(rowDragMotion)は 'live'(掴んだ行が追従し周りが退避)と 'ghost'(ゴースト + ガイド線)を切り替えられる。
//   追加(1.2.0): canDropRow で「確定」のタスクより上へは落とせないようにできる(落とせない位置ではガイド線を出さない)。
import { useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type RowDropParams,
  type RowMoveParams,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

type Task = {
  id: string;
  title: string;
  assignee: string;
  estimate: number;
  status: '未着手' | '進行中' | '確定';
};

const initialTasks: Task[] = [
  { id: 'T-101', title: 'ログイン画面の再設計', assignee: '佐藤', estimate: 5, status: '確定' },
  { id: 'T-102', title: '請求書 PDF の出力', assignee: '鈴木', estimate: 8, status: '進行中' },
  { id: 'T-103', title: '在庫 CSV インポート', assignee: '高橋', estimate: 3, status: '未着手' },
  { id: 'T-104', title: '通知メールのテンプレート化', assignee: '田中', estimate: 2, status: '未着手' },
  { id: 'T-105', title: '監査ログの保持期間設定', assignee: '伊藤', estimate: 3, status: '未着手' },
  { id: 'T-106', title: 'ダッシュボードのグラフ差し替え', assignee: '渡辺', estimate: 5, status: '進行中' },
  { id: 'T-107', title: 'API レート制限の導入', assignee: '山本', estimate: 8, status: '未着手' },
  { id: 'T-108', title: 'モバイル表示の余白調整', assignee: '中村', estimate: 1, status: '未着手' },
];

const columns: GridColumn<Task>[] = [
  { key: 'id', title: 'ID', width: 90, readOnly: true },
  { key: 'title', title: 'タスク', width: 260 },
  { key: 'assignee', title: '担当', width: 100 },
  { key: 'estimate', title: '見積(日)', width: 90, align: 'right', editor: { type: 'number', min: 0 } },
  {
    key: 'status',
    title: '状態',
    width: 100,
    filterType: 'set',
    editor: { type: 'select', options: ['未着手', '進行中', '確定'].map((v) => ({ label: v, value: v })) },
  },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  未着手: 'To do',
  進行中: 'In progress',
  確定: 'Locked',
  ログイン画面の再設計: 'Redesign the sign-in screen',
  '請求書 PDF の出力': 'Invoice PDF export',
  '在庫 CSV インポート': 'Stock CSV import',
  通知メールのテンプレート化: 'Templates for notification emails',
  監査ログの保持期間設定: 'Audit log retention settings',
  ダッシュボードのグラフ差し替え: 'Replace the dashboard charts',
  'API レート制限の導入': 'Add API rate limits',
  モバイル表示の余白調整: 'Fix spacing on mobile',
  タスク: 'Task',
  担当: 'Owner',
  '見積(日)': 'Estimate (days)',
  状態: 'Status',
};

export function RowDragDemo() {
  const { lang, t } = useT();
  const firstTasks = trDeep(lang, initialTasks, EN_WORDS);
  const locked = t('確定', 'Locked');
  const gridRef = useRef<SpreadsheetGridHandle<Task>>(null);
  const [tasks, setTasks] = useState<Task[]>(firstTasks);
  const [lastMove, setLastMove] = useState<string>(() => t('(まだ移動していません)', '(nothing moved yet)'));
  const [dragMotion, setDragMotion] = useState<'ghost' | 'live'>('live');
  const [limitDrop, setLimitDrop] = useState(false);

  const handleRowMove = ({ rowKey, fromIndex, toIndex }: RowMoveParams<Task>) => {
    setLastMove(t(`${String(rowKey)} を ${fromIndex + 1} 行目 → ${toIndex + 1} 行目へ`, `${String(rowKey)}: row ${fromIndex + 1} → row ${toIndex + 1}`));
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-1">
          {t('表示方式', 'Style')}
          <select
            className="rounded-md border bg-transparent px-2 py-1"
            value={dragMotion}
            onChange={(e) => setDragMotion(e.target.value as 'ghost' | 'live')}
          >
            <option value="live">{t('live(行が追従・周りが退避)', 'live (the row follows, the others make room)')}</option>
            <option value="ghost">{t('ghost(ゴースト + ガイド線)', 'ghost (ghost + guide line)')}</option>
          </select>
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={limitDrop} onChange={(e) => setLimitDrop(e.target.checked)} />
          <code className="text-xs">canDropRow</code>
          {t('(「確定」より上へは落とせない)', ' (cannot drop above “Locked”)')}
        </label>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.moveRow('T-108', 0)}
        >
          {t('T-108 を先頭へ(moveRow)', 'Move T-108 to the top (moveRow)')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.undo()}
        >
          {t('元に戻す(undo)', 'Undo (undo)')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => {
            setTasks(firstTasks);
            setLastMove(t('(リセットしました)', '(reset)'));
          }}
        >
          {t('並び順をリセット', 'Reset the order')}
        </button>
        <span className="text-fd-muted-foreground">
          {t('最後の onRowMove:', 'Last onRowMove:')} {lastMove}
        </span>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={tasks}
        onRowsChange={setTasks}
        columns={trDeep(lang, columns, EN_WORDS)}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        height={360}
        theme="class"
        enableRowDrag
        rowDragMotion={dragMotion}
        // 「確定」のタスクは順番を固定(ハンドルを出さない)
        isRowDraggable={(row) => row.status !== locked}
        onRowMove={handleRowMove}
        // 落とした後に下の行が「確定」なら落とせない(確定のタスクは先頭にまとめておく)。
        canDropRow={limitDrop ? ({ rowBelow }: RowDropParams<Task>) => rowBelow?.status !== locked : undefined}
      />
      <p className="text-sm text-fd-muted-foreground">
        {t('現在の順序:', 'Current order:')} {tasks.map((task) => task.id).join(' → ')}
      </p>
    </div>
  );
}