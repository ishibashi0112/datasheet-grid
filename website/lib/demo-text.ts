// デモの表(トップページの表・ガイドのデモ・SSRM の擬似サーバー)の中身の言葉の英語(2026-12-05 英語版)。
// デモは日本語の言葉で書き、英語のページでは tr() でここの英語に置き換える(表の形・値の出し方・種は同じ)。
// 足りない言葉は日本語のまま出る(開発時だけ console に出す)。サーバーとクライアントの両方から使う。
import type { Lang } from './i18n';

const EN: Record<string, string> = {
  // ---- 列の名前 ----
  品番: 'Code',
  品名: 'Item',
  品目名: 'Item',
  カテゴリ: 'Category',
  在庫数: 'Stock',
  在庫: 'Stock',
  単価: 'Unit price',
  在庫金額: 'Stock value',
  前月比: 'MoM',
  入荷日: 'Arrival',
  状態: 'Status',
  商品: 'Product',
  地域: 'Region',
  担当: 'Owner',
  月: 'Month',
  数量: 'Qty',
  金額: 'Amount',
  作業: 'Task',
  商品名: 'Product',
  進み具合: 'Progress',
  '工数(時間)': 'Hours',
  期限: 'Due',
  倉庫: 'Warehouse',
  仕様: 'Spec',
  手配: 'Order',
  受注番号: 'Order no.',
  取引先: 'Customer',
  受注日: 'Ordered',
  // ---- 果物(はじめにとクイックスタートのデモ) ----
  りんご: 'Apple',
  バナナ: 'Banana',
  みかん: 'Orange',
  ぶどう: 'Grapes',
  // ---- 在庫の品目 ----
  六角ボルト: 'Hex bolt',
  ナット: 'Nut',
  平座金: 'Flat washer',
  ベアリング: 'Bearing',
  スプロケット: 'Sprocket',
  ローラー: 'Roller',
  チェーン: 'Chain',
  リレー: 'Relay',
  端子台: 'Terminal block',
  電源ユニット: 'Power supply',
  近接センサー: 'Proximity sensor',
  ケーブル: 'Cable',
  結束バンド: 'Cable tie',
  梱包箱: 'Shipping box',
  緩衝材: 'Cushioning',
  '60 サイズ': 'size 60',
  '80 サイズ': 'size 80',
  '100 サイズ': 'size 100',
  '120 サイズ': 'size 120',
  締結部品: 'Fasteners',
  機械部品: 'Mechanical',
  電子部品: 'Electronics',
  電材: 'Electrical',
  梱包材: 'Packaging',
  販売中: 'On sale',
  在庫僅少: 'Low stock',
  入荷待ち: 'Backordered',
  販売終了: 'Discontinued',
  // ---- 人の名前・地域 ----
  佐藤: 'Sato',
  鈴木: 'Suzuki',
  高橋: 'Takahashi',
  田中: 'Tanaka',
  伊藤: 'Ito',
  渡辺: 'Watanabe',
  山本: 'Yamamoto',
  中村: 'Nakamura',
  山田: 'Yamada',
  東京: 'Tokyo',
  大阪: 'Osaka',
  名古屋: 'Nagoya',
  福岡: 'Fukuoka',
  神戸: 'Kobe',
  京都: 'Kyoto',
  // ---- 売上の商品 ----
  'ノート PC': 'Laptop',
  モニター: 'Monitor',
  キーボード: 'Keyboard',
  マウス: 'Mouse',
  ドッキングステーション: 'Docking station',
  'Web カメラ': 'Webcam',
  // ---- プロジェクトの作業 ----
  受発注システムの刷新: 'Order system renewal',
  要件定義: 'Requirements',
  現行業務のヒアリング: 'Interview current workflows',
  画面一覧の作成: 'List the screens',
  帳票の洗い出し: 'Inventory the reports',
  設計: 'Design',
  データベース設計: 'Database design',
  画面設計: 'Screen design',
  外部連携の設計: 'Integration design',
  開発: 'Development',
  受注入力: 'Order entry',
  在庫引当: 'Stock allocation',
  請求書の出力: 'Invoice output',
  マスタ管理: 'Master data',
  テスト: 'Testing',
  結合テスト: 'Integration testing',
  受け入れテスト: 'Acceptance testing',
  '保守(現行システム)': 'Maintenance (current system)',
  月次の締め処理の見直し: 'Review month-end closing',
  帳票の軽微な修正: 'Minor report fixes',
  完了: 'Done',
  進行中: 'In progress',
  未着手: 'Not started',
  遅れ: 'Late',
  // ---- 差分の在庫 ----
  '六角ボルト M8': 'Hex bolt M8',
  'ナット M8': 'Nut M8',
  '平座金 8': 'Flat washer 8',
  'ばね座金 8': 'Spring washer 8',
  '蝶ボルト M6': 'Wing bolt M6',
  寸切りボルト: 'Threaded rod',
  アンカー: 'Anchor',
  丸ピン: 'Dowel pin',
  リベット: 'Rivet',
  止め輪: 'Retaining ring',
  'ステンレスボルト M8': 'Stainless bolt M8',
  '袋ナット M6': 'Cap nut M6',
  // ---- 見積(ラベル行) ----
  'ベルトコンベヤー(TAC23A0042)': 'Belt conveyor (TAC23A0042)',
  'パターンフィーダー(MDST)': 'Pattern feeder (MDST)',
  '搬送ローラー モジュール台': 'Conveyor roller module base',
  '制御盤(CB-2)': 'Control panel (CB-2)',
  ステッピングモータ: 'Stepper motor',
  スペーサー: 'Spacer',
  キャップボルト: 'Cap bolt',
  手配済: 'Ordered',
  確認中: 'Checking',
  未手配: 'Not ordered',
  工程: 'Step',
  // ---- 受注(サーバー) ----
  家電: 'Appliances',
  食品: 'Food',
  衣料: 'Apparel',
  書籍: 'Books',
  雑貨: 'Goods',
  受注: 'Received',
  出荷準備: 'Preparing',
  出荷済: 'Shipped',
  キャンセル: 'Canceled',
  山田商事: 'Yamada Trading',
  鈴木物産: 'Suzuki Bussan',
  佐藤工業: 'Sato Industries',
  田中電機: 'Tanaka Electric',
  高橋製作所: 'Takahashi Works',
  伊藤商店: 'Ito & Co.',
  渡辺興業: 'Watanabe Kogyo',
  中村流通: 'Nakamura Logistics',
  小林貿易: 'Kobayashi Trading',
  加藤マテリアル: 'Kato Materials',
  吉田システム: 'Yoshida Systems',
  斎藤ホールディングス: 'Saito Holdings',
};

