'use client';

// Mantine の画面: MantineProvider の中にグリッドを置き、themes/mantine.css で配色を Mantine のテーマへ揃える。
// グリッドには useComputedColorScheme の値を渡す(利用側のアプリと同じ書き方)。
import { useState } from 'react';
import { Badge, Button, Group, MantineProvider, Text, useComputedColorScheme } from '@mantine/core';
import { SpreadsheetGrid, type SpreadsheetGridProps } from '@ishibashi0112/spreadsheet-grid';
import '@mantine/core/styles.css';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import type { Lang } from '@/lib/i18n';
import '@ishibashi0112/spreadsheet-grid/themes/mantine.css';
import { buildColumns, gridProps, nextRow, useSiteDark, FRAME_TEXT, rowsFor, statusKey, useFrameLang, type Row, type Status } from './shared';

const STATUS_COLOR: Record<Status, string> = { 有効: 'teal', 保留: 'yellow', 停止: 'red' };

// MantineProvider の内側で、実効のライト / ダークをグリッドの theme へ渡す。
function MantineGrid(props: SpreadsheetGridProps<Row>) {
  const scheme = useComputedColorScheme('light');
  return <SpreadsheetGrid {...props} theme={scheme} />;
}

export function MantineFrame() {
  const siteDark = useSiteDark();
  const lang = useFrameLang();
  // サイトのライト / ダークと言語(iframe の URL)が分かるまで(ハイドレーションまで)描かない。
  if (siteDark === null || lang === null) return null;
  return <MantineFrameBody siteDark={siteDark} lang={lang} />;
}

function MantineFrameBody({ siteDark, lang }: { siteDark: boolean; lang: Lang }) {
  const text = FRAME_TEXT[lang];
  const [rows, setRows] = useState<Row[]>(() => rowsFor(lang));
  const [lastOpened, setLastOpened] = useState<string | null>(null);

  const columns = buildColumns({
    status: (status) => (
      <Badge color={STATUS_COLOR[statusKey(status)]} variant="light">
        {status}
      </Badge>
    ),
    action: (row) => (
      <Button size="compact-sm" variant="default" onClick={() => setLastOpened(row.name)}>
        {text.details}
      </Button>
    ),
  }, lang);

  return (
    <MantineProvider forceColorScheme={siteDark ? 'dark' : 'light'}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 12, minHeight: '100vh' }}>
        <Group gap="xs">
          <Button onClick={() => setRows((current) => [...current, nextRow(current, lang)])}>{text.addRow}</Button>
          <Button variant="default" onClick={() => setRows(rowsFor(lang))}>
            {text.reset}
          </Button>
          <Badge variant="outline">{text.count(rows.length)}</Badge>
          {lastOpened !== null && (
            <Text size="sm" c="dimmed">
              {text.opened(lastOpened)}
            </Text>
          )}
        </Group>
        <MantineGrid {...gridProps} rows={rows} columns={columns} onRowsChange={setRows} localeText={lang === 'en' ? localeTextEn : undefined} />
      </div>
    </MantineProvider>
  );
}