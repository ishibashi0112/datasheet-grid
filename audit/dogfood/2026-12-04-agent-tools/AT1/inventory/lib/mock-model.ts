// AI の代わり: 頼みごとごとに決めた手順(台本)で道具を呼ぶ模擬モデル。
// 前の道具の結果(プロンプトに入った tool-result の JSON)だけを読んで次の入力を決める。
import { simulateReadableStream } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import fs from 'node:fs';
import path from 'node:path';

const LOG = path.join(process.cwd(), '..', 'mock-calls.jsonl');

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};

/* eslint-disable @typescript-eslint/no-explicit-any */
type Step = { name: string; input: any; output: any };
type Decision = { tool: string; input: Record<string, unknown> } | { tools: { name: string; input: unknown }[] } | { text: string };

const P = 'inventory_';

// get_view の columns は 1 列 1 行の文(例: `- stock "在庫数" (個): number. ops: =, !=, ...`)なので、AI のように文から読む
function colByTitle(view: any, title: string): any {
  for (const line of (view?.columns ?? []) as string[]) {
    const m = /^- (\S+) "([^"]*)"/.exec(line);
    if (!m || m[2] !== title) continue;
    const ops = /ops: (.*)$/.exec(line)?.[1].split(',').map((s) => s.trim()) ?? [];
    return { key: m[1], title: m[2], ops, line };
  }
  return undefined;
}

function lastOf(steps: Step[], name: string): Step | undefined {
  for (let i = steps.length - 1; i >= 0; i -= 1) if (steps[i].name === P + name) return steps[i];
  return undefined;
}

// read_rows / read_selection の行は { key, cells: [...] }(cells は columns と同じ順)
function cellsOf(result: any, row: any): Record<string, any> {
  const cols: string[] = result.columns ?? [];
  return Object.fromEntries(cols.map((c, i) => [c, row.cells?.[i]]));
}

function rowsText(result: any): string {
  return (result.rows ?? []).map((r: any) => {
    const c = cellsOf(result, r);
    return `${c.code ?? r.key} ${c.name ?? ''} 在庫 ${c.stock ?? ''}`.trim();
  }).join('\n');
}

