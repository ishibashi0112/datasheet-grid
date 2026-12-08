// 追加(差し込み式 段階 2): 機能セットに入っていない機能の prop が渡されたときの開発時の警告です。
//   その prop は何もしない(機能の代役が受ける)ので、気づけるように 1 つの prop につき 1 回だけ console.warn します。
//   本番では出しません。判定は利用側のバンドラが置き換える process.env.NODE_ENV で行います(import.meta.env.DEV は
//   ライブラリのビルド時に false へ固定されて利用側の開発時にも消えるため使わない)。
// 変更(英語対応): 文は日本語の行と英語の行の 2 行です。

// 型だけの宣言です(ブラウザに process は無く、利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。
declare const process: { env: { NODE_ENV?: string } };

const warnedProps = new Set<string>();

// 変更(差し込み式 段階 6): 機能の名前(機能セットのキー)が分かれば、足すべき機能を名指しします(/lite の機能の
//   部品はキー + Feature の名前で公開している。例: filtering → filteringFeature)。
const hintFor = (feature: string | undefined): string =>
  feature === undefined
    ? 'createSpreadsheetGrid の features に該当する機能を入れてください。'
    : `createSpreadsheetGrid の features に \`${feature}: ${feature}Feature\` を入れてください。`;

const hintForEn = (feature: string | undefined): string =>
  feature === undefined
    ? 'Add the feature to features in createSpreadsheetGrid.'
    : `Add \`${feature}: ${feature}Feature\` to features in createSpreadsheetGrid.`;

// 追加(1.10.0 の実アプリの点検 E2-08): prop の一部だけが機能にあるもの(excelShortcuts の切り取りは本体)。警告の主語を狭め、
//   本体で効く部分を添えます(「何もしません」を見て prop を消すと、止めていた切り取りが効くようになっていた)。
const PARTIAL_PROPS: Record<string, readonly [string, string, string, string]> = {
  // 追加(1.18.0 の点検 MN2-05): 標準の項目の機能が無くても、右クリックのメニュー(contextMenu の機能)は自分の項目で開きます。
  'enableContextMenu="standard"': [
    '',
    '(標準の項目は出ません。getContextMenuItems が返す自分の項目は contextMenu の機能で出ます)',
    '',
    ' (the standard items are not shown; your own items from getContextMenuItems still show with the contextMenu feature)',
  ],
  excelShortcuts: [
    '(切り取り以外のキー: Ctrl+D / Ctrl+R / Ctrl+Enter / Ctrl+; / Shift+Space / Ctrl+Space)',
    '(切り取りの Ctrl+X と `cut: false` は本体にあるので効きます)',
    ' (keys other than cut: Ctrl+D / Ctrl+R / Ctrl+Enter / Ctrl+; / Shift+Space / Ctrl+Space)',
    ' (cut with Ctrl+X and `cut: false` are built in and still work)',
  ],
};

// 追加(1.11.0 の実アプリの点検 ED2-06): 列のエディタの指定は、機能が無くても何もしないのではなく、ほかのエディタで開きます
//   (「prop … 何もしません」と出ると、セルが開くのを見て警告を読み違えた)。主語を「列の指定」にし、どう開くかを書きます。
const FALLBACK_PROPS: Record<string, readonly [string, string]> = {
  'columns[].editor.search / loadOptions / allowFreeText': [
    '打って絞り込まない選択エディタで開きます',
    'the cells open in the select editor without typing to filter',
  ],
  "columns[].editor.type 'time' / 'datetime' / picker: 'calendar'": [
    'time / datetime は文字の入力欄、calendar の date はブラウザの日付の入力欄で開きます',
    'time / datetime cells open in a text box and calendar dates in the browser date input',
  ],
  'columns[].editor.multiple': [
    '文字の入力欄で開き、セルは値を文字にして出します',
    'the cells open in a text box and show the values as text',
  ],
  // 追加(1.16.0 / セルの結合)
  'columns[].spanRows / colSpan': ['セルを結合せずに描きます', 'the cells are drawn without merging'],
};

// props: 使われているのに機能セットに無い prop の名前。feature: その prop の機能(機能セットのキー)。
export const warnUnregisteredFeatureProps = (props: readonly string[], feature?: string): void => {
  if (process.env.NODE_ENV === 'production') {
    return;
  }
  for (const prop of props) {
    if (warnedProps.has(prop)) {
      continue;
    }
    warnedProps.add(prop);
    const fallback = FALLBACK_PROPS[prop];
    if (fallback !== undefined) {
      console.warn(
        `[spreadsheet-grid] 列の指定 \`${prop}\` が使われていますが、その機能が機能セットに入っていないため${fallback[0]}。` +
          hintFor(feature) +
          `\n[spreadsheet-grid] The column option \`${prop}\` is used, but its feature is not in the feature set, so ${fallback[1]}. ` +
          hintForEn(feature),
      );
      continue;
    }
    const partial = PARTIAL_PROPS[prop];
    console.warn(
      `[spreadsheet-grid] prop \`${prop}\`${partial?.[0] ?? ''} が渡されましたが、その機能が機能セットに入っていないため何もしません${partial?.[1] ?? ''}。` +
        hintFor(feature) +
        `\n[spreadsheet-grid] prop \`${prop}\`${partial?.[2] ?? ''} does nothing because its feature is not in the feature set${partial?.[3] ?? ''}. ` +
        hintForEn(feature),
    );
  }
};

// method: 呼ばれたのに機能セットに無い命令的 API のメソッド名(例: exportCsv)。1 つのメソッドにつき 1 回だけ。
export const warnUnregisteredFeatureMethod = (method: string, feature?: string): void => {
  if (process.env.NODE_ENV === 'production') {
    return;
  }
  const key = `${method}()`;
  if (warnedProps.has(key)) {
    return;
  }
  warnedProps.add(key);
  console.warn(
    `[spreadsheet-grid] \`${key}\` が呼ばれましたが、その機能が機能セットに入っていないため何もしません。` +
      hintFor(feature) +
      `\n[spreadsheet-grid] \`${key}\` does nothing because its feature is not in the feature set. ` +
      hintForEn(feature),
  );
};

// 追加(差し込み式 段階 5): state: 状態としては受け取ったのに、機能セットに無いため効かないもの(例: フィルターの機能が
//   無い構成で applyState に渡したフィルター)。1 つにつき 1 回だけ。
// 変更(英語対応): stateEn = state の英語(警告の英語の行に使う)。
export const warnUnregisteredFeatureState = (state: string, stateEn: string, feature?: string): void => {
  if (process.env.NODE_ENV === 'production') {
    return;
  }
  const key = `state:${state}`;
  if (warnedProps.has(key)) {
    return;
  }
  warnedProps.add(key);
  console.warn(
    `[spreadsheet-grid] ${state}が設定されましたが、その機能が機能セットに入っていないため効きません。` +
      hintFor(feature) +
      `\n[spreadsheet-grid] ${stateEn} was set but has no effect because its feature is not in the feature set. ` +
      hintForEn(feature),
  );
};

// テスト用: 警告済みの記録を消します(同じ prop の警告をテストごとに確かめるため)。
export const resetUnregisteredFeatureWarnings = (): void => {
  warnedProps.clear();
};