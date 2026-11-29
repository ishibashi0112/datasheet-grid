// 追加(13-B2-1): 列の表示/非表示パネル(AG Grid の Columns Tool Panel 相当)です。
//   - タイトル + × クローズ / 検索ボックス / 3 状態の全選択チェックボックス /
//     列ごとのチェックボックス一覧(チェックで即 表示/非表示)で構成します。
//   - 本コンポーネントは非ジェネリックです(ColumnMenuPopover と同様、プリミティブな
//     items だけを受け取ります)。一覧は「全列(非表示列を含む)」を渡す必要があるため、
//     呼び出し側は visibleColumns ではなく columns から items を作ります。
// 変更(13-B2-2): フッターに「すべての列を初期状態に戻す」ボタンを追加します
//   (AG Grid の Columns Tool Panel 末尾 "Reset Columns" 相当)。幅 / 固定 / 表示を
//   初期 column defs へ戻す操作で、ロジックは呼び出し側(onResetColumns)が持ちます。
//   canToggle(= onColumnsChange 指定あり)が false のときは無効化します。
// 変更(13-B3-1): 各行に ⠿ ドラッグハンドルを追加し、pointer ベースで一覧を並べ替えます
//   (AG Grid の Columns Tool Panel のドラッグ並べ替え相当の第 1 段階)。
//   - 並べ替えは items(= columns の定義配列順)の順序のみを変更します。pinned の変更や
//     ペイン跨ぎは本バッチでは扱いません(ヘッダー D&D の 13-B3-2 で対応)。確定した
//     キー順は onReorderColumns(orderedKeys) で呼び出し側へ渡し、commit は呼び出し側が
//     担います(表示/非表示・リセットと同じく onColumnsChange 経由)。
//   - ドラッグ可否は canToggle(= onColumnsChange あり)かつ「検索語が空」のときのみ。
//     検索で一覧が絞り込まれているときは、絞り込みビュー上の並べ替えが曖昧なため
//     ハンドルを無効化します(AG Grid 同様)。
//   - ドラッグ中はドロップ位置インジケータ(行間の細線)を表示し、一覧端付近では
//     一覧コンテナを自動スクロールします(29 列で一覧が パネル上限高 を超えるため)。
// 変更(13-B3-1.5): 一覧を pinned ペイン(left / center / right)ごとの小見出しセクションへ
//   分割します(AG Grid 着想の独自解。AG Grid 本家のツールパネルは pinned ではセクション
//   分けしませんが、本実装は「パネル = 定義配列素順 / グリッド = reorderColumnsByPane 後の
//   pane 順」の体感ズレを解消するため、各列を所属ペインのセクションへ表示します)。
//   - 並べ替えは「同一セクション内のみ」許可します(pinned 不変。pinned 変更はヘッダー D&D
//     の 13-B3-2 の領分)。セクション跨ぎドロップはドロップ線をソースセクション内へ留める
//     ことで実質不可にします。
//   - commit 時に返す orderedKeys は left 群 → center 群 → right 群を各セクションの表示順で
//     連結した「全列キー順」です(合意ポイント①=A: columns 配列が pane 順に正規化され、
//     reorderColumnsByPane が冪等化します)。セクション内が実際に動かない no-op ドラッグでは
//     正規化も行わず null を返します。
//   - 非空セクションが 1 つだけ(= 固定列なし)のときは小見出しを出さずフラット表示します。
// 変更(UP-1): 統合ツールパネル(ToolPanel)の「列」タブのコンテンツへ変更しました。
//   フレーム(portal / .ssg-popover / ドラッグヘッダー / ×)・テーマ修飾子・open/close・
//   ドラッグ移動はシェル(ToolPanel)と useToolPanelController の責務になり、本コンポーネント
//   は中身(検索行 / セクション一覧 / フッター)だけを描画します。タブ非アクティブ時は
//   アンマウントされるため isOpen prop は不要になり、検索語のリセットは初期 state、開時
//   フォーカスはマウント effect、DnD の後始末は unmount(state 破棄 + rAF cleanup)で足ります。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import type { PointerEvent, ReactNode } from 'react';
// 追加(13-B3-1.5): セクション分けの所属ペイン種別です(pinned 由来)。
import type { ColumnPane } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/geometry';
import { usePopupLocaleText } from '../hooks/usePopupLocaleText';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import { getDeepActiveElement } from '@ishibashi0112/spreadsheet-grid-core/internal/utils/shadowDom';