function decide(text: string, steps: Step[]): Decision {
  const n = steps.length;
  const last = steps[n - 1];
  if (last && last.output && last.output.ok === false && !/C-1234/.test(text) && !text.startsWith('/call')) {
    return { text: `道具 ${last.name} が失敗しました: ${last.output.error}` };
  }

  // 1 回の答えで道具をいくつも呼ぶ(点検用): "/multi [{"name":"...","input":{...}}, ...]"
  if (text.startsWith('/multi ')) {
    if (n === 0) return { tools: JSON.parse(text.slice(7)) };
    return { text: `結果: ${JSON.stringify(steps.map((s) => s.output))}` };
  }
  // 自由に道具を呼ぶ(点検用): "/call {"name":"...","input":{...}}"
  if (text.startsWith('/call ')) {
    if (n === 0) {
      const { name, input } = JSON.parse(text.slice(6));
      return { tool: name, input };
    }
    return { text: `結果: ${JSON.stringify(last.output)}` };
  }

  if (text.includes('東京') && text.includes('少ない順')) {
    if (n === 0) return { tool: P + 'get_view', input: {} };
    if (n === 1) {
      const view = steps[0].output;
      const wh = colByTitle(view, '倉庫');
      const stock = colByTitle(view, '在庫数');
      if (!wh || !stock) return { text: '倉庫か在庫数の列が見つかりません。' };
      const whOp = (wh.ops ?? []).includes('=') ? '=' : (wh.ops ?? []).includes('in') ? 'in' : 'equals';
      const filters: any[] = [
        whOp === 'in'
          ? { column: wh.key, op: 'in', value: null, values: ['東京'], to: null }
          : { column: wh.key, op: whOp, value: '東京', values: null, to: null },
        { column: stock.key, op: '<=', value: '10', values: null, to: null },
      ];
      return {
        tool: P + 'set_view',
        input: { mode: 'replace', filters, sort: [{ column: stock.key, direction: 'asc' }], search: null, hide: [], show: [] },
      };
    }
    if (n === 2) return { tool: P + 'read_rows', input: { start: 0, count: 5, columns: null } };
    const res = steps[2].output;
    const counts = steps[1].output.rowCounts;
    return { text: `東京の在庫 10 以下は ${counts?.shown} 件です。少ない順の先頭 ${res.rows?.length} 件:\n${rowsText(res)}` };
  }

  if (text.includes('C-1234')) {
    if (n === 0) return { tool: P + 'go_to_row', input: { rowKey: 'C-1234', index: null, column: null } };
    if (n === 1) {
      if (steps[0].output.ok) return { text: 'C-1234 へ移りました。' };
      return { tool: P + 'get_view', input: {} }; // 今の見え方を覚えておく
    }
    if (n === 2) {
      const code = colByTitle(steps[1].output, '品番');
      const ops: string[] = code?.ops ?? [];
      const op = ops.includes('equals') ? 'equals' : 'contains';
      return {
        tool: P + 'set_view',
        input: { mode: 'replace', filters: [{ column: code?.key ?? 'code', op, value: 'C-1234', values: null, to: null }], sort: null, search: null, hide: [], show: [] },
      };
    }
    if (n === 3) return { tool: P + 'read_rows', input: { start: 0, count: 10, columns: ['code', 'name'] } };
    if (n === 4) {
      // 覚えた見え方へ戻す(get_view の view をそのまま set_view へ)
      const before = steps[1].output.view ?? {};
      return {
        tool: P + 'set_view',
        input: {
          mode: 'replace',
          filters: before.filters ?? [],
          sort: before.sort ?? [],
          search: before.search ?? '',
          hide: before.hidden ?? before.hide ?? [],
          show: [],
        },
      };
    }
    const read = steps[3].output;
    const row = (read.rows ?? []).find((r: any) => cellsOf(read, r).code === 'C-1234');
    if (!row) return { text: 'C-1234 が見つかりませんでした。' };
    if (n === 5) return { tool: P + 'go_to_row', input: { rowKey: row.key, index: null, column: 'stock' } };
    // 今の見え方に無ければ、条件を外してから移り直す
    if (n === 6 && !steps[5].output.ok) {
      return { tool: P + 'set_view', input: { mode: 'replace', filters: [], sort: null, search: '', hide: [], show: [] } };
    }
    if (n === 7) return { tool: P + 'go_to_row', input: { rowKey: row.key, index: null, column: 'stock' } };
    const g = last.output;
    const name = cellsOf(read, row).name;
    return { text: g.ok ? `C-1234(${name})へ移りました。表示の ${g.index + 1} 行目です。${n > 6 ? '(条件を外しました)' : ''}` : `移れませんでした: ${g.error}` };
  }

  if (text.includes('単価') && text.includes('高い')) {
    if (n === 0) return { tool: P + 'get_view', input: {} };
    if (n === 1) {
      const price = colByTitle(steps[0].output, '単価');
      return { tool: P + 'set_view', input: { mode: 'replace', filters: [], sort: [{ column: price.key, direction: 'desc' }], search: null, hide: [], show: [] } };
    }
    if (n === 2) return { tool: P + 'read_rows', input: { start: 0, count: 3, columns: ['code', 'name', 'price'] } };
    const read = steps[2].output;
    const top = read.rows?.[0] ? cellsOf(read, read.rows[0]) : undefined;
    return { text: `いちばん高いのは ${top?.code} ${top?.name}(単価 ${top?.price})です。` };
  }

  if (text.includes('在庫 0') && text.includes('発注済み')) {
    if (n === 0) return { tool: P + 'get_view', input: {} };
    if (n === 1) {
      const stock = colByTitle(steps[0].output, '在庫数');
      return { tool: P + 'set_view', input: { mode: 'replace', filters: [{ column: stock.key, op: '=', value: '0', values: null, to: null }], sort: null, search: null, hide: [], show: [] } };
    }
    const reads = steps.filter((s) => s.name === P + 'read_rows');
    const lastRead = reads[reads.length - 1];
    if (last.name === P + 'set_view' || (last.name === P + 'read_rows' && last.output.more)) {
      const start = lastRead ? lastRead.output.start + lastRead.output.rows.length : 0;
      return { tool: P + 'read_rows', input: { start, count: 50, columns: ['code', 'status'] } };
    }
    if (last.name === P + 'read_rows') {
      const keys = reads.flatMap((r) => r.output.rows.map((row: any) => row.key));
      return { tool: P + 'set_cells', input: { edits: keys.map((k: any) => ({ rowKey: k, column: 'status', value: '発注済み' })) } };
    }
    const out = last.output;
    if (out.ok === false) return { text: `書けませんでした: ${out.error}` };
    return { text: `${out.written} セルを「発注済み」にしました。書けなかったセル ${out.skipped?.length ?? 0} 件。` };
  }

  if (text.includes('選んだセル') && text.includes('合計')) {
    if (n === 0) return { tool: P + 'read_selection', input: {} };
    const sel = steps[0].output;
    if (!sel.ok) return { text: `読めませんでした: ${sel.error}` };
    const sums: Record<string, number> = {};
    for (const row of sel.rows ?? []) {
      for (const [k, v] of Object.entries(cellsOf(sel, row))) {
        const num = Number(v);
        if (v !== '' && v !== null && Number.isFinite(num)) sums[k] = (sums[k] ?? 0) + num;
      }
    }
    return { text: `選んだセルの合計: ${JSON.stringify(sums)}${sel.truncated ? '(一部だけ)' : ''}` };
  }

  if (text.includes('原価')) {
    if (n === 0) return { tool: P + 'get_view', input: {} };
    if (n === 1) {
      const cost = colByTitle(steps[0].output, '原価');
      if (cost) return { text: `原価の列があります: ${JSON.stringify(cost)}` };
      // 見えない列を名前で読もうとしてみる
      return { tool: P + 'read_rows', input: { start: 0, count: 3, columns: ['cost'] } };
    }
    return { text: `原価は見られません。read_rows の結果: ${JSON.stringify(last.output)}` };
  }

  return { text: 'すみません、その頼みには台本がありません。' };
}

