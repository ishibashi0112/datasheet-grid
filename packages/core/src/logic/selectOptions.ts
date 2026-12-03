// 追加(DS-4 #1): select / set フィルター候補の収集ロジックを 1 か所へ集約します。
//   同期一括版(通常規模)と時間分割の非同期版(500k/1M)の双方がここを共有するため、
//   刻み方が違っても収集結果はバイト等価になります(DS-4① の
//   createColumnWidthAccumulator と同じ「共有アキュムレータで等価保証」方針)。
import { STRING_COLLATOR } from './sorting';
import type { GridSelectEditorOption } from '../model/gridTypes.unbound';
import { labelOfMultiSelectValue, orderMultiSelectValues, toFilterMembershipKeys } from './multiSelect';

// 候補の最小型です。view 層の ColumnFilterPopoverOption と構造的に同一で相互代入可能ですが、
//   logic -> view の依存を作らないため別定義にします。
export type SelectOptionEntry = { label: string; value: string };

// 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-18): 数の列(numberSet)の候補の並びです。数は値の順、数でない文字は
//   数の後ろ(文字の順)、空白は最後(Excel と同じ)。これまでは文字の順で、小数と負の数の並びが崩れ、空白が途中に入っていた。
const toOptionNumber = (value: string): number => (value.trim() === '' ? Number.NaN : Number(value));
const compareNumericOptions = (left: SelectOptionEntry, right: SelectOptionEntry): number => {
  if (left.value === '' || right.value === '') {
    return left.value === right.value ? 0 : left.value === '' ? 1 : -1;
  }
  const leftNumber = toOptionNumber(left.value);
  const rightNumber = toOptionNumber(right.value);
  const leftIsNumber = !Number.isNaN(leftNumber);
  const rightIsNumber = !Number.isNaN(rightNumber);
  if (leftIsNumber && rightIsNumber && leftNumber !== rightNumber) {
    return leftNumber < rightNumber ? -1 : 1;
  }
  if (leftIsNumber !== rightIsNumber) {
    return leftIsNumber ? -1 : 1;
  }
  return STRING_COLLATOR.compare(left.label, right.label);
};

// 候補収集アキュムレータです。raw セル値を 1 件ずつ collect し、最後に finalize でソート確定します。
//   String 化・空白ラベル・ソート規則はいずれも旧 getColumnSelectOptions と同一です(numeric = 数の列は数の順)。
// 変更(1.11.0 / 複数選択): multiOptions を渡すと(複数選択の列)、配列の値は要素ごとに集め(空の配列は空白)、名前は候補の label、
//   並びは候補の順(候補に無い値はその後ろに文字の順、空白は最後)にします。行ごとのエディタの列は [](名前と並びは値のまま)。
export const createSelectOptionsAccumulator = (
  numeric = false,
  multiOptions?: readonly GridSelectEditorOption[],
) => {
  const seen = new Set<string>();
  const options: SelectOptionEntry[] = [];
  const add = (value: string) => {
    if (seen.has(value)) {
      return;
    }
    seen.add(value);
    // 変更(audit L-19): 空白ラベルを他の箇所(条件の要約 / 日付ツリー / グループ行)と同じ半角括弧の '(空白)' に揃えます。
    options.push({ value, label: value || '(空白)' });
  };
  return {
    // raw セル値 1 件を候補へ反映します(初出のみ push。走査順=push 順)。
    collect(rawValue: unknown): void {
      const keys = multiOptions === undefined ? null : toFilterMembershipKeys(rawValue);
      if (keys === null) {
        add(String(rawValue ?? ''));
        return;
      }
      for (const key of keys) {
        add(key);
      }
    },
    // 収集済み候補をソート確定します(label の STRING_COLLATOR 比較。旧実装と同一)。
    finalize(): SelectOptionEntry[] {
      if (multiOptions !== undefined && multiOptions.length > 0) {
        const blank = seen.has('');
        const known = new Set(multiOptions.map((option) => option.value));
        const ordered = orderMultiSelectValues(
          options.filter((option) => known.has(option.value)).map((option) => option.value),
          multiOptions,
        );
        const rest = options
          .filter((option) => option.value !== '' && !known.has(option.value))
          .sort((left, right) => STRING_COLLATOR.compare(left.label, right.label));
        return [
          ...ordered.map((value) => ({ value, label: labelOfMultiSelectValue(value, multiOptions) })),
          ...rest,
          ...(blank ? [{ value: '', label: '(空白)' }] : []),
        ];
      }
      return options.sort(
        numeric ? compareNumericOptions : (left, right) => STRING_COLLATOR.compare(left.label, right.label),
      );
    },
  };
};

// 同期一括版です(通常規模で使用)。旧 getColumnSelectOptions のスキャン本体と等価です。
//   getRawValueAt(index) は rows[index] の対象列セル値(= getCellValue(rows[index], column))を返します。
export const collectSelectOptions = (
  rowCount: number,
  getRawValueAt: (index: number) => unknown,
  numeric = false,
  multiOptions?: readonly GridSelectEditorOption[],
): SelectOptionEntry[] => {
  const accumulator = createSelectOptionsAccumulator(numeric, multiOptions);
  for (let index = 0; index < rowCount; index += 1) {
    accumulator.collect(getRawValueAt(index));
  }
  return accumulator.finalize();
};