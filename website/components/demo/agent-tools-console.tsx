'use client';

// 追加(1.14.0): AI エージェントの道具(/ai の useGridAgentTools)を試す操作盤。ガイド「AI エージェントに表を操作させる」の
//   デモとプレイグラウンドで使う。AI は呼ばず、(1) 例の頼みごとに決めておいた手順(台本)で道具を呼ぶか、(2) 道具と入力を
//   選んで自分で呼ぶ。道具の実行・グリッドへの反映・結果は本物。読む道具と書く道具は上のチェックで許したときだけ出る。
//   WebMCP のあるブラウザでは、チェックでこのページの表の道具をブラウザのエージェントへ登録できる。
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { GridColumn, SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import {
  registerGridAgentTools,
  useGridAgentTools,
  type GridAgentConfirmRequest,
  type GridAgentToolOutput,
} from '@ishibashi0112/spreadsheet-grid/ai';
import { gridAskLocaleTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import { pick, type Lang } from '@/lib/i18n';
import { useLang } from '@/lib/use-lang';

/** 台本の 1 手で道具を呼ぶ関数(ログに出して結果を返す)。許していない道具は呼ばずに null。 */
export type AgentScriptCall = (tool: string, input: unknown) => Promise<GridAgentToolOutput | null>;

/** 例の頼み: 決めておいた手順で道具を呼び、最後の返事を返す(AI の代わり)。 */
export type AgentScript = {
  text: string;
  /** この頼みに要る道具(名前の後ろ。'read_rows' など)。許していなければ呼ばずに断る。 */
  needs?: string[];
  run: (call: AgentScriptCall) => Promise<string>;
};

type LogEntry =
  | { kind: 'user'; text: string }
  | { kind: 'call'; tool: string; input: unknown; output: GridAgentToolOutput }
  | { kind: 'assistant'; text: string };

type Options = { readRows: boolean; readSelection: boolean; editCells: boolean; confirm: boolean };

const EXAMPLE_INPUTS: Record<string, unknown> = {
  get_view: {},
  set_view: {
    mode: 'replace',
    filters: [],
    sort: [],
    search: null,
    hide: [],
    show: [],
  },
  go_to_row: { rowKey: null, index: 0, column: null },
  read_rows: { start: 0, count: 5, columns: null },
  read_selection: {},
  set_cells: { edits: [{ rowKey: '', column: '', value: '' }] },
};

const suffixOf = (name: string, prefix: string) => name.slice(prefix.length + 1);
const pretty = (value: unknown) => JSON.stringify(value, null, 2);
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const buttonClass = 'rounded-md border border-fd-border px-2 py-1 text-sm hover:bg-fd-accent disabled:opacity-40';

export function AgentToolsConsole<T>({
  grid,
  columns,
  name,
  description,
  scripts,
  columnHints,
}: {
  grid: RefObject<SpreadsheetGridHandle<T> | null>;
  columns: readonly GridColumn<T>[];
  name: string;
  description?: string;
  scripts?: AgentScript[];
  columnHints?: Record<string, string | false>;
}) {
  const [options, setOptions] = useState<Options>({ readRows: true, readSelection: true, editCells: true, confirm: false });
  const [log, setLog] = useState<LogEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<{ request: GridAgentConfirmRequest; resolve: (ok: boolean) => void } | null>(
    null,
  );
  const [webMcp, setWebMcp] = useState(false);
  const [webMcpStatus, setWebMcpStatus] = useState('');
  const logEnd = useRef<HTMLDivElement>(null);
  // 変更(英語版): 英語のページでは操作盤の言葉と道具の文言(確認の要約・使えなかった条件の理由)を英語に。
  const lang = useLang();
  const t = (ja: string, en: string) => pick(lang, ja, en);

  // 道具は列とオプションから作る(列定義と設定が変わったときだけ作り直す。grid は呼ぶたびに読む)。
  const agentTools = useGridAgentTools<T>({
    grid,
    columns,
    name,
    description,
    columnHints,
    localeText: lang === 'en' ? gridAskLocaleTextEn : undefined,
    allowColumnVisibility: true,
    readRows: options.readRows,
    readSelection: options.readSelection,
    editCells: options.editCells,
    confirm: options.confirm
      ? (request) => new Promise<boolean>((resolve) => setPendingConfirm({ request, resolve }))
      : undefined,
  });
  const toolNames = agentTools.definitions.map((tool) => tool.name);

  // WebMCP: チェックを入れている間だけ、このページの表の道具をブラウザのエージェントへ登録する。
  useEffect(() => {
    if (!webMcp) return undefined;
    const controller = new AbortController();
    void registerGridAgentTools(agentTools, { signal: controller.signal }).then((ok) => {
      if (controller.signal.aborted) return;
      setWebMcpStatus(
        ok
          ? pick(
              lang,
              `${agentTools.tools.length} 個の道具を登録しました(${agentTools.tools.map((tool) => tool.name).join(' / ')})。`,
              `Registered ${agentTools.tools.length} tools (${agentTools.tools.map((tool) => tool.name).join(' / ')}).`,
            )
          : pick(
              lang,
              'このブラウザには WebMCP(document.modelContext)がありません。Chrome の試用(origin trial)などで試せます。',
              'This browser has no WebMCP (document.modelContext). You can try it with the Chrome origin trial and similar.',
            ),
      );
    });
    return () => controller.abort();
  }, [webMcp, agentTools, lang]);

  useEffect(() => {
    logEnd.current?.scrollIntoView({ block: 'nearest' });
  }, [log, pendingConfirm]);

  const push = (entry: LogEntry) => setLog((current) => [...current, entry]);

  const callTool: AgentScriptCall = async (tool, input) => {
    const fullName = `${name}_${tool}`;
    if (!toolNames.includes(fullName)) return null;
    await wait(350);
    const output = await agentTools.execute(fullName, input);
    push({ kind: 'call', tool: fullName, input, output });
    return output;
  };

  const runScript = async (script: AgentScript) => {
    setBusy(true);
    push({ kind: 'user', text: script.text });
    try {
      const missing = (script.needs ?? []).filter((tool) => !toolNames.includes(`${name}_${tool}`));
      if (missing.length > 0) {
        await wait(350);
        push({
          kind: 'assistant',
          text: t(
            `この頼みには ${missing.map((tool) => `${name}_${tool}`).join(' と ')} が要りますが、許されていないのでできません(上のチェックで許してください)。`,
            `This request needs ${missing.map((tool) => `${name}_${tool}`).join(' and ')}, which is not allowed, so I can't do it (allow it with the checkboxes above).`,
          ),
        });
        return;
      }
      const reply = await script.run(callTool);
      await wait(250);
      push({ kind: 'assistant', text: reply });
    } finally {
      setBusy(false);
    }
  };

  // 自分で道具を呼ぶ: 道具を選ぶと入力の例を入れる。
  const [manualTool, setManualTool] = useState('');
  const [manualInput, setManualInput] = useState('');
  const selectedTool = toolNames.includes(manualTool) ? manualTool : (toolNames[0] ?? '');
  const chooseTool = (tool: string) => {
    setManualTool(tool);
    setManualInput(pretty(EXAMPLE_INPUTS[suffixOf(tool, name)] ?? {}));
  };
  const runManual = async () => {
    setBusy(true);
    try {
      const input = manualInput.trim() === '' ? {} : manualInput;
      const output = await agentTools.execute(selectedTool, input);
      push({ kind: 'call', tool: selectedTool, input: typeof input === 'string' ? safeParse(input) : input, output });
    } finally {
      setBusy(false);
    }
  };

  const answerConfirm = (ok: boolean) => {
    pendingConfirm?.resolve(ok);
    setPendingConfirm(null);
  };

  const toggle = (key: keyof Options) => setOptions((current) => ({ ...current, [key]: !current[key] }));

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-fd-border p-3 text-sm">
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <span className="text-fd-muted-foreground">{t('道具を許す:', 'Allow tools:')}</span>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={options.readRows} onChange={() => toggle('readRows')} />
          <code className="text-xs">readRows</code>{t('(行を読む)', ' (read rows)')}
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={options.readSelection} onChange={() => toggle('readSelection')} />
          <code className="text-xs">readSelection</code>{t('(選んだセルを読む)', ' (read the selection)')}
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={options.editCells} onChange={() => toggle('editCells')} />
          <code className="text-xs">editCells</code>{t('(セルに書く)', ' (write cells)')}
        </label>
        <label className={`flex items-center gap-1.5 ${options.editCells ? '' : 'opacity-50'}`}>
          <input type="checkbox" checked={options.confirm} onChange={() => toggle('confirm')} disabled={!options.editCells} />
          <code className="text-xs">confirm</code>{t('(書く前に聞く)', ' (ask before writing)')}
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={webMcp} onChange={(event) => setWebMcp(event.target.checked)} />
          {t('ブラウザのエージェントに登録(WebMCP)', 'Register with the browser agent (WebMCP)')}
        </label>
      </div>
      {webMcp && webMcpStatus ? <p className="m-0 text-xs text-fd-muted-foreground">{webMcpStatus}</p> : null}
      <p className="m-0 text-xs text-fd-muted-foreground">
        {t('AI に見せる道具:', 'Tools the AI sees:')} {toolNames.map((tool) => <code key={tool} className="mr-1 text-xs">{tool}</code>)}
      </p>

      {scripts && scripts.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-fd-muted-foreground">{t('例の頼み:', 'Example requests:')}</span>
          {scripts.map((script) => (
            <button key={script.text} type="button" className={buttonClass} disabled={busy} onClick={() => void runScript(script)}>
              {script.text}
            </button>
          ))}
        </div>
      ) : null}

      <details>
        <summary className="cursor-pointer">{t('道具を自分で呼ぶ', 'Call a tool yourself')}</summary>
        <div className="mt-2 flex flex-col gap-2">
          <label className="flex flex-wrap items-center gap-2">
            {t('道具', 'Tool')}
            <select
              className="rounded-md border border-fd-border bg-transparent px-2 py-1"
              value={selectedTool}
              onChange={(event) => chooseTool(event.target.value)}
            >
              {toolNames.map((tool) => (
                <option key={tool} value={tool}>
                  {tool}
                </option>
              ))}
            </select>
          </label>
          <textarea
            className="min-h-24 rounded-md border border-fd-border bg-transparent p-2 font-mono text-xs"
            value={manualInput}
            placeholder={pretty(EXAMPLE_INPUTS[suffixOf(selectedTool, name)] ?? {})}
            onChange={(event) => setManualInput(event.target.value)}
            aria-label={t('道具の入力(JSON)', 'Tool input (JSON)')}
          />
          <div>
            <button type="button" className={buttonClass} disabled={busy || !selectedTool} onClick={() => void runManual()}>
              {t('呼ぶ', 'Call')}
            </button>
          </div>
        </div>
      </details>

      <div className="flex items-center gap-2">
        <button type="button" className={buttonClass} onClick={() => grid.current?.undo()}>
          {t('元に戻す(Ctrl+Z と同じ)', 'Undo (same as Ctrl+Z)')}
        </button>
        <button type="button" className={buttonClass} disabled={log.length === 0} onClick={() => setLog([])}>
          {t('記録を消す', 'Clear the log')}
        </button>
      </div>

      <div className="flex max-h-80 flex-col gap-2 overflow-auto rounded-md bg-fd-muted/50 p-2" aria-live="polite">
        {log.length === 0 ? <p className="m-0 text-fd-muted-foreground">
            {t(
              '例の頼みを押すか、道具を自分で呼ぶと、ここに道具の呼び出しと結果が出ます。',
              'Press an example request or call a tool yourself, and the tool calls and results show up here.',
            )}
          </p> : null}
        {log.map((entry, index) =>
          entry.kind === 'user' ? (
            <p key={index} className="m-0 self-end rounded-lg bg-fd-primary px-2.5 py-1.5 text-fd-primary-foreground">
              {entry.text}
            </p>
          ) : entry.kind === 'assistant' ? (
            <p key={index} className="m-0 self-start rounded-lg border border-fd-border bg-fd-background px-2.5 py-1.5">
              {entry.text}
            </p>
          ) : (
            <details key={index} className="self-start rounded-md border border-fd-border bg-fd-background px-2 py-1 text-xs">
              <summary className="cursor-pointer">
                <code>{entry.tool}</code> → {entry.output.ok ? summarize(entry.output, lang) : `${t('失敗', 'Failed')}: ${entry.output.error}`}
              </summary>
              <pre className="m-0 mt-1 max-h-60 overflow-auto whitespace-pre-wrap">{`// ${t('入力', 'input')}\n${pretty(entry.input)}\n\n// ${t('結果', 'result')}\n${pretty(entry.output)}`}</pre>
            </details>
          ),
        )}
        {pendingConfirm ? (
          <div className="flex flex-wrap items-center gap-2 self-start rounded-md border border-amber-500 bg-fd-background px-2 py-1.5">
            <span>{pendingConfirm.request.summary}</span>
            <button type="button" className={buttonClass} onClick={() => answerConfirm(true)}>
              {t('書く', 'Write')}
            </button>
            <button type="button" className={buttonClass} onClick={() => answerConfirm(false)}>
              {t('やめる', 'Cancel')}
            </button>
          </div>
        ) : null}
        <div ref={logEnd} />
      </div>
    </div>
  );
}

