// SSRM デモ用のモックデータセットとクエリ適用ロジック(サーバ側)。
// サーバレス関数はステートレスのため、シード固定の決定的生成でリクエスト間の一貫性を担保する。
import type {
  ColumnFilterSecond,
  ColumnFilterValue,
  ParsedDateFilter,
  ParsedNumberFilter,
  ParsedTextFilter,
  ServerSideQuery,
} from '@ishibashi0112/spreadsheet-grid';
import type { Lang } from './i18n';
import { tr } from './demo-text';

export type OrderRow = {
  id: number;
  code: string;
  customer: string;
  category: string;
  status: string;
  qty: number;
  price: number;
  orderedAt: string;
};

const ROW_COUNT = 50_000;

export const SSRM_CATEGORIES = ['家電', '食品', '衣料', '書籍', '雑貨'];
export const SSRM_STATUSES = ['受注', '出荷準備', '出荷済', 'キャンセル'];

const CUSTOMERS = [
  '山田商事', '鈴木物産', '佐藤工業', '田中電機', '高橋製作所',
  '伊藤商店', '渡辺興業', '中村流通', '小林貿易', '加藤マテリアル',
  '吉田システム', '斎藤ホールディングス',
];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ウォーム済みインスタンス内での再生成を避けるためのモジュールスコープキャッシュ。
// (決定的生成のため、インスタンスが違っても内容は同一)
// 変更(英語版): 英語のページの表は言葉を英語にした行(数と並びは日本語と同じ)。
const cache: Partial<Record<Lang, OrderRow[]>> = {};

export function getDataset(lang: Lang = 'ja'): OrderRow[] {
  let rows = cache[lang];
  if (!rows) {
    const customers = CUSTOMERS.map((name) => tr(lang, name));
    const categories = SSRM_CATEGORIES.map((name) => tr(lang, name));
    const statuses = SSRM_STATUSES.map((name) => tr(lang, name));
    const rand = mulberry32(20260718);
    rows = new Array<OrderRow>(ROW_COUNT);
    for (let i = 0; i < ROW_COUNT; i++) {
      const month = 1 + Math.floor(rand() * 12);
      const day = 1 + Math.floor(rand() * 28);
      rows[i] = {
        id: i + 1,
        code: `ORD-${String(1000000 + i)}`,
        customer: customers[Math.floor(rand() * customers.length)],
        category: categories[Math.floor(rand() * categories.length)],
        status: statuses[Math.floor(rand() * statuses.length)],
        qty: 1 + Math.floor(rand() * 200),
        price: (1 + Math.floor(rand() * 1000)) * 100,
        orderedAt: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      };
    }
    cache[lang] = rows;
  }
  return rows;
}

// 空白(null / undefined / trim 後の空文字)。ライブラリ本体と同じ規則です。
const isBlankValue = (value: unknown) => value === null || value === undefined || String(value).trim() === '';

// 選んだ値(set)。
const matchSet = (key: string, set: { mode?: 'include' | 'exclude' | undefined; values: string[] }) => {
  const hit = set.values.includes(key);
  return set.mode === 'exclude' ? !hit : hit;
};

// 数の条件(number の parsed / numberSet の condition)。
function matchNumber(value: unknown, parsed: ParsedNumberFilter): boolean {
  // 追加(filter-ext A): blank / notBlank(空白 / 空白でない)。
  if (parsed.mode === 'blank' || parsed.mode === 'notBlank') {
    return isBlankValue(value) === (parsed.mode === 'blank');
  }
  if (isBlankValue(value)) return false;
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return false;
  if (parsed.mode === 'comparison') {
    switch (parsed.operator) {
      case '>':
        return num > parsed.value;
      case '>=':
        return num >= parsed.value;
      case '<':
        return num < parsed.value;
      case '<=':
        return num <= parsed.value;
      case '=':
        return num === parsed.value;
      // 追加(filter-ext A): 等しくない(非数値セルは上の isFinite ガードで不一致)。
      case '!=':
        return num !== parsed.value;
    }
  }
  return num >= parsed.min && num <= parsed.max;
}

// 文字の条件(textSet の condition / 1.17.0 から text・date の mode)。判定は大文字小文字無視。
function matchText(value: unknown, condition: ParsedTextFilter): boolean {
  if (condition.mode === 'blank' || condition.mode === 'notBlank') {
    return isBlankValue(value) === (condition.mode === 'blank');
  }
  const cell = String(value ?? '').toLowerCase();
  const needle = condition.value.trim().toLowerCase();
  return condition.mode === 'equals'
    ? cell === needle
    : condition.mode === 'startsWith'
      ? cell.startsWith(needle)
      : condition.mode === 'endsWith'
        ? cell.endsWith(needle)
        : cell.includes(needle);
}

