# SpreadsheetGrid

[![npm version](https://img.shields.io/npm/v/@ishibashi0112/spreadsheet-grid.svg?label=react)](https://www.npmjs.com/package/@ishibashi0112/spreadsheet-grid)
[![npm version](https://img.shields.io/npm/v/@ishibashi0112/spreadsheet-grid-solid.svg?label=solid)](https://www.npmjs.com/package/@ishibashi0112/spreadsheet-grid-solid)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Open in StackBlitz](https://img.shields.io/badge/Open%20in-StackBlitz-1269d3?logo=stackblitz)](https://stackblitz.com/fork/github/ishibashi0112/spreadsheet-grid/tree/main/examples/basic?file=src/App.tsx&terminal=dev)

A high-performance, virtualized spreadsheet / data grid for **React 18.3 / 19** and **Solid 2.0**, written in TypeScript. Both versions have the same props, column options, imperative handle, CSS and look, built on one framework-independent core.

高性能な仮想化スプレッドシート／データグリッド（**React 18.3 / 19** と **Solid 2.0** 向け・TypeScript 製）。どちらも同じ props・列の定義・命令的なハンドル・CSS・見た目で、フレームワークに依存しない同じコアの上にあります。

| Framework | Package | Docs |
| --- | --- | --- |
| React 18.3 / 19 | [`@ishibashi0112/spreadsheet-grid`](./packages/react) | [Getting started](https://spreadsheet-grid.vercel.app/en/docs/react/installation) |
| Solid 2.0 | [`@ishibashi0112/spreadsheet-grid-solid`](./packages/solid) | [Getting started](https://spreadsheet-grid.vercel.app/en/docs/solid/installation) |

**[Docs & live demo](https://spreadsheet-grid.vercel.app/en)** · [Playground](https://spreadsheet-grid.vercel.app/en/playground) · [Theme builder](https://spreadsheet-grid.vercel.app/en/theme-builder) · [Changelog](./CHANGELOG.md)

**English** | [日本語](#日本語)

---

## Why SpreadsheetGrid?

**Enterprise-grade features under the MIT license.** The server-side row model (with write-back), row grouping + aggregation, master/detail, range selection + clipboard and set filters — features that sit behind a commercial license in AG Grid Enterprise, Handsontable or MUI X Pro / Premium — ship here under MIT, with no license key. It is built for Japanese business apps: IME-aware editing, phrase-based line breaking, and Japanese documentation.

| Feature | SpreadsheetGrid | AG Grid | Handsontable | MUI X Data Grid |
| --- | --- | --- | --- | --- |
| Range selection + copy / paste | MIT | Enterprise | Commercial | Premium |
| Row grouping + aggregation | MIT | Enterprise | — | Premium |
| Master / detail | MIT | Enterprise | — | Pro |
| Tree data | MIT | Enterprise | Commercial | Pro |
| Server-side row model (+ write-back) | MIT | Enterprise | Commercial | Pro (paged fetching is Community) |
| Set filter (pick values from a list) | MIT | Enterprise | Commercial | Similar `isAnyOf` operator in Community |
| Undo / redo | MIT | Community | Commercial | Premium |
| IME-aware editing (composing Enter never commits) | MIT | — | — | — |

Tiers reflect each vendor's public documentation as of 2026-12 (AG Grid 36.3, MUI X 9.19, Handsontable 19.0). Handsontable is free for non-commercial use only. Please open an issue if something is out of date.

---

## Features

- Scroll-space virtualization that handles up to ~1,000,000 rows.
- Three-pane pinned columns (left / center / right) via sticky positioning.
- Column groups (multi-level column headers, `columnGroups`) — group headers above the column headers, written by column `key` so `columns` stays as it is. Groups split at pinned boundaries, keep their label in view while scrolling sideways, select / resize their columns together, can be collapsed (`collapsible`, with columns to `keep`), move as a block by their grip, and show up in the tool panel and in exports (`includeColumnGroups`).
- Sorting, per-column filters (`text` / `number` / `date` / `select` / `set`, the combined condition + value-list filters `textSet` / `numberSet` / `dateSet`, `auto` to pick the kind from the values, and `custom`), and a global filter.
- In-cell editing and clipboard copy / paste, with range selection, keyboard navigation, and Delete / Backspace to clear selected cells. Cell editing is IME-aware (composing Enter never commits the cell).
- Built-in cell editor types via `column.editor` — `text` (default), `number` (`min` / `max` / `step`), `select` (dropdown with keyboard navigation & type-ahead, including IME input for Japanese option names; static or per-row options; `search: true` turns it into a searchable combobox that filters as you type — width / case / hiragana-katakana insensitive, virtualized for thousands of options — with `allowFreeText`, server-side `loadOptions`, and `fillRow` to fill other fields from the chosen option in one edit; `multiple: true` picks any number of options per cell — the value is a `string[]`, the cell shows chips, the editor is a checklist where `Space` ticks and `Enter` saves, copy / paste join and split on 「、」 (`, ` in English) and the value-list filter keeps rows that contain any of the chosen values), `date` (native date input on `Enter` / `F2` / double-click; typing into a selected cell opens a text input that is read as a date on commit; `picker: 'calendar'` turns the cell into a text input with a grid-styled calendar below), `time` (`'HH:mm'`; reads `930`, `9:30`, `3pm`; `picker: 'list'` adds a list of times every `step` minutes) and `datetime` (`'YYYY-MM-DDTHH:mm'` with a calendar and an optional time field `timeInput`), `checkbox` (direct toggle by click / Space, no edit session, custom checked/unchecked value mapping), and `custom` (render your own editor with `ctx.commit` / `ctx.cancel`; committing a non-string value bypasses parsing). Built-in editors auto-supply a default string→value parser (an explicit `parseClipboardValue` always wins) so paste and clear stay type-consistent. `editorForRow: (row) => editor` picks the editor per row (a settings table where one "value" column holds numbers, choices and flags).
- Cell validation via `column.validate` — default `'mark'` mode accepts the value but flags the cell (background + corner marker + a message on hover or when the cell becomes the active cell by keyboard / tap, derived at render time so it always matches `rows`, including after undo or external replacement); opt-in `'reject'` mode (`validationMode: 'reject'`) refuses invalid writes: the editor keeps editing with an inline error bubble, paste / clear skip the offending cells. `getInvalidCells()` on the imperative handle scans all rows for a pre-save check. Mark visibility is controlled declaratively with the `showValidationMarks` prop (default `true`) — flip it from state to show marks only on submit; `getInvalidCells()` and `'reject'` keep working regardless.
- Undo / redo for grid edits (cell edits, paste, clear) — `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y`, plus `undo()` / `redo()` / `canUndo()` / `canRedo()` on the imperative handle and an `onUndoRedoStateChange` callback for toolbars. Restores the edited cell's active cell & selection and scrolls it back into view. History is snapshot-based with structural sharing, capped by `undoHistoryLimit` (default 100), and clears automatically when `rows` is replaced externally (client-side row model only).
- Entry row (`newRow`) — an empty row at the end of the table (row number "＊") where typing adds a row, like the last row of an Excel table. The row becomes a draft ("✎") while you type and is appended to `rows` with one `onRowsChange` (one undo step) when you leave it; `Escape` drops the draft. `createRow` is called once when editing starts there, and the entry row is never counted, copied, searched, exported or selected as a range. `focusNewRow()` moves to it.
- Excel keys (`excelShortcuts`) — `Ctrl/Cmd+X` cut works by default (it did nothing before): the range is copied with a marching outline and emptied when you paste it in the same grid (one undo step). With `excelShortcuts`, `Ctrl+D` / `Ctrl+R` (fill down / right), `Ctrl/Cmd+Enter` in an editor (write to every selected cell), `Ctrl+;` (today), `Shift+Space` / `Ctrl+Space` (select row / column) work too; pick keys with `{ fillDown: false }` etc.
- Multiple ranges (`multiRangeSelection`) — hold `Ctrl` (`⌘` on Mac) and press cells, row numbers or column headers to add ranges while keeping the current ones (like Excel). `Delete`, pasting a single cell, selection aggregates, the bottom bar counts ("Range B3:D5, F2:F8 +2 more") and find's "Selection only" use every range, and copy joins ranges whose rows or columns line up into one table. `getSelectionRanges()` / `selectRanges()` on the handle.
- Change tracking (`trackChanges`) — cells edited in the grid get an unsaved marker (a small triangle in the cell's top-left corner, a dot at the top-left of the row number and an "未保存 2 行・3 セル" / "Unsaved: 2 rows, 3 cells" count in the bottom bar) until you mark them saved. `getChanges()` returns only the changed rows with their changed column keys and original values, `markChangesSaved(changes)` clears exactly what you sent (cells edited while the save is in flight stay unsaved), and `revertChanges()` or the context menu's `params.revertItems` restore the saved values (undoable). Retyping the original value clears the marker. Pass server rows (a save response, someone else's update, a refetch) with `applyRows(rows, { asSaved: true })` to make them the saved values while cells being edited keep the user's value; plain external `rows` updates keep the saved values (edited columns keep being compared with them). With `trackChanges={{ rows: true }}` the rows added and removed in the grid are tracked too (`getChanges().added` / `removed`, a bar on the left of an added row's number, "追加 1 行" / "1 row added" in the bar), so one save can send inserts, updates and deletes.
- Tree data (`treeData`) — pass flat `rows` and a `getParentKey(row)` that returns the parent row's key, and the grid shows them as an expandable hierarchy: the tree column is indented with an expand toggle (click, `Alt+Shift+↓` / `↑`, or `setTreeRowOpen` / `expandAllTreeRows` / `collapseAllTreeRows` / `revealRow`), columns with `aggFunc` show the totals of the rows below on parent rows (read-only), sorting stays within siblings, filtering keeps the matching rows, everything under them and their parents (unmatched parents are dimmed), find opens collapsed parents, the open state is saved in `getState().closedTreeRows`, and exports keep every row with its depth (`treeLevels`, CSV `treeIndent`). The body is a `treegrid` with `aria-level` / `aria-expanded` / `aria-setsize` / `aria-posinset`.
- Cell merging (`spanRows` / `colSpan`) — `spanRows: true` on a column merges adjacent rows with the same value in the current order (after sorting and filtering) into one tall cell, or pass `(params) => boolean` to decide with other columns; `colSpan: (ctx) => number` stretches a cell over the columns to its right. The row data is not changed. Clicking anywhere selects the top-left cell, ranges grow to contain whole merges, the keys remember the row you entered from, and commits / paste / `Delete` / replace write every merged row in one step (one undo). Plain copy and CSV repeat the value on every row, rich copy writes `rowspan` / `colspan`, and `getExportData({ includeCellSpans: true })` returns the merges for ExcelJS's `mergeCells`.
- Pagination and a loading state (`pagination` / `loading`) — `pagination` splits the rows into pages with a pager in the bottom bar (page size select, `autoPageSize` to fit the height, `setPage` / `getPageInfo`); row positions stay continuous across pages. `loading` shows skeleton rows while there are no rows, and a veil with a moving line while rows are shown (editing stops until it ends).
- Optional auto-height rows for wrapped, variable-height content.
- Auto-fit column widths to content on data load — `autoSizeColumns="onMount"` (once, on first data) or `"onDataChange"` (every time `rows` changes, e.g. after a form submit). Same engine as the column menu's "Autosize All Columns"; opt individual columns out with `suppressAutoSize`.
- Full-text tooltip on truncated cells — `showCellOverflowTooltip` shows the full value on hover, but only when the cell is actually clipped (…).
- Japanese-aware line wrapping — per-column `wordBreak` / `lineBreak`, including `wordBreak: 'auto-phrase'` for phrase-based breaks on Chromium (BudouX). Cross-browser BudouX recipe in the API reference.
- External height control via `height` / `maxHeight` — `height="100%"` makes the whole grid (bars included) fill its parent; a number sizes the scroll area.
- Both **client-side** (`rows`) and **server-side** (`dataSource`, SSRM) row models — server-side includes query forwarding (filter / sort / global filter), soft refresh (`refreshServerSide()`), load-error retry UI, and cell-edit write-back via `dataSource.updateRows` with optimistic updates and automatic rollback on failure.
- Themeable with CSS custom properties (`--ssg-*`, defined at zero specificity so your overrides always win). Base styles are plain unlayered CSS with single-class specificity, so they survive CSS resets such as Tailwind Preflight; a cascade-layers variant (`style.layer.css`) is also shipped. `className` / `style` / `classNames` slots cover every visible part (25 slots), and every slot accepts either a class string or `{ className, style }` — the shape returned by StyleX's `stylex.props()`.
- Styled tooltips out of the box — action hints and truncated-text previews use a custom dark-chip tooltip (no browser-default `title` look). Add `data-ssg-tooltip="text"` to your own elements (custom cells, headers) to get the same tooltip; colors are themeable via `--ssg-tooltip-*` tokens.
- Motion system — `motion="auto" | "on" | "off"` (default `auto`, honoring `prefers-reduced-motion`) drives every animation through three CSS duration tokens (`--ssg-motion-fast` / `-base` / `-slow`): the active-cell frame slides to its new position, popovers and menus pop in, rows glide to their new order on sort / filter / group toggle (`animateRows`), new rows and SSRM blocks fade in with a skeleton shimmer, `Ctrl/Cmd+C` leaves an Excel-style marching-ants copy range (`showCopyRange`), and SSRM write-back shows per-cell save status (`showSaveStatus`: pending stripes → ✓ / ✕ with a failure chip). Opt-ins: `hoverHighlight="cross"` (row × column crosshair), `highlightChanges` (changed cells flash and numbers count up), `rowDragMotion="live"` / `columnDragMotion="live"` (rows / columns make room while you drag).
- In-grid find (`find`) — `Ctrl/Cmd+F` opens a floating search bar (top-right, only when the grid has focus) that highlights every match across the virtualized rows (formatted display text, case-insensitive by default), steps through them with `Enter` / `Shift+Enter` while the active cell and scroll follow, and never hides rows — it complements, not replaces, filtering. Scans are time-sliced so typing stays smooth on 100k rows; `openFind()` / `findNext()` / `onFindChange` for your own toolbar. With `find={{ replace: true }}` the bar gets a replace row (`Ctrl+H`): replace one match or all of them in one `onRowsChange` (one undo step), optionally only inside the selected range; cells that can't take the text (read-only, numbers, dates, formatted text) are skipped and counted.
- Diff view (`trackChanges={{ baseline }}`) — pass a previous version of the rows (last month's table, the server's copy, the data before an import) and the grid compares it with the current `rows` by row key: changed cells are tinted yellow, added rows green, and with `showRemoved` the removed rows appear struck through in red at their old position (display only — skipped by the active cell, counts, copy and export). The bottom bar shows "追加 1 行・削除 2 行・変更 3 セル(2 行)" / "1 row added, 2 rows removed, 3 cells changed (2 rows)" with ▲ ▼ buttons that step through the changes (`goToNextChange()` / `goToPrevChange()`); `changedOnly` shows only the changed rows and `showOriginal` puts the old value next to the new one. Large tables are compared in time slices.
- Range decorations (`rangeDecorations`) — draw a colored frame and a name tag over a range chosen by row keys × column keys (a review range, where a teammate is editing, what an AI touched). Frames follow sorting and filtering, split across pinned panes and when rows move apart, slide when a decoration's range changes, ignore the pointer and never affect selection, editing, copy or export; the tag is added to the active cell's screen-reader description.
- Rich copy (`copyFormat="rich"`) — `Ctrl/Cmd+C` also writes an HTML table with borders, alignment and the chip / color-scale colors, so pasting into Excel, Google Sheets, Word or an email keeps the look (pasting back into the grid still reads the TSV). `copyHeaders` adds the column titles (and column-group rows) on top.
- Conditional formatting (`column.conditionalFormat`) — Excel-style helpers for the default cell: `dataBar` (background bar; min / max auto-computed from the view rows, zero axis for negatives), `colorScale` (`'sequential'` or `'diverging'` cell background via CSS `color-mix()`, so tokens and arbitrary colors mix freely) and `chips` (value → `'good' | 'warning' | 'critical' | 'info' | 'neutral'` status pills with icon + label). Display-only; export / copy / sort / filter are untouched.
- Built-in dark theme — `theme="light" | "dark" | "auto" | "class"` switches the grid, every popover / panel / menu, the drag ghost and tooltips through a single token preset. `"auto"` follows `prefers-color-scheme`; `"class"` follows an ancestor `class="dark"` / `data-theme="dark"` in CSS (Tailwind / next-themes / shadcn/ui / HeroUI), dark from the server render; with Mantine pass your resolved color scheme.
- Toggle the top / bottom bars and their parts via props — whole bars (`showTopBar` / `showBottomBar`), the default top bar's summary chips and global-filter input, and the Rows/Columns counts in each bar.
- Filter management panel — review every active column filter in one place (jump to the column & edit, clear one / all, add new), opened from the column menu, the default top bar's clickable Filters chip, or `openFilterManager()` on the imperative handle. An optional filter chip bar (`showFilterChipBar`) keeps active filters visible right below the top bar.
- Built-in CSV export (`downloadCsv` / `exportCsv`), plus a library-agnostic `getExportData()` for Excel / XLSX / ODS — feed the shaped data (filter/sort/visible-order aware) to your own writer such as [hucre](https://github.com/productdevbook/hucre), ExcelJS, or SheetJS. No spreadsheet library is bundled; multi-sheet is composed on your side. See [`API_REFERENCE.en.md`](./packages/react/API_REFERENCE.en.md).
- Export scopes: `'view'` (default — every filtered/sorted view row, scroll-independent), `'raw'` (every source row, ignoring filter & sort), `'rendered'` (only the rows currently rendered by virtualization — scroll-dependent), `'selection'`. The old aliases `'all'` / `'visible'` were removed in 1.0.0 (use `'view'` / `'rendered'`).
- Touch-friendly basics — on touch devices a tap selects a cell, a double tap starts editing (works even where the browser never fires `dblclick`), and swipes scroll instead of starting a range selection. The column menu (`⋮`) is always visible on hover-less devices.
- English or Japanese UI — every text the grid draws (bars, menus, filters, tool panel, find, ARIA labels, validation messages) comes from `localeText`. The default is Japanese; pass `localeTextEn` from `@ishibashi0112/spreadsheet-grid/locales/en` for English, or override single keys.
- TypeScript-first, fully controlled API.

## Installation

```sh
npm install @ishibashi0112/spreadsheet-grid
# pnpm add @ishibashi0112/spreadsheet-grid
# yarn add @ishibashi0112/spreadsheet-grid
```

Requires **react** and **react-dom** `^18.3.0 || ^19.0.0` as peer dependencies (install them in your app if you have not already). `@tanstack/virtual-core` (the framework-agnostic core of TanStack Virtual) and `@ishibashi0112/spreadsheet-grid-core` (the framework-agnostic core of this grid, split out in v0.39.0) are regular dependencies and are installed automatically; you never import them directly. The React adapter is this package.

**Using Solid?** [`@ishibashi0112/spreadsheet-grid-solid`](./packages/solid) is the Solid 2.0 version, with the same props, column options, handle, CSS and look ([docs](https://spreadsheet-grid.vercel.app/en/docs/solid/installation)).

Supported browsers: **Chrome / Edge 111+, Firefox 121+, Safari 16.4+**. The floor comes from CSS (`color-mix()`, `:has()`); in older browsers the grid still loads, but some colors (conditional-format chips, save and error marks) and keyboard focus styles may be missing.

## Styles

The grid ships its CSS as a separate file. Import it once (for example, in your app entry):

```ts
import '@ishibashi0112/spreadsheet-grid/style.css'
```

The base styles are plain (unlayered) CSS scoped to `.ssg-*` classes, and all design tokens are defined at zero specificity (`:where(.ssg-root)`), so your token overrides always win regardless of import order.

### Using with Tailwind CSS / HeroUI / Mantine

- **Tailwind CSS v3 (and HeroUI on v3)** — works out of the box. Preflight cannot break the grid: its element/universal resets lose to the grid's class selectors by specificity.
- **Tailwind CSS v4 (and HeroUI on v4)** — works out of the box. If you additionally want Tailwind utilities to override grid defaults without the `!` modifier, put the grid CSS into a cascade layer below `utilities`:

  ```css
  @import 'tailwindcss';
  @import '@ishibashi0112/spreadsheet-grid/style.css' layer(components);
  ```

  Alternatively, use the pre-layered variant `style.layer.css` (everything wrapped in `@layer ssg-base`) and declare the layer order yourself:

  ```css
  @layer theme, base, ssg-base, components, utilities;
  @import 'tailwindcss';
  @import '@ishibashi0112/spreadsheet-grid/style.layer.css';
  ```

  The declaration must load before `style.layer.css`: `@import` it from the CSS that declares the order as above, or, from JS, import it after that CSS (loading it first makes `ssg-base` the weakest layer).

- **Mantine** — works out of the box (no class-name or reset conflicts; grid popovers use `z-index: 1000`, above Mantine's default modal z-index).
- **StyleX** — works out of the box (no resets, `x`-prefixed atomic classes). Pass `stylex.props(...)` straight into `classNames.*`, `cellClassName`, `getRowClassName` or `detailRow.className` — every slot accepts `string | { className, style }`, so StyleX dynamic styles (delivered through the `style` object) reach the element. StyleX atomic classes and the grid's base classes share the same specificity, so load the grid CSS before StyleX's output, or use `style.layer.css` (required when StyleX's `useLayers` option is on). Bridge tokens with `stylex.create({ grid: { '--ssg-accent': vars.accent } })` on the `root` slot.
- **Astryx** (Meta's design system, built on StyleX) — works out of the box: the grid's unlayered CSS is not affected by Astryx's `@layer reset` / `@layer astryx-base`, and Astryx components rendered inside cells look the same as outside.

**Matching your design system's colors:** import its theme after `style.css` — `themes/astryx.css` (pages with Astryx's `<Theme>`), `themes/mantine.css` (pages with `MantineProvider`), `themes/heroui.css` (HeroUI v3) or `themes/shadcn.css` (shadcn/ui on Tailwind CSS v4). Each theme only maps the design system's color variables onto the grid tokens (`--ssg-*`), so the grid follows its theme and light / dark with no extra JS; also pass the resolved light / dark to the grid's `theme` prop. With Tailwind CSS alone there are no color variables to follow, so set the `--ssg-*` tokens directly (the theme builder generates them). [Guide and demo](https://spreadsheet-grid.vercel.app/en/docs/guides/design-systems).

```ts
import '@ishibashi0112/spreadsheet-grid/style.css'
import '@ishibashi0112/spreadsheet-grid/themes/mantine.css' // or astryx / heroui / shadcn
```

To override a grid default reliably in plain CSS, chain your class with the grid's base class so it wins by specificity, independent of import order:

```css
.ssg-body-cell.my-warn-cell {
  background-color: #fff7ed;
}
```

## Quick start

```tsx
import { useState } from 'react'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string; qty: number }

const columns: GridColumn<Row>[] = [
  { key: 'name', title: 'Name', width: 200, editable: true, filterType: 'text' },
  { key: 'qty',  title: 'Qty',  width: 120, editable: true, filterType: 'number' },
]

export function Example() {
  const [rows, setRows] = useState<Row[]>([
    { id: 1, name: 'Apple',  qty: 3 },
    { id: 2, name: 'Banana', qty: 5 },
  ])

  return (
    <SpreadsheetGrid
      rows={rows}
      columns={columns}
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.id}
    />
  )
}
```

`rows` and `onRowsChange` make the grid a controlled component. A column needs at least `key` and `width`.

### Try it in your browser

These examples open in StackBlitz, so you can run and edit them without installing anything (source: [`examples/`](./examples)):

- [Editable inventory grid](https://stackblitz.com/fork/github/ishibashi0112/spreadsheet-grid/tree/main/examples/basic?file=src/App.tsx&terminal=dev) — 10,000 rows with editors, validation, filters, conditional formatting, a total row, the fill handle, find and CSV export.
- [Server-side row model](https://stackblitz.com/fork/github/ishibashi0112/spreadsheet-grid/tree/main/examples/server-side?file=src/App.tsx&terminal=dev) — 100,000 rows fetched as you scroll; sorting and filtering run on the (simulated) server, and edits are saved with a rollback on failure.
- [Inside Astryx](https://stackblitz.com/fork/github/ishibashi0112/spreadsheet-grid/tree/main/examples/astryx?file=src/App.tsx&terminal=dev) — the grid themed by `themes/astryx.css`, with Astryx components in cells.
- [Solid version](https://stackblitz.com/fork/github/ishibashi0112/spreadsheet-grid/tree/main/examples/solid?file=src/App.tsx&terminal=dev) — the editable inventory grid written with the Solid version (Solid 2, Vite 8).

### English UI

The grid's own texts default to **Japanese**. For English, pass `localeTextEn` (a separate entry point, so Japanese-only apps don't ship it):

```tsx
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en'

<SpreadsheetGrid localeText={localeTextEn} /* … */ />
// change single texts on top of it
<SpreadsheetGrid localeText={{ ...localeTextEn, rowCount: 'Showing {shown} of {total}' }} /* … */ />
```

Values are strings with `{name}` placeholders or functions (for plurals). Dates keep the `yyyy/mm/dd` format. The `/ai` bar takes `gridAskLocaleTextEn` from the same entry point. All keys: [API reference](./packages/react/API_REFERENCE.en.md) (“Text (`localeText`) and English”).

## Cell editors & validation

Pick an editor per column with `column.editor`, and validate values with `column.validate`:

```tsx
const columns: GridColumn<Row>[] = [
  {
    key: 'name', title: 'Name', width: 200,
    // 'reject' refuses invalid writes: the editor keeps editing with an error
    // bubble; paste / Delete skip the offending cells.
    validate: ({ value }) => (String(value ?? '').length > 0 ? true : 'Name is required'),
    validationMode: 'reject',
  },
  {
    key: 'qty', title: 'Qty', width: 120, align: 'right',
    editor: { type: 'number', min: 0, step: 1 },
    // Default 'mark' mode: invalid values are accepted but flagged on the cell
    // (background + corner marker + tooltip message on hover).
    validate: ({ value }) =>
      typeof value === 'number' && value >= 0 ? true : 'Enter a number ≥ 0',
  },
  {
    key: 'status', title: 'Status', width: 140,
    editor: { type: 'select', options: [
      { value: 'active', label: 'Active' },
      { value: 'hold', label: 'On hold' },
    ] },
  },
  { key: 'shippedAt', title: 'Shipped', width: 140, editor: { type: 'date' } },
  // Direct toggle by click / Space — no edit session. Values default to true / false;
  // map them with checkedValue / uncheckedValue (e.g. '1' / '0').
  { key: 'done', title: 'Done', width: 90, align: 'center', editor: { type: 'checkbox' } },
  // Bring your own editor: render anything, call ctx.commit(value) / ctx.cancel().
  // Committing a non-string value bypasses parsing and writes the domain value as-is.
  { key: 'amount', title: 'Amount', width: 140,
    editor: { type: 'custom', render: (ctx) => <MyAmountEditor ctx={ctx} /> } },
]
```

Before saving, collect every invalid cell (client-side row model):

```ts
const invalid = gridRef.current?.getInvalidCells()
// -> [{ rowKey, sourceRowIndex, columnKey, message }, ...]
```

Marks are shown in real time by default. For the classic "validate on submit" flow, keep the rules on the columns and toggle mark visibility from state — `showValidationMarks={showErrors}` (default `true`). `getInvalidCells()` and `'reject'` are unaffected by the toggle. See the recipe in [`API_REFERENCE.en.md`](./packages/react/API_REFERENCE.en.md).

## Sizing

By default the scroll area is capped at `480px` (`max-height`) and scrolls when the content is taller. `height` / `maxHeight` take explicit control. **What `height` sizes depends on the value:**

| `height` value | What it sizes | Result |
| --- | --- | --- |
| string containing `%` (`'100%'`, `'50%'`, `'calc(100% - 40px)'`) | The **whole grid** — top bar, filter chip bar, scroll area and bottom bar | The grid fits the parent; the bars keep their height and the scroll area takes the rest |
| `number` (px), or a string without `%` (`'400px'`, `'50vh'`, `'calc(100vh - 120px)'`) | The **scroll area only** | The grid is taller than the value by the bars (`height={400}` → ~473px with the default bars) |
| omitted | — | Scroll area sized to its content, capped at `maxHeight` (default `480px`) |

`maxHeight` always caps the **scroll area** (never the bars), whatever `height` is: with a numeric `height` the scroll area is `min(height, maxHeight)`; with a `%` `height` it is `min(maxHeight, parent height − bars)`.

Fill a parent with a fixed height:

```tsx
<div style={{ height: 600 }}>
  <SpreadsheetGrid rows={rows} columns={columns} height="100%" />
</div>
```

Fill the rest of a flex column (e.g. below a page header):

```tsx
<div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
  <header>…</header>
  <div style={{ flex: 1, minHeight: 0 }}>
    <SpreadsheetGrid rows={rows} columns={columns} height="100%" />
  </div>
</div>
```

Rules for `%` values:

- The parent must have a definite height (a fixed `height`, `100vh`, or a sized flex item with `min-height: 0`). If the parent's height is `auto`, the `%` resolves to `auto`: the grid grows to the height of all rows and row virtualization stops (every row is rendered). This is standard CSS the library can't resolve for you. Quick check: with more rows than fit, `.ssg-scroll-container` must have `scrollHeight > clientHeight`.
- Size the grid with the `height` prop, not with `style={{ height }}` / a class on the root: a root height alone does not size the scroll area (the default `480px` cap still applies, and the bars can be clipped).
- With a `%` value the root gets the `ssg-root--fill-height` class (a flex column). The layout with a number or no `height` is unchanged.

### Auto-height rows

Variable row height needs **two switches, both required**: the grid prop `autoHeight` (the master switch, default `false`) **and** at least one column with `autoHeight: true` (that column wraps and drives the row height). A cell grows only when `grid autoHeight && column.autoHeight` are both true. Auto-height is active only up to **50,000 rows**; beyond that it falls back to uniform `rowHeight`. `estimateRowHeight` is the placeholder for off-screen (not-yet-measured) rows — not a cap. See [`API_REFERENCE.en.md`](./packages/react/API_REFERENCE.en.md) for details.

```tsx
<SpreadsheetGrid
  rows={rows}
  columns={[{ key: 'note', title: 'Note', width: 320, autoHeight: true }]}
  autoHeight   // master switch — without it, the column's autoHeight is ignored
/>
```

### Auto-sizing columns

Set `autoSizeColumns` to fit column widths to their content when data arrives — no imperative calls or effects needed on your side:

```tsx
// Refit every time a new result set replaces `rows` (e.g. after a form submit).
<SpreadsheetGrid rows={rows} columns={columns} autoSizeColumns="onDataChange" />
```

`'onMount'` fits once on first data; `'onDataChange'` refits whenever the `rows` reference changes; `false` (default) does nothing. It reuses the same measurement as the column menu's "Autosize All Columns", so per-column opt-outs apply: columns with `suppressAutoSize: true` (and `autoHeight: true` columns) keep their `width`. The trigger only reacts to `rows` — filtering, sorting and column reordering do **not** refit — and it writes to internal widths without calling `onColumnsChange`, so it coexists with controlled `columns`. Server-side (`dataSource`) is not supported. See [`API_REFERENCE.en.md`](./packages/react/API_REFERENCE.en.md) for details.

### Density

Set `density` to switch the overall sizing with one prop — `'compact' | 'standard' | 'comfortable'` (default `'standard'`, identical to previous versions):

```tsx
<SpreadsheetGrid rows={rows} columns={columns} density="compact" />
```

The preset drives the default `rowHeight` / `headerHeight` (compact: 28/32, standard: 36/40, comfortable: 44/48 — explicit props always win) and switches sizing tokens (cell horizontal padding, bar padding, icon-button size, relative cell font scale) via a root modifier class. Individual tokens (e.g. `--ssg-cell-pad-x`) can still be overridden for fine-tuning. Popovers/menus are not affected.

## Smaller bundles (`/lite`, 0.54.0+)

`SpreadsheetGrid` includes every feature (about 266KB gzip of initial JS). `@ishibashi0112/spreadsheet-grid/lite` builds a grid with only the features you pass, and leaves the rest out of your bundle:

```tsx
import { createSpreadsheetGrid, standardFeatures, serverSideFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import '@ishibashi0112/spreadsheet-grid/style.css';

// Create it once at module level, not inside a component.
const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, serverSide: serverSideFeature } });
```

| Setup | Initial JS (gzip) |
| --- | --- |
| `SpreadsheetGrid` (everything) | ~266KB |
| `/lite`, no features | ~126KB |
| `/lite` + `standardFeatures` (filters, column menu, tool panel, column autosize, export) | ~155KB |

Props, the `ref` handle and types are the same as `SpreadsheetGrid`. Props of features you did not pass do nothing, and in development a `console.warn` names the feature to add. See the [`/lite` section of the API reference](packages/react/API_REFERENCE.en.md#picking-the-features-you-ship-the-lite-subpath) for the 34 features and their sizes.

## Natural-language filtering (`/ai`, 0.57.0+)

`GridAskBar` from `@ishibashi0112/spreadsheet-grid/ai` sits above the grid and turns a sentence such as "Tokyo items with 10 or fewer in stock, most expensive first" into the grid's filters, sort, global search and column visibility. The grid never calls an AI: you pass an `ask` function that forwards the request to your own server, which calls any model with structured output (so API keys stay on the server). Row data is never sent — only column keys / titles / filter types / listed options, the current view and the user's sentence. Every answer is validated (unknown columns, operators the column's filter UI does not offer and unlisted values are dropped and reported), applied immediately, shown as chips and undoable in one click.

```tsx
import { GridAskBar, type GridAsk } from '@ishibashi0112/spreadsheet-grid/ai';

const ask: GridAsk = async (request, { signal }) => {
  const res = await fetch('/api/grid-ask', { method: 'POST', body: JSON.stringify(request), signal });
  if (!res.ok) throw new Error(`grid-ask: ${res.status}`);
  return res.json();
};

<GridAskBar grid={gridRef} columns={columns} ask={ask} examples={['東京の在庫が 10 個以下']} />
<SpreadsheetGrid ref={gridRef} columns={columns} rows={rows} />
```

It is a separate entry (~15.1KB gzip), so `SpreadsheetGrid` and `/lite` do not grow. Server code for Claude, OpenAI, Gemini and the Vercel AI SDK (AI Gateway) is in the [guide with a live demo](https://spreadsheet-grid.vercel.app/en/docs/guides/ai-filter); the full API and the list of what the AI can change are in the [`/ai` section of the API reference](packages/react/API_REFERENCE.en.md#filter-with-words-the-ai-subpath).

## Tools for AI agents (`/ai`, 1.14.0+)

`useGridAgentTools` (a React hook; `createGridAgentTools` outside components and in the Solid version) from the same entry builds tools an AI agent can call to work the grid: read and change the view (filters, sort, search, column visibility) and jump to a row, plus, only when you allow them, read rows, read the selected cells and write cells. Each tool is a name, a description and a JSON Schema for its input (strict-compatible, so Claude's and OpenAI's `strict: true` work) with an `execute` that drives the grid through its handle. Hand `definitions` to your own chat (Vercel AI SDK `onToolCall`, Claude or OpenAI tool calling) and run the calls in the page with `execute(name, input)`, or register them with a browser agent through WebMCP with `registerGridAgentTools`. Writes follow the paste rules (read-only cells, choice lists and `validationMode: 'reject'` are respected), are one undo step and get unsaved marks with `trackChanges`; an optional `confirm` asks a person first. The grid never calls an AI. This also works next to UI libraries with their own agent bridge, such as Vercel Labs' UI SDK, whose agent bridge does not see the grid.

```tsx
import { registerGridAgentTools, useGridAgentTools } from '@ishibashi0112/spreadsheet-grid/ai';

const agentTools = useGridAgentTools({ grid: gridRef, columns, name: 'inventory', readRows: true, editCells: true });
useEffect(() => {
  const controller = new AbortController();
  void registerGridAgentTools(agentTools, { signal: controller.signal }); // WebMCP; does nothing (false) where the browser has none
  return () => controller.abort();
}, [agentTools]);
```

Examples for each AI and a live demo are in the [guide](https://spreadsheet-grid.vercel.app/en/docs/guides/ai-agent) (Japanese); the API is in the [API reference](packages/react/API_REFERENCE.en.md#ai-agent-tools-the-ai-subpath).

## Server-side mode (SSRM)

Pass a `dataSource` instead of `rows` to switch to server-side mode. The grid keeps the full scroll height for the total row count and fetches only the blocks near the viewport:

```tsx
<SpreadsheetGrid
  columns={columns}
  dataSource={{
    async getRows({ startIndex, endIndex, query, signal }) {
      // Apply `query` (filters / sort) on the server and return only [startIndex, endIndex).
      const { rows, totalRowCount } = await fetchPage({ startIndex, endIndex, query, signal })
      return { rows, totalRowCount }
    },
    // Optional: enables cell editing in server-side mode (optimistic update + rollback on failure).
    async updateRows({ updates }) {
      await patchRows(updates) // updates: [{ rowKey, rowIndex, row, previousRow, changes }]
    },
  }}
/>
```

Sorting, column filters, and the global filter stay enabled and are forwarded to the server through `query`. Cell edits (editor commit / paste / Delete-clear / checkbox) are written back through `updateRows` with optimistic updates — the grid rolls the cells back and shows a dismissible error bar if the write fails (`onServerSideWriteError` fires for toasts/logging). Without `updateRows`, server-side cells are read-only. Row add/remove has no write-back API; apply it on the server and call `refreshServerSide()`. See the [API reference](./packages/react/API_REFERENCE.en.md) for the full `getRows` / `updateRows` contracts, the filter wire format, and `serverSideRefreshToken`.

## Styling & theming

- Override the CSS variables on `.ssg-root` (or scope them via the `className` prop):

  ```css
  .ssg-root {
    --ssg-accent: #16a34a;
    --ssg-radius: 4px;
  }
  ```

  Popovers, menus, the tool panel, tooltips and drag ghosts are portalled to `document.body`, so they do not inherit from the grid. When one opens, the grid copies the token values resolved on its root to it, so the same rule (on `.ssg-root`, your `className`, or an ancestor) colors them too. Values you set on the popup itself (`classNames.popover` / `classNames.tooltip` style, `.ssg-menu-panel { … }`) are kept.

- Try the **[theme builder](https://spreadsheet-grid.vercel.app/en/theme-builder)** on the docs site: adjust accent / backgrounds / lines / radius / density / font size on a live grid, pick a preset (default / Mantine-like / HeroUI-like / business gray / Excel-like / dark) and copy the generated CSS variables; the state lives in the URL so it can be shared.
- Use the `classNames` prop for per-part slots (root / toolbar / statusBar / header & body rows and cells / group & detail rows / popover / menuItem / tooltip / dragGhost / checkbox / cellEditor / emptyState / filterChipBar / errorBar / scrollHint / overlays), `cellClassName` per column, and `getRowClassName` per row. Each accepts a class string or `{ className, style }`; the root also takes a `style` prop. `getRowClassName` puts its class and style on the row, its `#` cell and every cell, so effects that compound (`opacity`, `filter`) belong on the row only: return a class and write `.ssg-body-row.my-class { opacity: 0.5 }` (an inline `opacity: 0.5` would end up at 0.25). Inline `style` is applied to the part's element while the grid keeps the last word on positioning (`left` / `top` / `width` / `height` / `transform`). Token overrides always apply (tokens are defined at zero specificity). For property overrides, chain with the base class (e.g. `.ssg-body-cell.my-class`) to win regardless of import order — see the Styles section above.

### Dark theme

Pass `theme` to switch the whole surface — the grid itself, every popover / panel / menu (they are portalled to `document.body` and carry the theme class themselves), the column drag ghost and tooltips:

```tsx
<SpreadsheetGrid theme="dark" columns={columns} rows={rows} />
```

- `"light"` (default) / `"dark"` — explicit. `"auto"` follows the OS / browser `prefers-color-scheme` and updates live.
- `color-scheme` is set accordingly, so native scrollbars and `<select>` controls follow the theme too.
- The dark preset only redefines color tokens (`.ssg-theme-dark`); sizing tokens (radius, paddings) are theme-independent.

**With Tailwind / next-themes / shadcn/ui / HeroUI (`<html class="dark">`):** use `"class"`. The grid reads an ancestor `class="dark"` or `data-theme="dark"` in CSS, so it is dark from the server render (no white flash) and follows toggles without JS. Popups render under `document.body`, so put the class on `<html>` or `<body>` (next-themes does).

```tsx
<SpreadsheetGrid theme="class" ... />
```

**With Mantine (or anything that decides dark another way):** pass your resolved color scheme instead of `"auto"`:

```tsx
import { useComputedColorScheme } from '@mantine/core';
const colorScheme = useComputedColorScheme('light'); // 'light' | 'dark'
<SpreadsheetGrid theme={colorScheme} ... />
```

**Customizing dark colors:** override tokens under `.ssg-theme-dark` — the class is present on the grid root and on every portal root, so one rule covers all surfaces:

```css
.ssg-theme-dark {
  --ssg-cell-bg: #0d0d0f;
  --ssg-panel-bg: #1b1c20;
}
```

Note: a plain `.ssg-root { --ssg-* }` override wins over **both** themes (theme presets are defined at zero specificity). To target light only, scope it with `.ssg-root:not(.ssg-theme-dark)`. With `theme="class"`, write the dark overrides as `.dark .ssg-theme-class { … }` instead (the class is on the root and every popup).

## API reference

The full prop and type reference lives in [`packages/react/API_REFERENCE.en.md`](./packages/react/API_REFERENCE.en.md) (Japanese: [`API_REFERENCE.md`](./packages/react/API_REFERENCE.md), the one shipped in the npm package). Guides with live demos are on the [docs site](https://spreadsheet-grid.vercel.app/en) (the guides are being translated into English; untranslated pages show the Japanese text), and every release is listed in [`CHANGELOG.md`](./CHANGELOG.md).

### Using with AI coding assistants

AI coding assistants rarely know this new library and tend to guess from other grids. Give them the docs: the package ships an [Agent Skill](https://agentskills.io) ([`packages/react/skills/spreadsheet-grid`](./packages/react/skills/spreadsheet-grid/SKILL.md), 0.57.0+) for tools that read `SKILL.md` (install it with `npx skills add https://github.com/ishibashi0112/spreadsheet-grid/tree/main/packages/react/skills/spreadsheet-grid`), `API_REFERENCE.md` is in the npm package, and the docs site serves [llms.txt](https://spreadsheet-grid.vercel.app/en/llms.txt). Details: [Using with AI assistants](https://spreadsheet-grid.vercel.app/en/docs/ai-assistants).

## Versioning

Releases follow [semver](https://semver.org). The React package, the Solid package (from 1.4.0; it had its own 0.1.x versions before) and the core always share one version.

- **Since 1.0**, breaking changes ship only in major releases (**X**.0.0), and anything to be removed is deprecated in a minor release first (`@deprecated` in the types, a one-time console warning in development builds, a 「非推奨」 (deprecated) section in the [changelog](./CHANGELOG.md)). Minor releases (X.**Y**.0) add features and deprecations; patch releases (X.Y.**Z**) only fix bugs. Before moving to a new major, read its 「削除」 (removed), 「挙動の変化」 (behavior changes) and 「core の破壊的変更」 (core breaking changes) sections in the changelog.
- **Before 1.0** (up to 0.65.0), breaking changes shipped in minor releases; they are listed in the changelog under 「挙動の変化」 or 「core の破壊的変更」.
- **TypeScript:** 5.8 or later, with `moduleResolution` `bundler` or `nodenext` (ESM and CommonJS). Raising this minimum counts as a breaking change. Libraries built on this package can export inferred types (column definitions, feature sets) with `declaration: true`; the emitted `.d.ts` refers only to the public entry points. Such a library should list the React package and the core, at the same version, in `peerDependencies`.
- **Public surface:** what you can import from the React package's entry points (`.` / `/lite` / `/ai` / `/locales/en` / `/testing`), its CSS files, the props, column options, handle methods and types in `API_REFERENCE.md`, the CSS tokens (`--ssg-*`) and the classes and attributes listed under “Styling state classes (public contract)” there, and the core entry points (`@ishibashi0112/spreadsheet-grid-core` and `/testing`).
- **Internal:** the core's building blocks under `@ishibashi0112/spreadsheet-grid-core/internal/<dir>/<module>` (the React package uses them and depends on the core of exactly the same version; the old subpaths without `internal/` were deprecated in 0.60.0 and removed in 0.61.0), other `ssg-*` classes, the DOM structure and inline styles.

Details: [Versioning](https://spreadsheet-grid.vercel.app/en/docs/versioning).

## License

[MIT](./LICENSE) © 2026 Yuki Sakakibara

---

## 日本語

[English](#ishibashi0112spreadsheet-grid)

**React 18.3 / 19** 向けの高性能な仮想化スプレッドシート／データグリッドです。TypeScript で書かれています。

**[ドキュメントとライブデモ](https://spreadsheet-grid.vercel.app)** · [プレイグラウンド](https://spreadsheet-grid.vercel.app/playground) · [テーマビルダー](https://spreadsheet-grid.vercel.app/theme-builder) · [変更履歴](./CHANGELOG.md)

### なぜ SpreadsheetGrid か

**有料グリッドの機能を、MIT で。** サーバーサイド行モデル(書き戻し付き)、行グルーピングと集計、Master/Detail、範囲選択とクリップボード、set フィルター。AG Grid Enterprise / Handsontable / MUI X Pro・Premium では商用ライセンスの機能が、ライセンスキー不要で使えます。日本の業務アプリのために、IME に強い編集・文節単位の折り返し・日本語ドキュメントを備えています。

| 機能 | SpreadsheetGrid | AG Grid | Handsontable | MUI X Data Grid |
| --- | --- | --- | --- | --- |
| 範囲選択 + コピー / ペースト | MIT | Enterprise | 商用有料 | Premium |
| 行グルーピング + 集計 | MIT | Enterprise | — | Premium |
| Master/Detail(展開行) | MIT | Enterprise | — | Pro |
| ツリーデータ | MIT | Enterprise | 商用有料 | Pro |
| サーバーサイド行モデル(+ 書き戻し) | MIT | Enterprise | 商用有料 | Pro(ページ単位の取得は Community) |
| set フィルター(値の一覧で絞り込み) | MIT | Enterprise | 商用有料 | 近い `isAnyOf` 演算子は Community |
| 元に戻す / やり直す | MIT | Community | 商用有料 | Premium |
| IME 対応の編集(変換中の Enter で確定しない) | MIT | — | — | — |

各社の区分は 2026-12 時点の公式ドキュメント(AG Grid 36.3 / MUI X 9.19 / Handsontable 19.0)によるものです(価格は記載していません)。Handsontable は非商用のみ無料です。相違があれば Issue でお知らせください。

### 特徴

- スクロール空間の仮想化により最大 100 万行規模に対応。
- `position: sticky` による 3 ペイン固定列（左 / 中央 / 右）。
- 列のグループ（多段の列見出し。`columnGroups`）。列見出しの上にまとめの見出しの段を足します。グループは列の `key` で書くので `columns` はそのまま。固定列の境目では分けて名前を両方に出し、横にスクロールしても名前は見えている所に留まります。見出しを押すと中の列をまとめて選び、右端で幅を比のまま変え、開閉（`collapsible`。閉じても残す列は `keep`）・掴み手でグループごとの移動・ツールパネル・エクスポート（`includeColumnGroups`）にも対応。
- ソート、列ごとのフィルター（`text` / `number` / `date` / `select` / `set`、条件と値の一覧を組み合わせる `textSet` / `numberSet` / `dateSet`、値から種別を決める `auto`、`custom`）、グローバルフィルター。
- セル内編集とクリップボードのコピー／貼り付け、範囲選択、キーボード操作、Delete / Backspace による選択セルのクリア。セル編集は IME 対応（変換確定の Enter でセルが確定されない）。
- `column.editor` による組み込みエディタ種別 — `text`（既定）/ `number`（`min` / `max` / `step`）/ `select`（キーボード操作・タイプアヘッド付きドロップダウン。日本語の名前は IME でも引ける。候補は静的配列 or 行依存関数。`search: true` で打って絞り込む検索できる選択に（全角半角・大文字小文字・ひらがなカタカナを区別せず、数千件でも一覧は見えている分だけ描く）。候補に無い文字も入れる `allowFreeText`、サーバーから候補を取る `loadOptions`、選んだ候補でほかの項目も 1 回の編集で埋める `fillRow`。`multiple: true` で 1 つのセルに候補をいくつでも選べる（値は `string[]`、セルはチップ、エディタはチェックつきの一覧で `Space` で選び `Enter` で確定、コピーと貼り付けは「、」でつなぐ / 分ける、値の一覧の列フィルターは「どれかを含む」））/ `date`（`Enter` / `F2` / ダブルクリックはブラウザの日付の入力欄。セルを選んで打ち始めると文字の入力欄で開き、確定で日付として読む。`picker: 'calendar'` でセルが文字の入力欄になり下にグリッドの見た目のカレンダー）/ `time`（`'HH:mm'`。`930`・`9時30分`・`3pm` も読む。`picker: 'list'` で `step` 分ごとの時刻の一覧）/ `datetime`（`'YYYY-MM-DDTHH:mm'`。カレンダーと、`timeInput` で時刻の入力欄）/ `checkbox`（クリック / Space の直接トグル。編集セッションなし、checked/unchecked の値マッピング可）/ `custom`（`ctx.commit` / `ctx.cancel` で自作エディタを差し込み。非 string の commit はパースをバイパス）。組み込みエディタは「文字列 → 値」の既定パーサを自動供給し（明示の `parseClipboardValue` が常に優先）、貼り付け・クリアでも型が揃います。`editorForRow: (row) => エディタ` で行ごとにエディタを変えられます（1 つの「値」の列に数値・選択・チェックボックスが混ざる設定値の表など）。
- `column.validate` によるセル検証 — 既定の `'mark'` モードは値を受け入れつつセルへ invalid 表示（背景 + 右上マーカー + メッセージ。メッセージはマウスを乗せたときと、キーボード / タップでそのセルがアクティブセルになったときに出る。表示時導出のため undo や外部差し替え後も常に `rows` と整合）。`validationMode: 'reject'` で不正な書き込み自体を拒否（エディタはエラーバブル表示で編集継続、貼り付け / クリアは該当セルのみスキップ）。ハンドルの `getInvalidCells()` で保存前の全行チェックができます。マークの表示可否は `showValidationMarks` prop（既定 `true`）で宣言的に切り替えられ、「送信時にだけマークを出す」UX を state 1 つで実現できます（`getInvalidCells()` / `'reject'` は表示状態と無関係に機能）。
- グリッド編集の undo / redo（セル編集・貼り付け・クリア）— `Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` に加え、ハンドルの `undo()` / `redo()` / `canUndo()` / `canRedo()` とツールバー向けの `onUndoRedoStateChange` コールバック。編集時のアクティブセル・選択範囲まで復元し、画面外なら可視位置へスクロールで追従。履歴は構造共有のスナップショット方式で `undoHistoryLimit`（既定 100）まで保持し、`rows` が外部から差し替えられたときは自動破棄（クライアントサイド行モデル専用）。
- 入力行（`newRow`）— 表の最後に空の入力行（行番号は「＊」）を出し、そこに打つと行が増えます（Excel のテーブルの最後の行と同じ）。打っている間は下書き（「✎」）で、行を出ると `rows` の末尾へ足します（`onRowsChange` 1 回・元に戻す 1 回。`Escape` で下書きを捨てる）。`createRow` は入力行で編集を始めたときに 1 回だけ呼び、入力行は件数・コピー・検索・エクスポート・範囲の選択に入りません。`focusNewRow()` で入力行へ移れます。
- Excel のキー（`excelShortcuts`）— `Ctrl/Cmd+X` の切り取りは既定で効きます（今までは何も起きなかったキー。点線で囲み、同じグリッドへ貼ると元を空にする。元に戻す 1 回）。`excelShortcuts` を書くと `Ctrl+D` / `Ctrl+R`（下 / 右へコピー）・エディタの `Ctrl/Cmd+Enter`（選んだ範囲すべてへ）・`Ctrl+;`（今日の日付）・`Shift+Space` / `Ctrl+Space`（行 / 列を選ぶ）も効きます（`{ fillDown: false }` のようにキーごとに外せる）。
- 複数の範囲（`multiRangeSelection`）— `Ctrl`（Mac は `⌘`）を押しながらセル・行番号・列見出しを押すと、今の範囲を残して範囲を足せます（Excel と同じ）。`Delete`・1 つのセルの貼り付け・選択範囲の集計・下部バーの数（「範囲 B3:D5, F2:F8 ほか 2」）・検索の「選んだ範囲だけ」はすべての範囲に効き、コピーは行か列がそろう範囲を 1 つの表につなぎます。ハンドルの `getSelectionRanges()` / `selectRanges()`。
- 変更の追跡（`trackChanges`）— グリッドで直したセルに未保存の印（セルの左上の三角・行番号の左上の点・下部バーの「未保存 2 行・3 セル」）を付けます。`getChanges()` で直した行・列・変更前の値を取り出し、保存したら `markChangesSaved(changes)`（送った内容だけ。保存を待つ間に直したセルは未保存のまま）、やめるなら `revertChanges()` か右クリックメニューの `params.revertItems`（元に戻すで戻せる）。元の値へ打ち直すと印が消えます。サーバーから届いた行(保存の応答・ほかの人の更新・取り直し)は `applyRows(rows, { asSaved: true })` で渡すと保存済みの値になり、直しているセルは自分の値のまま残ります(外から `rows` を差し替えただけでは保存済みの値は変わらず、直した列は保存済みの値と比べ続けます)。`trackChanges={{ rows: true }}` ではグリッドで足した行と消した行も追い(`getChanges().added` / `removed`・足した行の行番号の左の縦の線・バーの「追加 1 行」)、挿入・更新・削除を 1 回の保存で送れます。
- ツリーデータ（`treeData`）— 平らな `rows` と、親の行のキーを返す `getParentKey(row)` を渡すと、開閉できる階層の表になります。木の列は深さぶん字下げして開閉の印を出し（クリック・`Alt+Shift+↓` / `↑`・`setTreeRowOpen` / `expandAllTreeRows` / `collapseAllTreeRows` / `revealRow`）、`aggFunc` の列は親の行に下の行の集計を出し（読み取り専用）、並べ替えはきょうだいの中で、絞り込みは当たった行とその下の行・そこまでの親を残し（当たっていない親は薄く）、検索は閉じた親を開き、開閉は `getState().closedTreeRows` に保存でき、エクスポートは深さ付きで全部の行を出します（`treeLevels`・CSV の `treeIndent`）。表は `treegrid` で `aria-level` / `aria-expanded` / `aria-setsize` / `aria-posinset` を付けます。
- セルの結合（`spanRows` / `colSpan`）— 列の `spanRows: true` で、今の並び（並べ替え・絞り込みの後）で値が同じ隣り合う行を縦に 1 つのセルにし（`(params) => boolean` でほかの列も見て決められます）、`colSpan: (ctx) => number` でセルを右の列まで広げます。行のデータは変えません。どこを押しても左上のセルが選ばれ、範囲は結合を含むように広がり、キーは入った行を覚え、確定・貼り付け・`Delete`・置換は結合のすべての行へ 1 回で書きます（元に戻すも 1 回）。ふつうのコピーと CSV は行ごとに同じ値、書式つきのコピーは `rowspan` / `colspan`、`getExportData({ includeCellSpans: true })` は ExcelJS の `mergeCells` に渡せる結合の位置を返します。
- ページ送りと読み込み中の表示（`pagination` / `loading`）— `pagination` で行をページに分け、下部バーにページ送り（1 ページの行の数の選択・高さに合わせる `autoPageSize`・`setPage` / `getPageInfo`）を出します。行の位置は全ページの通し番号のままです。`loading` は行が無い間は骨組みの行、行がある間は薄い面と動く線を出します（終わるまで編集を止めます）。
- 折り返し・可変行高に対応する auto-height 行（任意）。
- データ投入時に列幅を内容へ自動フィット — `autoSizeColumns="onMount"`（初回にデータが載った一度きり）/ `"onDataChange"`（`rows` が変わるたび。フォーム送信結果の差し替え等）。列メニュー「すべての列の幅を自動調整」と同一エンジンで、列個別の除外は `suppressAutoSize`。
- 省略（…）セルの全文ツールチップ — `showCellOverflowTooltip` でホバー時に全文表示（実際にクリップされているセルのみ）。
- 日本語対応の折り返し — 列ごとの `wordBreak` / `lineBreak`。`wordBreak: 'auto-phrase'` で Chromium（Chrome / Edge）の文節折り返し（BudouX）。クロスブラウザの BudouX レシピは API リファレンス参照。
- `height` / `maxHeight` による高さの外部制御（`height="100%"` でバー込みのグリッド全体が親要素に収まる。数値はスクロール領域の高さ）。
- **クライアントサイド**（`rows`）と**サーバーサイド**（`dataSource`、SSRM）の両行モデル — サーバーサイドはクエリ送出（フィルター / ソート / グローバルフィルター）、ソフトリフレッシュ（`refreshServerSide()`）、取得失敗の再試行 UI に加え、`dataSource.updateRows` によるセル編集の書き戻し（楽観更新 + 失敗時の自動ロールバック）まで対応。
- CSS カスタムプロパティ（`--ssg-*`。特異度 0 で定義され、利用側の上書きが常に勝ちます）によるテーマ設定。基底スタイルは未レイヤーの単一クラス特異度で、Tailwind Preflight などの CSS リセットに壊されません。カスケードレイヤー版（`style.layer.css`）も同梱。`className` / `style` / `classNames` スロットは可視パーツを網羅（25 スロット）し、各スロットは class 文字列でも `{ className, style }`（StyleX の `stylex.props()` の戻り値と同形）でも受け付けます。
- スタイル付きツールチップを標準装備 — 操作ヒントや切り詰めテキストの全文表示は、ブラウザ標準の `title` ではなくダークチップのカスタムツールチップで表示。利用側の要素(カスタムセルやヘッダー)にも `data-ssg-tooltip="文言"` を付けるだけで同じ見た目になります。配色は `--ssg-tooltip-*` トークンで調整可。
- モーション — `motion="auto" | "on" | "off"`(既定 `auto` = OS の「視差効果を減らす」を尊重)で、すべての動きを 3 つの継続時間トークン(`--ssg-motion-fast` / `-base` / `-slow`)で一括制御。アクティブセル枠が新しい位置へ滑る、ポップオーバー / メニューの出現、ソート / フィルター / グループ開閉での行の移動(`animateRows`)、新しい行や SSRM ブロックのフェードイン + スケルトンのシマー、`Ctrl/Cmd+C` 後の Excel と同じ動く点線(`showCopyRange`)、SSRM 書き戻しのセル単位の保存状態(`showSaveStatus`: 保存中の斜線 → ✓ / ✕ と失敗チップ)。opt-in: `hoverHighlight="cross"`(行 × 列のクロスヘア)、`highlightChanges`(変わったセルのフラッシュ + 数値のカウントアップ)、`rowDragMotion="live"` / `columnDragMotion="live"`(ドラッグ中に周りの行 / 列が退避)。
- セル内検索(`find`)— グリッドにフォーカスがあるときの `Ctrl/Cmd+F` で右上に検索バーが浮き、仮想化された全行のヒット(表示文字列への部分一致。既定は大文字小文字を区別しない)を強調して `Enter` / `Shift+Enter` で順送り(アクティブセルとスクロールが追従)。行は消さないので絞り込み(フィルター)とは別物です。走査は時間分割で 10 万行でも入力が止まらず、`openFind()` / `findNext()` / `onFindChange` でツールバーからも使えます。`find={{ replace: true }}` で置換の段(`Ctrl+H`)が付き、1 件ずつ・すべて置換(`onRowsChange` 1 回・元に戻す 1 回)・選んだ範囲だけの置換ができます(読み取り専用・数値・日付・表示を変えた文字のセルは飛ばして数える)。
- 差分の表示(`trackChanges={{ baseline }}`)— 前の版の行(先月の表・サーバーの値・取り込む前のデータ)を渡すと、今の `rows` と行のキーで比べ、変更のセルを黄、追加の行を緑、`showRemoved` なら削除の行を元の場所に赤の取り消し線で出します(削除の行は表示だけ。アクティブセル・件数・コピー・エクスポートは飛ばす)。下部バーに「追加 1 行・削除 2 行・変更 3 セル(2 行)」と変更を順に回る ▲ ▼(`goToNextChange()` / `goToPrevChange()`)。`changedOnly` で変更のある行だけ、`showOriginal` で前の値も並べます。大きな表は時間分割で比べます。
- 範囲の飾り(`rangeDecorations`)— 行のキー × 列のキーで決めた範囲に色の枠と名札を描きます(確認中の範囲・ほかの人が編集中の場所・AI が直した所)。並べ替え・絞り込みに付いていき、固定列のペインや離れた行では枠を分け、範囲が変わると滑って動きます。ポインタを受けず、選択・編集・コピー・エクスポートには関わりません。名札はアクティブセルの読み上げの説明に足します。
- 書式つきのコピー(`copyFormat="rich"`)— `Ctrl/Cmd+C` で罫線・寄せ・チップとカラースケールの色の付いた表(HTML)も書き、Excel・Google スプレッドシート・Word・メールに貼っても見た目が残ります(このグリッドへの貼り付けは今までどおり TSV)。`copyHeaders` で列の名前の行(列のグループの段も)を先頭に入れます。
- 条件付き書式(`column.conditionalFormat`)— Excel の「条件付き書式」に当たる既定セルのヘルパー。`dataBar`(背景の帯。min / max はビュー行から自動集計、負の値は 0 の軸から)/ `colorScale`(`'sequential'` / `'diverging'` のセル背景。CSS の `color-mix()` で補間するのでトークンや任意色をそのまま混ぜられます)/ `chips`(値 → `'good' | 'warning' | 'critical' | 'info' | 'neutral'` のアイコン + ラベルのピル)。表示だけで、エクスポート / コピー / ソート / フィルターは不変です。
- ダークテーマを標準装備 — `theme="light" | "dark" | "auto" | "class"` で、グリッド本体・全ポップオーバー / パネル / メニュー・ドラッグゴースト・ツールチップをトークンプリセット 1 つで一括切替。`"auto"` は `prefers-color-scheme` に追従、`"class"` は祖先の `class="dark"` / `data-theme="dark"` を CSS で見る(Tailwind / next-themes / shadcn/ui / HeroUI。サーバーの描画からダーク)。Mantine では解決済みのカラースキームを渡す。
- トップ / ボトムバーとその構成要素（バー全体〔`showTopBar` / `showBottomBar`〕、既定トップバーの summary chips・グローバルフィルター入力、各バーの Rows/Columns 件数）を props で表示制御。
- フィルター管理パネル — 適用中の列フィルターを 1 箇所で確認・操作（該当列へジャンプして編集 / 個別・全クリア / 追加）。列メニュー、既定トップバーの Filters chip クリック、ハンドルの `openFilterManager()` から開けます。トップバー直下に常時表示するフィルターチップバー（`showFilterChipBar`）もオプションで利用可。
- CSV エクスポート（`downloadCsv` / `exportCsv`）を内蔵。Excel / XLSX / ODS はライブラリ非依存の `getExportData()` で、整形済みデータ（フィルター/ソート/可視列順を反映）を [hucre](https://github.com/productdevbook/hucre) / ExcelJS / SheetJS など任意の writer へ流す方式。xlsx ライブラリは同梱せず、マルチシートは利用側で合成。詳細は [`API_REFERENCE.md`](./packages/react/API_REFERENCE.md)。
- エクスポート scope: `'view'`（既定＝フィルター/ソート後の全ビュー行。スクロール位置に非依存）/ `'raw'`（フィルター/ソート無視の全ソース行）/ `'rendered'`（描画中の行のみ＝スクロール位置に依存）/ `'selection'`（選択範囲）。旧 `'all'` / `'visible'` は 1.0.0 で消しました(`'view'` / `'rendered'` を使ってください)。
- タッチ操作の基本対応 — タッチ端末ではタップでセル選択、ダブルタップで編集開始（`dblclick` を発火しないブラウザでも動作）、スワイプは範囲選択にならずスクロール。列メニュー（`⋮`）はホバー不可の端末で常時表示。
- 英語の UI — グリッドが出す文言(バー・メニュー・フィルター・ツールパネル・検索・読み上げの名前・検証のメッセージ)はすべて `localeText` から。既定は日本語で、`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn` を渡すと英語、1 つずつの置き換えもできます。
- TypeScript ファースト、完全 controlled な API。

### インストール

```sh
npm install @ishibashi0112/spreadsheet-grid
# pnpm add @ishibashi0112/spreadsheet-grid
# yarn add @ishibashi0112/spreadsheet-grid
```

peer 依存として **react** / **react-dom** `^18.3.0 || ^19.0.0` が必要です（未導入なら利用側で入れてください）。`@tanstack/virtual-core`（TanStack Virtual のフレームワーク非依存コア）と `@ishibashi0112/spreadsheet-grid-core`（本グリッドのフレームワーク非依存コア。v0.39.0 で分離）は通常依存として自動的に入ります。アプリ側で直接 import する必要はありません。本パッケージが React 向けアダプタです。

**Solid で使うとき**は、Solid 2.0 向けの [`@ishibashi0112/spreadsheet-grid-solid`](./packages/solid) を使います。props・列の定義・ハンドル・CSS・見た目は同じです([Solid のインストール](https://spreadsheet-grid.vercel.app/docs/solid/installation))。

対応ブラウザは **Chrome / Edge 111 以降、Firefox 121 以降、Safari 16.4 以降** です。下限は CSS(`color-mix()` / `:has()`)で決まります。これより古いブラウザでも読み込めますが、一部の色(条件付き書式のチップ、保存やエラーの印)とキーボード操作のフォーカスの表示が出ないことがあります。

### スタイル

CSS は別ファイルとして同梱されます。アプリのエントリ等で 1 度だけ import してください:

```ts
import '@ishibashi0112/spreadsheet-grid/style.css'
```

基底スタイルは `.ssg-*` クラスにスコープした未レイヤーの素の CSS で、デザイントークンはすべて特異度 0（`:where(.ssg-root)`）で定義されています。トークンの上書きは読み込み順に依らず必ず勝ちます。

#### Tailwind CSS / HeroUI / Mantine との共存

- **Tailwind CSS v3（HeroUI の v3 世代）** — そのままで動作します。preflight（要素 / `*` セレクタのリセット）は本グリッドのクラスセレクタに特異度で負けるため、グリッドを壊せません。
- **Tailwind CSS v4（HeroUI の v4 世代）** — そのままで動作します。さらに Tailwind ユーティリティで `!` 修飾子なしにグリッド既定を上書きしたい場合は、グリッド CSS を `utilities` より下のレイヤーへ入れてください:

  ```css
  @import 'tailwindcss';
  @import '@ishibashi0112/spreadsheet-grid/style.css' layer(components);
  ```

  もしくは全体を `@layer ssg-base` に包んだ `style.layer.css` を使い、レイヤー順を自分で宣言します:

  ```css
  @layer theme, base, ssg-base, components, utilities;
  @import 'tailwindcss';
  @import '@ishibashi0112/spreadsheet-grid/style.layer.css';
  ```

  宣言は `style.layer.css` より先に読まれる必要があります。上のように宣言した CSS の中で `@import` するか、JS で読み込むときは宣言した CSS の後に `import` してください(先に読み込むと `ssg-base` が一番弱いレイヤーになります)。

- **Mantine** — そのままで動作します（クラス名・リセットの衝突なし。グリッドの popover は `z-index: 1000` で Mantine の既定モーダルより前面）。
- **StyleX** — そのままで動作します（reset を持たず、生成クラスは接頭辞 `x` で衝突しません）。`classNames.*` / `cellClassName` / `getRowClassName` / `detailRow.className` へ `stylex.props(...)` の戻り値をそのまま渡せます（全スロットが `string | { className, style }` を受けるため、`style` 側で届く StyleX の動的スタイルも欠落しません）。StyleX の atomic クラスと基底クラスは同特異度のため、グリッド CSS を先に・StyleX の出力を後に読み込むか、`style.layer.css` を使ってください（StyleX 側で `useLayers` を使う場合は必須）。トークンは `root` スロットに `stylex.create({ grid: { '--ssg-accent': vars.accent } })` を渡して橋渡しできます。
- **Astryx**（Meta のデザインシステム。StyleX 製）— そのままで動作します（グリッドの CSS はレイヤーに入れていないため、Astryx の `@layer reset` / `@layer astryx-base` に崩されず、セルの中に置いた Astryx の部品も外と同じ見た目になります）。

**デザインシステムの配色に揃える:** `style.css` の後に、使っているデザインシステムのテーマを読み込みます — `themes/astryx.css`（Astryx の `<Theme>` があるページ）/ `themes/mantine.css`（`MantineProvider` があるページ）/ `themes/heroui.css`（HeroUI v3）/ `themes/shadcn.css`（Tailwind CSS v4 の shadcn/ui）。テーマはデザインシステムの配色の変数をグリッドのトークン（`--ssg-*`）へつなぐだけの CSS で（JS は増えません）、そのテーマとライト / ダークに付いてきます。ライト / ダークはグリッドの `theme` prop にも渡してください。Tailwind CSS だけのときは配色の変数が無いので、`--ssg-*` を直接書きます（テーマビルダーで生成できます）。[ガイドとデモ](https://spreadsheet-grid.vercel.app/docs/guides/design-systems)。

```ts
import '@ishibashi0112/spreadsheet-grid/style.css'
import '@ishibashi0112/spreadsheet-grid/themes/mantine.css' // astryx / heroui / shadcn も同じ形
```

素の CSS でグリッド既定を確実に上書きするには、基底クラスと連結して特異度で勝たせてください（読み込み順に依存しません）:

```css
.ssg-body-cell.my-warn-cell {
  background-color: #fff7ed;
}
```

### クイックスタート

```tsx
import { useState } from 'react'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string; qty: number }

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 200, editable: true, filterType: 'text' },
  { key: 'qty',  title: '数量', width: 120, editable: true, filterType: 'number' },
]

export function Example() {
  const [rows, setRows] = useState<Row[]>([
    { id: 1, name: 'りんご', qty: 3 },
    { id: 2, name: 'バナナ', qty: 5 },
  ])

  return (
    <SpreadsheetGrid
      rows={rows}
      columns={columns}
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.id}
    />
  )
}
```

`rows` と `onRowsChange` でグリッドは controlled になります。列には最低限 `key` と `width` が必要です。

#### ブラウザで試す

次のサンプルは StackBlitz で開くので、インストールなしで動かして書き換えられます(ソースは [`examples/`](./examples))。

- [編集できる在庫表](https://stackblitz.com/fork/github/ishibashi0112/spreadsheet-grid/tree/main/examples/basic?file=src/App.tsx&terminal=dev) — 10,000 行。エディタ / バリデーション / フィルター / 条件付き書式 / 合計行 / フィルハンドル / セル内検索 / CSV
- [サーバーサイド行モデル](https://stackblitz.com/fork/github/ishibashi0112/spreadsheet-grid/tree/main/examples/server-side?file=src/App.tsx&terminal=dev) — 100,000 件をスクロールに合わせて取得。ソート・フィルターは(擬似的な)サーバー側で処理し、編集は保存(失敗すると元に戻る)
- [Astryx の中のグリッド](https://stackblitz.com/fork/github/ishibashi0112/spreadsheet-grid/tree/main/examples/astryx?file=src/App.tsx&terminal=dev) — `themes/astryx.css` で配色を揃え、セルに Astryx の部品を描く
- [Solid 版](https://stackblitz.com/fork/github/ishibashi0112/spreadsheet-grid/tree/main/examples/solid?file=src/App.tsx&terminal=dev) — 同じ在庫表を Solid 版で書いたもの(Solid 2・Vite 8)

#### 英語の UI

グリッドが自分で出す文言の既定は日本語です。英語にするときは `localeTextEn` を渡します(別の入口なので、日本語だけのアプリの JS には入りません):

```tsx
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en'

<SpreadsheetGrid localeText={localeTextEn} /* … */ />
// 一部だけ変える
<SpreadsheetGrid localeText={{ ...localeTextEn, rowCount: 'Showing {shown} of {total}' }} /* … */ />
```

値は `{name}` の所が置き換わる文字列か関数(数で言い方が変わるとき)です。日付の書き方は `yyyy/mm/dd` のままです。`/ai` のバーは同じ入口の `gridAskLocaleTextEn` を使います。キーの一覧は [API リファレンス](./packages/react/API_REFERENCE.md)の「文言(`localeText`)と英語」。

### セルエディタとバリデーション

列ごとに `column.editor` でエディタ種別を選び、`column.validate` で値を検証できます:

```tsx
const columns: GridColumn<Row>[] = [
  {
    key: 'name', title: '品名', width: 200,
    // 'reject' は不正な書き込み自体を拒否: エディタはエラーバブル表示で編集継続、
    // 貼り付け / Delete は該当セルのみスキップされます。
    validate: ({ value }) => (String(value ?? '').length > 0 ? true : '品名は必須です'),
    validationMode: 'reject',
  },
  {
    key: 'qty', title: '数量', width: 120, align: 'right',
    editor: { type: 'number', min: 0, step: 1 },
    // 既定の 'mark' モード: 不正値も一旦入り、セルに invalid 表示
    // (背景 + 右上マーカー + ホバーでメッセージ)が付きます。
    validate: ({ value }) =>
      typeof value === 'number' && value >= 0 ? true : '0 以上の数値を入力してください',
  },
  {
    key: 'status', title: '状態', width: 140,
    editor: { type: 'select', options: [
      { value: '有効', label: '有効' },
      { value: '保留', label: '保留' },
    ] },
  },
  { key: 'shippedAt', title: '出荷日', width: 140, editor: { type: 'date' } },
  // クリック / Space の直接トグル(編集セッションなし)。値は既定 true / false、
  // checkedValue / uncheckedValue でマッピング可(例: '1' / '0')。
  { key: 'done', title: '完了', width: 90, align: 'center', editor: { type: 'checkbox' } },
  // 自作エディタ: 任意の UI を描画し、ctx.commit(value) / ctx.cancel() を呼びます。
  // 非 string の commit はパースをバイパスしてドメイン値をそのまま書き込みます。
  { key: 'amount', title: '金額', width: 140,
    editor: { type: 'custom', render: (ctx) => <MyAmountEditor ctx={ctx} /> } },
]
```

保存前に invalid セルを一括取得できます(クライアントサイド行モデル):

```ts
const invalid = gridRef.current?.getInvalidCells()
// -> [{ rowKey, sourceRowIndex, columnKey, message }, ...]
```

マークは既定でリアルタイム表示です。「送信時にまとめて検証」の定番フローは、ルールを列に定義したまま `showValidationMarks={showErrors}`(既定 `true`)を state で切り替えて実現します。`getInvalidCells()` と `'reject'` は表示状態の影響を受けません。完結したコード例は [`API_REFERENCE.md`](./packages/react/API_REFERENCE.md) のレシピを参照してください。

### サイズ（高さ）

既定ではスクロール領域の高さは `480px`（`max-height`）で頭打ちになり、中身がそれより高いとスクロールします。`height` / `maxHeight` で高さを明示制御できます。**`height` が何の高さになるかは値の種類で決まります:**

| `height` の値 | 何の高さか | 結果 |
| --- | --- | --- |
| `%` を含む文字列（`'100%'` / `'50%'` / `'calc(100% - 40px)'`） | トップバー・フィルターチップバー・スクロール領域・ボトムバーを含む**グリッド全体** | グリッドが親に収まる。バーは自身の高さを保ち、残りがスクロール領域になる |
| `number`（px）、`%` を含まない文字列（`'400px'` / `'50vh'` / `'calc(100vh - 120px)'`） | **スクロール領域だけ** | グリッド全体はバーの分だけ高くなる（`height={400}` → 既定のバーで約 473px） |
| 未指定 | — | スクロール領域は内容の高さで、上限 `maxHeight`（既定 `480px`）でクリップ |

`maxHeight` は `height` の種類に関わらず常に**スクロール領域**の上限です（バーは含まない）。数値の `height` と併用するとスクロール領域 = `min(height, maxHeight)`、`%` の `height` と併用すると `min(maxHeight, 親の高さ − バー)` です。

確定高さの親いっぱいに収める:

```tsx
<div style={{ height: 600 }}>
  <SpreadsheetGrid rows={rows} columns={columns} height="100%" />
</div>
```

flex column の残り（ページヘッダーの下など）を埋める:

```tsx
<div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
  <header>…</header>
  <div style={{ flex: 1, minHeight: 0 }}>
    <SpreadsheetGrid rows={rows} columns={columns} height="100%" />
  </div>
</div>
```

`%` 指定のルール:

- **親要素が確定高さを持つ**必要があります（固定の `height`、`100vh`、`min-height: 0` 付きで大きさの決まった flex 子など）。親の高さが `auto` だと `%` は `auto` に解決され、グリッドが全行分の高さまで伸びて行の仮想化が効きません（全行が描画される）。これは CSS の一般則のため本ライブラリ側では解決できません。確認方法: 収まりきらない行数のとき `.ssg-scroll-container` が `scrollHeight > clientHeight` になっていること。
- グリッドの高さは `height` prop で指定してください。ルートへの `style={{ height }}` やクラスだけではスクロール領域の高さは決まりません（既定の `480px` 上限が残り、バーが切れることがあります）。
- `%` 指定のときルートに `ssg-root--fill-height` クラス（flex column）が付きます。数値指定・未指定のレイアウトは従来どおりです。

#### 可変行高（auto-height）

行高を可変にするには**2つのスイッチが両方必要**です。グリッド props の `autoHeight`（大本のスイッチ・既定 `false`）と、**少なくとも1列に `column.autoHeight: true`**（その列が折り返して行高を駆動）。セルが可変になるのは「グリッド `autoHeight` && 列 `autoHeight`」が両方 true のときだけです。有効なのは **50,000 行以内**で、超えると uniform 行高（`rowHeight`）へフォールバックします。`estimateRowHeight` は画面外（未測定）行の推定値で、上限ではありません。詳細は [`API_REFERENCE.md`](./packages/react/API_REFERENCE.md)。

```tsx
<SpreadsheetGrid
  rows={rows}
  columns={[{ key: 'note', title: '備考', width: 320, autoHeight: true }]}
  autoHeight   // 大本のスイッチ（これが無いと列側 autoHeight は無視される）
/>
```

#### 列幅の自動調整（autoSizeColumns）

`autoSizeColumns` を渡すと、データ投入時に列幅を内容へ自動フィットします（利用側でトークンや effect は不要）:

```tsx
// フォーム送信結果などで rows を丸ごと差し替えるたびに合わせ直す。
<SpreadsheetGrid rows={rows} columns={columns} autoSizeColumns="onDataChange" />
```

`'onMount'` は初回にデータが載った一度きり、`'onDataChange'` は `rows`（参照）が変わるたび、`false`（既定）は無効です。計測は列メニュー「すべての列の幅を自動調整」と同一エンジンのため、列個別の除外がそのまま効きます — `suppressAutoSize: true` の列（および `autoHeight: true` の列）は `width` を維持します。発火 signal は `rows` のみで、フィルター / ソート / 列並べ替えでは**再フィットしません**。フィット幅は内部の列幅 state に反映され `onColumnsChange` を呼ばないため、controlled な `columns` とも競合しません。serverSide（`dataSource`）では無効です。詳細は [`API_REFERENCE.md`](./packages/react/API_REFERENCE.md)。

#### 密度（density）

`density` プロップ 1 つで全体のサイズ感を切り替えられます — `'compact' | 'standard' | 'comfortable'`（既定 `'standard'` = 従来と同値）:

```tsx
<SpreadsheetGrid rows={rows} columns={columns} density="compact" />
```

プリセットは `rowHeight` / `headerHeight` の既定値（compact: 28/32・standard: 36/40・comfortable: 44/48。明示 prop が常に優先）と、寸法トークン（セル横 padding・バー padding・アイコンボタン寸法・セル文字の相対拡縮）を root 修飾子経由で一括切替します。個別の微調整はトークン（例: `--ssg-cell-pad-x`）の上書きで可能です。popover / メニューは対象外です。

### バンドルを小さくする(`/lite`、0.54.0 から)

`SpreadsheetGrid` は全機能入りです(初期読み込みの JS が約 266KB gzip)。`@ishibashi0112/spreadsheet-grid/lite` では、渡した機能だけを入れたグリッドを作れます。渡さなかった機能はバンドルに入りません:

```tsx
import { createSpreadsheetGrid, standardFeatures, serverSideFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import '@ishibashi0112/spreadsheet-grid/style.css';

// コンポーネントの中ではなく、モジュールの先頭で 1 回だけ作る
const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, serverSide: serverSideFeature } });
```

| 構成 | 初期 JS(gzip) |
| --- | --- |
| `SpreadsheetGrid`(全部入り) | 約 266KB |
| `/lite` 機能なし | 約 126KB |
| `/lite` + `standardFeatures`(フィルター・列メニュー・ツールパネル・列幅の自動調整・エクスポート) | 約 155KB |

props・`ref` ハンドル・型は `SpreadsheetGrid` と同じです。渡していない機能の prop は何もせず、開発時は足すべき機能を `console.warn` で知らせます。34 の機能とサイズは [API リファレンスの `/lite` の節](packages/react/API_REFERENCE.md#機能を選んで組み込むlite-サブパス)にあります。

### ことばで絞り込み(`/ai`、0.57.0 から)

`@ishibashi0112/spreadsheet-grid/ai` の `GridAskBar` をグリッドの上に置くと、「東京の在庫が 10 個以下を高い順に」のような文から、グリッドのフィルター・並び・グローバル検索・列の表示を AI が入れます。グリッドは AI を呼びません。利用側の `ask` が自分のサーバーへ頼みを送り、サーバーが好きな AI を構造化出力で呼びます(API キーはサーバーだけ)。行のデータは送りません(送るのは列の key / title / フィルターの種類 / 列定義の候補・今の条件・利用者の文)。答えはすべて検査し(無い列・その列のフィルター画面に無い条件・候補に無い値は捨てて知らせる)、すぐ反映してチップで見せ、1 回で元に戻せます。

```tsx
import { GridAskBar, type GridAsk } from '@ishibashi0112/spreadsheet-grid/ai';

const ask: GridAsk = async (request, { signal }) => {
  const res = await fetch('/api/grid-ask', { method: 'POST', body: JSON.stringify(request), signal });
  if (!res.ok) throw new Error(`grid-ask: ${res.status}`);
  return res.json();
};

<GridAskBar grid={gridRef} columns={columns} ask={ask} examples={['東京の在庫が 10 個以下']} />
<SpreadsheetGrid ref={gridRef} columns={columns} rows={rows} />
```

別の入口(約 15.1KB gzip)なので、`SpreadsheetGrid` と `/lite` の大きさは変わりません。Claude・OpenAI・Gemini・Vercel AI SDK(AI Gateway)のサーバー側のコードは[デモ付きのガイド](https://spreadsheet-grid.vercel.app/docs/guides/ai-filter)に、API の全体と AI が変えられるものの一覧は [API リファレンスの `/ai` の節](packages/react/API_REFERENCE.md#ことばで絞り込みai-サブパス)にあります。

### AI エージェントの道具(`/ai`、1.14.0 から)

同じ入口の `useGridAgentTools`(React のフック。コンポーネントの外と Solid 版は `createGridAgentTools`)は、AI エージェントがグリッドを操作する道具(ツール)を作ります。見え方(フィルター・並び・検索・列の表示)を読む / 変える・行へ移るの道具と、許したときだけ、行を読む・選んだセルを読む・セルに書くの道具です。道具は名前・説明・入力の JSON Schema(strict の形なので Claude と OpenAI の `strict: true` が使える)と、ハンドルでグリッドを動かす `execute` の組です。`definitions` を自分のチャット(Vercel AI SDK の `onToolCall`、Claude・OpenAI のツール呼び出し)に渡して画面で `execute(name, input)` を呼ぶか、`registerGridAgentTools` でブラウザのエージェント(WebMCP)へ登録します。書くときは貼り付けと同じ規則(読み取り専用・候補・`validationMode: 'reject'`)で、元に戻す 1 回で戻り、`trackChanges` なら未保存の印が付きます。書く前に人に確かめる `confirm` も付けられます。グリッドは AI を呼びません。Vercel Labs の UI SDK のように自前のエージェントの橋渡しを持つ UI ライブラリ(グリッドはその一覧に出ない)とも一緒に使えます。

```tsx
import { registerGridAgentTools, useGridAgentTools } from '@ishibashi0112/spreadsheet-grid/ai';

const agentTools = useGridAgentTools({ grid: gridRef, columns, name: 'inventory', readRows: true, editCells: true });
useEffect(() => {
  const controller = new AbortController();
  void registerGridAgentTools(agentTools, { signal: controller.signal }); // WebMCP。無いブラウザでは何もしない(false)
  return () => controller.abort();
}, [agentTools]);
```

AI ごとの書き方とデモは[ガイド](https://spreadsheet-grid.vercel.app/docs/guides/ai-agent)に、API は [API リファレンス](packages/react/API_REFERENCE.md#ai-エージェントの道具ai-サブパス)にあります。

### サーバーサイドモード（SSRM）

`rows` の代わりに `dataSource` を渡すとサーバーサイドモードになります。総行数ぶんのスクロール高さを保ったまま、可視窓に近いブロックだけを取得します:

```tsx
<SpreadsheetGrid
  columns={columns}
  dataSource={{
    async getRows({ startIndex, endIndex, query, signal }) {
      // query(フィルター/ソート)をサーバで適用し、[startIndex, endIndex) のみ返す。
      const { rows, totalRowCount } = await fetchPage({ startIndex, endIndex, query, signal })
      return { rows, totalRowCount }
    },
    // 任意: serverSide のセル編集を有効化(楽観更新 + 失敗時ロールバック)。
    async updateRows({ updates }) {
      await patchRows(updates) // updates: [{ rowKey, rowIndex, row, previousRow, changes }]
    },
  }}
/>
```

ソート・列フィルター・グローバルフィルターは有効なまま `query` 経由でサーバへ送られます。セル編集(エディタ確定 / ペースト / Delete クリア / checkbox)は `updateRows` で楽観更新つきの書き戻しになり、保存失敗時はセルが自動で元に戻って保存失敗バーが表示されます(`onServerSideWriteError` でトースト / ログ通知も可)。`updateRows` 未指定の serverSide セルは読み取り専用です。行の追加削除は書き戻し API を持たないため、サーバへ反映後に `refreshServerSide()` を呼ぶ運用にしてください。`getRows` / `updateRows` の契約、フィルターの wire format、`serverSideRefreshToken` の詳細は [API リファレンス](./packages/react/API_REFERENCE.md) を参照してください。

### スタイリング / テーマ

- `.ssg-root` 上で CSS 変数を上書きします（`className` prop でスコープも可能）:

  ```css
  .ssg-root {
    --ssg-accent: #16a34a;
    --ssg-radius: 4px;
  }
  ```

  ポップオーバー / メニュー / ツールパネル / ツールチップ / ドラッグのゴーストは `document.body` 直下に出るので、表からは継承されません。開いたときにグリッドが表の root で決まったトークンの値を写すため、同じ指定(`.ssg-root` / `className` / 祖先のセレクタ)でポップアップの色も揃います。ポップアップの側で決めた値(`classNames.popover` / `classNames.tooltip` の style、`.ssg-menu-panel { … }`)はそのまま残ります。

- ドキュメントサイトの**[テーマビルダー](https://spreadsheet-grid.vercel.app/theme-builder)**で、アクセント / 背景 / 罫線 / 角丸 / 密度 / 文字サイズを実物のグリッドで動かしながら調整し、プリセット(既定 / Mantine 風 / HeroUI 風 / 業務グレー / Excel 風 / ダーク)から始めて生成された CSS 変数をコピーできます。状態は URL に載るので共有できます。
- パーツ別の class は `classNames` prop、列単位は `cellClassName`、行単位は `getRowClassName` で付与できます。`getRowClassName` のクラスと style は行・「#」セル・各セルのすべてに付くため、`opacity` / `filter` のように重なると強くなる指定は、クラスを返して `.ssg-body-row.my-class { opacity: 0.5 }` のように行だけに当ててください(style で `opacity: 0.5` を返すと 0.25 になります)。トークン上書きは常に効きます（特異度 0 で定義）。プロパティ上書きは基底クラスとの連結（例: `.ssg-body-cell.my-class`）で読み込み順に依らず確実になります — 上記「スタイル」参照。

#### ダークテーマ

`theme` を渡すだけで全サーフェス — グリッド本体・全ポップオーバー / パネル / メニュー(`document.body` 直下のポータルですが、自身がテーマクラスを保持します)・列ドラッグゴースト・ツールチップ — が一括で切り替わります:

```tsx
<SpreadsheetGrid theme="dark" columns={columns} rows={rows} />
```

- `"light"`(既定)/ `"dark"` は明示指定。`"auto"` は OS / ブラウザの `prefers-color-scheme` に追従し、設定変更にもライブで反応します。
- `color-scheme` も併せて切り替わるため、ネイティブのスクロールバーや `<select>` もテーマに揃います。
- ダークプリセットが上書きするのは色トークンのみ(`.ssg-theme-dark`)。寸法トークン(radius / padding 等)はテーマ非依存です。

**Tailwind / next-themes / shadcn/ui / HeroUI(`<html class="dark">`)との連動:** `"class"` を使います。祖先の `class="dark"` か `data-theme="dark"` を CSS で見るので、サーバーの描画からダークになり(白い表が一瞬出ない)、切り替えにも JS なしで付いてきます。ポップアップは `document.body` の直下に出るので、クラスは `<html>` か `<body>` に付けてください(next-themes の既定どおり)。

```tsx
<SpreadsheetGrid theme="class" ... />
```

**Mantine(ほかの方法でダークを決めるもの)との連動:** `"auto"` ではなく利用側カラースキームの解決値を渡してください:

```tsx
import { useComputedColorScheme } from '@mantine/core';
const colorScheme = useComputedColorScheme('light'); // 'light' | 'dark'
<SpreadsheetGrid theme={colorScheme} ... />
```

**ダーク時の色調整:** `.ssg-theme-dark` 配下でトークンを上書きします。このクラスはグリッド root と全ポータル root に付与されるため、1 ルールで全サーフェスに効きます:

```css
.ssg-theme-dark {
  --ssg-cell-bg: #0d0d0f;
  --ssg-panel-bg: #1b1c20;
}
```

注意: 素の `.ssg-root { --ssg-* }` 上書きは**両テーマ**に勝ちます(テーマプリセットは特異度 0 で定義)。ライトのみを対象にしたい場合は `.ssg-root:not(.ssg-theme-dark)` でスコープしてください。`theme="class"` のときのダークの色調整は `.dark .ssg-theme-class { … }` に書きます(root と全ポップアップに付くクラスです)。

### API リファレンス

prop と型の完全なリファレンスは [`packages/react/API_REFERENCE.md`](./packages/react/API_REFERENCE.md) にあります。ライブデモ付きのガイドは[ドキュメントサイト](https://spreadsheet-grid.vercel.app)に、各版の変更は [`CHANGELOG.md`](./CHANGELOG.md) にあります。

#### AI アシスタントで使うとき

AI コーディングツールは新しいこのライブラリをまだほとんど知らず、ほかのグリッドの書き方で推測しがちです。資料を渡してください。`SKILL.md` を読むツール向けに [Agent Skill](https://agentskills.io)([`packages/react/skills/spreadsheet-grid`](./packages/react/skills/spreadsheet-grid/SKILL.md)。0.57.0 から)を npm パッケージに同梱しています(`npx skills add https://github.com/ishibashi0112/spreadsheet-grid/tree/main/packages/react/skills/spreadsheet-grid` でも入ります)。`API_REFERENCE.md` も npm に同梱、ドキュメントサイトには [llms.txt](https://spreadsheet-grid.vercel.app/llms.txt) があります。詳しくは [AI アシスタントで使う](https://spreadsheet-grid.vercel.app/docs/ai-assistants)。

### バージョンの方針

版は [Semantic Versioning](https://semver.org/lang/ja/) に沿って上げます。React 版・Solid 版・core はいつも同じ版で出します(Solid 版は 1.4.0 から。その前の 0.1.x は別の版でした)。

- **1.0 から**、壊す変更は major(**X**.0.0)でだけ出します。消すものは、その前の minor で非推奨にします(型に `@deprecated`、開発ビルドだけ console の警告を 1 回、[CHANGELOG](./CHANGELOG.md) の「非推奨」の節)。minor(X.**Y**.0)は機能の追加と非推奨、patch(X.Y.**Z**)は不具合の修正だけです。major を上げるときは、CHANGELOG のその版の「削除」「挙動の変化」「core の破壊的変更」を確かめてください。
- **1.0 より前**(0.65.0 まで)は、壊す変更も minor で出していました。CHANGELOG の「挙動の変化」か「core の破壊的変更」にあります。
- **TypeScript:** 5.8 以上で、`moduleResolution` は `bundler` か `nodenext`(ESM と CommonJS)。この下限を上げるのは壊す変更です。このパッケージの上に作ったライブラリは、推論した型(列定義・機能の組み合わせ)をそのまま export して `declaration: true` で d.ts を出せます(d.ts には公開の入口の名前だけが書かれます)。そのときは React 版と core を同じ版で `peerDependencies` に入れてください。
- **公開範囲:** React 版の入口(`.` / `/lite` / `/ai` / `/locales/en` / `/testing`)から import できるもの、CSS ファイル、`API_REFERENCE.md` に書いた props・列定義・命令的 API・型、CSS トークン(`--ssg-*`)と同書の「スタイリング用の状態クラス(公開契約)」に載せたクラスと属性、core の入口(`@ishibashi0112/spreadsheet-grid-core` と `/testing`)。
- **内部:** core の部品(`@ishibashi0112/spreadsheet-grid-core/internal/<dir>/<module>`。React 版が使い、同じ版の core に固定で依存します。`internal/` の無い旧サブパスは 0.60.0 で非推奨にし、0.61.0 で消しました)、表に無い `ssg-*` クラス、DOM の形、インライン style。

詳しくは[バージョンと互換性](https://spreadsheet-grid.vercel.app/docs/versioning)。

### ライセンス

[MIT](./LICENSE) © 2026 Yuki Sakakibara