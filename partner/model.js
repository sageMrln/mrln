// MRLN economics: one source of truth for every number on the site.
// Prices are ex VAT (terms 3.1). Expected-value model: fractional customers, deterministic.
const MRLN = (() => {
  const PACKAGES = {
    basis:    { name: 'Basis',    setup: 1495, month: 299, buildH: 1,  binding: 12, pts: 0.5 },  // sir 7 Dec: ~1 h of work per site incl. feedback; 12-month binding on all
    standard: { name: 'Standard', setup: 2995, month: 449, buildH: 1,  binding: 12, pts: 1 },
    leadmotor: { name: 'Leadmotor', setup: 995, month: 249, buildH: 0, binding: 12, pts: 0.5, addon: true },   // sir 8 Dec: optional add-on to Basis or Standard, also later; included in Plus
    plus:     { name: 'Plus',     setup: 6995, month: 899, buildH: 1,  binding: 12, pts: 2 },   // sir 8 Dec: quota counts value, Plus ~2.1x Standard over 12 months
  };
  const CONTRACTS = {
    hunter:   { name: 'Hunter',   s: 0.9,  m: 0.1,  quota: 8 },    // quota = points per 12 months (Basis 0.5, Standard 1, Plus 2); each contract gives MRLN ~150k kr./yr at quota
    hybrid:   { name: 'Hybrid',   s: 0.5,  m: 0.5,  quota: 13 },   // recommended; proposal was 40/40
    pacifist: { name: 'Pacifist', s: 0.25, m: 0.75, quota: 21 },   // sir 7 Dec: 25/75 keeps MRLN positive even if every seller stops
  };
  // Assumptions - every one is a slider on the site.
  const DEFAULTS = {
    hostPerSite: 4,       // kr/site/month: infra stack, see 100-site page
    serviceMin: 30,       // minutes of update work per site per month (max allowed ~130)
    rate: 0,              // kr/hour for paid labour; 0 = we do it ourselves (sir 7 Dec: our time is not a cost)
    cardPct: 0.015, cardFix: 1.8,   // ordinary EEA card (sales guide)
    empLoad: 0,           // 0.125 if agents are employees (holiday pay on commission)
    churn: 0.03,          // monthly cancellations after binding
    pacifistCare: true,   // updates run on MRLN's own tools, no paid time (sir 7 Dec: partners only sell)
  };
  const card = (amt, a) => amt * a.cardPct + a.cardFix;
  const svc = (con, a) => (con === 'pacifist' && a.pacifistCare ? 0 : a.serviceMin) / 60 * a.rate;

  // Monthly contribution MRLN keeps from one paying customer.
  function perMonth(pkg, con, a = DEFAULTS) {
    const p = PACKAGES[pkg], c = CONTRACTS[con], rev = p.month;
    const agent = rev * c.m, load = agent * a.empLoad;
    const service = svc(con, a);
    const keep = rev - agent - load - card(rev, a) - (p.addon ? 0 : a.hostPerSite + service);   // an add-on rides on an existing site
    return { rev, agent, keep };
  }
  // One-time: setup fee minus agent cut, card fee and build labour.
  function perSetup(pkg, con, a = DEFAULTS) {
    const p = PACKAGES[pkg], c = CONTRACTS[con], rev = p.setup;
    const agent = rev * c.s, load = agent * a.empLoad;
    const keep = rev - agent - load - card(rev, a) - p.buildH * a.rate;
    return { rev, agent, keep };
  }
  // Expected customer lifetime in months: binding, then geometric churn.
  const lifetime = (pkg, a = DEFAULTS) => PACKAGES[pkg].binding + (a.churn > 0 ? 1 / a.churn : 120);
  function lifetimeValue(pkg, con, a = DEFAULTS) {
    const L = lifetime(pkg, a), m = perMonth(pkg, con, a), s = perSetup(pkg, con, a);
    return { months: L, agent: s.agent + m.agent * L, mrln: s.keep + m.keep * L };
  }

  // Average monthly keep for a contract given a package mix.
  const avgKeep = (con, mix, a = DEFAULTS) => Object.keys(PACKAGES).reduce((x, k) => x + (mix[k] || 0) * perMonth(k, con, a).keep, 0);
  // Loyalty tier priced as a share of what those customers gave MRLN over the period: self-funding by construction.
  const loyaltyBonus = (tier, con, mix, a = DEFAULTS, pct = 0.05) => Math.max(0, pct * avgKeep(con, mix, a) * tier.n * tier.years * 12);
  // Instant bonus on a sale: a share of MRLN's expected lifetime contribution from that customer.
  const saleBonus = (pkg, con, a = DEFAULTS, pct = 0) => Math.max(0, pct * lifetimeValue(pkg, con, a).mrln);

  // Seeded randomness so a scenario can be replayed.
  function rngFrom(seed) { let x = seed >>> 0; return () => { x += 0x6D2B79F5; let t = x; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const poisson = (r, l) => { if (l <= 0) return 0; if (l > 30) return Math.max(0, Math.round(l + Math.sqrt(l) * gauss(r))); let k = 0, p = 1; const L = Math.exp(-l); do { k++; p *= r(); } while (p > L); return k - 1; };
  const gauss = r => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
  const binom = (r, n, p) => { if (n > 60) return Math.max(0, Math.min(n, Math.round(n * p + Math.sqrt(n * p * (1 - p)) * gauss(r)))); let k = 0; for (let i = 0; i < n; i++) if (r() < p) k++; return k; };
  const pick = (r, mix) => { let u = r() * Object.values(mix).reduce((x, y) => x + y, 0); for (const k in mix) { u -= mix[k]; if (u <= 0) return k; } return 'standard'; };

  // Multi-agent simulation. agents: [{name, contract, perMonth, mix:{basis,standard,plus}, stopAt}]
  // rules: {quota, ramp, reducedRate, tiers:[{n, years}], loyaltyPct, saleBonusPct, quitP, rng}
  // Without rules.rng the run is the expected value (fractional customers); with it, one random future.
  function simulate(agents, months, a = DEFAULTS, rules = {}) {
    const R = { quota: 24, ramp: 3, reducedRate: 0.5, tiers: [], loyaltyPct: 0.05, saleBonusPct: 0, quitP: 0, ...rules };
    const r = R.rng, rows = [];
    const per = agents.map(ag => ({ ...ag, cohorts: [], sales: [], paid: new Set() }));
    for (let t = 0; t < months; t++) {
      const row = { t, setupRev: 0, mrr: 0, commission: 0, costs: 0, bonus: 0, customers: 0, newSales: 0, agents: [] };
      for (const ag of per) {
        if (r && ag.stopAt == null && R.quitP && r() < R.quitP) ag.stopAt = t;   // partner walks away
        const selling = ag.stopAt == null || t < ag.stopAt;
        const n = selling ? (r ? poisson(r, ag.perMonth) : ag.perMonth) : 0;
        row.newSales += n;
        for (const co of ag.cohorts) if (t - co.t >= PACKAGES[co.pkg].binding) co.n = r ? co.n - binom(r, co.n, a.churn) : co.n * (1 - a.churn);
        const fresh = {};
        if (r) for (let i = 0; i < n; i++) { const k = pick(r, ag.mix); fresh[k] = (fresh[k] || 0) + 1; }
        else for (const k of Object.keys(PACKAGES)) fresh[k] = n * (ag.mix[k] || 0);
        ag.sales.push(Object.keys(fresh).reduce((x, k) => x + fresh[k] * (PACKAGES[k].pts ?? 1), 0));   // quota points this month
        let act = 0, b = 0;
        for (const pkg in fresh) {
          const k = fresh[pkg]; if (!k) continue;
          ag.cohorts.push({ t, pkg, n: k });
          const s = perSetup(pkg, ag.contract, a);
          row.setupRev += s.rev * k; row.commission += s.agent * k * (1 + a.empLoad);
          row.costs += (s.rev - s.agent - s.keep - s.agent * a.empLoad) * k;
          act += s.agent * k; b += saleBonus(pkg, ag.contract, a, R.saleBonusPct) * k;
        }
        // eligibility: rolling 12-month points vs quota (pro rata in year one, waived during ramp)
        const win = ag.sales.slice(-12).reduce((x, y) => x + y, 0);
        const need = t < R.ramp ? 0 : (CONTRACTS[ag.contract].quota ?? R.quota) * Math.min(1, (t + 1) / 12);   // contract quota wins
        if (win + 1e-9 >= need) ag.until = t + 12;   // hitting the quota earns the next 12 months
        const rate = t < R.ramp || t < (ag.until ?? 0) ? 1 : R.reducedRate;
        let rec = 0, cust = 0;
        for (const co of ag.cohorts) {
          if (co.t === t || co.n <= 0) continue;    // first month is billed next month
          const p = PACKAGES[co.pkg];
          row.mrr += p.month * co.n; cust += co.n;
          rec += perMonth(co.pkg, ag.contract, a).agent * rate * co.n;
          row.costs += (card(p.month, a) + (p.addon ? 0 : a.hostPerSite + svc(ag.contract, a))) * co.n;
        }
        row.commission += rec * (1 + a.empLoad);
        for (const tier of R.tiers) {
          const key = tier.n + '/' + tier.years;
          if (ag.paid.has(key)) continue;
          const kept = ag.cohorts.filter(co => t - co.t >= tier.years * 12).reduce((x, co) => x + co.n, 0);
          if (kept + 1e-9 >= tier.n) { ag.paid.add(key); b += loyaltyBonus(tier, ag.contract, ag.mix, a, R.loyaltyPct); }
        }
        row.bonus += b; row.customers += cust;
        row.agents.push({ name: ag.name, contract: ag.contract, active: act, passive: rec, bonus: b, customers: cust, qualified: rate === 1, selling });
      }
      row.revenue = row.setupRev + row.mrr;
      row.contribution = row.revenue - row.commission - row.costs - row.bonus;
      rows.push(row);
    }
    return rows;
  }
  return { PACKAGES, CONTRACTS, DEFAULTS, perMonth, perSetup, lifetime, lifetimeValue, avgKeep, loyaltyBonus, saleBonus, rngFrom, simulate };
})();
if (typeof module !== 'undefined') module.exports = MRLN;
