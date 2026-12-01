// 追加(1.7.0 / 検索できる選択エディタ): select エディタの `search` の探し方と並びです(React / Solid の検索できる選択エディタが
//   使う。DOM 非依存)。
//   - 探し方は部分一致。対象は label / description / searchText / value。全角と半角(NFKC)、大文字と小文字、ひらがなと
//     カタカナ、空白を区別しません(「ﾎﾞﾙﾄ」「ぼると」「ボルト」は同じ。「大阪商事」は「大阪 商事」でも当たる)。
//   - 並びは、どれかの対象が打った文字と同じ候補を一番上、先頭が一致する候補をその下、途中が一致する候補をさらに下。それぞれの中は
//     元の順(変更(実アプリの点検 S1-01): 「A-100」と打って Enter で、元の順で前にある「A-1000」を確定しないよう、同じ候補を上に)。
//   - 長音とダッシュの類(ー ‐ ‑ ‒ – — ― −)はハイフンと同じにします(変更(実アプリの点検 S1-03): IME をオンのまま打つと
//     コードのハイフンが「ー」になるため。候補の側も同じに寄せるので「ボール」は「ぼーる」でも「ぼ-る」でも当たる)。
//   - 一致した所(label と description の中)を太字にするため、寄せた文字の 1 字ごとに元の文字の位置を持ちます(半角カナの濁点の
//     ように 2 字が 1 字になる、空白のように消える、を含む)。
//   - 寄せた文字は候補ごとに WeakMap へ控えます(打つたびに数千件を寄せ直さない。行ごとの候補の関数が新しい配列を返しても、
//     同じ候補のオブジェクトなら使い回す)。
import type { GridSelectEditorOption } from '../model/gridTypes.unbound';

// 寄せた文字と、その 1 字ごとの元の文字の位置 [starts[i], ends[i])。
export type FoldedSearchText = {
  text: string;
  starts: number[];
  ends: number[];
};

// 一致した所(元の文字の位置。[start, end))。
export type SelectSearchRange = readonly [start: number, end: number];

// 絞り込んだ 1 件。index は渡した候補の配列の中の位置。
export type SelectSearchResult = {
  option: GridSelectEditorOption;
  index: number;
  labelMatch: SelectSearchRange | null;
  descriptionMatch: SelectSearchRange | null;
};

const SPACE_PATTERN = /\s/;
const COMBINING_SOUND_MARK_PATTERN = /^[゙゚]$/;

// カタカナ(ァ〜ヶ・ヽヾ)をひらがなへ。長音とダッシュの類はハイフンへ。
const foldCode = (code: number): number =>
  (code >= 0x30a1 && code <= 0x30f6) || code === 0x30fd || code === 0x30fe
    ? code - 0x60
    : code === 0x30fc || (code >= 0x2010 && code <= 0x2015) || code === 0x2212
      ? 0x2d
      : code;

// 1 字(コードポイント)を寄せた文字。ASCII は小文字にするだけ(速さのため normalize を呼ばない)。
const foldChar = (char: string): string => {
  const code = char.charCodeAt(0);
  if (code < 0x80) {
    return code >= 0x41 && code <= 0x5a ? String.fromCharCode(code + 0x20) : char;
  }
  const normalized = char.normalize('NFKC').toLowerCase();
  let out = '';
  for (const piece of normalized) {
    out += String.fromCharCode(foldCode(piece.charCodeAt(0))) + piece.slice(1);
  }
  return out;
};

// 検索のための寄せた文字(と元の位置)です。
export const foldSearchText = (text: string): FoldedSearchText => {
  let out = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let position = 0;
  for (const char of text) {
    const start = position;
    position += char.length;
    if (SPACE_PATTERN.test(char)) {
      continue;
    }
    const folded = foldChar(char);
    for (const piece of folded) {
      // 半角カナの濁点・半濁点(NFKC で結合文字になる)は前の字と合わせて 1 字にします(「ｶﾞ」→「が」)。
      if (COMBINING_SOUND_MARK_PATTERN.test(piece) && out.length > 0) {
        const composed = (out[out.length - 1] + piece).normalize('NFC');
        if (composed.length === 1) {
          out = out.slice(0, -1) + composed;
          ends[ends.length - 1] = position;
          continue;
        }
      }
      for (let i = 0; i < piece.length; i += 1) {
        out += piece[i];
        starts.push(start);
        ends.push(position);
      }
    }
  }
  return { text: out, starts, ends };
};

// 打った文字を寄せた文字(位置は要らない)。
export const foldSearchQuery = (query: string): string => foldSearchText(query).text;

type FoldedOption = {
  label: FoldedSearchText;
  description: FoldedSearchText | null;
  // label / description / searchText / value の寄せた文字(並びの判定用)。
  targets: string[];
};

const foldedOptions = /* @__PURE__ */ new WeakMap<GridSelectEditorOption, FoldedOption>();

