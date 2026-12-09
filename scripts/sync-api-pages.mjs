// 追加(ドキュメントの整備 2026-11-15): ドキュメントサイトの API リファレンス(website/content/docs/api/*.mdx)を
//   packages/react/API_REFERENCE.md から生成します。
//   目的: サイトの API リファレンスは API_REFERENCE.md の複製ですが、手で写していたため、正本だけ直して
//   サイトが古いまま(またはその逆)の行が 10 か所以上たまっていました。正本は API_REFERENCE.md で、
//   サイトのページはその ## 節(と一部の ### 節)を下の PAGES の割り当てどおりに並べたものです。
//   サイトのページは手で編集しません(API_REFERENCE.md を直して再生成)。
//   - 正本のドキュメントサイトへの絶対 URL(https://spreadsheet-grid.vercel.app/docs/…)は、サイトでは
//     相対パス(/docs/…)に置き換えます。npm 同梱の API_REFERENCE.md からもガイドへ飛べるように、
//     正本では絶対 URL で書きます。
//   - 正本に ## 節を足したら、PAGES のどれかのページへ割り当てます(割り当てが無いと止まる)。
//   追加(英語のドキュメントサイト 2026-12-05): 英語版の正本 packages/react/API_REFERENCE.en.md から、英語のページ
//     (website/content/docs/api/*.en.mdx)も作ります。英語版は日本語版を行ごとに訳したもの(行の数・見出しの位置と
//     段は同じ)なので、ページの割り当ては日本語版の見出しで決め、英語版は同じ番目の節を並べます。題と説明は PAGES の en。
//     英語版のサイトへの絶対 URL(https://spreadsheet-grid.vercel.app/en/docs/…)は /en/docs/… に置き換えます。
//   使い方(リポジトリ直下で):
//     node scripts/sync-api-pages.mjs           … サイトのページを再生成して書き込む(pnpm run docs:api)
//     node scripts/sync-api-pages.mjs --check   … ずれがあれば exit 1(書き込まない)
//   同期は packages/react/src/apiReferencePages.test.ts(vp test)でも検査します。
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const REFERENCE_PATH = 'packages/react/API_REFERENCE.md';
export const REFERENCE_EN_PATH = 'packages/react/API_REFERENCE.en.md';
export const PAGES_DIR = 'website/content/docs/api';
export const SITE_DOCS_URL = 'https://spreadsheet-grid.vercel.app/docs/';
export const SITE_DOCS_URL_EN = 'https://spreadsheet-grid.vercel.app/en/docs/';
// 各ページの先頭に置く React / Solid の注記(website/components/mdx.tsx に登録した部品)
export const FRAMEWORK_NOTE = '<ApiFrameworkNote />';

// サイトのページの割り当てです。sections は正本の ## 見出しの先頭の文字列(並べる順)。
//   moveIn: 別の ## 節の ### 節を、このページの ### 節(after)の後ろへ移します(正本では列定義の節の
//   後ろに置いている、グリッドの prop の機能の節をサイトでは props のページに置くため)。
export const PAGES = [
  {
    file: 'props.mdx',
    title: 'SpreadsheetGrid props',
    description: 'SpreadsheetGridProps<T> の全 prop と既定値',
    en: { title: 'SpreadsheetGrid props', description: 'Every prop of SpreadsheetGridProps<T> and its default' },
    sections: [
      'SpreadsheetGrid props',
      'パーツ別スロット',
      'スタイリング用の状態クラス',
      'CSS トークン',
      '補助型',
    ],
    moveIn: {
      from: 'GridColumn props',
      after: 'スクロール位置インジケーター',
      blocks: ['ツリーデータ', '展開行', 'ラベル行', '合計行', '固定行', '行ドラッグ並び替え'],
    },
  },
  {
    file: 'column.mdx',
    title: 'GridColumn props',
    description: '列定義(GridColumn<T>)・フィルター・エディタ・バリデーション・列幅・グルーピング',
    en: {
      title: 'GridColumn props',
      description: 'Column definitions (GridColumn<T>), filters, editors, validation, column widths and grouping',
    },
    sections: ['GridColumn props'],
  },
  {
    file: 'handle.mdx',
    title: '命令的 API(ref ハンドル)',
    description: 'SpreadsheetGridHandle<T> のメソッド一覧',
    en: { title: 'Imperative API (ref handle)', description: 'The methods of SpreadsheetGridHandle<T>' },
    sections: ['命令的 API'],
  },
  {
    file: 'server-side.mdx',
    title: 'serverSide モード(SSRM)',
    description: 'dataSource / クエリ配線 / リフレッシュ / エラー処理 / 書き戻し',
    en: {
      title: 'serverSide mode (SSRM)',
      description: 'dataSource / query wiring / refresh / error handling / write-back',
    },
    sections: ['serverSide モード'],
  },
  {
    file: 'lite.mdx',
    title: '/lite(機能を選んで組み込む)',
    description: 'createSpreadsheetGrid と 34 の機能の部品、プリセット standardFeatures、サイズ',
    en: {
      title: '/lite (picking the features you ship)',
      description: 'createSpreadsheetGrid and the 34 feature parts, the standardFeatures preset, sizes',
    },
    sections: ['機能を選んで組み込む'],
  },
  {
    file: 'ai.mdx',
    title: '/ai(ことばで絞り込み・エージェントの道具)',
    description:
      'GridAskBar / useGridAsk と、頼みの組み立て・答えの検査(createGridAskRequest / readGridAskAnswer)、AI エージェントの道具(createGridAgentTools / registerGridAgentTools)',
    en: {
      title: '/ai (filter with words, agent tools)',
      description:
        'GridAskBar / useGridAsk, building requests and checking answers (createGridAskRequest / readGridAskAnswer), and AI agent tools (createGridAgentTools / registerGridAgentTools)',
    },
    sections: ['ことばで絞り込み', 'AI エージェントの道具'],
  },
  {
    file: 'utilities.mdx',
    title: 'preloadGridPopups と /testing',
    description: 'ポップオーバー部品の先読みと、jsdom でグリッドを描くためのテスト支援',
    en: {
      title: 'preloadGridPopups and /testing',
      description: 'Preloading popover parts, and testing helpers for drawing the grid in jsdom',
    },
    sections: ['ポップオーバー部品の遅延読み込み', 'テスト支援'],
  },
];

