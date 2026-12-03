// 2 つの結果 JSON を手順ごとに比べる
const [a, b] = process.argv.slice(2).map((p) => require(require('path').resolve(p)));
const norm = (v) => JSON.stringify(v, (k, x) => (k === 'at' ? undefined : x));
let diffs = 0;
const flat = (v, p = '', out = {}) => {
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) flat(x, p ? `${p}.${k}` : k, out);
  else out[p] = v;
  return out;
};
for (let i = 0; i < Math.max(a.steps.length, b.steps.length); i++) {
  const sa = a.steps[i], sb = b.steps[i];
  if (!sa || !sb || sa.name !== sb.name) { console.log('step mismatch', sa?.name, sb?.name); diffs++; continue; }
  for (const part of ['result', 'log', 'error', 'console']) {
    if (norm(sa[part]) !== norm(sb[part])) {
      diffs++;
      const fa = flat(sa[part] ?? {}), fb = flat(sb[part] ?? {});
      const keys = new Set([...Object.keys(fa), ...Object.keys(fb)]);
      const lines = [];
      for (const k of keys) if (fa[k] !== fb[k]) lines.push(`    ${k}: ${JSON.stringify(fa[k])} -> ${JSON.stringify(fb[k])}`);
      console.log(`## ${sa.name} [${part}] ${lines.length} differences`);
      console.log(lines.slice(0, 25).join('\n'));
    }
  }
}
console.log('total diffs', diffs);
