'use client';

// ことばで絞り込み(/ai)のデモ: GridAskBar を在庫表の上に置く。AI は呼ばず、例の文ごとに見本の答え(この表で Claude に
//   実際に聞いて記録したもの。ai-filter-demo-data.ts)を ask が返す(答えの検査・反映・チップ・元に戻すは本物の部品)。
//   自由な文には「例の文だけに答える」とひとことで返す。下の「AI に渡した頼みと答え」で、ask に渡る中身(行のデータは
//   入らない)と答えを見られる。
import { useMemo, useRef, useState } from 'react';
import { SpreadsheetGrid, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { GridAskBar, type GridAsk, type GridAskRequest } from '@ishibashi0112/spreadsheet-grid/ai';
import { gridAskLocaleTextEn, localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { useT } from '@/lib/use-lang';
import { columnHintsFor, columnsFor, createRows, examplesFor, replayAnswer, type Item } from './ai-filter-demo-data';

const OUT_OF_SCRIPT = {
  mode: 'refine',
  filters: [],
  sort: null,
  search: null,
  hide: [],
  show: [],
  unsupported: 'このデモは例の文だけに答えます(記録した見本の答え)。自分のサーバーで AI を呼ぶと、好きな文で絞り込めます。',
};
const OUT_OF_SCRIPT_EN = {
  ...OUT_OF_SCRIPT,
  unsupported: 'This demo only answers the example sentences (recorded sample answers). Call an AI from your own server to filter with any sentence.',
};

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('aborted', 'AbortError'));
      },
      { once: true },
    );
  });

export function AiFilterDemo() {
  const { lang, t } = useT();
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  const rows = useMemo(() => createRows(lang), [lang]);
  const [columns, setColumns] = useState(() => columnsFor(lang));
  const [lastRequest, setLastRequest] = useState<GridAskRequest | null>(null);
  const [lastAnswer, setLastAnswer] = useState<unknown>(null);

  // 本物では自分のサーバーへ送る(ガイドの「サーバー側」)。デモは見本の答えを返す。
  const ask: GridAsk = async (request, { signal }) => {
    setLastRequest(request);
    await wait(450, signal);
    const result = replayAnswer(request.text, new Date()) ?? (lang === 'en' ? OUT_OF_SCRIPT_EN : OUT_OF_SCRIPT);
    setLastAnswer(result);
    return result;
  };

  return (
    <div className="not-prose flex flex-col gap-3">
      <GridAskBar
        grid={gridRef}
        columns={columns}
        ask={ask}
        examples={examplesFor(lang)}
        columnHints={columnHintsFor(lang)}
        localeText={lang === 'en' ? gridAskLocaleTextEn : undefined}
        allowColumnVisibility
        theme="class"
      />
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        columns={columns}
        onColumnsChange={setColumns}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.code}
        height={360}
        theme="class"
      />
      <details className="rounded-md border p-3 text-sm">
        <summary className="cursor-pointer">{t('AI に渡した頼みと答え', 'The request sent to the AI and its answer')}</summary>
        {lastRequest ? (
          <div className="mt-2 flex flex-col gap-2">
            <p className="text-fd-muted-foreground">
              {t(
                'ask(request) に渡る中身です。system はいつも同じ文、prompt は列の説明と今の条件と利用者の文、schema は答えの形(JSON Schema)。行のデータは入りません。',
                'This is what ask(request) receives. system is always the same text, prompt holds the column descriptions, the current conditions and the user’s sentence, and schema is the shape of the answer (JSON Schema). No row data is included.',
              )}
            </p>
            <pre className="max-h-72 overflow-auto rounded bg-fd-muted p-2 text-xs whitespace-pre-wrap">
              {`// prompt\n${lastRequest.prompt}\n\n// ${t('答え', 'answer')}\n${JSON.stringify(lastAnswer, null, 2)}`}
            </pre>
          </div>
        ) : (
          <p className="mt-2 text-fd-muted-foreground">{t('例の文を押すと、ここに AI へ渡す中身と答えが出ます。', 'Press an example sentence to see what goes to the AI and its answer here.')}</p>
        )}
      </details>
    </div>
  );
}