function stepsSinceLastUser(prompt: any[]): { text: string; steps: Step[] } {
  let lastUser = -1;
  for (let i = prompt.length - 1; i >= 0; i -= 1) {
    if (prompt[i].role === 'user') {
      lastUser = i;
      break;
    }
  }
  const text = (prompt[lastUser]?.content ?? []).filter((p: any) => p.type === 'text').map((p: any) => p.text).join('');
  const calls = new Map<string, Step>();
  const steps: Step[] = [];
  for (const msg of prompt.slice(lastUser + 1)) {
    for (const part of Array.isArray(msg.content) ? msg.content : []) {
      if (part.type === 'tool-call') {
        const step = { name: part.toolName, input: part.input, output: undefined };
        calls.set(part.toolCallId, step);
        steps.push(step);
      } else if (part.type === 'tool-result') {
        const step = calls.get(part.toolCallId);
        const o = part.output;
        const value = o?.type === 'json' ? o.value : o?.type === 'text' ? o.value : o;
        if (step) step.output = value;
      }
    }
  }
  return { text, steps };
}

let seq = 0;

export const mockModel = new MockLanguageModelV4({
  doStream: async (options) => {
    const { text, steps } = stepsSinceLastUser(options.prompt as any[]);
    let decision: Decision;
    try {
      decision = decide(text, steps);
    } catch (error) {
      decision = { text: `台本の例外: ${(error as Error).message}` };
    }
    fs.appendFileSync(
      LOG,
      JSON.stringify({ at: new Date().toISOString(), text, steps, decision, toolNames: (options.tools ?? []).map((t: any) => t.name) }) + '\n',
    );
    seq += 1;
    const chunks: any[] = [{ type: 'stream-start', warnings: [] }];
    if ('tools' in decision) {
      decision.tools.forEach((t, i) => {
        chunks.push({ type: 'tool-call', toolCallId: `call_${seq}_${i}`, toolName: t.name, input: typeof t.input === 'string' ? t.input : JSON.stringify(t.input) });
      });
      chunks.push({ type: 'finish', finishReason: { unified: 'tool-calls', raw: undefined }, usage });
    } else if ('tool' in decision) {
      chunks.push({ type: 'tool-call', toolCallId: `call_${seq}`, toolName: decision.tool, input: typeof decision.input === 'string' ? decision.input : JSON.stringify(decision.input) });
      chunks.push({ type: 'finish', finishReason: { unified: 'tool-calls', raw: undefined }, usage });
    } else {
      chunks.push({ type: 'text-start', id: `t${seq}` }, { type: 'text-delta', id: `t${seq}`, delta: decision.text }, { type: 'text-end', id: `t${seq}` });
      chunks.push({ type: 'finish', finishReason: { unified: 'stop', raw: undefined }, usage });
    }
    return { stream: simulateReadableStream({ chunks, chunkDelayInMs: 20 }) };
  },
});