// 見出しで区切ります(コードブロックの中の # は見出しにしない)。
//   返り値: [{ heading, intro: string[], blocks: [{ heading, lines: string[] }] }](## 節ごと)
function parseSections(reference) {
  const sections = [];
  let section = null;
  let block = null;
  let inFence = false;
  for (const line of reference.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (!inFence && line.startsWith('## ')) {
      section = { heading: line.slice(3), intro: [line], blocks: [] };
      block = null;
      sections.push(section);
      continue;
    }
    if (section === null) continue; // # の題と前書きはサイトに出さない
    if (!inFence && line.startsWith('### ')) {
      block = { heading: line.slice(4), lines: [line] };
      section.blocks.push(block);
      continue;
    }
    (block === null ? section.intro : block.lines).push(line);
  }
  return sections;
}

function trimTrailingBlank(lines) {
  const out = [...lines];
  while (out.length > 0 && out[out.length - 1].trim() === '') out.pop();
  return out;
}

// 日本語版の見出しでページの割り当て(どの節のどの部分をどの順に並べるか)を決めます。
//   返り値の layout: { [file]: [{ section: 節の番目, block: ### 節の番目(-1 は ## 節の前書き) }] }
function planPages(sections, errors) {
  const used = new Set();
  const indexOfSection = (prefix) => {
    const hits = sections.filter((s) => s.heading.startsWith(prefix));
    if (hits.length !== 1) {
      errors.push(`${REFERENCE_PATH}: 「## ${prefix}」で始まる節が ${hits.length} 個あります(1 個のはず)`);
      return -1;
    }
    used.add(hits[0]);
    return sections.indexOf(hits[0]);
  };
  // 先に移す ### 節を決める(移す元のページから外すため)
  const moved = new Set();
  for (const page of PAGES) {
    if (!page.moveIn) continue;
    const from = sections.find((s) => s.heading.startsWith(page.moveIn.from));
    if (!from) continue;
    for (const prefix of page.moveIn.blocks) {
      const hits = from.blocks.filter((b) => b.heading.startsWith(prefix));
      if (hits.length !== 1) {
        errors.push(
          `${REFERENCE_PATH}: 「## ${page.moveIn.from}」の中に「### ${prefix}」で始まる節が ${hits.length} 個あります(1 個のはず)`,
        );
        continue;
      }
      moved.add(hits[0]);
    }
  }
  const layout = {};
  for (const page of PAGES) {
    const parts = [];
    for (const prefix of page.sections) {
      const sectionIndex = indexOfSection(prefix);
      if (sectionIndex < 0) continue;
      const section = sections[sectionIndex];
      parts.push({ section: sectionIndex, block: -1 });
      section.blocks.forEach((block, blockIndex) => {
        if (moved.has(block)) return;
        parts.push({ section: sectionIndex, block: blockIndex });
        if (page.moveIn && section.heading.startsWith(page.sections[0]) && block.heading.startsWith(page.moveIn.after)) {
          const fromIndex = sections.findIndex((s) => s.heading.startsWith(page.moveIn.from));
          for (const prefix of page.moveIn.blocks) {
            const hit = sections[fromIndex]?.blocks.findIndex((b) => b.heading.startsWith(prefix)) ?? -1;
            if (hit >= 0) parts.push({ section: fromIndex, block: hit });
          }
        }
      });
    }
    layout[page.file] = parts;
  }
  for (const section of sections) {
    if (!used.has(section)) {
      errors.push(`${REFERENCE_PATH}: 「## ${section.heading}」をサイトのどのページにも割り当てていません(scripts/sync-api-pages.mjs の PAGES に足す)`);
    }
  }
  return layout;
}