// 追加(13-B2-1): パネルが必要とする最小の列情報です。
// 変更(13-B3-1.5): 所属ペイン(pinned 由来。left / center / right)を追加します。
//   呼び出し側(SpreadsheetGrid)が getColumnPane 相当で算出して渡します。
export type ColumnChooserItem = {
  key: string;
  title: string;
  visible: boolean;
  pane: ColumnPane;
  // 追加(dogfood DF-22): 行グルーピング中のグループ元列(rowGroup)。値は自動グループ列に出ていて列としては
  //   表示されないため、表示 / 非表示は切り替えられません(これまでは表示中に見え、外しても何も変わらなかった)。
  grouped?: boolean;
  // 追加(1.6.0 / 列見出しの多段化): 列のグループ(columnGroups)。上の段から順の祖先のグループ。グループに入らない列は無し。
  groups?: readonly ColumnChooserGroupRef[] | undefined;
};

export type ColumnChooserGroupRef = { key: string; title: string };

type ColumnChooserPanelProps = {
  items: ColumnChooserItem[];
  // 追加: onColumnsChange 未指定時は false。チェックボックスを無効化し注記を出します。
  canToggle: boolean;
  onToggleColumnVisibility: (columnKey: string, nextVisible: boolean) => void;
  // 変更(13-B2-4): 全選択トグルの「すべて表示」側です(一部非表示時のクリックで発火)。
  onShowAllColumns: () => void;
  // 追加(13-B2-4): 全選択トグルの「全解除」側です(全表示時のクリックで発火)。視覚順
  //   (left → center → right)先頭の 1 列だけ残して非表示にします。個別チェックの
  //   最後の 1 列ガードと無矛盾のため、0 列表示は引き続き発生しません。keep 列の決定と
  //   commit(onColumnsChange 経由)は呼び出し側が担います。
  onHideAllColumns: () => void;
  // 追加(13-B2-2): 全列を初期状態(幅 / 固定 / 表示)へ戻します。
  //   ロジックは呼び出し側。canToggle が false のときフッターのボタンは無効化されます。
  onResetColumns: () => void;
  // 追加(13-B3-1): ドラッグ並べ替えの確定ハンドラです。並べ替え後の「全列キー順」を
  //   渡します(items と同一集合の permutation)。commit(onColumnsChange 経由)は
  //   呼び出し側が担います。検索中・canToggle=false 時は呼ばれません。
  onReorderColumns: (orderedKeys: string[]) => void;
  // 追加(1.6.0 / 列見出しの多段化): グループの見出しのチェック(何列かをまとめて表示 / 非表示)。
  onToggleColumnsVisibility?: ((columnKeys: string[], nextVisible: boolean) => void) | undefined;
  // 追加(1.6.0): 引いた列を置ける位置へ寄せます(ペインの中の 0..件数。列はそのグループの中だけ動く = 列見出しのドラッグと同じ決まり)。
  clampDropIndex?: ((columnKey: string, pane: ColumnPane, index: number) => number) | undefined;
};

// 追加(1.6.0 / 列見出しの多段化): セクションの中を、続いて並ぶ同じグループの列ごとにまとめた木です(入れ子のグループは入れ子に)。
//   定義の順でグループの列が離れて並ぶときは、見出しが 2 回出ます(列見出しの段と同じ)。
type ChooserGroupNode = {
  kind: 'group';
  id: string;
  key: string;
  title: string;
  children: ChooserNode[];
  // 中の列(入れ子を含む。表示の順)。
  items: ColumnChooserItem[];
};
type ChooserNode = { kind: 'item'; item: ColumnChooserItem; indexInPane: number } | ChooserGroupNode;

