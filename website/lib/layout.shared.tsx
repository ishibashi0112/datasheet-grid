import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { appName, gitConfig } from './shared';
import { pick, withLang, type Lang } from './i18n';

export function baseOptions(lang: Lang): BaseLayoutProps {
  return {
    nav: {
      // JSX supported
      title: appName,
      url: withLang(lang, '/'),
    },
    links: [
      { text: pick(lang, 'ドキュメント', 'Docs'), url: withLang(lang, '/docs') },
      { text: pick(lang, 'API リファレンス', 'API reference'), url: withLang(lang, '/docs/api/props') },
      { text: pick(lang, 'プレイグラウンド', 'Playground'), url: withLang(lang, '/playground') },
      { text: pick(lang, 'テーマビルダー', 'Theme builder'), url: withLang(lang, '/theme-builder') },
    ],
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  };
}
