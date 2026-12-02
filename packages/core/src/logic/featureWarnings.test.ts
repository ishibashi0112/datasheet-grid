// 追加(差し込み式 段階 2): 機能セットに無い機能の prop の開発時警告(1 つの prop につき 1 回 / 本番は出さない)。
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  resetUnregisteredFeatureWarnings,
  warnUnregisteredFeatureMethod,
  warnUnregisteredFeatureProps,
  warnUnregisteredFeatureState,
} from './featureWarnings';

afterEach(() => {
  resetUnregisteredFeatureWarnings();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('warnUnregisteredFeatureProps', () => {
  it('prop ごとに 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnUnregisteredFeatureProps(['find']);
    warnUnregisteredFeatureProps(['find', 'fillHandle']);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0]?.[0]).toContain('`find`');
    expect(warn.mock.calls[1]?.[0]).toContain('`fillHandle`');
  });

  it('本番(NODE_ENV = production)では警告しない', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnUnregisteredFeatureProps(['find']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('機能の名前を渡せば、足すべき機能(キー: キー + Feature)を名指しする', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnUnregisteredFeatureProps(['fillHandle'], 'fillHandle');
    warnUnregisteredFeatureMethod('exportCsv', 'export');
    expect(warn.mock.calls[0]?.[0]).toContain('`fillHandle: fillHandleFeature`');
    expect(warn.mock.calls[1]?.[0]).toContain('`exportCsv()`');
    expect(warn.mock.calls[1]?.[0]).toContain('`export: exportFeature`');
  });

  // 追加(1.11.0 の実アプリの点検 ED2-06)
  it('列のエディタの指定は「何もしません」ではなく、どのエディタで開くかを書く', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnUnregisteredFeatureProps(['columns[].editor.multiple'], 'multiSelect');
    const message = String(warn.mock.calls[0]?.[0]);
    expect(message).toContain('列の指定 `columns[].editor.multiple` が使われていますが');
    expect(message).toContain('文字の入力欄で開き');
    expect(message).toContain('`multiSelect: multiSelectFeature`');
    expect(message).toContain('The column option `columns[].editor.multiple` is used');
    expect(message).not.toContain('何もしません');
    expect(message).not.toContain('does nothing');
  });
});

describe('warnUnregisteredFeatureState', () => {
  it('状態ごとに 1 回だけ警告し、本番では警告しない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnUnregisteredFeatureState('フィルターの状態', 'The filter state');
    warnUnregisteredFeatureState('フィルターの状態', 'The filter state');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('フィルターの状態が設定されましたが');
    // 変更(英語対応): 2 行目は英語。
    expect(warn.mock.calls[0]?.[0]).toContain('\n[spreadsheet-grid] The filter state was set but has no effect');
    resetUnregisteredFeatureWarnings();
    vi.stubEnv('NODE_ENV', 'production');
    warnUnregisteredFeatureState('フィルターの状態', 'The filter state');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});