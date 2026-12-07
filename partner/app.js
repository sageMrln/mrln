// Language, navigation, motion and charts shared by every page.
(() => {
  const H = document.documentElement;
  const q = new URLSearchParams(location.search).get('lang');
  const setLang = l => { H.classList.remove('da', 'en'); H.classList.add(l); H.lang = l; localStorage.setItem('mrln_lang', l); document.dispatchEvent(new Event('langchange')); };
  setLang(q || localStorage.getItem('mrln_lang') || ((navigator.language || '').startsWith('da') ? 'da' : 'en'));
  window.LANG = () => (H.classList.contains('en') ? 'en' : 'da');
  window.T = (da, en) => (LANG() === 'en' ? en : da);
  window.kr = (n, d = 0) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('da-DK', { minimumFractionDigits: d, maximumFractionDigits: d }) + ' kr.';

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-l]'); if (b) setLang(b.dataset.l);
    if (e.target.closest('.menu-btn')) document.querySelector('nav.main').classList.toggle('open');
    // keep the chosen language when the link is shared
    const a = e.target.closest('a.share');
    if (a) { e.preventDefault(); const u = location.origin + location.pathname + '?lang=' + LANG(); navigator.clipboard?.writeText(u); a.textContent = T('Link kopieret', 'Link copied'); }
  });

  const bar = document.querySelector('.progress');
  addEventListener('scroll', () => { const h = document.body.scrollHeight - innerHeight; if (bar) bar.style.width = (h > 0 ? scrollY / h * 100 : 0) + '%'; }, { passive: true });

  // count-up numbers: <span class="cnt" data-to="404.1" data-d="2" data-suf=" kr.">
  const count = el => {
    const to = +el.dataset.to, d = +(el.dataset.d || 0), suf = el.dataset.suf ?? '', pre = el.dataset.pre ?? '';
    const t0 = performance.now(), dur = 1300;
    const f = now => { const k = Math.min(1, (now - t0) / dur), v = to * (1 - Math.pow(1 - k, 3));
      el.textContent = pre + v.toLocaleString('da-DK', { minimumFractionDigits: d, maximumFractionDigits: d }) + suf; if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  };
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target; el.classList.add('in'); io.unobserve(el);
    if (el.classList.contains('cnt')) count(el);
    el.querySelectorAll?.('.split span[data-w]').forEach(s => (s.style.width = s.dataset.w + '%'));
  }), { threshold: 0.12 });
  window.watch = root => root.querySelectorAll('.rv,.cnt,.chart,.splitbox').forEach(el => io.observe(el));
  watch(document);
  setTimeout(() => document.querySelectorAll('.rv,.chart,.splitbox').forEach(el => { el.classList.add('in'); el.querySelectorAll('.split span[data-w]').forEach(s => (s.style.width = s.dataset.w + '%')); }), 2500);

  // SVG line chart. series: [{name, color, data:[...]}], labels: x labels
  window.lineChart = (el, labels, series, opt = {}) => {
    const W = 900, Hh = opt.h || 320, P = { l: 70, r: 18, t: 16, b: 34 };
    const all = series.flatMap(s => s.data), min = Math.min(0, ...all), max = Math.max(1, ...all);
    const x = i => P.l + i * (W - P.l - P.r) / Math.max(1, labels.length - 1);
    const y = v => P.t + (max - v) * (Hh - P.t - P.b) / (max - min || 1);
    const ticks = 5, step = (max - min) / ticks;
    let g = '<g class="grid">';
    for (let i = 0; i <= ticks; i++) { const v = min + step * i; g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${P.l - 8}" y="${y(v) + 4}" text-anchor="end">${Math.round(v).toLocaleString('da-DK')}</text>`; }
    const every = Math.ceil(labels.length / 12);
    labels.forEach((l, i) => { if (i % every === 0 || i === labels.length - 1) g += `<text x="${x(i)}" y="${Hh - 10}" text-anchor="middle">${l}</text>`; });
    if (min < 0) g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(0)}" y2="${y(0)}" style="stroke:#f87171;stroke-dasharray:4 4"/>`;
    g += '</g>';
    const paths = series.map(s => { const d = s.data.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(''); return `<path class="ln draw" d="${d}" stroke="${s.color}" style="--len:4000"/>`; }).join('');
    el.innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${Hh}" role="img">${g}${paths}</svg><div class="keys">${series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>`;
    const svg = el.querySelector('svg'); requestAnimationFrame(() => io.observe(svg));
    if (opt.instant) svg.classList.add('in');
  };
})();
