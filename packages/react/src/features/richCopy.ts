// 追加(1.12.0 / 書式つきのコピー): copyFormat="rich" の機能です。コピーと切り取りで、TSV と一緒に罫線・寄せ・色の付いた表
//   (text/html)をクリップボードへ書きます。部品は core logic/clipboardHtml(表を組む・色を読む・両方の形で書く)で、本体の
//   クリップボードのコントローラ(core controllers/clipboardController)が copyFormat="rich" のときだけ受け取ります。
//   copyHeaders の TSV の見出しは本体にあります(この機能が無くても効く)。
import {
  buildClipboardHtml,
  createClipboardColorResolver,
  writeRichToClipboard,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/clipboardHtml';
import type { GridFeature, GridFeatureParts } from './types';

export const richCopyFeature = {
  buildClipboardHtml,
  createClipboardColorResolver,
  writeRichToClipboard,
} satisfies GridFeatureParts<'richCopy'> as unknown as GridFeature<'richCopy'>;