function buildChooserNodes(items: readonly ColumnChooserItem[]): ChooserNode[] {
  const root: ChooserNode[] = [];
  const stack: ChooserGroupNode[] = [];
  items.forEach((item, indexInPane) => {
    const path = item.groups ?? [];
    let common = 0;
    while (common < stack.length && common < path.length && stack[common]?.key === path[common]?.key) {
      common += 1;
    }
    stack.length = common;
    for (let level = common; level < path.length; level += 1) {
      const ref = path[level];
      if (ref === undefined) break;
      const node: ChooserGroupNode = { kind: 'group', id: `${ref.key}@${indexInPane}`, key: ref.key, title: ref.title, children: [], items: [] };
      (stack[level - 1]?.children ?? root).push(node);
      stack.push(node);
    }
    (stack[stack.length - 1]?.children ?? root).push({ kind: 'item', item, indexInPane });
    for (const group of stack) {
      group.items.push(item);
    }
  });
  return root;
}

// 追加(13-B3-1): ドラッグ中の一覧端オートスクロールのしきい値 / 速度です。
//   一覧コンテナの上下端から EDGE px 以内にポインタが入ったら、毎フレーム SPEED px ずつ
//   スクロールします(29 列で一覧が パネル上限高 を超えるための補助)。
const AUTO_SCROLL_EDGE = 28;
const AUTO_SCROLL_SPEED = 12;

// 追加(13-B3-1.5): セクション(所属ペイン)の小見出しラベルです。
const PANE_ORDER: ColumnPane[] = ['left', 'center', 'right'];
// 変更(英語対応): ラベルは文言の表のキーにしました。
const SECTION_LABELS = {
  left: 'columnsPinnedLeft',
  center: 'columnsUnpinned',
  right: 'columnsPinnedRight',
} as const satisfies Record<ColumnPane, string>;

// 変更(13-B3-1.5): セクション内(= fromKey と同一ペイン)でのみ並べ替え、確定時に
//   left 群 → center 群 → right 群を各セクションの表示順で連結した「全列キー順」を返します
//   (合意ポイント①=A: 書き戻すと columns 配列が pane 順へ正規化されます)。
//   dropIndexInPane は「ソースペイン内での挿入位置(0..そのペインの件数)」です。
//   セクション内が実際に動かない no-op の場合は正規化も行わず null を返します。
//   ※ ドラッグは検索語が空のときのみ可能なため、items は常に「全列(絞り込み前)」です。
function computeSectionReorderedKeys(
  items: ColumnChooserItem[],
  fromKey: string,
  dropIndexInPane: number,
): string[] | null {
  const from = items.find((item) => item.key === fromKey);
  if (!from) {
    return null;
  }
  const sourcePane = from.pane;

  // items 順を保ったままペインごとのキー配列へ分割します。
  const groups: Record<ColumnPane, string[]> = { left: [], center: [], right: [] };
  for (const item of items) {
    groups[item.pane].push(item.key);
  }

  const src = groups[sourcePane];
  const fromIndex = src.indexOf(fromKey);
  if (fromIndex < 0) {
    return null;
  }
  // 挿入位置は除去前基準。除去で fromIndex 以降が 1 つ詰まるため to を補正します。
  let to = dropIndexInPane;
  if (to > fromIndex) {
    to -= 1;
  }
  to = Math.max(0, Math.min(to, src.length - 1));
  if (to === fromIndex) {
    // セクション内 no-op → 正規化もしません(no-op ドラッグで配列を動かさないため)。
    return null;
  }
  const [moved] = src.splice(fromIndex, 1);
  src.splice(to, 0, moved);

  return [...groups.left, ...groups.center, ...groups.right];
}

type CheckState = 'checked' | 'unchecked' | 'indeterminate';

