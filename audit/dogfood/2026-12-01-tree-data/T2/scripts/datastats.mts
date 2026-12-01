import { generateEntries } from '../app/src/data.ts';
const t0 = performance.now();
const g = generateEntries();
console.log('gen ms', (performance.now() - t0).toFixed(0), 'rows', g.rows.length);
const byId = new Map(g.rows.map(r => [r.id, r]));
const depth = (r: any): number => { let d = 0; let p = r.parentId; while (p) { d++; p = byId.get(p)!.parentId; } return d; };
const hist: Record<number, number> = {};
let folders = 0; const childCount = new Map<string, number>();
for (const r of g.rows) { const d = depth(r); hist[d] = (hist[d] ?? 0) + 1; if (r.kind === 'folder') folders++; if (r.parentId) childCount.set(r.parentId, (childCount.get(r.parentId) ?? 0) + 1); }
console.log('depth hist', hist, 'folders', folders);
const top = [...childCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => [byId.get(k)!.name, v]);
console.log('largest', top);
const ids = new Set(); for (const r of g.rows) { if (ids.has(r.id)) throw new Error('dup ' + r.id); ids.add(r.id); }
const emptyFolders = g.rows.filter(r => r.kind === 'folder' && !childCount.has(r.id)).length;
console.log('empty folders', emptyFolders, 'deep', depth(byId.get('deep-file')));