const foldOption = (option: GridSelectEditorOption): FoldedOption => {
  let folded = foldedOptions.get(option);
  if (folded === undefined) {
    const label = foldSearchText(String(option.label ?? ''));
    const description = option.description ? foldSearchText(String(option.description)) : null;
    const targets = [label.text];
    if (description !== null) {
      targets.push(description.text);
    }
    if (option.searchText) {
      targets.push(foldSearchQuery(String(option.searchText)));
    }
    targets.push(foldSearchQuery(String(option.value ?? '')));
    folded = { label, description, targets };
    foldedOptions.set(option, folded);
  }
  return folded;
};

// 寄せた文字の中の一致を、元の文字の位置にします(無ければ null)。
const matchRange = (folded: FoldedSearchText | null, query: string): SelectSearchRange | null => {
  if (folded === null || query === '') {
    return null;
  }
  const at = folded.text.indexOf(query);
  if (at < 0) {
    return null;
  }
  return [folded.starts[at], folded.ends[at + query.length - 1]];
};

const toResult = (option: GridSelectEditorOption, index: number, query: string): SelectSearchResult => {
  const folded = foldOption(option);
  return {
    option,
    index,
    labelMatch: matchRange(folded.label, query),
    descriptionMatch: matchRange(folded.description, query),
  };
};

// 候補を打った文字で絞って並べます(打った文字が空なら全部を元の順で)。query は foldSearchQuery で寄せた文字。
export const searchSelectOptions = (
  options: readonly GridSelectEditorOption[],
  query: string,
): SelectSearchResult[] => {
  if (query === '') {
    return options.map((option, index) => toResult(option, index, ''));
  }
  const exact: SelectSearchResult[] = [];
  const prefix: SelectSearchResult[] = [];
  const contains: SelectSearchResult[] = [];
  options.forEach((option, index) => {
    const { targets } = foldOption(option);
    // 0 = 途中が一致、1 = 先頭が一致、2 = 同じ(-1 = 一致なし)。
    let rank = -1;
    for (const target of targets) {
      if (target === query) {
        rank = 2;
        break;
      }
      if (target.startsWith(query)) {
        rank = 1;
      } else if (rank < 0 && target.includes(query)) {
        rank = 0;
      }
    }
    if (rank >= 0) {
      (rank === 2 ? exact : rank === 1 ? prefix : contains).push(toResult(option, index, query));
    }
  });
  return exact.concat(prefix, contains);
};

// loadOptions の結果(サーバーが絞った候補)の 1 件ずつに一致した所を添えます(並びと絞り込みはサーバーのまま)。
export const markSelectSearchMatches = (
  options: readonly GridSelectEditorOption[],
  query: string,
): SelectSearchResult[] => options.map((option, index) => toResult(option, index, query));

// 打った文字が候補の label と同じか(寄せた文字で比べる。空は同じとみなさない)。自由入力の確定で、名前を打ち切ったら
//   その候補を選んだのと同じにするために使います。
export const findSelectOptionByLabel = (
  options: readonly GridSelectEditorOption[],
  text: string,
): GridSelectEditorOption | undefined => {
  const query = foldSearchQuery(text);
  if (query === '') {
    return undefined;
  }
  return options.find((option) => foldOption(option).label.text === query);
};

// 文字を一致した所で 3 つまでに分けます(太字の描画用)。
export const splitSelectSearchText = (
  text: string,
  range: SelectSearchRange | null,
): { text: string; match: boolean }[] => {
  if (range === null || range[0] >= range[1]) {
    return [{ text, match: false }];
  }
  const parts: { text: string; match: boolean }[] = [];
  if (range[0] > 0) {
    parts.push({ text: text.slice(0, range[0]), match: false });
  }
  parts.push({ text: text.slice(range[0], range[1]), match: true });
  if (range[1] < text.length) {
    parts.push({ text: text.slice(range[1]), match: false });
  }
  return parts;
};

// 一覧の見えている分(仮想化)。行の高さは固定、overscan は上下に足す行数。
export const resolveSelectListWindow = (
  scrollTop: number,
  viewportHeight: number,
  rowHeight: number,
  count: number,
  overscan = 4,
): { start: number; end: number } => {
  if (count <= 0 || rowHeight <= 0) {
    return { start: 0, end: 0 };
  }
  const first = Math.floor(Math.max(scrollTop, 0) / rowHeight);
  const visible = Math.ceil(Math.max(viewportHeight, rowHeight) / rowHeight);
  return {
    start: Math.max(0, first - overscan),
    end: Math.min(count, first + visible + overscan),
  };
};

// index の行が見える scrollTop(見えていれば今のまま)。
export const revealSelectListRow = (
  index: number,
  scrollTop: number,
  viewportHeight: number,
  rowHeight: number,
): number => {
  if (index < 0) {
    return scrollTop;
  }
  const top = index * rowHeight;
  const bottom = top + rowHeight;
  if (top < scrollTop) {
    return top;
  }
  if (bottom > scrollTop + viewportHeight) {
    return Math.max(0, bottom - viewportHeight);
  }
  return scrollTop;
};