// 追加(13-B2-1): 3 状態に対応した自作チェックボックスです。
//   native input の indeterminate は ref 経由でしか設定できず、角丸の見た目も
//   ブラウザ差が出るため、見た目は div で描画します(GIF の角丸チェックに寄せます)。
function CheckBox({
  state,
  disabled,
}: {
  state: CheckState;
  disabled: boolean;
}) {
  const filled = state === 'checked' || state === 'indeterminate';

  return (
    <span
      className={cx(
        'ssg-checkbox',
        filled && 'ssg-checkbox--filled',
        disabled && 'ssg-checkbox--disabled',
      )}
      aria-hidden
    >
      {state === 'checked' && (
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
          <path
            d="M2.5 6.2 4.7 8.4 9.5 3.6"
            // 変更(TH-DK-1): stroke も属性では var() 不可のため style で指定します。
            // 変更(1.0.2 / 2026-11-09 実アプリの総点検 L-09): 無効のときは灰色の地に濃い灰色のチェック(これまでは薄い灰色の
            //   地に白で、チェックがほぼ見えず外れているように見えた。onColumnsChange が無い表では全部の列がこの見た目)。
            style={{ stroke: disabled ? 'var(--ssg-panel-text-muted)' : 'var(--ssg-panel-accent-contrast)' }}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {state === 'indeterminate' && <span className="ssg-checkbox-dash" />}
    </span>
  );
}

// 追加(13-B3-1): ⠿ ドラッグハンドルの見た目です(2×3 の点)。
//   操作系(pointerdown / capture)は行側に配線し、ここは見た目のみを描画します。
function DragHandleGlyph({ disabled }: { disabled: boolean }) {
  return (
    <svg
      width="10"
      height="16"
      viewBox="0 0 10 16"
      // 変更(TH-DK-1): fill はプレゼンテーション属性だと var() を解釈しないため style で指定します。
      style={{
        fill: disabled
          ? 'var(--ssg-panel-text-disabled)'
          : 'var(--ssg-panel-text-faint)',
      }}
      aria-hidden
    >
      {[3, 8, 13].map((cy) =>
        [3, 7].map((cx) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.2" />
        )),
      )}
    </svg>
  );
}

export function ColumnChooserPanel({
  items,
  canToggle,
  onToggleColumnVisibility,
  onShowAllColumns,
  onHideAllColumns,
  onResetColumns,
  onReorderColumns,
  onToggleColumnsVisibility,
  clampDropIndex,
}: ColumnChooserPanelProps) {
  const texts = usePopupLocaleText();
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // 変更(UP-1): タブ表示(= マウント)のたびに検索入力へフォーカスします。検索語の
  //   リセットは初期 state('')が担います(タブ非アクティブ時はアンマウントされるため)。
  // 変更(1.1.0 の確かめ直し K-c / L): 開いている間にこのタブへ切り替えたとき(フォーカスがパネルの中にある)だけにします。
  //   ツールパネルを開いたときは選ばれているタブへ(ドキュメントどおり。これまでは「列の表示」から開くと検索欄だった)、
  //   タッチが主の端末(pointer: coarse)では動かしません(ソフトウェアキーボードが出るため。列フィルターと同じ)。
  // 変更(1.1.0 の確かめ直しの見直し): パネルの中にフォーカスがあるかは最初の描画の時点で見ます(effect で見ると、開発時の
  //   StrictMode の 2 回目の effect ではパネルが選ばれているタブへフォーカスを移し終えていて、開いたときも検索欄へ移っていた)。
  const [focusSearchOnMount] = useState(
    () => typeof document !== 'undefined' && getDeepActiveElement()?.closest('.ssg-toolpanel') != null,
  );
  useEffect(() => {
    const input = searchInputRef.current;
    if (
      !input ||
      !focusSearchOnMount ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches)
    ) {
      return undefined;
    }
    const id = requestAnimationFrame(() => {
      input.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [focusSearchOnMount]);

  // 注記: master / guard の判定は「全列(検索フィルタ前)」を基準にします。
  //       検索はあくまで一覧の絞り込み表示で、全選択の意味は変えません。
  // 変更(別視点のレビュー): グループ元列(grouped)は列として出ていないので数えません(数えると、表に出ている最後の
  //   1 列を外せたり、グループ元列の表示の値で全表示の判定が変わったりしていた)。
  const toggleableCount = useMemo(() => items.filter((item) => item.grouped !== true).length, [items]);
  const visibleCount = useMemo(
    () => items.filter((item) => item.visible && item.grouped !== true).length,
    [items],
  );
  const allVisible = visibleCount === toggleableCount && toggleableCount > 0;
//   const hasHidden = items.some((item) => !item.visible);

  // 全選択の状態: 全表示 = checked、一部非表示 = indeterminate。
  // 最後の 1 列ガードにより「全非表示」は発生しないため unchecked にはなりません。
  const masterState: CheckState = allVisible ? 'checked' : 'indeterminate';

  // 追加(13-B2-4): 全選択トグルのラベルです。状態でクリック時の動作が変わるため、
  //   ツールチップ / aria-label を切り替えます。
  const masterActionLabel = allVisible
    ? texts.columnsHideAll
    : texts.columnsShowAll;

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return items;
    }
    // 変更(1.6.0): グループの名前でも探せます(そのグループの列がすべて出る)。
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) || (item.groups?.some((group) => group.title.toLowerCase().includes(q)) ?? false),
    );
  }, [items, query]);

  // 追加(13-B3-1.5): filteredItems を所属ペインのセクションへ分割します。
  //   空セクションは除外し、PANE_ORDER(left → center → right)で並べます。
  //   各セクション内は filteredItems の相対順(= columns 配列の pane 内相対順)を保ちます。
  const sections = useMemo(() => {
    const groups: Record<ColumnPane, ColumnChooserItem[]> = {
      left: [],
      center: [],
      right: [],
    };
    for (const item of filteredItems) {
      groups[item.pane].push(item);
    }
    return PANE_ORDER.map((pane) => ({ pane, items: groups[pane], nodes: buildChooserNodes(groups[pane]) })).filter(
      (section) => section.items.length > 0,
    );
  }, [filteredItems]);

  // 非空セクションが 2 つ以上(= 固定列あり)のときだけ小見出しを出します。
  // 固定列が無いときは従来どおりフラット一覧になります。
  const showHeadings = sections.length >= 2;

  // ── ドラッグ並べ替え(13-B3-1) ─────────────────────────
  // ドラッグ可否: onColumnsChange あり(canToggle)かつ検索語が空のときのみ。
  // 検索中は一覧が絞り込み表示のため、並べ替え対象の全体像が見えず曖昧になるので無効化します。
  const canDrag = canToggle && query.trim() === '';

  const listRef = useRef<HTMLDivElement | null>(null);
  // ドラッグ中の列キー(null = 非ドラッグ)。dragActiveRef は pointer ハンドラ内の
  // 早期 return 判定用(state 反映前の連続イベントでも確実に効くよう ref で持ちます)。
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const dragActiveRef = useRef(false);
  // 追加(1.6.0): ドロップ位置をグループの中へ寄せるときに引いている列を同期で読むためのものです。
  const draggingKeyRef = useRef<string | null>(null);
  // 追加(13-B3-1.5): ドラッグ元のペインです。ドロップ位置走査をこのペインの行へ限定し、
  //   セクション跨ぎを実質不可にします(ref は走査ハンドラから同期読みするため)。
  const draggingPaneRef = useRef<ColumnPane | null>(null);
  // ドロップ挿入位置(items 上の 0..length。length = 末尾へ)。インジケータ描画に使います。
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const pointerYRef = useRef(0);
  const autoScrollRafRef = useRef<number | null>(null);

  // ポインタ Y から「行 midpoint より上にある行数」= 挿入インデックスを求めます。
  // 変更(13-B3-1.5): 走査対象をドラッグ元ペイン(draggingPaneRef)の行へ限定します。
  //   これにより別セクション上にポインタがあってもドロップ位置はソースセクション内へ
  //   留まり、セクション跨ぎが実質不可になります(pinned 不変)。
  const updateDropFromPointer = useCallback(() => {
    const list = listRef.current;
    const pane = draggingPaneRef.current;
    if (!list || !pane) {
      return;
    }
    const rows = list.querySelectorAll<HTMLElement>(
      `[data-chooser-row][data-chooser-pane="${pane}"]`,
    );
    const y = pointerYRef.current;
    let index = rows.length;
    for (let i = 0; i < rows.length; i += 1) {
      const rect = rows[i].getBoundingClientRect();
      if (y < rect.top + rect.height / 2) {
        index = i;
        break;
      }
    }
    const key = draggingKeyRef.current;
    setDropIndex(clampDropIndex && key !== null ? clampDropIndex(key, pane, index) : index);
  }, [clampDropIndex]);

  // ドラッグ中、一覧コンテナの上下端付近へポインタが入ったらオートスクロールします。
  //   変更(LINT-2): rAF 自己再帰の参照を外側 const から名前付き関数式の自己名へ変更します。
  //   外側 const は宣言完了前アクセス扱い(TDZ)で React Compiler の最適化対象外になるため。
  //   挙動は同一です(rAF 発火時点では従来も宣言済みで、実行時 TDZ エラーは発生しない)。
  const autoScrollTick = useCallback(
    function autoScrollTick() {
      const list = listRef.current;
      if (!list || !dragActiveRef.current) {
        autoScrollRafRef.current = null;
        return;
      }
      const rect = list.getBoundingClientRect();
      const y = pointerYRef.current;
      let delta = 0;
      if (y < rect.top + AUTO_SCROLL_EDGE) {
        delta = -AUTO_SCROLL_SPEED;
      } else if (y > rect.bottom - AUTO_SCROLL_EDGE) {
        delta = AUTO_SCROLL_SPEED;
      }
      if (delta !== 0) {
        const before = list.scrollTop;
        list.scrollTop += delta;
        if (list.scrollTop !== before) {
          updateDropFromPointer();
        }
      }
      autoScrollRafRef.current = requestAnimationFrame(autoScrollTick);
    },
    [updateDropFromPointer],
  );

  const finishDrag = useCallback(
    (commit: boolean) => {
      if (autoScrollRafRef.current !== null) {
        cancelAnimationFrame(autoScrollRafRef.current);
        autoScrollRafRef.current = null;
      }
      const key = draggingKey;
      const targetIndex = dropIndex;
      dragActiveRef.current = false;
      draggingPaneRef.current = null;
      draggingKeyRef.current = null;
      setDraggingKey(null);
      setDropIndex(null);
      if (commit && key !== null && targetIndex !== null) {
        const next = computeSectionReorderedKeys(items, key, targetIndex);
        if (next) {
          onReorderColumns(next);
        }
      }
    },
    [draggingKey, dropIndex, items, onReorderColumns],
  );

  const handleDragHandlePointerDown = useCallback(
    (key: string, pane: ColumnPane, event: PointerEvent<HTMLElement>) => {
      if (!canDrag) {
        return;
      }
      // 既定のテキスト選択 / 行クリックを抑止し、grid 側へも伝播させません。
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      dragActiveRef.current = true;
      draggingPaneRef.current = pane;
      draggingKeyRef.current = key;
      pointerYRef.current = event.clientY;
      setDraggingKey(key);
      updateDropFromPointer();
      if (autoScrollRafRef.current === null) {
        autoScrollRafRef.current = requestAnimationFrame(autoScrollTick);
      }
    },
    [canDrag, updateDropFromPointer, autoScrollTick],
  );

  const handleDragHandlePointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (!dragActiveRef.current) {
        return;
      }
      pointerYRef.current = event.clientY;
      updateDropFromPointer();
    },
    [updateDropFromPointer],
  );

  const handleDragHandlePointerUp = useCallback(() => {
    if (!dragActiveRef.current) {
      return;
    }
    finishDrag(true);
  }, [finishDrag]);

  const handleDragHandlePointerCancel = useCallback(() => {
    if (!dragActiveRef.current) {
      return;
    }
    finishDrag(false);
  }, [finishDrag]);

  // 注記(UP-1): 旧「panel close 時のドラッグ後始末 effect」は、タブ非アクティブ時に本
  //   コンポーネントがアンマウントされ state ごと破棄されるため不要になりました
  //   (rAF の後始末は下の unmount cleanup が引き続き担います)。
  useEffect(
    () => () => {
      if (autoScrollRafRef.current !== null) {
        cancelAnimationFrame(autoScrollRafRef.current);
        autoScrollRafRef.current = null;
      }
    },
    [],
  );

  const handleMasterClick = () => {
    if (!canToggle) {
      return;
    }
    // 変更(13-B2-4): 真のトグルにします。全表示時は「視覚順先頭の 1 列を残して全解除」、
    //   一部非表示時は「すべて表示」です(個別の最後の 1 列ガードは従来どおりのため、
    //   どちらの経路でも 0 列表示は発生しません)。
    if (allVisible) {
      onHideAllColumns();
    } else {
      onShowAllColumns();
    }
  };

  // 追加(13-B3-1.5): ドラッグ中の列が属するペインです(インジケータをソース
  //   セクションにのみ出すために使います)。ドラッグは検索語が空のときのみなので
  //   draggingKey は必ず filteredItems(= items)内に存在します。
  const draggingPane: ColumnPane | null =
    draggingKey !== null
      ? (items.find((item) => item.key === draggingKey)?.pane ?? null)
      : null;

  // 追加(13-B3-1.5): 1 行分の描画です(セクションをまたいで再利用します)。
  //   indexInPane はそのセクション内での 0 始まり index で、ドロップ前線の判定に使います。
  const renderRow = (
    item: ColumnChooserItem,
    indexInPane: number,
    pane: ColumnPane,
  ) => {
    // 最後の 1 列ガード: 表示中が 1 列だけのとき、その列はチェックを外せません。
    const isOnlyVisible = item.visible && visibleCount === 1;
    const disabled = !canToggle || isOnlyVisible || item.grouped === true;
    const isDragging = draggingKey === item.key;
    // ドロップインジケータ: ソースペインのこの行の直前に挿入される位置のとき細線を出します。
    // 末尾(dropIndex === セクション件数)はセクション描画後に別途描画します。
    const showDropBefore =
      draggingKey !== null && draggingPane === pane && dropIndex === indexInPane;
    return (
      <div
        key={item.key}
        data-chooser-row=""
        data-chooser-pane={pane}
        className={cx(
          'ssg-chooser-row',
          showDropBefore && 'ssg-chooser-row--drop-before',
          isDragging && 'ssg-chooser-row--dragging',
        )}
      >
        {/* ⠿ ドラッグハンドル(13-B3-1) */}
        <span
          role="button"
          aria-label={texts.columnsDragToReorder}
          data-ssg-tooltip={
            !canToggle
              ? texts.columnsReorderUnavailable
              : query.trim() !== ''
                ? texts.columnsReorderWhileSearching
                : (item.groups?.length ?? 0) > 0
                  ? texts.columnsDragWithinGroup
                  : texts.columnsDragWithinSection
          }
          onPointerDown={(event) =>
            handleDragHandlePointerDown(item.key, pane, event)
          }
          onPointerMove={handleDragHandlePointerMove}
          onPointerUp={handleDragHandlePointerUp}
          onPointerCancel={handleDragHandlePointerCancel}
          className={cx(
            'ssg-chooser-handle',
            !canDrag && 'ssg-chooser-handle--disabled',
            isDragging && 'ssg-chooser-handle--dragging',
          )}
        >
          <DragHandleGlyph disabled={!canDrag} />
        </span>

        {/* 変更(1.0.2 / L-09): 表示中かどうかを aria-pressed で伝えます(押せないときも今の状態を読み上げる)。 */}
        <button
          type="button"
          disabled={disabled}
          aria-pressed={item.visible && !item.grouped}
          data-ssg-tooltip={
            item.grouped ? texts.columnsGroupedHint : undefined
          }
          onClick={() => {
            if (disabled) {
              return;
            }
            onToggleColumnVisibility(item.key, !item.visible);
          }}
          className="ssg-chooser-toggle"
        >
          <CheckBox
            state={item.visible && !item.grouped ? 'checked' : 'unchecked'}
            disabled={disabled}
          />
          <span
            className={cx(
              'ssg-chooser-label',
              disabled && (!item.visible || item.grouped) && 'ssg-chooser-label--muted',
            )}
          >
            {item.grouped ? formatLocaleText(texts.groupedColumnTitle, { column: item.title }) : item.title}
          </span>
        </button>
      </div>
    );
  };

  // 追加(1.6.0 / 列見出しの多段化): グループの見出し(中の列をまとめて表示 / 非表示するチェック)と中の列です。
  //   チェックは見えている中の列(検索で絞ったときはその列だけ)が対象で、全部表示 = チェック / 一部 = mixed / 全部非表示 = 外れ。
  //   全部表示のときに押すと隠し、表示の列が無くなるときは先頭の列を残します。
  const renderNodes = (nodes: readonly ChooserNode[], pane: ColumnPane): ReactNode =>
    nodes.map((node) => {
      if (node.kind === 'item') {
        return renderRow(node.item, node.indexInPane, pane);
      }
      const toggleable = node.items.filter((item) => item.grouped !== true);
      const shown = toggleable.filter((item) => item.visible);
      const allShown = toggleable.length > 0 && shown.length === toggleable.length;
      const state: CheckState = allShown ? 'checked' : shown.length > 0 ? 'indeterminate' : 'unchecked';
      let targetKeys: string[];
      if (allShown) {
        targetKeys = shown.map((item) => item.key);
        if (visibleCount - targetKeys.length <= 0) targetKeys = targetKeys.slice(1);
      } else {
        targetKeys = toggleable.filter((item) => !item.visible).map((item) => item.key);
      }
      const disabled = !canToggle || onToggleColumnsVisibility === undefined || targetKeys.length === 0;
      const label = formatLocaleText(texts.columnsToggleGroup, { group: node.title });
      return (
        <div key={node.id} role="group" aria-label={node.title} className="ssg-chooser-group" data-chooser-group={node.key}>
          <div className="ssg-chooser-group-heading">
            <span aria-hidden className="ssg-chooser-group-spacer" />
            <button
              type="button"
              disabled={disabled}
              aria-pressed={state === 'checked' ? true : state === 'indeterminate' ? 'mixed' : false}
              data-ssg-tooltip={label}
              onClick={() => {
                if (disabled) {
                  return;
                }
                onToggleColumnsVisibility(targetKeys, !allShown);
              }}
              className="ssg-chooser-toggle"
            >
              <CheckBox state={state} disabled={disabled} />
              <span className={cx('ssg-chooser-label', 'ssg-chooser-group-label')}>{node.title}</span>
            </button>
          </div>
          <div className="ssg-chooser-group-items">{renderNodes(node.children, pane)}</div>
        </div>
      );
    });

  return (
    <>
      {/* ── 検索行: 全選択チェック + 検索入力 ── */}
      <div className="ssg-chooser-search-row">
        <button
          type="button"
          disabled={!canToggle}
          onClick={handleMasterClick}
          aria-label={masterActionLabel}
          data-ssg-tooltip={masterActionLabel}
          className="ssg-chooser-master-btn"
        >
          <CheckBox state={masterState} disabled={!canToggle} />
        </button>
        <div className="ssg-chooser-search-field">
          <span aria-hidden className="ssg-chooser-search-icon">
            ⌕
          </span>
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={texts.columnsSearchPlaceholder}
            // 追加(1.1.0 の確かめ直し): 名前が placeholder だけだったので、同じ文字を名前にします。
            aria-label={texts.columnsSearchPlaceholder}
            className="ssg-chooser-search-input"
          />
        </div>
      </div>

      {/* ── 列一覧(スクロール) ── */}
      {/* 変更(1.0.2 / 2026-11-09 実アプリの総点検 L-08): onColumnsChange が無い表では中の項目がすべて押せない(フォーカスが
          入らない)ので、スクロールする一覧そのものに Tab で止まれるようにします(キーボードでも一覧を送れるように)。 */}
      <div ref={listRef} className="ssg-chooser-list" tabIndex={canToggle ? undefined : 0}>
        {filteredItems.length === 0 ? (
          <div className="ssg-chooser-empty">{texts.columnsNoMatches}</div>
        ) : (
          sections.map((section) => (
            <div key={section.pane} data-chooser-section={section.pane}>
              {showHeadings && (
                <div className="ssg-chooser-section-heading">
                  {texts[SECTION_LABELS[section.pane]]}
                </div>
              )}
              {renderNodes(section.nodes, section.pane)}
              {/* セクション末尾へのドロップインジケータ(13-B3-1.5) */}
              {draggingKey !== null &&
                draggingPane === section.pane &&
                dropIndex === section.items.length && (
                  <div className="ssg-chooser-drop-end" />
                )}
            </div>
          ))
        )}
      </div>

      {/* ── フッター: 列のリセット + (無効時)注記 ── */}
      <div className="ssg-chooser-footer">
        <button
          type="button"
          disabled={!canToggle}
          onClick={() => {
            if (!canToggle) {
              return;
            }
            onResetColumns();
          }}
          data-ssg-tooltip={texts.resetColumnsHint}
          className="ssg-chooser-reset-btn"
        >
          {texts.columnsReset}
        </button>

        {!canToggle && (
          <div className="ssg-chooser-note">
            {texts.columnsUnavailable}
          </div>
        )}
      </div>
    </>
  );
}

export default ColumnChooserPanel;