function renderPage(sections, parts, { title, description }, siteDocsUrl, localDocsPath) {
  const body = parts
    .map(({ section, block }) => {
      const s = sections[section];
      return trimTrailingBlank(block < 0 ? s.intro : s.blocks[block].lines).join('\n');
    })
    .join('\n\n');
  const frontmatter = `---\ntitle: ${title}\ndescription: ${description}\n---`;
  // 変更(Solid を対等に 2026-11-23): リファレンスは React 版と Solid 版で共通なので、各ページの先頭に注記を置く
  //   (website/components/api-framework-note.tsx。サイドバーで Solid を選んでいると Solid 版での読み替えを出す)。
  return `${frontmatter}\n\n${FRAMEWORK_NOTE}\n\n${body.split(siteDocsUrl).join(localDocsPath)}`;
}

// 英語版が日本語版と同じ形(## 節と ### 節の数・段)かを確かめます。行ごとの対応は
//   packages/react/src/apiReferenceEnglish.test.ts が検査します。
function compareShape(sections, sectionsEn, errors) {
  if (sections.length !== sectionsEn.length) {
    errors.push(`${REFERENCE_EN_PATH}: ## 節が ${sectionsEn.length} 個あります(日本語版は ${sections.length} 個。同じ順に訳す)`);
    return false;
  }
  let ok = true;
  sections.forEach((s, i) => {
    if (s.blocks.length !== sectionsEn[i].blocks.length) {
      errors.push(
        `${REFERENCE_EN_PATH}: 「## ${sectionsEn[i].heading}」の ### 節が ${sectionsEn[i].blocks.length} 個あります(日本語版の「## ${s.heading}」は ${s.blocks.length} 個)`,
      );
      ok = false;
    }
  });
  return ok;
}

// reference = 日本語版、referenceEn = 英語版(省略すると日本語のページだけ)。
//   返り値の pages は { 'props.mdx': …, 'props.en.mdx': …, … }。
export function buildApiPages(reference, referenceEn) {
  const errors = [];
  const sections = parseSections(reference);
  const layout = planPages(sections, errors);
  const pages = {};
  for (const page of PAGES) {
    pages[page.file] = renderPage(sections, layout[page.file], page, SITE_DOCS_URL, '/docs/');
  }
  if (referenceEn !== undefined) {
    const sectionsEn = parseSections(referenceEn);
    if (compareShape(sections, sectionsEn, errors)) {
      for (const page of PAGES) {
        pages[page.file.replace(/\.mdx$/, '.en.mdx')] = renderPage(sectionsEn, layout[page.file], page.en, SITE_DOCS_URL_EN, '/en/docs/');
      }
    }
  }
  return { pages, errors };
}

// ── CLI ──────────────────────────────────────────────────────

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const check = process.argv.includes('--check');
  const { pages, errors } = buildApiPages(readFileSync(REFERENCE_PATH, 'utf8'), readFileSync(REFERENCE_EN_PATH, 'utf8'));
  if (errors.length > 0) {
    console.error(`sync-api-pages: 正本の節とサイトのページが対応していません(${errors.length} 件)\n- ${errors.join('\n- ')}`);
    process.exit(1);
  }
  const changed = [];
  for (const [file, content] of Object.entries(pages)) {
    const path = `${PAGES_DIR}/${file}`;
    let current = null;
    try {
      current = readFileSync(path, 'utf8');
    } catch {
      current = null;
    }
    if (current !== content) {
      changed.push(path);
      if (!check) writeFileSync(path, content);
    }
  }
  if (changed.length === 0) {
    console.log('sync-api-pages: サイトの API リファレンスは API_REFERENCE.md と同期済みです');
  } else if (check) {
    console.error(
      `sync-api-pages: サイトの API リファレンスが API_REFERENCE.md とずれています(${changed.length} ページ)。` +
        `pnpm run docs:api で再生成してください\n- ${changed.join('\n- ')}`,
    );
    process.exit(1);
  } else {
    console.log(`sync-api-pages: ${changed.length} ページを更新しました\n- ${changed.join('\n- ')}`);
  }
}