/** デモの言葉をその言語にする。日本語はそのまま。 */
export function tr(lang: Lang, text: string): string {
  if (lang === 'ja') return text;
  const english = EN[text];
  if (english === undefined) {
    if (process.env.NODE_ENV !== 'production') console.warn(`[demo-text] 英語が無い言葉: ${text}`);
    return text;
  }
  return english;
}

/** 言葉をキーにした表(条件付き書式のチップの色など)のキーをその言語にする。 */
export function trKeys<V>(lang: Lang, record: Record<string, V>): Record<string, V> {
  if (lang === 'ja') return record;
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [tr(lang, key), value]));
}

/** 言葉の一覧をその言語の select の候補にする(値と表示が同じ)。 */
export function trOptions(lang: Lang, values: readonly string[]) {
  return values.map((value) => {
    const text = tr(lang, value);
    return { value: text, label: text };
  });
}

const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff]/;
// 英語にした結果の控え(`extra` ごと。`extra` の無いときは NO_EXTRA)。
const deepCaches = new WeakMap<object, WeakMap<object, unknown>>();
const NO_EXTRA = {};

/**
 * 追加(英語版 2026-12-05): デモの行・列定義などを丸ごとその言語にする。中の文字(値)と、言葉をキーにした表のキー
 * (条件付き書式のチップの色など)を、`extra`(そのデモだけの言葉)か共通の表にある言葉なら英語に置き換える。
 * 関数・React の要素・Date はそのまま(関数の中の言葉は呼び出し側で)。同じものには同じ結果を返す(参照が変わらない)。
 */
export function trDeep<V>(lang: Lang, value: V, extra?: Record<string, string>): V {
  if (lang === 'ja') return value;
  const word = (text: string): string => {
    const english = extra?.[text] ?? EN[text];
    if (english === undefined && JAPANESE.test(text) && process.env.NODE_ENV !== 'production') {
      console.warn(`[demo-text] 英語が無い言葉: ${text}`);
    }
    return english ?? text;
  };
  const walk = (item: unknown): unknown => {
    if (typeof item === 'string') return word(item);
    if (item === null || typeof item !== 'object' || item instanceof Date) return item;
    if ('$$typeof' in item) return item;
    const cacheKey = extra ?? NO_EXTRA;
    let cache = deepCaches.get(cacheKey);
    if (cache === undefined) {
      cache = new WeakMap();
      deepCaches.set(cacheKey, cache);
    }
    if (cache.has(item)) return cache.get(item);
    let result: unknown;
    if (Array.isArray(item)) {
      result = item.map(walk);
    } else {
      result = Object.fromEntries(Object.entries(item).map(([key, inner]) => [word(key), walk(inner)]));
    }
    cache.set(item, result);
    return result;
  };
  return walk(value) as V;
}
