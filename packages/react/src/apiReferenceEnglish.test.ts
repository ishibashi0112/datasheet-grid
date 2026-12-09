// 追加(英語のドキュメントサイト 2026-12-05): 英語版の API リファレンス(API_REFERENCE.en.md)が日本語版
//   (API_REFERENCE.md)を行ごとに訳したものになっているかを検査します。サイトの英語のページ(website/content/docs/api/*.en.mdx)
//   は英語版から日本語のページと同じ割り当てで作る(scripts/sync-api-pages.mjs)ので、行の数・見出しの位置と段・表の行・
//   コードブロックの位置をそろえておきます。失敗したら:
//   - 日本語版に行を足した / 消した / 直した: 英語版の同じ位置にも同じ形の行を足す / 消す / 直す(訳す)。
//   - 表の行のキー(1 つ目のセルの最初のコード)が違う: 日本語版と同じ行に同じ項目を書く。
//   - 日本語が残っている: 訳す(画面の既定の日本語の文言は「」で囲むかコードにして、英語を添える)。
import { describe, expect, it } from 'vitest';
import reference from '../API_REFERENCE.md?raw';
import referenceEn from '../API_REFERENCE.en.md?raw';

const JAPANESE = /[぀-ヿ㐀-䶿一-鿿！-～]/;

type LineKind = string;

// 行の種類(コードブロックの中は空行かどうかだけ見る)
function lineKinds(text: string): LineKind[] {
  let inFence = false;
  return text.split('\n').map((line) => {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      return `fence${line.length - line.trimStart().length}`;
    }
    if (inFence) return line.trim() === '' ? 'code-blank' : 'code';
    if (line.trim() === '') return 'blank';
    const heading = /^(#+) /.exec(line);
    if (heading) return `h${heading[1]!.length}`;
    if (/^\|\s*:?-+/.test(line)) return 'table-separator';
    if (line.startsWith('|')) return 'table-row';
    const bullet = /^(\s*)- /.exec(line);
    if (bullet) return `bullet${bullet[1]!.length}`;
    const numbered = /^(\s*)\d+\. /.exec(line);
    if (numbered) return `numbered${numbered[1]!.length}`;
    if (line.startsWith('>')) return 'quote';
    return 'text';
  });
}

// 表の行のキー = 1 つ目のセルの最初のコード(日本語を含むものは比べない)
function tableKey(line: string): string | null {
  const firstCell = line.split(/(?<!\\)\|/)[1] ?? '';
  const code = /`([^`]+)`/.exec(firstCell)?.[1];
  return code !== undefined && !JAPANESE.test(code) ? code : null;
}

describe('英語版の API リファレンス(API_REFERENCE.en.md)', () => {
  const ja = reference.split('\n');
  const en = referenceEn.split('\n');

  it('行の数が日本語版と同じ', () => {
    expect(en.length).toBe(ja.length);
  });

  it('見出し・表・リスト・コードブロックの位置が日本語版と同じ', () => {
    const jaKinds = lineKinds(reference);
    const enKinds = lineKinds(referenceEn);
    const diffs: string[] = [];
    jaKinds.forEach((kind, i) => {
      // 文と箇条書きの入れ替えは許さないが、文どうしの違いは訳なので見ない
      if (enKinds[i] !== kind) diffs.push(`${i + 1}: 日本語版 ${kind} / 英語版 ${enKinds[i]}: ${en[i]?.slice(0, 60)}`);
    });
    expect(diffs.slice(0, 10)).toEqual([]);
  });

  it('表の行の項目(1 つ目のセルのコード)が日本語版と同じ', () => {
    const diffs: string[] = [];
    ja.forEach((line, i) => {
      if (!line.startsWith('|')) return;
      const key = tableKey(line);
      if (key === null) return;
      const enKey = tableKey(en[i] ?? '');
      if (enKey !== key) diffs.push(`${i + 1}: ${key} / ${enKey}`);
    });
    expect(diffs.slice(0, 10)).toEqual([]);
  });

  it('コードブロックの中のコード(コメントと文字列を除く)の行の数がそろっている', () => {
    // コードの中身はコメントと画面の文字を訳すので行ごとには比べない。行の数は上の位置の検査でそろう。
    expect(lineKinds(referenceEn).filter((k) => k === 'code').length).toBe(lineKinds(reference).filter((k) => k === 'code').length);
  });

  it('訳していない日本語が残っていない(「」と引用符とコードの中の日本語は画面の文言として残してよい)', () => {
    let inFence = false;
    const leftovers: string[] = [];
    en.forEach((line, i) => {
      if (/^\s*```/.test(line)) inFence = !inFence;
      if (inFence) return;
      const prose = line
        .replace(/``[^`]*``|`[^`]*`/g, '')
        .replace(/「[^」]*」/g, '')
        .replace(/'[^']*'|"[^"]*"/g, '');
      if (JAPANESE.test(prose)) leftovers.push(`${i + 1}: ${line.slice(0, 80)}`);
    });
    expect(leftovers).toEqual([]);
  });

  it('英語版のサイトへのリンクは英語のページ(/en/…)', () => {
    expect(referenceEn).not.toMatch(/https:\/\/spreadsheet-grid\.vercel\.app\/(docs|playground|theme-builder)/);
  });
});