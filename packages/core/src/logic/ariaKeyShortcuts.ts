// 追加(1.18.0 の見直し): 右クリックメニューの項目のキーの表示(shortcut)を aria-keyshortcuts の書き方へ直します(React 非依存)。
//   キーの表示は読み上げの名前に入れず(aria-hidden。getByRole('menuitem', { name: 'コピー' }) で取れる)、支援技術には
//   aria-keyshortcuts で渡します。'Ctrl+C' → 'Control+C'、'⌘C' → 'Meta+C'、'⇧F2' → 'Shift+F2'、'Delete' → 'Delete'。
//   読めない文(日本語の案内など)は undefined(属性を付けない)。
const MODIFIERS: Readonly<Record<string, string>> = {
  ctrl: 'Control',
  control: 'Control',
  cmd: 'Meta',
  command: 'Meta',
  meta: 'Meta',
  shift: 'Shift',
  alt: 'Alt',
  option: 'Alt',
};

const SYMBOLS: Readonly<Record<string, string>> = { '⌘': 'Meta', '⇧': 'Shift', '⌥': 'Alt', '⌃': 'Control' };

const NAMED_KEYS: Readonly<Record<string, string>> = {
  delete: 'Delete',
  del: 'Delete',
  backspace: 'Backspace',
  enter: 'Enter',
  return: 'Enter',
  escape: 'Escape',
  esc: 'Escape',
  tab: 'Tab',
  space: 'Space',
  insert: 'Insert',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
};

const readKey = (token: string): string | undefined => {
  if (/^[\x21-\x7e]$/.test(token)) {
    return token.toUpperCase();
  }
  if (/^f([1-9]|1[0-9]|2[0-4])$/i.test(token)) {
    return token.toUpperCase();
  }
  return NAMED_KEYS[token.toLowerCase()];
};

export const toAriaKeyShortcuts = (text: string): string | undefined => {
  let rest = text.trim();
  const parts: string[] = [];
  while (rest !== '' && SYMBOLS[rest.charAt(0)] !== undefined) {
    parts.push(SYMBOLS[rest.charAt(0)] as string);
    rest = rest.slice(1);
  }
  const tokens = rest.split('+').map((token) => token.trim());
  const last = tokens.pop();
  for (const token of tokens) {
    const modifier = MODIFIERS[token.toLowerCase()];
    if (modifier === undefined) {
      return undefined;
    }
    parts.push(modifier);
  }
  const key = last === undefined ? undefined : readKey(last);
  if (key === undefined) {
    return undefined;
  }
  return [...new Set(parts), key].join('+');
};