const fs = require('fs'), path = require('path'), zlib = require('zlib');
const dir = process.argv[2], entry = process.argv[3];
const seen = new Set(); let raw = '';
(function walk(f) { if (seen.has(f)) return; seen.add(f); const s = fs.readFileSync(path.join(dir, f), 'utf8'); raw += s;
  for (const m of s.matchAll(/(?:^|[;\n}])\s*import\s*(?:[^"'()]*?from\s*)?["'](\.\/[^"']+)["']/g)) walk(path.normalize(m[1])); })(entry);
console.log((zlib.gzipSync(Buffer.from(raw), { level: 9 }).length / 1024).toFixed(2));
