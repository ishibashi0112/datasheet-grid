// node crop.cjs in.png out.png x y w h scale
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [inp, out, x, y, w, h, scale] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: Number(w) * Number(scale || 2), height: Number(h) * Number(scale || 2) } });
  const data = fs.readFileSync(inp).toString('base64');
  await p.setContent(`<body style="margin:0;overflow:hidden"><div style="width:${w}px;height:${h}px;overflow:hidden;transform:scale(${scale || 2});transform-origin:0 0"><img src="data:image/png;base64,${data}" style="margin-left:-${x}px;margin-top:-${y}px;image-rendering:pixelated"></div></body>`);
  await p.screenshot({ path: out });
  await b.close();
})();
