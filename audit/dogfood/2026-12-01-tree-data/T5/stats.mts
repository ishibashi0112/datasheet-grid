import { createBom } from './app/src/data.ts'
const rows = createBom()
const byId = new Map(rows.map(r => [r.id, r]))
const depth = (r: any): number => r.parentId ? 1 + depth(byId.get(r.parentId)) : 0
const dist: Record<number, number> = {}
const kids = new Map<string, number>()
for (const r of rows) { dist[depth(r)] = (dist[depth(r)] ?? 0) + 1; if (r.parentId) kids.set(r.parentId, (kids.get(r.parentId) ?? 0) + 1) }
console.log(rows.length, dist, 'products', rows.filter(r => !r.parentId).length, 'parents', kids.size)
console.log(rows.slice(0, 12).map(r => [r.id, r.parentId, r.code, r.name, r.qty, r.unitPrice].join(' ')).join('\n'))
