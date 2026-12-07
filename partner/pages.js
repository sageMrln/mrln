// Live calculations for each page. Everything reads model.js, so the site never disagrees with itself.
const Pages = (() => {
  const $ = id => document.getElementById(id);
  const P = MRLN.PACKAGES, C = MRLN.CONTRACTS, PK = Object.keys(P), CK = Object.keys(C);
  const MIX = { basis: 0.3, standard: 0.55, plus: 0.15 };
  const TIERS = [{ n: 10, years: 2, name: 'Bronze' }, { n: 25, years: 2, name: 'Sølv|Silver' }, { n: 50, years: 3, name: 'Guld|Gold' }, { n: 100, years: 4, name: 'Platin|Platinum' }];
  const tn = s => (s.includes('|') ? T(...s.split('|')) : s);
  const COL = { hunter: '#b86e00', hybrid: '#006bea', pacifist: '#000000', h40: '#d6312b' };
  const cls = v => (v < 0 ? 'bad' : 'good');
  const rerun = f => { f(); document.addEventListener('langchange', f); };
  // range inputs show their value with the unit from data-unit
  function bind(ids, f) {
    ids.forEach(id => { const el = $(id); if (!el) return; const show = () => { const v = $(id + 'v'); if (v) v.textContent = (+el.value).toLocaleString('da-DK') + (el.dataset.unit || ''); };
      el.addEventListener('input', () => { show(); f(); }); el.addEventListener('change', f); show(); });
    rerun(f);
  }
  const val = id => +$(id).value;

  function contracts() {
    rerun(() => {
      let h = `<thead><tr><th>${T('Pakke', 'Package')}</th>` + CK.map(c => `<th class="r">${C[c].name} ${T('opstart', 'setup')}</th><th class="r">${C[c].name} /${T('md', 'mo')}</th>`).join('') + '</tr></thead><tbody>';
      for (const p of PK) h += `<tr><td><b>${P[p].name}</b></td>` + CK.map(c => `<td class="r">${kr(P[p].setup * C[c].s, 2)}</td><td class="r">${kr(P[p].month * C[c].m, 2)}</td>`).join('') + '</tr>';
      $('ctab').innerHTML = h + '</tbody>';
      const months = [...Array(49).keys()], p = P.standard;
      const tot = (s, m) => months.map(L => p.setup * s + p.month * m * L);
      lineChart($('hyb'), months.map(m => m + T(' md', ' mo')), [
        { name: 'Hunter 90/10', color: COL.hunter, data: tot(0.9, 0.1) },
        { name: 'Hybrid 50/50', color: COL.hybrid, data: tot(0.5, 0.5) },
        { name: 'Hybrid 40/40', color: COL.h40, data: tot(0.4, 0.4) },
        { name: 'Pacifist 25/75', color: COL.pacifist, data: tot(0.25, 0.75) }]);
    });
  }

  function economics() {
    const f = () => {
      const a = { ...MRLN.DEFAULTS, hostPerSite: val('host'), serviceMin: val('svc'), rate: val('rate'), churn: val('churn') / 100, pacifistCare: $('care').checked, empLoad: $('emp').checked ? 0.125 : 0 };
      let h = `<thead><tr><th>${T('Pakke', 'Package')}</th><th>${T('Kontrakt', 'Contract')}</th><th class="r">${T('MRLN beholder pr. md', 'MRLN keeps per mo')}</th><th class="r">${T('MRLN ved opstart', 'MRLN at setup')}</th><th class="r">${T('Partner over levetid', 'Partner over lifetime')}</th><th class="r">${T('MRLN over levetid', 'MRLN over lifetime')}</th></tr></thead><tbody>`;
      for (const p of PK) for (const c of CK) {
        const m = MRLN.perMonth(p, c, a), s = MRLN.perSetup(p, c, a), l = MRLN.lifetimeValue(p, c, a);
        h += `<tr><td>${c === 'hunter' ? '<b>' + P[p].name + '</b>' : ''}</td><td>${C[c].name}</td><td class="r ${cls(m.keep)}">${kr(m.keep, 2)}</td><td class="r ${cls(s.keep)}">${kr(s.keep)}</td><td class="r">${kr(l.agent)}</td><td class="r ${cls(l.mrln)}">${kr(l.mrln)}</td></tr>`;
      }
      $('etab').innerHTML = h + `</tbody>`;
    };
    bind(['host', 'svc', 'rate', 'churn', 'care', 'emp'], f);
    const STACK = { low: [['Cloudflare Workers Paid', 32.5], ['UptimeRobot Team (årlig)|UptimeRobot Team (yearly)', 261.1]], safe: [['Cloudflare Workers Paid', 32.5], ['Resend Pro', 130], ['UptimeRobot Team', 305.86]], vercel: [['Vercel Pro', 130], ['Resend Pro', 130], ['UptimeRobot Team', 305.86]] };
    const g = () => {
      const n = val('n'), own = val('own') / 100, mins = val('min'), hr = val('hr'), st = STACK[$('stack').value];
      const scale = Math.max(1, Math.ceil(n / 100));          // monitoring plan per 100 sites
      const infra = st.reduce((x, [, v]) => x + v, 0) * scale;
      const hours = n * own * mins / 60, labour = hours * hr;
      const avgMonth = PK.reduce((x, k) => x + (MIX[k] || 0) * P[k].month, 0), rev = n * avgMonth;
      const cardFees = n * PK.reduce((x, k) => x + (MIX[k] || 0) * (P[k].month * 0.015 + 1.8), 0);
      const total = infra + labour + cardFees;
      $('cost-cards').innerHTML = [
        [infra, T('Drift i alt pr. md', 'Running cost per mo'), kr(infra / n, 2) + T(' pr. side', ' per site')],
        [hours, T('Timer til opdateringer pr. md', 'Update hours per mo'), Math.round(n * own) + T(' sider vi passer', ' sites we maintain')],
        [total, T('Alle udgifter pr. md', 'All costs per mo'), T('drift + tid + kortgebyr', 'running + time + card fees')],
        [rev, T('Omsætning pr. md', 'Revenue per mo'), Math.round(total / rev * 1000) / 10 + T(' % går til udgifter', '% goes to costs')]]
        .map(([v, l, s], i) => `<div class="card"><div class="num">${i === 1 ? Math.round(v).toLocaleString('da-DK') + ' t' : kr(v)}</div><div class="small">${l}</div><div class="small">${s}</div></div>`).join('');
      let h = `<thead><tr><th>${T('Post', 'Item')}</th><th class="r">${T('kr. pr. md', 'kr. per mo')}</th></tr></thead><tbody>`;
      for (const [k, v] of st) h += `<tr><td>${tn(k)}${scale > 1 ? ' ×' + scale : ''}</td><td class="r">${kr(v * scale, 2)}</td></tr>`;
      h += `<tr><td>${T('Opdateringer', 'Updates')}: ${Math.round(hours * 10) / 10} t × ${kr(hr)}</td><td class="r">${kr(labour)}</td></tr>`;
      h += `<tr><td>${T('Kortgebyr (1,5 % + 1,80 kr.)', 'Card fees (1.5% + 1.80 kr.)')}</td><td class="r">${kr(cardFees)}</td></tr>`;
      h += `<tr><td>${T('Domæner (betales af kunden)', 'Domains (paid by the customer)')}</td><td class="r">0 kr.</td></tr>`;
      $('cost-tab').innerHTML = h + `<tr class="total"><td>Total</td><td class="r">${kr(total)}</td></tr></tbody>`;
    };
    bind(['n', 'own', 'min', 'hr', 'stack'], g);
  }

  function quota() {
    rerun(() => {
      const months = 36, labels = [...Array(months).keys()].map(m => T('md ', 'mo ') + (m + 1));
      const cols = ['#9a9a9a', '#000000', '#006bea', '#b86e00'];
      const series = [1, 2, 3, 4].map((pm, i) => ({ name: pm + T(' salg/md', ' sales/mo'), color: cols[i],
        data: MRLN.simulate([{ name: 'P', contract: 'pacifist', perMonth: pm, mix: MIX }], months, MRLN.DEFAULTS).map(r => r.agents[0].passive) }));
      lineChart($('qchart'), labels, series);
    });
  }

  function bonus() {
    const f = () => {
      const pct = val('lp') / 100, sp = val('sp') / 100;
      let h = `<thead><tr><th>${T('Trin', 'Tier')}</th><th>${T('Krav', 'Requirement')}</th>` + CK.map(c => `<th class="r">${C[c].name}</th>`).join('') + '</tr></thead><tbody>';
      for (const t of TIERS) h += `<tr><td><b>${tn(t.name)}</b></td><td>${t.n} ${T('kunder i', 'customers for')} ${t.years} ${T('år', 'years')}</td>` + CK.map(c => `<td class="r">${kr(Math.round(MRLN.loyaltyBonus(t, c, MIX, MRLN.DEFAULTS, pct) / 50) * 50)}</td>`).join('') + '</tr>';
      $('btab').innerHTML = h + '</tbody>';
      let s = `<thead><tr><th>${T('Salg af', 'Sale of')}</th>` + CK.map(c => `<th class="r">${C[c].name}</th>`).join('') + '</tr></thead><tbody>';
      for (const p of PK) s += `<tr><td><b>${P[p].name}</b></td>` + CK.map(c => `<td class="r">${kr(Math.round(MRLN.saleBonus(p, c, MRLN.DEFAULTS, sp) / 10) * 10)}</td>`).join('') + '</tr>';
      $('stab').innerHTML = s + '</tbody>';
    };
    bind(['lp', 'sp'], f);
  }

  // ---------------------------------------------------------------- owners
  function ownerMath(o) {
    // steady state: monthly contribution per customer, blended over contract mix and package mix
    const a = { ...MRLN.DEFAULTS, serviceMin: o.svc, rate: o.rate, churn: o.churn };
    const perCust = CK.reduce((x, c) => x + o.cmix[c] * MRLN.avgKeep(c, o.pmix, a), 0);
    const setupKeep = CK.reduce((x, c) => x + o.cmix[c] * PK.reduce((y, p) => y + (o.pmix[p] || 0) * MRLN.perSetup(p, c, a).keep, 0), 0);
    const life = PK.reduce((x, p) => x + (o.pmix[p] || 0) * MRLN.lifetime(p, a), 0);
    const need = o.owners.reduce((x, w) => x + w.draw, 0) / (1 - o.retain) + o.fixed;   // contribution MRLN must earn per month
    const customers = Math.max(0, need) / perCust;
    const salesPerMonth = customers / life;                                             // to hold that base steady
    return { perCust, setupKeep, life, need, customers, salesPerMonth, partners: salesPerMonth / o.spp };
  }
  function owners() {
    const f = () => {
      const tot = val('mh') + val('mp') + val('mc') || 1, ptot = val('pb') + val('ps') + val('pp') || 1;
      const o = { svc: val('osv'), rate: val('ort'), churn: val('och') / 100, fixed: val('ofx'), retain: val('ore') / 100, spp: val('osp'),
        cmix: { hunter: val('mh') / tot, hybrid: val('mp') / tot, pacifist: val('mc') / tot }, pmix: { basis: val('pb') / ptot, standard: val('ps') / ptot, plus: val('pp') / ptot },
        owners: [{ name: 'Miradi', draw: val('d1') }].concat($('two').checked ? [{ name: 'Hussi', draw: val('d2') }] : []) };
      $('d2box').style.opacity = $('two').checked ? 1 : 0.35;
      const r = ownerMath(o);
      $('okpi').innerHTML = [
        [Math.ceil(r.customers).toLocaleString('da-DK'), T('betalende kunder MRLN skal have', 'paying customers MRLN needs')],
        [kr(r.need), T('dækningsbidrag MRLN skal tjene pr. md', 'contribution MRLN must earn per mo')],
        [(Math.round(r.salesPerMonth * 10) / 10).toLocaleString('da-DK'), T('nye salg pr. md for at holde niveauet', 'new sales per mo to hold that level')],
        [Math.ceil(r.partners).toLocaleString('da-DK'), T('partnere ved det salgstempo', 'partners at that sales rate')]]
        .map(([v, l]) => `<div class="card"><div class="num">${v}</div><div class="small">${l}</div></div>`).join('');
      const need = r.need, draws = o.owners.reduce((x, w) => x + w.draw, 0), kept = need - o.fixed - draws;
      $('osplit').innerHTML = `<thead><tr><th>${T('Hvor pengene går hen hver måned', 'Where the money goes each month')}</th><th class="r">kr.</th></tr></thead><tbody>`
        + o.owners.map(w => `<tr><td>${w.name} ${T('hæver (før skat)', 'draws (before tax)')}</td><td class="r">${kr(w.draw)}</td></tr>`).join('')
        + `<tr><td>${T('Bliver i MRLN (buffer og vækst)', 'Stays in MRLN (buffer and growth)')}</td><td class="r">${kr(kept)}</td></tr>`
        + `<tr><td>${T('Faste udgifter', 'Fixed costs')}</td><td class="r">${kr(o.fixed)}</td></tr>`
        + `<tr class="total"><td>${T('Dækningsbidrag der skal til', 'Contribution needed')}</td><td class="r">${kr(need)}</td></tr></tbody>`;
      $('oper').textContent = kr(r.perCust, 2);
      $('olife').textContent = (Math.round(r.life * 10) / 10).toLocaleString('da-DK');
    };
    bind(['d1', 'd2', 'two', 'ore', 'ofx', 'osv', 'ort', 'och', 'osp', 'mh', 'mp', 'mc', 'pb', 'ps', 'pp'], f);
  }

  // ---------------------------------------------------------------- simulator
  function sim() {
    const NAMES = ['Ali', 'Sara', 'Jonas', 'Emma', 'Malik', 'Freja', 'Omar', 'Ida', 'Lucas', 'Noor', 'Oscar', 'Laura', 'Yusuf', 'Clara', 'Elias', 'Maja'];
    let agents, seed = 1;
    const def = () => [{ name: 'Ali', contract: 'hunter', perMonth: 3, mix: { ...MIX } }, { name: 'Sara', contract: 'hybrid', perMonth: 3, mix: { ...MIX } }, { name: 'Jonas', contract: 'pacifist', perMonth: 3, mix: { ...MIX } }];
    agents = def();
    const table = () => {
      $('ag').innerHTML = `<thead><tr><th>${T('Partner', 'Partner')}</th><th>${T('Kontrakt', 'Contract')}</th><th>${T('Salg/md', 'Sales/mo')}</th><th>Basis %</th><th>Standard %</th><th>Plus %</th><th>${T('Stopper efter md', 'Stops after mo')}</th><th></th></tr></thead><tbody>`
        + agents.map((g, i) => `<tr data-i="${i}"><td><input type="text" data-k="name" value="${g.name}"></td><td><select data-k="contract">${CK.map(c => `<option value="${c}" ${c === g.contract ? 'selected' : ''}>${C[c].name}</option>`).join('')}</select></td>`
          + `<td><input type="number" step="0.5" min="0" data-k="perMonth" value="${g.perMonth}"></td>` + PK.map(p => `<td><input type="number" min="0" max="100" data-m="${p}" value="${Math.round((g.mix[p] || 0) * 100)}"></td>`).join('')
          + `<td><input type="number" min="0" data-k="stopAt" value="${g.stopAt ?? ''}" placeholder="-"></td><td><button class="btn sm ghost" data-del="${i}">×</button></td></tr>`).join('') + '</tbody>';
    };
    $('ag').addEventListener('input', e => {
      const tr = e.target.closest('tr[data-i]'); if (!tr) return; const g = agents[+tr.dataset.i], k = e.target.dataset.k, m = e.target.dataset.m;
      if (k === 'name' || k === 'contract') g[k] = e.target.value; else if (k === 'perMonth') g.perMonth = +e.target.value || 0;
      else if (k === 'stopAt') g.stopAt = e.target.value === '' ? undefined : +e.target.value;
      else if (m) { g.mix[m] = (+e.target.value || 0) / 100; }
      run();
    });
    $('ag').addEventListener('click', e => { const d = e.target.closest('[data-del]'); if (d) { agents.splice(+d.dataset.del, 1); table(); run(); } });
    $('add').onclick = () => { agents.push({ name: NAMES[agents.length % NAMES.length], contract: 'hybrid', perMonth: 2, mix: { ...MIX } }); table(); run(); };
    $('reset').onclick = () => { agents = def(); table(); run(); };
    // workforce generator: N partners, contract shares, sales rate; "shuffle" randomises everything
    const gen = (random) => {
      const r = MRLN.rngFrom(seed = (seed * 9301 + 49297) % 233280 || 7);
      if (random) {
        ['gn', 'gh', 'gy', 'gc', 'gs', 'gb', 'gd', 'gp'].forEach(id => { const el = $(id); const st = +el.step || 1; el.value = Math.round((+el.min + r() * (+el.max - +el.min)) / st) * st; el.dispatchEvent(new Event('input')); });
      }
      const n = val('gn'), w = { hunter: val('gh'), hybrid: val('gy'), pacifist: val('gc') }, wt = w.hunter + w.hybrid + w.pacifist || 1;
      const pm = { basis: val('gb'), standard: val('gd'), plus: val('gp') }, pt = pm.basis + pm.standard + pm.plus || 1;
      agents = [...Array(n).keys()].map(i => {
        let u = r() * wt, c = 'pacifist'; for (const k of CK) { u -= w[k]; if (u <= 0) { c = k; break; } }
        const spread = 0.4 + r() * 1.2;     // some partners sell more than others
        return { name: NAMES[i % NAMES.length] + (i >= NAMES.length ? ' ' + (1 + Math.floor(i / NAMES.length)) : ''), contract: c,
          perMonth: Math.round(val('gs') * spread * 2) / 2, mix: { basis: pm.basis / pt, standard: pm.standard / pt, plus: pm.plus / pt } };
      });
      table(); run();
    };
    $('gen').onclick = () => gen(false);
    $('shuffle').onclick = () => gen(true);
    $('reroll').onclick = () => { seed++; run(); };

    const pctl = (arr, p) => { const s = [...arr].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
    function run() {
      const months = val('m');
      const a = { ...MRLN.DEFAULTS, churn: val('ch') / 100, hostPerSite: val('hs'), serviceMin: val('sv'), rate: val('rt'), pacifistCare: $('pc').checked, empLoad: $('em').checked ? 0.125 : 0 };
      const rules = { tiers: $('bo').checked ? TIERS : [], loyaltyPct: val('lp') / 100, saleBonusPct: val('sb') / 100, quitP: val('qp') / 100 };
      const fixed = val('fx'), retain = val('re') / 100, two = $('two').checked, share1 = two ? val('sh') / 100 : 1;
      const owner = r => { const profit = r.contribution - fixed, out = Math.max(0, profit) * (1 - retain); return { profit, m: out * share1, h: out * (1 - share1), kept: profit - out }; };
      const base = MRLN.simulate(agents, months, a, rules);
      const rand = $('rng').checked;
      let bands = null;
      if (rand) {                      // Monte Carlo: many random futures, show the spread
        const runs = 200, prof = [], cust = [];
        for (let k = 0; k < runs; k++) { const rr = MRLN.simulate(agents, months, a, { ...rules, rng: MRLN.rngFrom(seed * 1000 + k) }); prof.push(rr.map(x => x.contribution - fixed)); cust.push(rr[months - 1].customers); }
        bands = { p10: base.map((_, t) => pctl(prof.map(p => p[t]), 0.1)), p50: base.map((_, t) => pctl(prof.map(p => p[t]), 0.5)), p90: base.map((_, t) => pctl(prof.map(p => p[t]), 0.9)),
          lossRisk: prof.filter(p => p[months - 1] < 0).length / runs, cust10: pctl(cust, 0.1), cust50: pctl(cust, 0.5), cust90: pctl(cust, 0.9) };
      }
      const last = base[months - 1];
      // in random mode the headline is the median future, not the no-one-quits expectation
      const ow = bands ? owner({ contribution: bands.p50[months - 1] + fixed }) : owner(last);
      const be = base.findIndex(r => r.contribution - fixed > 0);
      const partnerTotal = last.agents.reduce((x, g) => x + g.active + g.passive + g.bonus, 0);
      $('kpi').innerHTML = [
        [Math.round(bands ? bands.cust50 : last.customers).toLocaleString('da-DK'), bands ? T('betalende kunder til sidst (midterste fremtid)', 'paying customers at the end (median future)') : T('betalende kunder til sidst (ingen partner stopper)', 'paying customers at the end (no partner quits)'), bands ? T('80 % sandsynligt: ', '80% likely: ') + Math.round(bands.cust10) + '-' + Math.round(bands.cust90) : ''],
        ...(bands ? [] : [[kr(last.mrr), T('fast månedlig omsætning til sidst', 'recurring monthly revenue at the end'), '']]),
        [kr(ow.profit), bands ? T('MRLN resultat sidste måned (midterste fremtid)', 'MRLN profit last month (median future)') : T('MRLN resultat sidste måned', 'MRLN profit last month'), be < 0 ? T('går ikke i plus', 'never turns positive') : T('i plus fra måned ', 'positive from month ') + (be + 1)],
        [kr(ow.m), two ? 'Miradi' : T('Miradi hæver pr. md', 'Miradi draws per mo'), two ? 'Hussi: ' + kr(ow.h) : T('før skat', 'before tax')],
        [kr(ow.kept), T('bliver i MRLN pr. md', 'stays in MRLN per mo'), ''],
        [kr(partnerTotal), bands ? T('partnerne tjener sidste md (ingen stopper)', 'partners earn last month (no one quits)') : T('partnerne tjener i alt sidste md', 'partners earn in total last month'), agents.length + T(' partnere', ' partners')],
        ...(bands ? [[Math.round(bands.lossRisk * 100) + ' %', T('risiko for underskud i sidste måned', 'chance of a loss in the last month'), T('200 tilfældige fremtider', '200 random futures')]] : [])]
        .map(([v, l, s]) => `<div class="card"><div class="num">${v}</div><div class="small">${l}</div>${s ? `<div class="small">${s}</div>` : ''}</div>`).join('');
      const labels = base.map(r => T('md ', 'mo ') + (r.t + 1));
      const s1 = [{ name: T('Omsætning', 'Revenue'), color: '#9a9a9a', data: base.map(r => r.revenue) },
        { name: T('Dækningsbidrag', 'Contribution'), color: '#006bea', data: base.map(r => r.contribution) },
        { name: T('Resultat (ingen stopper)', 'Profit (no one quits)'), color: '#000000', data: base.map(r => r.contribution - fixed) }];
      if (bands) s1.push({ name: T('Resultat, midterste fremtid', 'Profit, median future'), color: '#6b4ce6', data: bands.p50 }, { name: T('Resultat, dårlige 10 %', 'Profit, worst 10%'), color: '#d6312b', data: bands.p10 }, { name: T('Resultat, gode 10 %', 'Profit, best 10%'), color: '#0a8a4f', data: bands.p90 });
      lineChart($('c1'), labels, s1, { instant: true });
      // partners: individually if few, grouped by contract if many
      const many = agents.length > 6;
      const s2 = many ? CK.map(c => ({ name: C[c].name, color: COL[c], data: base.map(r => r.agents.filter(g => g.contract === c).reduce((x, g) => x + g.active + g.passive + g.bonus, 0)) }))
        : agents.map((g, i) => ({ name: g.name + ' (' + C[g.contract].name + ')', color: ['#b86e00', '#006bea', '#000000', '#6b4ce6', '#d6312b', '#0a8a4f'][i], data: base.map(r => r.agents[i].active + r.agents[i].passive + r.agents[i].bonus) }));
      lineChart($('c2'), labels, s2, { instant: true });
      const sum = (rows, f) => rows.reduce((x, r) => x + f(r), 0);
      $('pt').innerHTML = `<thead><tr><th>${T('Partner', 'Partner')}</th><th>${T('Kontrakt', 'Contract')}</th><th class="r">${T('Kunder', 'Customers')}</th><th class="r">${T('Aktiv i alt', 'Active total')}</th><th class="r">${T('Passiv sidste md', 'Passive last mo')}</th><th class="r">${T('Bonusser i alt', 'Bonuses total')}</th><th class="r">${T('Tjent i alt', 'Earned total')}</th></tr></thead><tbody>`
        + agents.map((g, i) => { const act = sum(base, r => r.agents[i].active), bo = sum(base, r => r.agents[i].bonus), pas = sum(base, r => r.agents[i].passive);
          return `<tr><td>${g.name}</td><td>${C[g.contract].name}</td><td class="r">${Math.round(last.agents[i].customers)}</td><td class="r">${kr(act)}</td><td class="r">${kr(last.agents[i].passive)}</td><td class="r">${kr(bo)}</td><td class="r"><b>${kr(act + pas + bo)}</b></td></tr>`; }).join('') + '</tbody>';
      let y = `<thead><tr><th>${T('År', 'Year')}</th><th class="r">${T('Omsætning', 'Revenue')}</th><th class="r">${T('Provision', 'Commission')}</th><th class="r">${T('Bonusser', 'Bonuses')}</th><th class="r">${T('Direkte udgifter', 'Direct costs')}</th><th class="r">${T('Dækningsbidrag', 'Contribution')}</th><th class="r">${T('Resultat', 'Profit')}</th><th class="r">Miradi</th>${two ? '<th class="r">Hussi</th>' : ''}<th class="r">${T('I MRLN', 'In MRLN')}</th></tr></thead><tbody>`;
      for (let k = 0; k * 12 < months; k++) {
        const rows = base.slice(k * 12, k * 12 + 12), o = rows.map(owner);
        y += `<tr><td>${k + 1}</td><td class="r">${kr(sum(rows, r => r.revenue))}</td><td class="r">${kr(sum(rows, r => r.commission))}</td><td class="r">${kr(sum(rows, r => r.bonus))}</td><td class="r">${kr(sum(rows, r => r.costs))}</td><td class="r">${kr(sum(rows, r => r.contribution))}</td>`
          + `<td class="r ${cls(sum(o, x => x.profit))}">${kr(sum(o, x => x.profit))}</td><td class="r">${kr(sum(o, x => x.m))}</td>${two ? `<td class="r">${kr(sum(o, x => x.h))}</td>` : ''}<td class="r">${kr(sum(o, x => x.kept))}</td></tr>`;
      }
      $('yt').innerHTML = y + '</tbody>';
      $('shbox').style.opacity = two ? 1 : 0.35;
    }
    table();
    bind(['m', 'ch', 'hs', 'sv', 'rt', 'fx', 'qt', 'bo', 'pc', 'em', 'lp', 'sb', 'qp', 're', 'two', 'sh', 'rng', 'gn', 'gh', 'gy', 'gc', 'gs', 'gb', 'gd', 'gp'], run);
    document.addEventListener('langchange', table);
  }
  return { contracts, economics, quota, bonus, owners, sim, ownerMath };
})();
