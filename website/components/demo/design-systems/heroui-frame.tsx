'use client';

// HeroUI(v3)の画面: HeroUI の部品と並べてグリッドを置き、themes/heroui.css で配色を HeroUI のテーマへ揃える。
// HeroUI のライト / ダークは <html> の dark クラスで決まるので、グリッドは theme="class" で同じクラスに付いてくる(サーバーの描画から正しい色)。
import { useState } from 'react';
import { Button, Chip } from '@heroui/react';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import './heroui-frame.css';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import type { Lang } from '@/lib/i18n';
import '@ishibashi0112/spreadsheet-grid/themes/heroui.css';
import { buildColumns, gridProps, nextRow, FRAME_TEXT, rowsFor, statusKey, useFrameLang, type Row, type Status } from './shared';

const STATUS_COLOR: Record<Status, 'success' | 'warning' | 'danger'> = { 有効: 'success', 保留: 'warning', 停止: 'danger' };

export function HeroUIFrame() {
  const lang = useFrameLang();
  // 言語(iframe の URL の ?lang=en)が分かるまで(ハイドレーションまで)描かない。
  if (lang === null) return null;
  return <HeroUIFrameBody lang={lang} />;
}

function HeroUIFrameBody({ lang }: { lang: Lang }) {
  const text = FRAME_TEXT[lang];
  const [rows, setRows] = useState<Row[]>(() => rowsFor(lang));
  const [lastOpened, setLastOpened] = useState<string | null>(null);

  const columns = buildColumns({
    status: (status) => (
      <Chip color={STATUS_COLOR[statusKey(status)]} variant="soft" size="sm">
        {status}
      </Chip>
    ),
    action: (row) => (
      <Button size="sm" variant="secondary" onPress={() => setLastOpened(row.name)}>
        {text.details}
      </Button>
    ),
  }, lang);

  return (
    <div className="flex min-h-screen flex-col gap-3 bg-background p-3 text-foreground">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" onPress={() => setRows((current) => [...current, nextRow(current, lang)])}>
          {text.addRow}
        </Button>
        <Button variant="secondary" onPress={() => setRows(rowsFor(lang))}>
          {text.reset}
        </Button>
        <Chip color="accent" variant="soft">
          {text.count(rows.length)}
        </Chip>
        {lastOpened !== null && <span className="text-sm text-muted">{text.opened(lastOpened)}</span>}
      </div>
      <SpreadsheetGrid
        {...gridProps}
        rows={rows}
        columns={columns}
        onRowsChange={setRows}
        localeText={lang === 'en' ? localeTextEn : undefined}
        theme="class"
      />
    </div>
  );
}