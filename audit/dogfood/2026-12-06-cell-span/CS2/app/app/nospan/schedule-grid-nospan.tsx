'use client';
// 結合の部品を入れずに作ったグリッド(開発時の警告と代わりの動きを見る)
import { createSpreadsheetGrid, standardFeatures } from '@ishibashi0112/spreadsheet-grid/lite';

export const ScheduleGridNoSpan = createSpreadsheetGrid({ features: standardFeatures });
