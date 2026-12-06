'use client';
// 結合の部品を入れたグリッド(モジュールの一番上で 1 回だけ作る)
import { createSpreadsheetGrid, standardFeatures, cellSpanFeature } from '@ishibashi0112/spreadsheet-grid/lite';

export const ScheduleGrid = createSpreadsheetGrid({ features: { ...standardFeatures, cellSpan: cellSpanFeature } });
