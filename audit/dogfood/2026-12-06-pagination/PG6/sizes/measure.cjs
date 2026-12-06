// 使い方: node measure.cjs <アプリのディレクトリ>
const path = require('path');
const dir = path.resolve(process.argv[2]);
const esbuild = require(path.join(dir, 'node_modules/esbuild'));
const zlib = require('zlib');
const fs = require('fs');
const entries = {
  full: "import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid'; console.log(SpreadsheetGrid);",
  lite: "import { createSpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid/lite'; console.log(createSpreadsheetGrid({features:{}}));",
  standard: "import { createSpreadsheetGrid, standardFeatures } from '@ishibashi0112/spreadsheet-grid/lite'; console.log(createSpreadsheetGrid({features: standardFeatures}));",
};
(async () => {
  fs.mkdirSync(path.join(dir, '.size'), { recursive: true });
  for (const [name, src] of Object.entries(entries)) {
    const ep = path.join(dir, '.size', name + '.js');
    fs.writeFileSync(ep, src);
    const r = await esbuild.build({ entryPoints: [ep], bundle: true, minify: true, write: false, format: 'esm', external: ['react', 'react-dom', 'react/jsx-runtime'], splitting: true, outdir: path.join(dir, '.size/out') });
    const byName = Object.fromEntries(r.outputFiles.map((f) => [path.basename(f.path), f]));
    let total = 0;
    const seen = new Set();
    const walk = (f) => {
      if (!f || seen.has(f.path)) return;
      seen.add(f.path);
      total += zlib.gzipSync(f.contents).length;
      for (const m of f.text.matchAll(/(?:from|import)\s*"\.\/([^"]+)"/g)) walk(byName[m[1]]);
    };
    walk(byName[name + '.js']);
    console.log(path.basename(dir), name, (total / 1024).toFixed(2) + 'KB');
  }
})();
