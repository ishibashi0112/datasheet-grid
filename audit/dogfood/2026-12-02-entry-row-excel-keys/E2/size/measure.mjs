import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
const NM = process.env.NM || '../expense/node_modules';
const variants = {
  'full': `import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid'; export default SpreadsheetGrid;`,
  'lite-none': `import { createSpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid/lite'; export default createSpreadsheetGrid({ features: {} });`,
  'lite+newRow': `import { createSpreadsheetGrid, newRowFeature } from '@ishibashi0112/spreadsheet-grid/lite'; export default createSpreadsheetGrid({ features: { newRow: newRowFeature } });`,
  'lite+excel': `import { createSpreadsheetGrid, excelShortcutsFeature } from '@ishibashi0112/spreadsheet-grid/lite'; export default createSpreadsheetGrid({ features: { excelShortcuts: excelShortcutsFeature } });`,
  'lite+changeTracking': `import { createSpreadsheetGrid, changeTrackingFeature } from '@ishibashi0112/spreadsheet-grid/lite'; export default createSpreadsheetGrid({ features: { changeTracking: changeTrackingFeature } });`,
  'lite+motionExtras': `import { createSpreadsheetGrid, motionExtrasFeature } from '@ishibashi0112/spreadsheet-grid/lite'; export default createSpreadsheetGrid({ features: { motionExtras: motionExtrasFeature } });`,
  'standard': `import { createSpreadsheetGrid, standardFeatures } from '@ishibashi0112/spreadsheet-grid/lite'; export default createSpreadsheetGrid({ features: standardFeatures });`,
  'standard+3': `import { createSpreadsheetGrid, standardFeatures, newRowFeature, changeTrackingFeature, excelShortcutsFeature } from '@ishibashi0112/spreadsheet-grid/lite'; export default createSpreadsheetGrid({ features: { ...standardFeatures, newRow: newRowFeature, changeTracking: changeTrackingFeature, excelShortcuts: excelShortcutsFeature } });`,
  'en-locale': `export { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';`,
};
mkdirSync('entries', { recursive: true });
const out = {};
for (const [name, src] of Object.entries(variants)) {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue;
  const file = `entries/${name}.js`;
  writeFileSync(file, src);
  const r = await build({ entryPoints: [file], bundle: true, minify: true, format: 'esm', write: false, splitting: true, outdir: 'out/' + name, metafile: true, nodePaths: [NM], external: ['react', 'react-dom', 'react/jsx-runtime', 'react-dom/client'], loader: { '.css': 'empty' }, platform: 'browser', define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'error' });
  const files = Object.fromEntries(r.outputFiles.map((f) => [f.path.slice(f.path.indexOf('out/')), f.contents]));
  const outputs = r.metafile.outputs;
  const entry = Object.keys(outputs).find((k) => outputs[k].entryPoint);
  const seen = new Set();
  const walk = (k) => { if (seen.has(k)) return; seen.add(k); for (const i of outputs[k].imports) if (i.kind === 'import-statement' && outputs[i.path]) walk(i.path); };
  walk(entry);
  let initial = Buffer.concat([...seen].map((k) => Buffer.from(files[k])));
  let all = Buffer.concat(Object.keys(outputs).filter((k) => k.endsWith('.js')).map((k) => Buffer.from(files[k])));
  out[name] = { initial: (gzipSync(initial, { level: 9 }).length / 1024).toFixed(2), lazyIncluded: (gzipSync(all, { level: 9 }).length / 1024).toFixed(2) };
}
console.log(out);