const safeParse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

// 結果の 1 行の要約(開くと JSON の全体)。
const summarize = (output: Record<string, unknown>, lang: Lang): string => {
  const t = (ja: string, en: string) => pick(lang, ja, en);
  const counts = output.rowCounts as { shown?: number; total?: number } | undefined;
  if (typeof output.written === 'number') {
    const skipped = Array.isArray(output.skipped) ? output.skipped.length : 0;
    return t(
      `${output.written} セルを書いた${skipped > 0 ? `・${skipped} セルは書かなかった` : ''}`,
      `wrote ${output.written} cells${skipped > 0 ? `, skipped ${skipped}` : ''}`,
    );
  }
  if (Array.isArray(output.rows)) {
    return t(`${output.rows.length} 行を読んだ${output.more ? '(続きあり)' : ''}`, `read ${output.rows.length} rows${output.more ? ' (more to read)' : ''}`);
  }
  if (Array.isArray(output.dropped)) {
    return t(
      `表示 ${counts?.shown ?? '?'} / ${counts?.total ?? '?'} 行${output.dropped.length > 0 ? `・${output.dropped.length} つの条件を捨てた` : ''}`,
      `showing ${counts?.shown ?? '?'} / ${counts?.total ?? '?'} rows${output.dropped.length > 0 ? `, dropped ${output.dropped.length} conditions` : ''}`,
    );
  }
  if (typeof output.rowKey !== 'undefined' && typeof output.column !== 'undefined') {
    return t(`行 ${String(output.rowKey)} の ${String(output.column)} へ移った`, `moved to ${String(output.column)} of row ${String(output.rowKey)}`);
  }
  if (counts) {
    return t(`表示 ${counts.shown ?? '?'} / ${counts.total ?? '?'} 行`, `showing ${counts.shown ?? '?'} / ${counts.total ?? '?'} rows`);
  }
  return 'ok';
};