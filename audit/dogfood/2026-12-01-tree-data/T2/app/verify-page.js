// ページに入れる検査。自分のデータ(window.__t2.rows())から、見えるべき木を求めて DOM と比べる。
(() => {
  const fmtBytes = (value) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return '';
    if (value < 1024) return `${value} B`;
    if (value < 1024 ** 2) return `${(value / 1024).toFixed(1)} KB`;
    if (value < 1024 ** 3) return `${(value / 1024 ** 2).toFixed(1)} MB`;
    return `${(value / 1024 ** 3).toFixed(2)} GB`;
  };
  const dtf = new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo',
  });
  const fmtDate = (v) => (typeof v === 'number' && Number.isFinite(v) ? dtf.format(v) : '');

  window.__expected = function (opts = {}) {
    const t2 = window.__t2;
    const rows = t2.rows();
    const grid = t2.grid();
    const state = grid.getState();
    const closed = new Set((state.closedTreeRows ?? []).map(String));
    const byId = new Map();
    for (const r of rows) byId.set(r.id, r);
    const parentOf = (r) => (r.parentId != null && byId.has(r.parentId) ? r.parentId : null);
    const children = new Map();
    for (const r of rows) {
      const p = parentOf(r);
      let list = children.get(p);
      if (!list) children.set(p, (list = []));
      list.push(r);
    }
    const q = (state.filters.globalText || '').trim().toLowerCase();
    const keys = ['name', 'size', 'type', 'modifiedAt', 'owner'];
    const match = opts.match || ((r) => keys.some((k) => r[k] != null && String(r[k]).toLowerCase().includes(q)));
    let visible = null;
    if (q || opts.match) {
      visible = new Set();
      for (const r of rows) {
        if (!match(r)) continue;
        let cur = r;
        while (cur && !visible.has(cur.id)) {
          visible.add(cur.id);
          const p = parentOf(cur);
          cur = p ? byId.get(p) : null;
        }
      }
    }
    const visKids = (id) => {
      const list = children.get(id) ?? [];
      return visible ? list.filter((c) => visible.has(c.id)) : list;
    };
    const agg = new Map();
    const computeAgg = (r) => {
      const kids = visKids(r.id);
      const dataParent = (children.get(r.id) ?? []).length > 0;
      if (kids.length === 0 && (!dataParent || opts.filteredParentAsLeaf)) {
        const res = { size: r.size, mtime: r.modifiedAt, leaf: true };
        agg.set(r.id, res);
        return res;
      }
      let size = null;
      let mtime = null;
      for (const k of kids) {
        const a = computeAgg(k);
        if (typeof a.size === 'number') size = (size ?? 0) + a.size;
        if (typeof a.mtime === 'number') mtime = mtime == null ? a.mtime : Math.max(mtime, a.mtime);
      }
      const res = { size, mtime, leaf: false };
      agg.set(r.id, res);
      return res;
    };
    for (const r of visKids(null)) computeAgg(r);
    const sort = state.sort ?? [];
    const order = new Map(rows.map((r, i) => [r.id, i]));
    const valueFor = (r, key) => {
      const a = agg.get(r.id);
      if (a && !a.leaf && key === 'size') return a.size;
      if (a && !a.leaf && key === 'modifiedAt') return a.mtime;
      return r[key];
    };
    const cmp = (a, b) => {
      for (const s of sort) {
        const va = valueFor(a, s.columnKey);
        const vb = valueFor(b, s.columnKey);
        const ea = va == null || va === '';
        const eb = vb == null || vb === '';
        if (ea && eb) continue;
        if (ea) return 1;
        if (eb) return -1;
        let c = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'ja');
        if (s.direction === 'desc') c = -c;
        if (c !== 0) return c;
      }
      return order.get(a.id) - order.get(b.id);
    };
    const filterClosed = opts.filterClosed ? new Set(opts.filterClosed.map(String)) : new Set();
    const out = [];
    const walk = (parentId, level) => {
      let sibs = visKids(parentId);
      if (sort.length) sibs = [...sibs].sort(cmp);
      sibs.forEach((r, i) => {
        const kids = visKids(r.id);
        const hasChildren = kids.length > 0;
        const open = hasChildren && (visible ? !filterClosed.has(r.id) : !closed.has(r.id));
        const a = agg.get(r.id);
        out.push({
          id: r.id, level, pos: i + 1, size: sibs.length, hasChildren, open,
          sizeText: a && !a.leaf ? fmtBytes(a.size) : fmtBytes(r.size),
          mtimeText: a && !a.leaf ? fmtDate(a.mtime) : fmtDate(r.modifiedAt),
          unmatched: visible ? !match(r) : false,
          parentId: parentOf(r),
        });
        if (open) walk(r.id, level + 1);
      });
    };
    walk(null, 0);
    return { out, sortExact: sort.every((s) => s.columnKey !== 'name' && s.columnKey !== 'type' && s.columnKey !== 'owner') };
  };

  window.__verify = function (opts = {}) {
    const t0 = performance.now();
    const { out, sortExact } = window.__expected(opts);
    const mismatches = [];
    const push = (m) => {
      if (mismatches.length < 30) mismatches.push(m);
    };
    const center = [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')];
    const left = new Map([...document.querySelectorAll('.ssg-body-row[data-pane="left"]')].map((r) => [r.dataset.rowIndex, r]));
    const indentPx = parseFloat(getComputedStyle(document.querySelector('.ssg-root')).getPropertyValue('--ssg-tree-indent')) || 16;
    const exact = opts.exact !== false && sortExact;
    const seen = [];
    for (const el of center) {
      const idx = Number(el.dataset.rowIndex);
      const key = el.dataset.rowKey;
      const exp = out[idx];
      const lv = Number(el.getAttribute('aria-level'));
      seen.push({ idx, key, lv });
      if (!exp) {
        push({ idx, key, problem: 'expected row missing (beyond end)', outLen: out.length });
        continue;
      }
      const l = left.get(el.dataset.rowIndex);
      if (l && l.dataset.rowKey !== key) push({ idx, problem: 'left pane key differs', left: l.dataset.rowKey, center: key });
      if (exact && exp.id !== key) {
        push({ idx, problem: 'key', exp: exp.id, got: key });
        continue;
      }
      const e = exact ? exp : out.find((o) => o.id === key);
      if (!e) {
        push({ idx, key, problem: 'not expected visible' });
        continue;
      }
      if (lv !== e.level + 1) push({ idx, key, problem: 'aria-level', exp: e.level + 1, got: lv });
      if (Number(el.dataset.ssgTreeLevel) !== e.level) push({ idx, key, problem: 'data-ssg-tree-level', exp: e.level, got: el.dataset.ssgTreeLevel });
      if (Number(el.getAttribute('aria-posinset')) !== e.pos && exact) push({ idx, key, problem: 'posinset', exp: e.pos, got: el.getAttribute('aria-posinset') });
      if (Number(el.getAttribute('aria-setsize')) !== e.size) push({ idx, key, problem: 'setsize', exp: e.size, got: el.getAttribute('aria-setsize') });
      const ae = el.getAttribute('aria-expanded');
      const expAe = e.hasChildren ? String(e.open) : null;
      if (ae !== expAe) push({ idx, key, problem: 'aria-expanded', exp: expAe, got: ae });
      const cell = el.querySelector('.ssg-tree-cell');
      if (!cell) {
        if (!opts.noTreeCellOk) push({ idx, key, problem: 'no tree cell' });
      } else {
        const ind = cell.querySelector('.ssg-tree-indent');
        const w = ind ? ind.getBoundingClientRect().width : 0;
        if (Math.abs(w - e.level * indentPx) > 0.6) push({ idx, key, problem: 'indent width', exp: e.level * indentPx, got: w });
        const toggle = cell.querySelector('.ssg-tree-toggle');
        if (!!toggle !== e.hasChildren) push({ idx, key, problem: 'toggle presence', exp: e.hasChildren, got: !!toggle });
        if (toggle && toggle.getAttribute('aria-expanded') !== String(e.open)) push({ idx, key, problem: 'toggle aria-expanded', exp: e.open, got: toggle.getAttribute('aria-expanded') });
      }
      const sizeEl = el.querySelector('[data-ssg-col-key="size"]');
      if (sizeEl && sizeEl.textContent.trim() !== e.sizeText) push({ idx, key, problem: 'size text', exp: e.sizeText, got: sizeEl.textContent.trim() });
      const mEl = el.querySelector('[data-ssg-col-key="modifiedAt"]');
      if (mEl) {
        const txt = mEl.textContent.replace(/^最大/, '').trim();
        if (txt !== e.mtimeText) push({ idx, key, problem: 'mtime text', exp: e.mtimeText, got: mEl.textContent.trim() });
      }
      if (el.classList.contains('ssg-body-row--tree-unmatched') !== e.unmatched) push({ idx, key, problem: 'unmatched class', exp: e.unmatched, got: !e.unmatched });
    }
    // 構造の検査(並べ替えに依らない): 窓の中で、親は直前の一段浅い行
    const rowsById = new Map(window.__t2.rows().map((r) => [r.id, r]));
    seen.sort((a, b) => a.idx - b.idx);
    for (let i = 1; i < seen.length; i++) {
      const cur = seen[i];
      if (seen[i - 1].idx !== cur.idx - 1) continue;
      let j = i - 1;
      while (j >= 0 && seen[j].lv >= cur.lv) j--;
      if (j >= 0 && seen[j].idx === seen[j + 1 > i ? i : j + 1].idx - 0) {
        // nothing
      }
      if (j >= 0) {
        const r = rowsById.get(cur.key);
        const expParent = r && r.parentId != null && rowsById.has(r.parentId) ? r.parentId : null;
        if (seen[j].lv === cur.lv - 1 && expParent !== seen[j].key) push({ idx: cur.idx, key: cur.key, problem: 'structure parent', exp: expParent, got: seen[j].key });
      }
    }
    const treegrid = document.querySelector('.ssg-scroll-container');
    return {
      visibleCount: out.length,
      ariaRowcount: treegrid && treegrid.getAttribute('aria-rowcount'),
      role: treegrid && treegrid.getAttribute('role'),
      checked: center.length,
      firstIdx: seen[0]?.idx,
      lastIdx: seen[seen.length - 1]?.idx,
      mismatches,
      ms: Math.round(performance.now() - t0),
    };
  };
})();
