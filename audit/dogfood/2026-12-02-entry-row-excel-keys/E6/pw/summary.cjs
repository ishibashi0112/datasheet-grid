const r=require(require('path').resolve(process.argv[2]));
const filt = process.argv[3] ? new RegExp(process.argv[3]) : /./;
for(const s of r.snaps.filter(s=>filt.test(s.name))){
  const ch=s.changes?`ch r=${s.changes.rowCount} c=${s.changes.cellCount} [${(s.changes.rows||[]).map(c=>c.rowKey+":"+c.columnKeys.join("+")).join(",")}]`+(s.changes.added?` added=[${s.changes.added.map(a=>a.rowKey)}] removed=[${(s.changes.removed||[]).map(a=>a.rowKey)}]`:''):"";
  console.log(`== ${s.name} len=${s.rowsLen} ${ch}`);
  console.log("   active",JSON.stringify(s.active),"sel",JSON.stringify(s.selection),"editor",s.editor, "copyRange",s.copyRange,"clip",JSON.stringify(s.clipboard));
  console.log("   bottom",s.bottomBar.join("|").slice(0,200)," toolbar",s.toolbar.join("|"));
  console.log("   log",s.log.map(l=>l.name+(/onRowsChange|api|Ctrl/.test(l.name)?JSON.stringify(l.data):"")).join(", ").slice(0,500));
}
