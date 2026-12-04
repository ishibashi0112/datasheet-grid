import { ImageResponse } from 'next/og';
import { appName } from '@/lib/shared';
import { homeShareTitle } from '@/lib/seo';

// 追加(SEO): トップページを X / Slack / Zenn などで共有したときのカードの画像(/opengraph-image)。ビルドの時に 1 回だけ作る。
//   字は Noto Sans JP の標準と太字を Google Fonts から使う文字だけ読む(読めないときは next/og の既定 = 標準の Noto Sans JP)。

export const alt = homeShareTitle;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const KICKER = 'MIT LICENSE · REACT · SOLID · TYPESCRIPT';
const TAGLINE = ['有料グリッドの機能を、', 'MIT で。'];
const POINTS = ['サーバーサイド行モデル', '行グルーピングと集計', 'ツリーデータ', '範囲選択とコピペ', 'IME に強い編集'];

const ACCENT = '#34d399';
const BG = '#0b1411';
const PANEL = '#111d18';
const LINE = '#1f3a2f';
const TEXT = '#ecfdf5';
const MUTED = '#9fbfb2';

// 右に描く小さな表(ヘッダー + 6 行)。選んだ範囲とアクティブセルで「Excel のように使える」を見せる。
const COLUMNS = ['品名', '数量', '単価', '金額'];
const ROWS = [
  ['りんご', '3', '120', '360'],
  ['バナナ', '5', '80', '400'],
  ['みかん', '12', '40', '480'],
  ['ぶどう', '2', '450', '900'],
  ['もも', '4', '300', '1,200'],
  ['なし', '6', '150', '900'],
];
const SELECTED = { rows: [1, 3], cols: [1, 3] };
const ACTIVE = { row: 1, col: 1 };

async function loadJapaneseFont(weight: 400 | 700, text: string): Promise<ArrayBuffer | undefined> {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@${weight}&text=${encodeURIComponent(text)}`, {
        // TTF を返させる(woff2 は next/og で読めない)。
        headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1' },
      })
    ).text();
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!src) return undefined;
    const res = await fetch(src);
    return res.ok ? await res.arrayBuffer() : undefined;
  } catch {
    return undefined;
  }
}

export default async function Image() {
  // 標準の字を先に渡す(最初のフォントが既定になり、太字だけを渡すとほかの文字まで太字になる)。
  const [regular, bold] = await Promise.all([
    loadJapaneseFont(400, [KICKER, ...POINTS, ...COLUMNS, ...ROWS.flat()].join('')),
    loadJapaneseFont(700, [appName, ...TAGLINE].join('')),
  ]);
  const fonts =
    regular && bold
      ? [
          { name: 'Noto Sans JP', data: regular, weight: 400 as const, style: 'normal' as const },
          { name: 'Noto Sans JP', data: bold, weight: 700 as const, style: 'normal' as const },
        ]
      : undefined;

  const inRange = (row: number, col: number) =>
    row >= SELECTED.rows[0] && row <= SELECTED.rows[1] && col >= SELECTED.cols[0] && col <= SELECTED.cols[1];

  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          background: BG,
          color: TEXT,
          padding: '64px 64px 56px',
          fontFamily: fonts ? 'Noto Sans JP' : undefined,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', width: 600 }}>
          <div style={{ display: 'flex', fontSize: 20, letterSpacing: 3, color: ACCENT }}>{KICKER}</div>
          <div style={{ display: 'flex', marginTop: 28, fontSize: 64, fontWeight: 700 }}>{appName}</div>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 12, fontSize: 50, lineHeight: 1.3, fontWeight: 700 }}>
            {TAGLINE.map((line) => (
              <div key={line} style={{ display: 'flex' }}>
                {line}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', marginTop: 'auto', gap: 10 }}>
            {POINTS.map((point) => (
              <div
                key={point}
                style={{ display: 'flex', fontSize: 22, color: TEXT, border: `1.5px solid ${ACCENT}66`, borderRadius: 999, padding: '6px 16px' }}
              >
                {point}
              </div>
            ))}
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginLeft: 'auto',
            alignSelf: 'center',
            width: 440,
            background: PANEL,
            border: `1.5px solid ${LINE}`,
            borderRadius: 16,
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', background: '#16261f' }}>
            {COLUMNS.map((title) => (
              <div key={title} style={{ display: 'flex', width: 110, padding: '12px 14px', fontSize: 20, color: MUTED, borderRight: `1px solid ${LINE}` }}>
                {title}
              </div>
            ))}
          </div>
          {ROWS.map((cells, row) => (
            <div key={cells[0]} style={{ display: 'flex', borderTop: `1px solid ${LINE}` }}>
              {cells.map((cell, col) => {
                const active = row === ACTIVE.row && col === ACTIVE.col;
                return (
                  <div
                    key={col}
                    style={{
                      display: 'flex',
                      justifyContent: col === 0 ? 'flex-start' : 'flex-end',
                      width: 110,
                      padding: '12px 14px',
                      fontSize: 21,
                      color: TEXT,
                      borderRight: `1px solid ${LINE}`,
                      background: inRange(row, col) ? '#10b98133' : 'transparent',
                      boxShadow: active ? `inset 0 0 0 3px ${ACCENT}` : 'none',
                    }}
                  >
                    {cell}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}