// 日付の条件(dateSet の condition)。デモデータは常に 'YYYY-MM-DD' なので文字列比較で判定し、
//   相対プリセットは受信時点の「今日」を基準に解決する(ライブラリ本体と同規則)。
function matchDate(value: unknown, key: string | null, condition: ParsedDateFilter): boolean {
  if (condition.mode === 'blank' || condition.mode === 'notBlank') {
    return isBlankValue(value) === (condition.mode === 'blank');
  }
  if (key === null) return false;
  if (condition.mode === 'preset') {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    let from: string;
    let to: string;
    if (condition.preset === 'today') {
      from = to = fmt(now);
    } else if (condition.preset === 'thisMonth') {
      from = fmt(new Date(now.getFullYear(), now.getMonth(), 1));
      to = fmt(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    } else {
      from = fmt(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29));
      to = fmt(now);
    }
    return key >= from && key <= to;
  }
  if (condition.mode === 'range') return key >= condition.from && key <= condition.to;
  if (condition.mode === 'onOrAfter') return key >= condition.value;
  if (condition.mode === 'onOrBefore') return key <= condition.value;
  if (condition.mode === 'equals') return key === condition.value;
  return key !== condition.value; // notEquals
}

// 追加(1.17.0 / 2 つの条件): 1 つ目と 2 つ目(second)を join でつなぐ。1 つ目が無ければ second は読まない。
function matchConditions<C>(
  first: C | null,
  second: ColumnFilterSecond<C> | undefined,
  match: (condition: C) => boolean,
): boolean {
  if (first === null) return true;
  if (!second) return match(first);
  return second.join === 'or' ? match(first) || match(second.condition) : match(first) && match(second.condition);
}

function matchFilter(value: unknown, filter: ColumnFilterValue): boolean {
  switch (filter.kind) {
    case 'text':
    case 'date': {
      // 1.17.0 から mode(省略 = 含む)と 2 つ目の条件がある。
      const first: ParsedTextFilter =
        filter.mode === 'blank' || filter.mode === 'notBlank'
          ? { mode: filter.mode }
          : { mode: filter.mode ?? 'contains', value: filter.value };
      return matchConditions(first, filter.second, (condition) => matchText(value, condition));
    }
    case 'select':
      return String(value ?? '') === filter.value;
    case 'set':
      return matchSet(String(value ?? ''), filter);
    case 'number':
      if (!filter.parsed) return String(value ?? '').includes(filter.raw);
      return matchConditions(filter.parsed, filter.second, (condition) => matchNumber(value, condition));
    // 追加(filter-ext B): 条件 AND 選択の複合(数値版)。
    case 'numberSet':
      return (
        matchConditions(filter.condition, filter.second, (condition) => matchNumber(value, condition)) &&
        (!filter.set || matchSet(String(value ?? ''), filter.set))
      );
    // 追加(filter-ext D): 日付版の複合。
    case 'dateSet': {
      const key = /^\d{4}-\d{2}-\d{2}/.test(String(value ?? '').trim()) ? String(value ?? '').trim().slice(0, 10) : null;
      // set.values は正規化済み日付キー(空白 = '' / 非日付 = 生値)。
      const setKey = key ?? (String(value ?? '').trim() === '' ? '' : String(value));
      return (
        matchConditions(filter.condition, filter.second, (condition) => matchDate(value, key, condition)) &&
        (!filter.set || matchSet(setKey, filter.set))
      );
    }
    // 追加(filter-ext C): テキスト版の複合。
    case 'textSet':
      return (
        matchConditions(filter.condition, filter.second, (condition) => matchText(value, condition)) &&
        (!filter.set || matchSet(String(value ?? ''), filter.set))
      );
    case 'custom':
      // デモに custom フィルター列は無い(記述子の解釈は利用側責務のため素通し)
      return true;
  }
}

export function applyQuery(
  rows: OrderRow[],
  query: ServerSideQuery | undefined,
): OrderRow[] {
  let result = rows;

  const globalText = query?.globalText?.trim().toLowerCase();
  if (globalText) {
    result = result.filter((row) =>
      Object.values(row).some((v) =>
        String(v).toLowerCase().includes(globalText),
      ),
    );
  }

  const filters = query?.columnFilters;
  if (filters) {
    for (const [key, filter] of Object.entries(filters)) {
      result = result.filter((row) =>
        matchFilter((row as Record<string, unknown>)[key], filter),
      );
    }
  }

  const sort = query?.sort;
  if (sort && sort.length > 0) {
    result = [...result].sort((a, b) => {
      for (const entry of sort) {
        const av = (a as Record<string, unknown>)[entry.columnKey];
        const bv = (b as Record<string, unknown>)[entry.columnKey];
        let cmp: number;
        if (typeof av === 'number' && typeof bv === 'number') {
          cmp = av - bv;
        } else {
          cmp = String(av ?? '').localeCompare(String(bv ?? ''), 'ja');
        }
        if (cmp !== 0) return entry.direction === 'desc' ? -cmp : cmp;
      }
      return 0;
    });
  }

  return result;
}