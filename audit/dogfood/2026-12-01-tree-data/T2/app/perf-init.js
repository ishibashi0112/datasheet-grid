// 計測用(ページに先に入れる)
(() => {
  const P = (window.__perfLog = { firstRowAt: null, loaf: [], events: [], frames: [] });
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) P.loaf.push({ start: e.startTime, dur: e.duration, block: e.blockingDuration });
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch (e) { P.noLoaf = String(e); }
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) P.events.push({ name: e.name, start: e.startTime, dur: e.duration, proc: e.processingEnd - e.processingStart, id: e.interactionId });
    }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  } catch (e) { P.noEvent = String(e); }
  const mo = new MutationObserver(() => {
    if (!P.firstRowAt && document.querySelector('.ssg-body-row[data-pane="center"]')) {
      P.firstRowAt = performance.now();
      requestAnimationFrame(() => { P.firstPaintAfterRows = performance.now(); });
      mo.disconnect();
    }
  });
  document.addEventListener('DOMContentLoaded', () => mo.observe(document.body, { childList: true, subtree: true }));
  window.__mark = () => { P.markAt = performance.now(); P.events = []; return P.markAt; };
  // t0 から、長いフレームが quietMs 続かなくなるまで待って、最後の長いフレームの終わりを返す
  window.__settle = (t0, quietMs = 400, maxMs = 20000) => new Promise((resolve) => {
    const startWait = performance.now();
    let lastActivity = performance.now();
    let lastFrame = performance.now();
    const tick = () => {
      const now = performance.now();
      if (now - lastFrame > 50) lastActivity = now;
      lastFrame = now;
      const busy = !!document.querySelector('.ssg-root [aria-busy="true"], .ssg-filter-overlay, [class*="ssg-filtering"]');
      if (busy) lastActivity = now;
      if (now - lastActivity > quietMs || now - startWait > maxMs) {
        const lo = P.loaf.filter((l) => l.start + l.dur >= t0);
        const lastLoafEnd = lo.length ? Math.max(...lo.map((l) => l.start + l.dur)) : t0;
        const ev = P.events.filter((e) => e.start >= t0 - 5);
        resolve({ settledMs: Math.round(Math.max(lastLoafEnd, t0) - t0), longFrames: lo.length, longFrameMax: Math.round(Math.max(0, ...lo.map((l) => l.dur))), blocking: Math.round(lo.reduce((s, l) => s + l.block, 0)), eventMax: Math.round(Math.max(0, ...ev.map((e) => e.dur))), events: ev.map((e) => `${e.name}:${Math.round(e.dur)}`).join(',') });
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
})();
