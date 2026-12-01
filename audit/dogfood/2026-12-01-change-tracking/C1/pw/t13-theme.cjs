const L = require('./lib.cjs');
(async () => {
  for (const scheme of ['light', 'dark']) {
    const { browser, page } = await L.open({ query: '?scheme=' + scheme, colorScheme: scheme });
    const r = await page.evaluate(() => {
      const root = document.querySelector('.ssg-root');
      const cs = getComputedStyle(root);
      const out = {};
      for (const n of ['surface', 'surface-muted', 'popover', 'text', 'text-muted', 'text-faint', 'border', 'border-strong', 'accent', 'accent-contrast', 'danger', 'danger-contrast', 'success', 'success-contrast', 'warning', 'radius']) out[n] = cs.getPropertyValue('--ssg-ds-' + n).trim();
      const mantineVars = ['--mantine-color-body', '--mantine-color-default-border', '--mantine-primary-color-filled', '--mantine-color-dimmed', '--mantine-color-text', '--mantine-radius-default', '--mantine-color-default'];
      const html = getComputedStyle(document.documentElement);
      const mv = Object.fromEntries(mantineVars.map((v) => [v, html.getPropertyValue(v).trim()]));
      const cell = getComputedStyle(document.querySelector('.ssg-body-cell')).backgroundColor;
      return { out, mv, cell, unsaved: cs.getPropertyValue('--ssg-unsaved-indicator').trim(), note: cs.getPropertyValue('--ssg-note-indicator').trim() };
    });
    console.log(scheme, JSON.stringify(r, null, 1));
    await browser.close();
  }
})();
