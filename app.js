/* app.js — telas e interação. Dados ficam só no aparelho (localStorage). */
(function () {
  'use strict';
  const K = window.Core, SP = window.Sprites, T = window.Trofeus, AV = window.Avisos, B = window.Bens, IA = window.IA;
  const { ym, addM, diffM, fmtMes, sum, uid, parseNum, resumo, projecao, valorMes, parcelaN, divida } = K;
  const { spr, logo, LOGOS, esc } = SP;

  /* ---------- dados ---------- */
  const KEY = 'cofre.v1';
  const hoje = () => new Date();
  const M0 = () => K.mesBase(S.cfg, hoje());
  const hojeISO = () => T.iso(hoje());

  function normaliza(raw) {
    const base = K.estadoInicial(hoje());
    if (!raw || !Array.isArray(raw.itens)) return base;
    const S = Object.assign({}, base, raw);
    S.cfg = Object.assign({}, base.cfg, raw.cfg || {});
    S.cfg.faturaBanco = S.cfg.faturaBanco || {};
    ['pagos', 'pagosPessoa', 'aportes'].forEach((k) => (S[k] = raw[k] || {}));
    S.rendas = raw.rendas || base.rendas;
    S.invest = raw.invest || base.invest;
    S.orcGastos = raw.orcGastos || {};
    S.contatos = raw.contatos || {};
    S.entradas = raw.entradas || {};
    ['trof', 'pagoEm', 'flags', 'aprendido', 'tetos', 'iaCache', 'esperas'].forEach((k) => (S[k] = raw[k] || {}));
    S.equip = raw.equip || '';
    S.itens.forEach((i) => { if (i.orc === undefined && (i.cat === 'lazer' || i.cat === 'comida')) i.orc = true; });
    /* migração única: o controle passa a começar em K.INICIO, sem marcações de meses anteriores */
    if (!(raw.cfg || {}).inicio) {
      S.cfg.inicio = K.INICIO;
      ['pagos', 'pagosPessoa', 'aportes', 'orcGastos'].forEach((k) => {
        S[k] = Object.fromEntries(Object.entries(S[k]).filter(([m]) => m >= K.INICIO));
      });
    }
    return S;
  }
  function load() {
    try { return normaliza(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return K.estadoInicial(hoje()); }
  }
  let S = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Não consegui salvar neste navegador'); }
  }

  const ui = { pfil: 'todos', tab: 'home', mes: M0(), cmes: null, filtro: 'todos', donut: 'cat', simIn: null, simOut: null, pendImg: undefined };

  /* ---------- formatação ---------- */
  const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const brl0 = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  const pct = (v) => Math.round(v * 100) + '%';
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const mesNome = (m) => cap(K.MESES[+m.slice(5) - 1]);
  const num1 = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

  const CATS = {
    moto: { n: 'Parcela da moto', ic: 'wheel', c: '#e2622a' },
    seguro: { n: 'Seguro da moto', ic: 'shield', c: '#f3a65a' },
    assinatura: { n: 'Assinaturas', ic: 'tv', c: '#2f8fa8' },
    compra: { n: 'Compras parceladas', ic: 'card', c: '#c2456b' },
    casa: { n: 'Casa e internet', ic: 'wifi', c: '#6aa84f' },
    combustivel: { n: 'Combustível', ic: 'drop', c: '#e6b93f' },
    lazer: { n: 'Lazer', ic: 'dice', c: '#5b7fd1' },
    presente: { n: 'Presentes', ic: 'gift', c: '#cf7fae' },
    imposto: { n: 'Impostos (IPVA)', ic: 'bill', c: '#8a6d4f' },
    comida: { n: 'Mercado e comida', ic: 'sprout', c: '#93a83a' },
    outros: { n: 'Outros', ic: 'bill', c: '#8b8f97' },
    invest: { n: 'Investimentos', ic: 'chest', c: '#2f8a66' },
  };
  const PCOR = ['#f2933f', '#4fb3bf', '#e0617a', '#8fcf5a', '#f2c14e', '#6f9be0', '#d98fb5', '#b98a5a'];

  /* ---------- utilidades de UI ---------- */
  const $app = document.getElementById('app');
  const $sheet = document.getElementById('sheet');
  const $toast = document.getElementById('toast');
  let toastT;
  function toast(msg) {
    $toast.textContent = msg; $toast.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => $toast.classList.remove('on'), 2200);
  }
  function applyTheme() {
    const t = S.cfg.tema === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : S.cfg.tema;
    document.documentElement.dataset.theme = t;
    document.documentElement.dataset.skin = S.equip || '';
    document.documentElement.dataset.brilho = S.trof && S.trof.res4s ? '1' : '';
    const mt = document.querySelector('meta[name=theme-color]');
    if (mt) mt.content = t === 'dark' ? '#131211' : '#f4f3f1';
  }
  matchMedia('(prefers-color-scheme: light)').addEventListener && matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);

  function openSheet(html) {
    $sheet.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>';
    $sheet.classList.add('open');
    const f = $sheet.querySelector('form');
    if (f) vis(f);
  }
  function closeSheet() { $sheet.classList.remove('open'); $sheet.innerHTML = ''; ui.pendImg = undefined; }
  $sheet.addEventListener('click', (e) => { if (e.target === $sheet) closeSheet(); });

  function vis(form) {
    form.querySelectorAll('[data-show]').forEach((el) => {
      const [k, v] = el.dataset.show.split('=');
      const f = form.elements[k];
      let cur = '';
      if (f && f.length && f[0] && f[0].type === 'radio') cur = (Array.from(f).find((x) => x.checked) || {}).value;
      else if (f && f.type === 'checkbox') cur = f.checked ? 'on' : '';
      else if (f) cur = f.value;
      el.hidden = !v.split('|').includes(cur);
    });
  }

  /* ---------- sprites no nav ---------- */
  const TABS = [
    ['home', 'Início', 'casa'], ['cartao', 'Cartão', 'cartao'], ['contas', 'Contas', 'conta'], ['sim', 'Simular', 'dado'], ['invest', 'Investir', 'barras'],
  ];

  /* ---------- helpers de dados ---------- */
  const pessoas = () => {
    const set = [S.cfg.eu];
    (S.cfg.pessoas || []).concat(S.itens.filter((i) => i.pessoa).map((i) => i.pessoa)).forEach((p) => { if (p && !set.includes(p)) set.push(p); });
    return set;
  };
  const pcor = (n) => PCOR[pessoas().indexOf(n) % PCOR.length];
  function cartaoMesPadrao() {
    const h = hoje(); const m = M0();
    if (ym(h) < m) return m;
    const pago = (S.pagos[m] || {}).__fatura;
    return h.getDate() <= S.cfg.vence && !pago ? m : addM(m, 1);
  }
  const cartaoMes = () => ui.cmes || cartaoMesPadrao();
  const dueDate = (m) => new Date(+m.slice(0, 4), +m.slice(5) - 1, S.cfg.vence);
  const closeDate = (m) => { const c = S.cfg.vence > S.cfg.fecha ? m : addM(m, -1); return new Date(+c.slice(0, 4), +c.slice(5) - 1, S.cfg.fecha); };
  const dd = (d) => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  const pagoDe = (m, id) => !!((S.pagos[m] || {})[id]);
  const GRUPOS = { moto: 'Moto', cartao: 'Cartão de crédito', casa: 'Casa e internet', dia: 'Dia a dia', eventos: 'Presentes e eventos', outros: 'Outros' };
  const grupoDe = (i) => i.forma === 'cartao' ? 'cartao' : /moto/i.test(i.nome) ? 'moto' : i.cat === 'casa' ? 'casa'
    : ['combustivel', 'lazer', 'comida'].includes(i.cat) ? 'dia' : ['presente', 'imposto'].includes(i.cat) || i.rec === 'anual' ? 'eventos' : 'outros';
  function pagRes(m) {
    const its = resumo(S, m).meu.filter((i) => !i.orc);
    const tot = sum(its.map(valorMes)), pago = sum(its.filter((i) => pagoDe(m, i.id)).map(valorMes));
    return { its, tot, pago, falta: Math.max(0, tot - pago), tudo: its.length > 0 && its.every((i) => pagoDe(m, i.id)) };
  }
  const gastosLivres = (m) => S.orcGastos[m] || [];
  const totLivre = (m) => sum(gastosLivres(m).map((g) => g.v));
  const prazoDe = (m, id) => { const it = S.itens.find((x) => x.id === id); return it && it.forma === 'conta' ? T.vencimento(S, it, m) : T.venceFatura(S, m); };
  /* guarda o dia do pagamento; se marcar depois do vencimento, pergunta se pagou em dia */
  function datarPagos(m, ids, v) {
    const de = (S.pagoEm[m] = S.pagoEm[m] || {});
    if (!v) return ids.forEach((id) => delete de[id]);
    const h = hojeISO(), novos = ids.filter((id) => !pagoDe(m, id));
    const tarde = novos.map((id) => prazoDe(m, id)).filter((p) => p < h).sort();
    const emDia = tarde.length > 0 && confirm('Venceu em ' + tarde[0].slice(8) + '/' + tarde[0].slice(5, 7) + '. Você pagou até o vencimento?\n\nOK = paguei em dia · Cancelar = paguei atrasado');
    novos.forEach((id) => { const p = prazoDe(m, id); de[id] = emDia && p < h ? p : h; });
  }
  function setPagos(m, ids, v) { S.pagos[m] = S.pagos[m] || {}; ids.forEach((id) => {
    if (!!S.pagos[m][id] === !!v) return;
    const it = S.itens.find((x) => x.id === id);
    if (it && it.prog) it.prog.pago = Math.max(0, Math.min(it.prog.total, Math.round((it.prog.pago + (v ? 1 : -1) * valorMes(it)) * 100) / 100));
    if (v) S.pagos[m][id] = true; else delete S.pagos[m][id];
  }); }

  /* =====================================================================
     TELAS
     ===================================================================== */
  function vTop() {
    const t = { home: 'Visão geral', cartao: 'Cartão de crédito', contas: 'Contas e dívidas', sim: 'Vale a pena?', invest: 'Investimentos', trofeus: 'Troféus' }[ui.tab];
    const lv = T.nivel(T.xp(S)), seq = tem('chama') ? T.contexto(S, hoje()).faturas : 0;
    return '<header class="top">' + spr('hero', 4) + '<div class="grow"><h1 class="hi cut">' + t + '</h1><div class="subt">' + (tem('coroa') ? '<span class="coroa">' + spr('crown', 2) + '</span>' : '') + (S.cfg.nome ? 'Olá, ' + esc(S.cfg.nome) : 'Cofre') +
      (seq ? '<span class="seq">' + spr('fogo', 2) + seq + '</span>' : '') + '</div></div>' +
      '<button class="ico trofbtn" data-act="tab" data-t="trofeus" aria-label="Troféus, nível ' + lv.n + '">' + spr('trophy', 3) + '<b>' + lv.n + '</b></button>' +
      '<button class="ico" data-act="cfg" aria-label="Ajustes">' + spr('gear', 3) + '</button></header>';
  }
  function vMes(k) {
    const m = k === 'cmes' ? cartaoMes() : ui.mes;
    return '<div class="mes"><button data-act="mes" data-k="' + k + '" data-d="-1"' + (m <= S.cfg.inicio ? ' disabled' : '') + ' aria-label="Mês anterior">' + spr('esq', 3) + '</button>' +
      '<button data-act="mes" data-k="' + k + '" data-d="0" aria-label="Voltar ao mês atual">' + esc(cap(fmtMes(m, true))) + '</button>' +
      '<button data-act="mes" data-k="' + k + '" data-d="1" aria-label="Próximo mês">' + spr('dir', 3) + '</button></div>';
  }
  function vNav() {
    return '<nav class="nav" aria-label="Seções"><div class="nav-in">' + TABS.map((t) =>
      '<button data-act="tab" data-t="' + t[0] + '" class="' + (ui.tab === t[0] ? 'on' : '') + '"' + (ui.tab === t[0] ? ' aria-current="page"' : '') + '>' + spr(t[2], 3) + '<span>' + t[1] + '</span></button>').join('') +
      '</div><button class="tab-fab" data-act="add" aria-label="Adicionar">' + spr('plus', 4) + '</button></nav>';
  }

  /* ---------- donut ---------- */
  function donutHTML(r, modo) {
    let parts = [];
    if (modo === 'cat') {
      Object.keys(r.porCat).forEach((c) => { if (r.porCat[c] > 0.005) parts.push({ n: (CATS[c] || CATS.outros).n, v: r.porCat[c], c: (CATS[c] || CATS.outros).c }); });
      if (r.invest > 0) parts.push({ n: 'Investimentos', v: r.invest, c: CATS.invest.c });
    } else {
      parts = [
        { n: 'Cartão (minha parte)', v: r.cartaoMeu, c: '#c2456b' },
        { n: 'Débito, Pix e boletos', v: r.debito, c: '#e2622a' },
        { n: 'Investimentos', v: r.invest, c: CATS.invest.c },
      ].filter((p) => p.v > 0.005);
    }
    parts.sort((a, b) => b.v - a.v);
    if (r.sobra > 0.005) parts.push({ n: 'Sobra (livre p/ lazer)', v: r.sobra, c: 'var(--sobra)' });
    const tot = Math.max(sum(parts.map((p) => p.v)), r.renda, 1);
    const R = 46, C = 2 * Math.PI * R;
    let acc = 0;
    const segs = parts.map((p) => {
      const len = Math.max(0, (C * p.v) / tot - 1.6);
      const s = '<circle class="seg-c" cx="60" cy="60" r="' + R + '" fill="none" stroke="' + p.c + '" stroke-width="14" stroke-dasharray="' + len.toFixed(2) + ' ' + (C - len).toFixed(2) + '" stroke-dashoffset="' + (-acc).toFixed(2) + '"/>';
      acc += (C * p.v) / tot;
      return s;
    }).join('');
    const svg = '<svg viewBox="0 0 120 120" role="img" aria-label="Gráfico de rosca dos gastos"><g transform="rotate(-90 60 60)">' +
      '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="var(--bg2)" stroke-width="14"/>' + segs + '</g>' +
      '<text x="60" y="49" text-anchor="middle" class="dl">Gasto no mês</text>' +
      '<text x="60" y="64" text-anchor="middle" class="dv">' + esc(brl0(r.gastos)) + '</text>' +
      '<text x="60" y="77" text-anchor="middle" class="dl">Renda ' + esc(brl0(r.renda)) + '</text></svg>';
    const leg = parts.map((p) => '<div class="it"><i style="background:' + p.c + '"></i><span class="nm">' + esc(p.n) + '</span><span class="lv">' + brl(p.v) + '</span><b>' + Math.round((p.v / tot) * 100) + '%</b></div>').join('');
    return '<div class="donut">' + svg + '<div class="legend">' + leg + '</div></div>';
  }

  /* ---------- mapa do ano ---------- */
  function yearHTML(proj) {
    const W = 336, H = 120, top = 8, bot = 96, bw = 20;
    const vals = proj.map((r) => r.sobra);
    const mx = Math.max(1, ...vals), mn = Math.min(0, ...vals);
    const y0 = top + ((bot - top) * mx) / (mx - mn);
    const sc = (bot - top) / (mx - mn);
    const ev = new Set(S.itens.filter((i) => ehMeu(i) && !i.antecipa && (i.rec === 'anual' || i.rec === 'unico')).flatMap((i) => proj.filter((r) => K.ativo(i, r.m)).map((r) => r.m)));
    let g = '<line x1="0" x2="' + W + '" y1="' + y0.toFixed(1) + '" y2="' + y0.toFixed(1) + '" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 3"/>';
    proj.forEach((r, i) => {
      const x = 4 + i * 27.5;
      const h = Math.abs(r.sobra) * sc;
      const col = r.sobra < 0 ? 'var(--bad)' : r.sobra < r.min ? 'var(--warn)' : 'var(--good)';
      const y = r.sobra >= 0 ? y0 - h : y0;
      const sel = r.m === ui.mes ? ' stroke="var(--ink)" stroke-width="2"' : '';
      g += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw + '" rx="4" height="' + Math.max(2, h).toFixed(1) + '" fill="' + col + '"' + sel + '/>';
      g += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle">' + K.MES3[+r.m.slice(5) - 1].charAt(0).toUpperCase() + '</text>';
      if (ev.has(r.m)) g += '<rect x="' + (x + bw / 2 - 2).toFixed(1) + '" y="' + (H - 6) + '" width="4" height="4" fill="var(--accent)"/>';
    });
    return '<div class="year"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sobra prevista em cada mês dos próximos 12 meses">' + g + '</svg></div>' +
      '<div class="bars-note"><span><i style="background:var(--good)"></i>tranquilo</span><span><i style="background:var(--warn)"></i>apertado</span><span><i style="background:var(--bad)"></i>no vermelho</span><span><i style="background:var(--accent)"></i>evento no mês</span></div>';
  }

  /* ---------- alertas ---------- */
  function maisPesados(r) {
    return r.meu.slice().sort((a, b) => valorMes(b) - valorMes(a)).filter((i) => i.rec === 'anual' || i.rec === 'unico').slice(0, 3).map((i) => i.nome).join(', ');
  }
  function alertas() {
    const out = [];
    const h = hoje(), cfg = S.cfg, m0 = M0();
    const hd = new Date(h.getFullYear(), h.getMonth(), h.getDate());
    const dias = Math.round((dueDate(m0) - hd) / 864e5);
    if (!pagoDe(m0, '__fatura') && dias >= 0 && dias <= 7) {
      const r = resumo(S, m0);
      out.push({ t: dias <= 3 ? 'bad' : 'warn', ic: 'card', titulo: 'Pague a fatura até ' + (dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : 'dia ' + cfg.vence),
        desc: 'Dia ' + cfg.vence + ': ' + brl(r.cartaoTotal) + ' no total, sua parte ' + brl(r.cartaoMeu) + '.' });
    }
    const proj = projecao(S, m0, 12);
    proj.filter((r) => r.sobra < 0).slice(0, 3).forEach((r) => {
      const p = maisPesados(r);
      out.push({ t: 'bad', ic: 'flame', titulo: mesNome(r.m) + ' fecha no vermelho', desc: 'Faltam ' + brl(-r.sobra) + (p ? '. Pesam: ' + p + '.' : '.') });
    });
    proj.filter((r) => r.sobra >= 0 && r.sobra < r.min).slice(0, 2).forEach((r) => {
      const p = maisPesados(r);
      out.push({ t: 'warn', ic: 'flame', titulo: mesNome(r.m) + ' vai ficar apertado', desc: 'Sobra só ' + brl(r.sobra) + (p ? '. Pesam: ' + p + '.' : '.') });
    });
    const res = saldoReserva(), meta = metaReserva();
    if (res < meta) out.push({ t: res < meta / 4 ? 'warn' : 'info', ic: 'shield', titulo: 'Reserva em ' + pct(res / meta) + ' da meta', desc: 'Meta de ' + S.cfg.metaSalarios + ' salários: ' + brl0(meta) + '. Faltam ' + brl0(meta - res) + '.' });
    const uso = cfg.limite ? (cfg.limite - cfg.limiteDisp) / cfg.limite : 0;
    if (uso > 0.85) out.push({ t: 'warn', ic: 'card', titulo: 'Limite do cartão quase no fim', desc: 'Você usou ' + pct(uso) + ' do limite.' });
    [m0, addM(m0, 1)].forEach((m) => {
      S.itens.filter((i) => ehMeu(i) && !i.antecipa && (i.rec === 'anual' || i.rec === 'unico') && K.ativo(i, m)).slice(0, 2).forEach((i) => {
        if (m === ym(hoje()) && i.dia && i.dia < hoje().getDate()) return;
        out.push({ t: 'info', ic: 'gift', titulo: i.nome + ' em ' + K.MESES[+m.slice(5) - 1], desc: (i.est ? 'Valor estimado ' : 'Valor ') + brl(i.valor) + (i.dia ? ' · dia ' + i.dia : '') + '.' });
      });
    });
    return out;
  }

  /* ---------- reserva, troféus e avisos ---------- */
  const saldoReserva = () => sum(S.invest.filter((i) => i.tipo === 'reserva').map((i) => i.saldo));
  const metaReserva = () => Math.max(1, T.salario(S) * S.cfg.metaSalarios);
  function mesesAteMeta() {
    const rs = S.invest.filter((i) => i.tipo === 'reserva');
    if (!sum(rs.map((i) => i.aporte))) return 0;
    const meta = metaReserva(), rm = K.rendMensal(S.cfg);
    const saldos = rs.map((i) => i.saldo);
    for (let k = 1; k <= 600; k++) {
      rs.forEach((i, j) => { saldos[j] = saldos[j] * (i.rend ? 1 + rm : 1) + i.aporte; });
      if (sum(saldos) >= meta) return k;
    }
    return 0;
  }
  const tem = (poder) => { const p = T.PODERES.find((x) => x.id === poder); return !!(p && S.trof[p.de]); };
  function marca(f) { if (!S.flags[f]) { S.flags[f] = true; save(); } }

  const medalha = (t, on) => '<span class="medalha ' + t.tier + (on ? '' : ' off') + '">' + spr(on || t.pct > 0 ? t.ic : 'lock', 3) + '</span>';
  const fmtProg = (t) => t.fmt === 'brl' ? brl0(Math.min(t.atual, t.alvo)) + ' de ' + brl0(t.alvo) : t.fmt === 'pct' ? Math.floor(t.atual) + '% de ' + t.alvo + '%' : t.alvo > 1 ? Math.min(t.atual, t.alvo) + ' de ' + t.alvo : '';
  function linhaTrofeu(t) {
    const on = !!t.em;
    return '<div class="trof' + (on ? ' on' : '') + '">' + medalha(t, on) + '<div class="grow"><div class="row sp"><b>' + esc(t.nome) + '</b><span class="tier ' + t.tier + '">' + T.TIER[t.tier].n + '</span></div>' +
      '<div class="xs mut">' + esc(t.desc) + '</div>' +
      (on ? '<div class="xs good">Desbloqueado em ' + t.em.slice(8) + '/' + t.em.slice(5, 7) + '/' + t.em.slice(0, 4) + ' · +' + T.TIER[t.tier].xp + ' XP</div>'
        : (fmtProg(t) ? '<div class="bar thin"><i style="width:' + (t.pct * 100).toFixed(1) + '%"></i></div><div class="xs mut">' + fmtProg(t) + '</div>' : '')) + '</div></div>';
  }
  function cardNivel() {
    const todos = T.avaliar(S, hoje()), pontos = T.xp(S), lv = T.nivel(pontos);
    const prox = todos.filter((t) => !t.em && t.id !== 'platina').sort((a, b) => b.pct - a.pct || T.TIER[a.tier].xp - T.TIER[b.tier].xp).slice(0, 2);
    return '<section class="card"><div class="row sp"><h2>Nível ' + lv.n + ': ' + esc(lv.nome) + '</h2><button class="btn sm ghost" data-act="tab" data-t="trofeus">Troféus</button></div>' +
      '<div class="bar a mt"><i style="width:' + (lv.pct * 100).toFixed(1) + '%"></i></div><div class="xs mut" style="margin-top:6px">' + pontos + ' XP' + (lv.prox ? ' · faltam ' + (lv.prox - pontos) + ' para ' + esc(lv.proxNome) : '') + ' · ' + todos.filter((t) => t.em).length + ' de ' + todos.length + ' troféus</div>' +
      (prox.length ? '<div class="sm mut mt">Mais perto de desbloquear</div>' + prox.map(linhaTrofeu).join('') : '') + '</section>';
  }
  function vTrofeus() {
    const todos = T.avaliar(S, hoje()), pontos = T.xp(S), lv = T.nivel(pontos), n = todos.filter((t) => t.em).length;
    let h = '<section class="card hero"><div class="row"><span class="nivel">' + lv.n + '</span><div class="grow"><h2>' + esc(lv.nome) + '</h2><div class="sm">' + pontos + ' XP · ' + n + ' de ' + todos.length + ' troféus</div></div></div>' +
      '<div class="bar mt"><i style="width:' + (lv.pct * 100).toFixed(1) + '%"></i></div><div class="xs" style="margin-top:6px">' + (lv.prox ? 'Faltam ' + (lv.prox - pontos) + ' XP para o nível ' + (lv.n + 1) + ', ' + esc(lv.proxNome) : 'Nível máximo') + '</div></section>';

    h += '<section class="card"><h2>Recompensas</h2><div class="sm mut">Alguns troféus liberam temas e efeitos no app.</div><div class="temas mt">' + T.TEMAS.map((x) => {
      const ok = !x.de || !!S.trof[x.de], de = todos.find((t) => t.id === x.de);
      return '<button class="tema' + (S.equip === x.id ? ' on' : '') + '" ' + (ok ? 'data-act="equipar" data-v="' + x.id + '"' : 'disabled') + ' aria-pressed="' + (S.equip === x.id) + '"><span style="background:' + x.cor + '">' + spr(ok ? x.ic : 'lock', 3) + '</span><b>' + x.nome + '</b><small>' + (ok ? (S.equip === x.id ? 'em uso' : 'usar') : esc(de.nome)) + '</small></button>';
    }).join('') + '</div><div class="list">' + T.PODERES.map((x) => {
      const ok = !!S.trof[x.de], de = todos.find((t) => t.id === x.de);
      return '<div class="poder' + (ok ? '' : ' off') + '"><span class="pk">' + spr(ok ? x.ic : 'lock', 3) + '</span><div><b>' + x.nome + '</b><div class="xs mut">' + x.efeito + '. ' + (ok ? 'Ativo.' : 'Libera com “' + esc(de.nome) + '”.') + '</div></div></div>';
    }).join('') + '</div></section>';

    const cats = [...new Set(todos.map((t) => t.cat))];
    cats.forEach((c) => {
      const its = todos.filter((t) => t.cat === c);
      h += '<section class="card"><div class="row sp"><h2>' + c + '</h2><span class="sm mut">' + its.filter((t) => t.em).length + '/' + its.length + '</span></div>' + its.map(linhaTrofeu).join('') + '</section>';
    });
    return h;
  }

  const quando = (x) => x.dias < 0 ? 'atrasada há ' + -x.dias + (x.dias === -1 ? ' dia' : ' dias') : x.dias === 0 ? 'vence hoje' : x.dias === 1 ? 'vence amanhã' : 'vence em ' + x.dias + ' dias';
  function faixaUrgente() {
    const ag = AV.agenda(S, hoje());
    const urg = ag.filter((x) => x.dias <= 3);
    const h = hoje(), junto = ag.filter((x) => x.id !== '__fatura' && x.data.slice(0, 7) === ym(h) && x.dias > 3);
    let out = '';
    if (urg.length) {
      const atras = urg.some((x) => x.dias < 0);
      out += '<div class="aviso ' + (atras ? 'bad' : 'warn') + '">' + spr('bell', 3) + '<div><b>' + (urg.length === 1 ? esc(urg[0].nome) + ' ' + quando(urg[0]) : urg.length + ' contas ' + (atras ? 'atrasadas ou vencendo' : 'vencendo')) + '</b><div class="xs">' + brl(sum(urg.map((x) => x.valor))) + '</div></div></div>';
    }
    if (h.getDate() >= S.cfg.diaPagar && junto.length) out += '<div class="aviso warn">' + spr('bell', 3) + '<div><b>Dia de pagar: leve junto</b><div class="xs">' + junto.map((x) => esc(x.nome)).join(', ') + ' · ' + brl(sum(junto.map((x) => x.valor))) + '</div></div></div>';
    return out;
  }
  function cardVencimentos() {
    const ag = AV.agenda(S, hoje()).slice(0, 4);
    return '<section class="card"><div class="row sp"><h2>Próximos vencimentos</h2></div>' +
      (ag.length ? '<div class="list">' + ag.map((x) => {
        const it = S.itens.find((i) => i.id === x.id);
        const antecipe = it && it.dia > S.cfg.diaPagar ? ' · pague junto dia ' + S.cfg.diaPagar : '';
        return '<div class="venc"><span class="data ' + (x.dias < 0 ? 'bad' : x.dias <= 3 ? 'warn' : '') + '"><b>' + x.data.slice(8) + '</b>' + K.MES3[+x.data.slice(5, 7) - 1] + '</span><div class="grow"><b>' + esc(x.nome) + '</b><div class="xs mut">' + brl(x.valor) + ' · ' + quando(x) + antecipe + '</div></div>' +
          '<button class="btn sm ghost" data-act="agpg" data-id="' + x.id + '" data-m="' + x.m + '">Paguei</button></div>';
      }).join('') + '</div>' : '<div class="empty">Nada pendente.</div>') +
      '<button class="btn block mt" data-act="ics">' + spr('bell', 2) + 'Criar lembretes no Calendário</button>' +
      '<div class="note mt">Os lembretes tocam mesmo com o Cofre fechado. Salve o arquivo, abra e toque em “Adicionar Todos”.</div></section>';
  }
  function criarLembretes() {
    const f = new File([AV.ics(S, hoje())], 'cofre-lembretes.ics', { type: 'text/calendar' });
    const baixar = () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
    marca('lembretes'); render();
    if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch((e) => { if (e.name !== 'AbortError') baixar(); });
    else baixar();
  }

  /* aviso de troféu desbloqueado, um de cada vez */
  const fila = [];
  let premioT = null;
  function premiar(novos) {
    if (!novos.length) return;
    const raros = novos.filter((t) => t.tier === 'suprema' || t.tier === 'platina'), comuns = novos.filter((t) => !raros.includes(t));
    raros.forEach((t) => fila.push({ t }));
    if (comuns.length > 2) fila.push({ varios: comuns });
    else comuns.forEach((t) => fila.push({ t }));
    const pontos = T.xp(S), depois = T.nivel(pontos).n, antes = T.nivel(pontos - sum(novos.map((t) => T.TIER[t.tier].xp))).n;
    if (depois > antes) fila.push({ nivel: T.nivel(pontos) });
    if (!premioT) proximoPremio();
  }
  function proximoPremio() {
    const el = document.getElementById('premio'), p = fila.shift();
    clearTimeout(premioT); premioT = null;
    if (!p) { el.className = ''; el.innerHTML = ''; return; }
    let html, grande = false;
    if (p.nivel) html = '<span class="nivel">' + p.nivel.n + '</span><div><small>Subiu de nível</small><b>' + esc(p.nivel.nome) + '</b></div>';
    else if (p.varios) html = medalha(p.varios[0], true) + '<div><small>' + p.varios.length + ' troféus desbloqueados</small><b>' + p.varios.map((t) => esc(t.nome)).join(', ') + '</b></div>';
    else { grande = p.t.tier === 'suprema' || p.t.tier === 'platina'; html = medalha(p.t, true) + '<div><small>Troféu ' + T.TIER[p.t.tier].n.toLowerCase() + ' desbloqueado</small><b>' + esc(p.t.nome) + '</b><span>' + esc(p.t.desc) + ' · +' + T.TIER[p.t.tier].xp + ' XP</span></div>'; }
    el.innerHTML = '<button data-act="premio-ok">' + html + '</button>';
    el.className = 'on' + (grande ? ' grande' : '');
    if (grande || (p.t && p.t.tier === 'ouro') || p.nivel) confete();
    premioT = setTimeout(proximoPremio, grande ? 9000 : 3800);
  }
  function confete() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div'); box.className = 'confete'; box.setAttribute('aria-hidden', 'true');
    const cores = ['#f07a3c', '#4fbb82', '#e8ab45', '#5bb4cc', '#f07167', '#fff'];
    for (let i = 0; i < 70; i++) {
      const p = document.createElement('i');
      p.style.cssText = 'left:' + Math.random() * 100 + '%;background:' + cores[i % cores.length] + ';animation-delay:' + Math.random() * 0.5 + 's;animation-duration:' + (1.6 + Math.random() * 1.4) + 's';
      box.appendChild(p);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 3800);
  }
  const festa = (m, antes) => { if (!antes && pagRes(m).tudo && tem('confete')) confete(); };
  /* número no ícone do app (onde o sistema permitir) */
  function selo() {
    if (!navigator.setAppBadge) return;
    const n = AV.agenda(S, hoje()).filter((x) => x.dias <= 0).length;
    (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
  }

  /* ---------- INÍCIO ---------- */
  function vHome() {
    const m = ui.mes, r = resumo(S, m), cfg = S.cfg;
    const vida = r.renda ? Math.max(0, Math.min(1, r.sobra / r.renda)) : 0;
    const cls = r.sobra < 0 ? 'b' : r.sobra < r.min ? 'w' : '';
    const est = r.sobra < 0 ? 'O mês fecha no vermelho' : r.sobra < r.min ? 'Mês apertado' : 'Mês sob controle';
    const pg = K.diaUtil(m, cfg.diaUtilPgto);
    const uso = cfg.limite ? (cfg.limite - cfg.limiteDisp) / cfg.limite : 0;
    const reserva = sum(S.invest.filter((i) => i.tipo === 'reserva').map((i) => i.saldo));
    const subs = r.meu.filter((i) => i.cat === 'assinatura');
    const al = alertas();
    const proj = projecao(S, M0(), 12);
    const dv = dueDate(m);

    const d = '<section class="card"><div class="row sp"><h2>Para onde vai o dinheiro</h2></div>' +
      '<div class="seg mt" role="tablist"><button data-act="donut" data-v="cat" class="' + (ui.donut === 'cat' ? 'on' : '') + '">Por categoria</button><button data-act="donut" data-v="pag" class="' + (ui.donut === 'pag' ? 'on' : '') + '">Cartão x débito</button></div>' +
      donutHTML(r, ui.donut) + '</section>';

    /* primeiro uso: app vazio, oferece importar o arquivo de dados */
    if (!S.itens.length && !S.rendas.length) {
      return '<section class="card"><h2>Bem-vindo ao Cofre</h2><div class="note mt">O app está vazio. Se você já tem o seu arquivo de dados, importe e tudo aparece de uma vez. Ele fica só neste aparelho.</div>' +
        '<div class="mt"><span class="btn fileb">Importar meus dados<input type="file" accept=".json,application/json" data-act="imp-file"></span></div>' +
        '<div class="note mt2">Sem arquivo? Use o botão + para lançar contas e os Ajustes para informar salário e cartão.</div></section>';
    }

    let h = faixaUrgente() + d + '<section class="card hero sobra"><div class="row sp"><h2>Sobra do mês</h2><span class="sm mut">' + esc(cap(K.MES3[+m.slice(5) - 1])) + '</span></div>' +
      '<div class="big ' + (r.sobra < 0 ? 'bad' : '') + '">' + brl(r.sobra) + '</div>' +
      '<div class="hp"><div class="bar ' + cls + '" role="progressbar" aria-valuenow="' + Math.round(vida * 100) + '" aria-valuemin="0" aria-valuemax="100" aria-label="Sobra em relação à renda"><i style="width:' + (vida * 100).toFixed(1) + '%"></i></div></div>' +
      '<div class="sm mt">' + est + '</div>' +
      '<div class="trio"><div><div class="l">Renda</div><div class="v">' + brl0(r.renda) + '</div></div><div><div class="l">Gastos</div><div class="v">' + brl0(r.gastos) + '</div></div><div><div class="l">Investido</div><div class="v">' + brl0(r.invest) + '</div></div></div>' +
      '<div class="xs mut mt">Salário cai por volta do dia ' + pg + ' (' + cfg.diaUtilPgto + 'º dia útil)' + (r.rendaFora > 0 ? ' · freela de ' + brl0(r.rendaFora) + ' não entra na conta' : '') + '</div></section>';

    h += cardEntradas(m) + cardVencimentos() + cardNivel();

    const orcB = r.orc, orcG = totLivre(m), orcR = orcB - orcG;
    h += '<section class="card"><div class="row sp"><h2>Lazer e gastos livres</h2><button class="btn sm" data-act="gasto-add">+ Gastei</button></div>' +
      '<div class="note" style="margin-top:2px">Não é conta fixa: é o que sobra na conta para lanche, passeio e imprevistos. Estimativa de ' + brl0(orcB) + ' por mês (' + esc(K.MES3[+m.slice(5) - 1]) + ').</div>' +
      '<div class="num" style="font-size:26px;margin:10px 0 6px">' + (orcR >= 0 ? brl(orcR) + ' <span class="mut sm" style="font-weight:600">ainda dentro da estimativa</span>' : brl(-orcR) + ' <span class="bad sm" style="font-weight:600">acima da estimativa</span>') + '</div>' +
      '<div class="bar ' + (orcR < 0 ? 'b' : orcG > orcB * 0.8 ? 'w' : 'i') + '"><i style="width:' + Math.min(100, orcB ? orcG / orcB * 100 : 0).toFixed(0) + '%"></i></div>' +
      '<div class="xs mut" style="margin-top:6px">Gasto até agora: ' + brl(orcG) + '</div>' +
      (gastosLivres(m).length ? '<div class="list">' + gastosLivres(m).slice().reverse().map((g) => '<div class="li"><div class="li-main" style="grid-template-columns:1fr auto"><span class="t">' + esc(g.desc || 'Gasto') + '</span><span class="val">' + brl(g.v) + '</span></div><button class="btn sm ghost" data-act="gasto-del" data-id="' + g.id + '" aria-label="Remover gasto">Remover</button></div>').join('') + '</div>' : '') + '</section>';
    const pr0 = pagRes(m);
    h += '<button class="card" data-act="tab" data-t="contas" style="display:block;width:100%;text-align:left"><div class="row sp"><h2>Pagamentos do mês</h2><span class="xs mut">ver detalhes ›</span></div>' +
      (pr0.tudo ? '<div class="ok-banner mt">Todas as contas do mês estão pagas ✓</div>' : '<div class="mt"></div>') + barraPago(pr0.pago, pr0.falta) + '</button>';
    h += '<div class="tiles">' +
      '<button class="tile" data-act="tab" data-t="cartao"><div class="l">' + spr('card', 2) + 'Minha fatura</div><div class="v">' + brl(r.cartaoMeu) + '</div><div class="s">' + (pagoDe(m, '__fatura') ? 'paga' : 'vence ' + dd(dv)) + '</div></button>' +
      '<button class="tile" data-act="limite"><div class="l">' + spr('coin', 2) + 'Limite livre</div><div class="v">' + brl(cfg.limiteDisp) + '</div><div class="bar thin ' + (uso > 0.85 ? 'b' : uso > 0.7 ? 'w' : 'i') + '" style="margin:4px 3px"><i style="width:' + (uso * 100).toFixed(0) + '%"></i></div><div class="s">de ' + brl0(cfg.limite) + '</div></button>' +
      '<button class="tile" data-act="tab" data-t="cartao"><div class="l">' + spr('star', 2) + 'A receber</div><div class="v">' + brl(r.aReceber) + '</div><div class="s">de outros no cartão</div></button>' +
      '<button class="tile" data-act="tab" data-t="invest"><div class="l">' + spr('shield', 2) + 'Reserva</div><div class="v">' + brl0(reserva) + '</div><div class="s">de ' + brl0(metaReserva()) + '</div></button></div>';

    h += '<section class="card"><div class="row sp"><h2>Assinaturas</h2><button class="btn sm ghost" data-act="tab" data-t="contas">Ver todas</button></div>';
    if (subs.length) {
      h += '<div class="subs">' + subs.map((i) => '<button class="sub" data-act="edit-item" data-id="' + i.id + '">' + logo(i, 52) + '<span class="n">' + esc(i.nome) + '</span><span class="p">' + brl(valorMes(i)) + '</span></button>').join('') + '</div>' +
        '<div class="row sp mt"><span class="sm mut">Total por mês</span><b class="num">' + brl(sum(subs.map(valorMes))) + '</b></div>';
    } else h += '<div class="empty">Nenhuma assinatura neste mês.</div>';
    h += '</section>';

    h += '<section class="card"><h2>Alertas</h2>' + (al.length ? al.map((a) => '<div class="q ' + a.t + '">' + spr(a.ic, 3) + '<div><div class="t">' + esc(a.titulo) + '</div><div class="d">' + esc(a.desc) + '</div></div></div>').join('') :
      '<div class="empty">' + spr('star', 4) + 'Tudo tranquilo por enquanto.</div>') + '</section>';

    h += '<section class="card"><h2>Mapa dos próximos 12 meses</h2><div class="sm mut">Quanto sobra em cada mês, já com presentes, IPVA e parcelas.</div><div class="mt">' + yearHTML(proj) + '</div></section>';
    return h;
  }

  /* ---------- CARTÃO ---------- */
  function vCartao() {
    const m = cartaoMes(), r = resumo(S, m), cfg = S.cfg;
    const eu = cfg.eu;
    const cd = closeDate(m), dv = dueDate(m);
    const fechada = hoje() > cd;
    const uso = cfg.limite ? (cfg.limite - cfg.limiteDisp) / cfg.limite : 0;
    const banco = cfg.faturaBanco[m];
    const pagaFat = pagoDe(m, '__fatura');
    const filtro = ui.filtro;
    const P = pessoas();
    const items = r.cartaoAll.filter((i) => filtro === 'todos' || (i.pessoa || eu) === filtro).sort((a, b) => (a.pessoa || eu).localeCompare(b.pessoa || eu) || valorMes(b) - valorMes(a));

    let h = vMes('cmes');
    h += '<section class="plastic"><div class="row sp"><span class="sm">Fatura com vencimento em ' + dd(dv) + '</span><span class="stamp" style="margin:0;background:' + (pagaFat ? 'var(--good)' : fechada ? 'var(--warn)' : 'var(--info)') + '">' + (pagaFat ? 'Paga' : fechada ? 'Fechada' : 'Aberta') + '</span></div>' +
      '<div class="num mt">' + brl(r.cartaoTotal) + '</div><div class="sm">total de todas as pessoas · ' + (fechada ? 'fechou' : 'fecha') + ' dia ' + dd(cd) + '</div>' +
      '<div class="trio sm3" style="margin-top:14px"><div style="background:rgba(0,0,0,.25);box-shadow:none"><div class="l" style="color:inherit;opacity:.8">Minha parte</div><div class="v">' + brl(r.cartaoMeu) + '</div></div><div style="background:rgba(0,0,0,.25);box-shadow:none"><div class="l" style="color:inherit;opacity:.8">A receber</div><div class="v">' + brl(r.aReceber) + '</div></div><div style="background:rgba(0,0,0,.25);box-shadow:none"><div class="l" style="color:inherit;opacity:.8">Limite livre</div><div class="v">' + brl0(cfg.limiteDisp) + '</div></div></div>' +
      '<div class="bar thin" style="margin-top:14px"><i style="width:' + (uso * 100).toFixed(0) + '%;background:' + (uso > 0.85 ? 'var(--bad)' : uso > 0.7 ? 'var(--warn)' : 'var(--good)') + '"></i></div>' +
      '<div class="xs" style="opacity:.85">Usado ' + brl(cfg.limite - cfg.limiteDisp) + ' de ' + brl(cfg.limite) + ' (' + pct(uso) + ')</div></section>';

    h += '<div class="row" style="flex-wrap:wrap;margin:0 0 20px"><button class="btn sm" data-act="add-cartao">' + spr('plus', 2) + 'Compra</button><button class="btn sm ghost" data-act="limite">Limite e fatura</button>' +
      '<button class="btn sm ghost" data-act="fatpaga">' + (pagaFat ? 'Desmarcar paga' : 'Fatura paga') + '</button></div>';

    h += '<section class="card"><div class="row sp"><h2>Quanto cada pessoa deve</h2><button class="mais" data-act="pessoa-nova" aria-label="Adicionar pessoa">' + spr('plus', 3) + '</button></div><div class="sm mut">Toque no nome para cobrar no WhatsApp.</div><div class="list">';
    P.forEach((p) => {
      const v = sum(r.cartaoAll.filter((i) => (i.pessoa || eu) === p).map(valorMes));
      const pg = (S.pagosPessoa[m] || {})[p], outro = p !== eu;
      const dentro = '<span class="av" style="background:' + pcor(p) + '">' + esc(p.charAt(0).toUpperCase()) + '</span><span class="cut"><span class="t">' + esc(p) + (pg && outro ? '<span class="stamp">pagou</span>' : '') + '</span>' +
        '<span class="d">' + (!outro ? 'a sua parte' : v > 0 ? (pg ? 'já te pagou' : 'te deve') : 'nada nesta fatura') + '</span></span>';
      h += '<div class="who">' + (outro ? '<button class="quem" data-act="pessoa" data-p="' + esc(p) + '">' + dentro + '</button>' : '<div class="quem">' + dentro + '</div>') +
        '<div class="right"><div class="num">' + brl(v) + '</div>' + (outro && v > 0 ? '<button class="btn sm ghost" data-act="pgp" data-p="' + esc(p) + '">' + (pg ? 'Desfazer' : 'Recebi') + '</button>' : '') + '</div></div>';
    });
    h += '</div></section>';

    h += '<section class="card"><h2>Compras nesta fatura</h2><div class="chips mt">' + ['todos'].concat(P).map((p) => '<button class="chip ' + (filtro === p ? 'on' : '') + '" data-act="filtro" data-p="' + esc(p) + '">' + esc(p === 'todos' ? 'Todos' : p) + '</button>').join('') + '</div>';
    if (items.length) {
      h += '<div class="list">' + items.map((i) => rowItem(i, m)).join('') + '</div>';
    } else h += '<div class="empty">' + spr('card', 4) + 'Nenhuma compra aqui ainda. Toque em “Compra” para lançar.</div>';
    h += '</section>';

    const diff = banco != null ? banco - r.cartaoTotal : null;
    h += '<section class="card"><h2>Confere com o app do banco?</h2>';
    if (banco != null) {
      h += '<div class="row sp mt"><span>Fatura no banco</span><b class="num">' + brl(banco) + '</b></div><div class="row sp"><span>Lançado aqui</span><b class="num">' + brl(r.cartaoTotal) + '</b></div>' +
        '<div class="row sp"><span>' + (Math.abs(diff) < 0.01 ? 'Bateu certinho' : diff > 0 ? 'Falta lançar' : 'Lançado a mais') + '</span><b class="num ' + (Math.abs(diff) < 0.01 ? 'good' : 'warn') + '">' + brl(Math.abs(diff)) + '</b></div>';
    } else h += '<div class="note mt">Informe o valor da fatura que aparece no app do banco para ver se falta lançar alguma compra.</div>';
    h += '<button class="btn ghost block mt" data-act="limite">' + (banco != null ? 'Atualizar valores' : 'Informar valor do banco') + '</button></section>';
    return h;
  }

  /* linha de item (cartão e contas) */
  function rowItem(it, m, o) {
    o = o || {};
    const v = valorMes(it), par = parcelaN(it, m);
    const ic = it.cat === 'assinatura' || it.img ? logo(it, 44) : '<span class="pk">' + spr((CATS[it.cat] || CATS.outros).ic, 3) + '</span>';
    const partes = [];
    if (it.forma === 'cartao') partes.push('Cartão · ' + esc(it.pessoa || S.cfg.eu)); else partes.push('Débito/Pix');
    if (it.dia && it.forma !== 'cartao') partes.push('dia ' + it.dia);
    const nPar = it.parcelas + (it.adiantadas || 0);
    if (par && nPar > 1) partes.push('parcela ' + par + '/' + nPar);
    if (it.antecipa) partes.push(it.nota);
    if (it.grupo) partes.push('dividida');
    if (it.freq === 'semana') partes.push(brl(it.valor) + ' por semana');
    if (it.rec === 'anual') partes.push('todo ano');
    const pago = pagoDe(m, it.id);
    const cb = o.check ? '<button class="cb ' + (pago ? 'on' : '') + '" data-act="pago" data-id="' + it.id + '" role="checkbox" aria-checked="' + pago + '" aria-label="Marcar ' + esc(it.nome) + ' como pago"><i>' + (pago ? spr('check', 2) : '') + '</i></button>' : '';
    return '<div class="li ' + (pago ? 'off' : '') + '"><button class="li-main" data-act="edit-item" data-id="' + it.id + '">' + ic +
      '<span><span class="t">' + esc(it.nome) + (it.est ? '<span class="badge est">estimado</span>' : '') + '</span><span class="d" style="display:block">' + partes.join(' · ') + '</span></span>' +
      '<span class="val">' + brl(v) + '</span></button>' + cb + '</div>';
  }

  /* ---------- CONTAS ---------- */
  function barraPago(pago, falta) {
    const t = pago + falta || 1;
    return '<div class="split" role="img" aria-label="Pago e a pagar"><i class="p" style="width:' + (pago / t * 100).toFixed(1) + '%"></i><i class="f" style="width:' + (falta / t * 100).toFixed(1) + '%"></i></div>' +
      '<div class="split-l"><span><i class="p"></i>Pago <b>' + brl(pago) + '</b></span><span><i class="f"></i>Falta pagar <b>' + brl(falta) + '</b></span></div>';
  }
  function vContas() {
    const m = ui.mes, pr = pagRes(m), fil = ui.pfil;
    const dividas = S.itens.filter((i) => ehMeu(i) && !(i.parcelas === 1 && !i.adiantadas) && divida(i, m) && (i.prog || K.ativo(i, m)));
    const subs = S.itens.filter((i) => ehMeu(i) && i.cat === 'assinatura' && K.ativo(i, m));
    const dRest = sum(dividas.map((i) => divida(i, m).rest)), dPago = sum(dividas.map((i) => divida(i, m).pago));

    let h = vMes('mes');
    h += '<section class="card"><h2>Pagamentos de ' + esc(K.MESES[+m.slice(5) - 1]) + '</h2>' +
      (pr.tudo ? '<div class="ok-banner">Tudo pago neste mês ✓</div>' : '<div class="num" style="font-size:28px;margin:6px 0">' + brl(pr.falta) + ' <span class="mut sm" style="font-weight:600">ainda falta</span></div>') +
      barraPago(pr.pago, pr.falta) + '<div class="xs mut mt">Marque abaixo o que você já pagou. A fatura do cartão (e as assinaturas dentro dela) também tem o botão “Fatura paga” na aba Cartão.</div></section>';

    h += '<div class="chips" style="margin:0 0 14px">' + [['todos', 'Todos'], ['pend', 'Pendentes'], ['pago', 'Pagos']].map((x) => '<button class="chip ' + (fil === x[0] ? 'on' : '') + '" data-act="pfil" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';

    Object.keys(GRUPOS).forEach((g) => {
      const all = pr.its.filter((i) => grupoDe(i) === g);
      if (!all.length) return;
      const its = all.filter((i) => fil === 'todos' || (fil === 'pago') === pagoDe(m, i.id)).sort((a, b) => valorMes(b) - valorMes(a));
      const tot = sum(all.map(valorMes)), pg = sum(all.filter((i) => pagoDe(m, i.id)).map(valorMes));
      const todos = all.every((i) => pagoDe(m, i.id));
      h += '<section class="card"><div class="row sp"><div><h2>' + GRUPOS[g] + '</h2><div class="xs mut">' + brl(pg) + ' de ' + brl(tot) + ' pagos</div></div>' +
        '<button class="btn sm ' + (todos ? '' : 'ghost') + '" data-act="pgrupo" data-g="' + g + '">' + (todos ? 'Desmarcar' : 'Marcar todos') + '</button></div>' +
        '<div class="bar thin mt"><i style="width:' + (tot ? pg / tot * 100 : 0).toFixed(0) + '%"></i></div>' +
        (its.length ? '<div class="list">' + its.map((i) => rowItem(i, m, { check: true })).join('') + '</div>' : '<div class="empty">Nada nesta visão.</div>') + '</section>';
    });
    if (!pr.its.length) h += '<section class="card"><div class="empty">Nenhum gasto neste mês.</div></section>';

    h += '<section class="card"><h2>Dívidas</h2>';
    if (dividas.length) {
      h += '<div class="mt">' + barraPago(dPago, dRest) + '</div><div class="xs mut" style="margin-top:6px">Total das dívidas: o que já foi pago e o que ainda falta quitar.</div>';
      dividas.forEach((i) => {
        const d = divida(i, m);
        h += '<button class="li-main" style="width:100%;grid-template-columns:1fr;padding:12px 0 4px" data-act="edit-item" data-id="' + i.id + '"><span><span class="row sp"><span class="t" style="font-weight:700">' + esc(i.nome) + '</span><span class="num">' + pct(d.pct) + '</span></span>' +
          '<span class="bar" style="display:block;margin:8px 0"><i style="width:' + (d.pct * 100).toFixed(1) + '%"></i></span>' +
          '<span class="d xs mut" style="display:block">' + (d.tipo === 'valor'
            ? 'Pago ' + brl(d.pago) + ' de ' + brl(d.total) + ' · falta ' + brl(d.rest) + ' (cerca de ' + d.faltam + ' parcelas de ' + brl(i.valor) + ')'
            : 'Parcela ' + d.atual + ' de ' + (i.parcelas + (i.adiantadas || 0)) + (i.adiantadas ? ' · ' + i.adiantadas + ' antecipada' + (i.adiantadas > 1 ? 's' : '') : '') + ' · falta ' + brl(d.rest)) + '</span></span></button>' + (restantes(i, mesAntecipa(i)) > 0 ? '<button class="btn sm ghost" data-act="antecipar" data-id="' + i.id + '">Antecipar parcelas</button>' : '');
      });
    } else h += '<div class="empty">Nenhuma dívida cadastrada.</div>';
    h += '</section>';

    h += '<section class="card"><div class="row sp"><h2>Assinaturas</h2><button class="btn sm" data-act="add-sub">+ Nova</button></div>' +
      '<div class="subs">' + subs.map((i) => '<button class="sub" data-act="edit-item" data-id="' + i.id + '">' + logo(i, 52) + '<span class="n">' + esc(i.nome) + '</span><span class="p">' + brl(valorMes(i)) + '</span></button>').join('') + '</div>' +
      '<div class="row sp mt"><span class="sm mut">Total por mês (no cartão)</span><b class="num">' + brl(sum(subs.filter((i) => (i.pessoa || S.cfg.eu) === S.cfg.eu).map(valorMes))) + '</b></div></section>';

    h += '<section class="card"><div class="row sp"><h2>Eventos do ano</h2><button class="btn sm" data-act="add-evento">+ Novo</button></div><div class="sm mut">Presentes, IPVA e outros gastos de meses específicos.</div>';
    const m0 = M0(); let any = false;
    for (let k = 0; k < 12; k++) {
      const mm = addM(m0, k);
      const es = S.itens.filter((i) => ehMeu(i) && !i.antecipa && (i.rec === 'anual' || i.rec === 'unico') && K.ativo(i, mm));
      if (!es.length) continue;
      any = true;
      h += '<div class="mt"><div class="row sp"><b class="num">' + esc(mesNome(mm)) + '</b><span class="num sm">' + brl0(sum(es.map(valorMes))) + '</span></div><div class="list" style="margin-top:2px">' + es.map((i) => rowItem(i, mm)).join('') + '</div></div>';
    }
    if (!any) h += '<div class="empty">Nenhum evento cadastrado.</div>';
    return h + '</section>';
  }

  /* ---------- SIMULADOR ---------- */
  function vSim() {
    const i = ui.simIn || { nome: '', preco: '', bem: '', pag: 'auto', n: 10, parcela: '', juros: '', desconto: '', vida: '' };
    const id = B.identificar(i.nome, S);
    const rg = (name, opts, cur) => '<div class="rg">' + opts.map((o) => '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (cur === o[0] ? ' checked' : '') + '><span>' + o[1] + '</span></label>').join('') + '</div>';
    let h = '<section class="card"><h2>Quero comprar…</h2><div class="sm mut">Digite o que é e o preço. O app identifica o tipo de compra e diz se vale e como pagar.</div>' +
      '<form id="simf" data-form="sim" class="mt" autocomplete="off">' +
      '<label class="f"><span>O que é?</span><input class="in" name="nome" value="' + esc(i.nome) + '" placeholder="Ex.: SSD, moletom, viagem, cookie"></label><div id="ident" aria-live="polite">' + identHTML(id) + '</div>' +
      '<label class="f"><span>Preço à vista (R$)</span><input class="in" name="preco" inputmode="decimal" required value="' + esc(i.preco) + '" placeholder="0,00"></label>' +
      '<div class="f" id="tipobox"' + (id && id.precisa_confirmacao ? '' : ' hidden') + '><span>Se eu errei, toque no tipo certo</span>' + rg('bem', TIPO_BEM, id ? id.tipo : '') + '</div>' +
      '<div class="f"><span>Como vai pagar?</span>' + rg('pag', [['auto', 'Decidir por mim'], ['debito', 'Débito ou Pix'], ['credito1', 'Crédito 1x'], ['parcelado', 'Parcelado']], i.pag) + '</div>' +
      '<div data-show="pag=parcelado"><div class="two"><label class="f"><span>Em quantas vezes</span><input class="in" name="n" type="number" min="2" max="48" inputmode="numeric" value="' + esc(i.n) + '"></label>' +
      '<label class="f"><span>Valor da parcela (R$)</span><input class="in" name="parcela" inputmode="decimal" value="' + esc(i.parcela) + '" placeholder="sem juros"></label></div>' +
      '<label class="f"><span>Ou juros ao mês (%)</span><input class="in" name="juros" inputmode="decimal" value="' + esc(i.juros) + '" placeholder="0"></label>' +
      '<label class="f"><span>Quantos meses o bem deve durar? (opcional)</span><input class="in" name="vida" type="number" min="1" inputmode="numeric" value="' + esc(i.vida) + '" placeholder="Ex.: 60"></label></div>' +
      '<label class="f"><span>Desconto à vista (%), se tiver</span><input class="in" name="desconto" inputmode="decimal" value="' + esc(i.desconto) + '" placeholder="0"></label>' +
      '<button class="btn block">Calcular</button></form></section><div id="simres"></div>';
    if (ui.simOut) h += simResultado(ui.simOut, i);
    return h;
  }
  const tempo = (m) => m >= 24 ? Math.round(m / 12) + ' anos' : m === 1 ? '1 mês' : m + ' meses';
  const TIPO_BEM = [['duravel', 'Durável<br><small>dura anos</small>'], ['semi_duravel', 'Semi-durável<br><small>meses a 3 anos</small>'], ['nao_duravel', 'Não durável<br><small>acaba logo</small>'], ['servico', 'Serviço<br><small>viagem, curso</small>']];
  const TIPO_NOME = { duravel: 'Durável', semi_duravel: 'Semi-durável', nao_duravel: 'Não durável', servico: 'Serviço' };
  function identHTML(id) {
    if (!id) return '';
    const chute = id.fonte === 'chute' && !id.aprendido;
    return '<div class="ident' + (id.precisa_confirmacao ? ' nao' : '') + '"><div class="grow"><b>' + (chute ? 'Não tenho certeza sobre “' + esc(id.nome) + '”' : id.duvida ? 'Seria ' + esc(id.nome) + '?' : esc(id.nome)) + '</b><div class="xs mut">' +
      (chute ? 'Vou tratar como ' : '') + TIPO_NOME[id.tipo] + (id.vida > 1 ? ', dura cerca de ' + tempo(id.vida) : '') + ' · ' + id.essencialidade + (id.max ? '<br>Preço comum: ' + brl0(id.min) + ' a ' + brl0(id.max) : '') + (id.justificativa ? '<br>' + esc(id.justificativa) : '') + '</div></div>' +
      (chute && !IA.chave() ? '<button type="button" class="btn sm ghost" data-act="ia">Ativar IA</button>' : id.precisa_confirmacao ? '' : '<button type="button" class="btn sm ghost" data-act="ident-corrigir">Corrigir</button>') + '</div>';
  }
  function mostrarIdent(sf, id) {
    document.getElementById('ident').innerHTML = identHTML(id);
    document.getElementById('tipobox').hidden = !(id && id.precisa_confirmacao);
    Array.from(sf.elements.bem).forEach((r) => { r.checked = !!id && r.value === id.tipo; });
  }
  /* consulta a IA uma vez por item; a resposta fica guardada no aparelho */
  const emCurso = {};
  async function buscarIA(nome) {
    const k = B.chave(nome);
    if (!k || S.iaCache[k] || !IA.chave()) return;
    emCurso[k] = emCurso[k] || IA.classificar(nome).then((r) => {
      S.iaCache[k] = r;
      const ks = Object.keys(S.iaCache); if (ks.length > 400) delete S.iaCache[ks[0]];
      save();
    }).finally(() => { delete emCurso[k]; });
    return emCurso[k];
  }
  function openIA() {
    const on = !!IA.chave();
    openSheet('<h2>Identificação por IA</h2><div class="note">' + (on ? 'Ativada neste aparelho.' : 'Com ela, o simulador entende qualquer item. É grátis dentro do limite diário do Google.') + '</div>' +
      '<ol class="passos"><li>Abra a página de chaves e entre com sua conta Google.</li><li>Toque em criar chave e copie.</li><li>Cole aqui embaixo.</li></ol>' +
      '<a class="btn ghost block" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Abrir página de chaves</a>' +
      '<form data-form="ia" class="mt" autocomplete="off"><label class="f"><span>Chave do Gemini</span><input class="in" type="password" name="chave" required autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + (on ? 'já salva; cole outra para trocar' : 'cole aqui') + '"></label>' +
      '<div class="note" id="iamsg" role="status">A chave fica só neste aparelho e não entra no backup. O app envia apenas o nome do item, nunca seus valores. No plano grátis, o Google pode usar esse texto para melhorar os produtos dele.</div>' +
      '<div class="row mt" style="flex-wrap:wrap"><button class="btn grow">Testar e salvar</button><button type="button" class="btn ghost" data-act="close">Fechar</button>' + (on ? '<button type="button" class="btn danger" data-act="ia-off">Desativar</button>' : '') + '</div></form>');
  }
  function simResultado(out, inp) {
    const t = { COMPRAR: ['Comprar', 'sim', 'check'], ADIAR: ['Adiar', 'cuidado', 'flame'], NAO_COMPRAR: ['Não comprar', 'nao', 'lock'] }[out.veredito];
    let h = '<section class="card" id="simout"><div class="verdict px ' + t[1] + '">' + spr(t[2], 5) + '<div><h2>' + t[0] + '</h2><p>' + esc(out.texto) + '</p></div></div>';
    h += '<div class="trio sm3 mt"><div><div class="l">Tipo</div><div class="v">' + TIPO_NOME[out.ident.tipo] + '</div><div class="xs mut">' + num1(out.diasSalario) + ' dias de salário</div></div>' +
      '<div><div class="l">Por mês de uso</div><div class="v">' + brl(out.porMes) + '</div><div class="xs mut">em ' + tempo(out.vida) + '</div></div>' +
      '<div><div class="l">Renda livre</div><div class="v">' + (out.impacto == null ? 'sem folga' : pct(out.impacto)) + '</div><div class="xs mut">' + (out.pag === 'parcelado' ? 'por mês' : 'no mês') + '</div></div></div>';
    h += '<div class="mt">' + out.motivos.map((x) => '<div class="mot ' + x.t + '"><b>' + (x.t === 'ok' ? '✓' : x.t === 'warn' ? '!' : '✕') + '</b><span>' + esc(x.txt) + '</span></div>').join('') + '</div>';
    if (out.comp && out.nivelPreco !== 'absurdo') {
      const c = out.comp, av = out.melhor === 'a_vista';
      h += '<div class="cmp"><div class="' + (av ? 'best' : '') + '"><div class="l">À vista</div><div class="v">' + brl(c.valor_avista_com_desconto) + '</div><div class="xs mut">' + (av ? 'recomendado' : 'sai do bolso hoje') + '</div></div>' +
        '<div class="' + (av ? '' : 'best') + '"><div class="l">Parcelado ' + c.parcelas + 'x de ' + brl(c.valor_parcela) + '</div><div class="v">' + brl(c.total_parcelado) + '</div><div class="xs mut">vale ' + brl(c.vp_parcelas) + ' hoje' + (av ? '' : ' · recomendado') + '</div></div></div>';
    }
    h += '<h3 class="mt2">Sobra mês a mês com a compra</h3><div class="mt">' + simChart(out) + '</div>';
    h += '<div class="row mt2" style="flex-wrap:wrap"><button class="btn" data-act="sim-reg">Registrar compra</button><button class="btn ghost" data-act="sim-novo">Nova simulação</button>' +
      (out.ident.id && (out.nivelPreco === 'alto' || out.nivelPreco === 'absurdo') ? '<button class="btn ghost" data-act="teto">Para mim esse preço é normal</button>' : '') + '</div>';
    h += '<div class="note mt">A faixa de preço é uma estimativa' + (out.ident.fonte === 'ia' ? ' da IA' : ' guardada no app') + ', não uma consulta às lojas. Compare antes de comprar.</div>';
    h += '<div class="note mt">As contas são feitas pelo app, sem IA, com a sua sobra projetada e o rendimento líquido da reserva (' + S.cfg.pctCdi + '% do CDI de ' + String(S.cfg.cdi).replace('.', ',') + '% ao ano). Ao registrar, o limite disponível do cartão diminui.</div></section>';
    return h;
  }
  function simChart(out) {
    const ms = out.meses;
    const W = 336, H = 124, top = 8, bot = 96, bw = 20;
    const vals = ms.map((x) => x.com).concat(ms.map((x) => x.base));
    const mx = Math.max(1, ...vals), mn = Math.min(0, ...vals);
    const sc = (bot - top) / (mx - mn), y0 = top + mx * sc;
    let g = '<line x1="0" x2="' + W + '" y1="' + y0.toFixed(1) + '" y2="' + y0.toFixed(1) + '" stroke="var(--line)" stroke-dasharray="3 3"/>';
    ms.forEach((x, i) => {
      const xx = 4 + i * 27.5, h = Math.abs(x.com) * sc;
      const col = x.com < 0 ? 'var(--bad)' : x.com < x.min ? 'var(--warn)' : 'var(--good)';
      g += '<rect x="' + xx.toFixed(1) + '" y="' + (x.com >= 0 ? y0 - h : y0).toFixed(1) + '" width="' + bw + '" rx="4" height="' + Math.max(2, h).toFixed(1) + '" fill="' + col + '"' + (x.extra > 0 ? '' : ' opacity=".55"') + '/>';
      const by = y0 - x.base * sc;
      g += '<rect x="' + (xx - 2).toFixed(1) + '" y="' + (by - 1).toFixed(1) + '" width="' + (bw + 4) + '" height="2" fill="var(--ink)"/>';
      g += '<text x="' + (xx + bw / 2).toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle">' + K.MES3[+x.m.slice(5) - 1].charAt(0).toUpperCase() + '</text>';
    });
    return '<div class="year"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sobra mensal depois da compra">' + g + '</svg></div><div class="bars-note"><span><i style="background:var(--good)"></i>sobra após a compra</span><span><i style="background:var(--ink)"></i>sobra sem a compra</span></div>';
  }

  /* ---------- INVESTIR ---------- */
  function vInvest() {
    const m = ui.mes, tot = K.totalInvestido(S), cfg = S.cfg;
    const pj = K.projInvest(S, 12);
    const totalAporte = sum(S.invest.map((i) => i.aporte));
    const ap = S.aportes[m] || {};
    let h = vMes('mes');
    const res = saldoReserva(), meta = metaReserva(), falta = mesesAteMeta();
    h += '<section class="card hero"><div class="sm mut">Total investido</div><div class="big">' + brl(tot) + '</div></section>';
    h += '<section class="card"><h2>Reserva de emergência</h2><div class="num" style="font-size:24px;margin-top:4px">' + brl(res) + ' <span class="mut sm">de ' + brl0(meta) + '</span></div>' +
      '<div class="hp mt">' + spr('shield', 3) + '<div class="bar i" role="progressbar" aria-valuenow="' + Math.round(Math.min(1, res / meta) * 100) + '" aria-valuemin="0" aria-valuemax="100" aria-label="Meta da reserva"><i style="width:' + Math.min(100, (res / meta) * 100).toFixed(1) + '%"></i></div></div>' +
      '<div class="note mt">Meta: ' + S.cfg.metaSalarios + ' salários guardados. Você tem ' + num1(res / (meta / S.cfg.metaSalarios)) + '. ' +
      (res >= meta ? 'Meta batida!' : falta ? 'No ritmo atual, chega em ' + falta + ' meses (' + esc(fmtMes(addM(M0(), falta - 1), true)) + ').' : 'Defina um aporte mensal para ver quando chega.') + '</div></section>';

    h += '<section class="card"><div class="row sp"><h2>Aportes de ' + esc(K.MES3[+m.slice(5) - 1]) + '</h2><button class="btn sm" data-act="add-invest">' + spr('plus', 2) + 'Novo</button></div>' +
      '<div class="sm mut">Aporte fixo mensal: ' + brl(totalAporte) + '. Toque em “Fiz o aporte” quando transferir.</div><div class="list">';
    S.invest.forEach((i) => {
      const feito = !!ap[i.id];
      h += '<div style="padding:8px 0;border-bottom:1px solid var(--line)"><button class="li-main" data-act="edit-invest" data-id="' + i.id + '" style="width:100%;grid-template-columns:auto 1fr"><span class="pk">' + spr(i.tipo === 'reserva' ? 'shield' : i.tipo === 'acoes' ? 'chest' : 'coin', 3) + '</span><span><span class="t">' + esc(i.nome) + '</span><span class="d" style="display:block">Saldo ' + brl(i.saldo) + (i.aporte > 0 ? ' · aporte mensal ' + brl(i.aporte) : ' · sem aporte mensal') + (i.rend ? ' · rende ' + cfg.pctCdi + '% do CDI' : '') + '</span></span></button>' +
        (!(i.aporte > 0) ? '</div>' : '<button class="btn sm block ' + (feito ? '' : 'ghost') + '" data-act="aporte" data-id="' + i.id + '">' + (feito ? 'Aporte feito ✓ (toque para desfazer)' : 'Fiz o aporte de ' + brl(i.aporte)) + '</button></div>');
    });
    h += '</div></section>';

    h += '<section class="card"><h2>Daqui a 12 meses</h2><div class="list">' + S.invest.map((i, k) => '<div class="row sp" style="min-height:44px"><span>' + esc(i.nome) + '</span><b class="num">' + brl0(pj[k].saldo) + '</b></div>').join('') +
      '<div class="row sp" style="min-height:44px;border-top:1px solid var(--line)"><span>Total estimado</span><b class="num">' + brl0(sum(pj.slice(0, S.invest.length).map((x) => x.saldo))) + '</b></div></div>' +
      '<div class="note mt">Considera os aportes fixos e o rendimento bruto (sem imposto) só do que você marcou como “rende CDI”. Ações ficam sem valorização.</div></section>';

    h += cardNivel();
    return h;
  }

  /* =====================================================================
     FORMULÁRIOS (sheets)
     ===================================================================== */
  function openAdd() {
    openSheet('<h2>O que vamos lançar?</h2><div class="menu">' +
      '<button data-act="entrada">' + spr('coin', 3) + '<span>Dinheiro que entrou<small>trabalho por fora, venda, presente</small></span></button>' +
      '<button data-act="add-cartao">' + spr('card', 3) + '<span>Compra no cartão<small>sua ou de outra pessoa, à vista ou parcelada</small></span></button>' +
      '<button data-act="add-conta">' + spr('conta', 3) + '<span>Conta ou gasto fixo<small>débito, Pix ou boleto</small></span></button>' +
      '<button data-act="add-sub">' + spr('tv', 3) + '<span>Assinatura<small>streaming, apps, planos</small></span></button>' +
      '<button data-act="antecipar-lista">' + spr('bolt', 3) + '<span>Antecipar parcelas<small>veja se o desconto compensa</small></span></button>' +
      '<button data-act="add-evento">' + spr('gift', 3) + '<span>Evento do ano<small>aniversário, IPVA, viagem</small></span></button>' +
      '<button data-act="tab" data-t="sim">' + spr('dado', 3) + '<span>Simular uma compra<small>vale a pena? aperta o fim do mês?</small></span></button></div>' +
      '<button class="btn ghost block mt2" data-act="close">Fechar</button>');
  }

  const mesInput = (name, v) => '<input class="in" type="month" name="' + name + '" value="' + esc(v || '') + '">';

  /* ---------- pessoas do cartão ---------- */
  const ehMeu = (i) => i.forma !== 'cartao' || (i.pessoa || S.cfg.eu) === S.cfg.eu;
  const c2 = (v) => Math.round(v * 100) / 100;
  const txtNum = (v) => (v === '' || v == null ? '' : String(c2(v)).replace('.', ','));
  function nomePessoa(s) {
    const n = String(s || '').trim().replace(/\s+/g, ' ');
    return pessoas().find((p) => p.toLowerCase() === n.toLowerCase()) || n;
  }
  /* número para o link do WhatsApp: DDD + número ganha o 55; com "+" vale como está */
  function zapNum(tel) {
    let d = String(tel || '').replace(/\D/g, '');
    if (/^\s*\+/.test(tel || '')) return d.length >= 8 && d.length <= 15 ? d : '';
    d = d.replace(/^0+/, '');
    if (d.length === 10 || d.length === 11) d = '55' + d;
    return /^55\d{10,11}$/.test(d) ? d : '';
  }
  const comprasDe = (p, m) => resumo(S, m).cartaoAll.filter((i) => (i.pessoa || S.cfg.eu) === p);
  function mensagem(p, m) {
    const its = comprasDe(p, m);
    return 'Oi, ' + p.split(' ')[0] + '! Sua parte no cartão, na fatura que vence em ' + dd(dueDate(m)) + ', é de ' + brl(sum(its.map(valorMes))) + '.\n\n' +
      its.map((i) => '• ' + i.nome + (i.parcelas + (i.adiantadas || 0) > 1 ? ' (parcela ' + parcelaN(i, m) + '/' + (i.parcelas + (i.adiantadas || 0)) + ')' : '') + ': ' + brl(valorMes(i))).join('\n');
  }
  const faturaNova = () => [S.cfg.inicio, K.faturaDoDia(hoje(), S.cfg)].sort()[1];

  function linhaCompra() {
    return '<div class="compra"><label class="f"><span>O que comprou</span><input class="in" name="cn" placeholder="Ex.: colchão"></label>' +
      '<div class="two"><label class="f"><span>Valor total (R$)</span><input class="in" name="cv" inputmode="decimal" placeholder="0,00"></label>' +
      '<label class="f"><span>Em quantas vezes</span><input class="in" name="cx" type="number" min="1" max="60" inputmode="numeric" value="1"></label></div>' +
      '<div class="two"><label class="f"><span>Parcelas já pagas</span><input class="in" name="cg" type="number" min="0" max="59" inputmode="numeric" placeholder="0"></label>' +
      '<label class="f"><span>Próxima na fatura de</span>' + mesInput('cm', faturaNova()) + '</label></div></div>';
  }
  const campoTel = (v) => '<label class="f"><span>WhatsApp com DDD</span><input class="in" name="tel" type="tel" inputmode="tel" placeholder="(71) 99999-9999" value="' + esc(v || '') + '"></label>';

  function openPessoaNova() {
    openSheet('<h2>Nova pessoa</h2><form data-form="pessoa-nova" autocomplete="off">' +
      '<label class="f"><span>Nome</span><input class="in" name="nome" required></label>' + campoTel('') +
      '<h3 class="mt" style="margin-bottom:10px">Compras dela no seu cartão</h3><div id="compras">' + linhaCompra() + '</div>' +
      '<button type="button" class="btn sm ghost block" data-act="compra-mais">+ Outra compra</button>' +
      '<div class="note mt">O limite livre não muda sozinho. Atualize em “Limite e fatura”.</div>' +
      '<div class="row mt"><button class="btn grow">Salvar</button><button type="button" class="btn ghost" data-act="close">Cancelar</button></div></form>');
  }

  function openPessoa(p) {
    const m = cartaoMes(), its = comprasDe(p, m), tot = sum(its.map(valorMes));
    const tel = (S.contatos[p] || {}).tel || '', num = zapNum(tel), recebido = (S.pagosPessoa[m] || {})[p];
    let envio;
    if (!(tot > 0)) envio = '<div class="note mt">Sem cobrança nesta fatura. Use as setas de mês na aba Cartão para ver outra.</div>';
    else if (recebido) envio = '<div class="note mt">Você já marcou como recebido. Se ainda falta, toque em “Desfazer” na lista.</div>';
    else envio = (num ? '<a class="btn block wpp mt" href="https://wa.me/' + num + '?text=' + encodeURIComponent(mensagem(p, m)) + '" target="_blank" rel="noopener">Enviar no WhatsApp</a>'
      : '<div class="note mt warn">Cadastre um WhatsApp com DDD para enviar a mensagem.</div>') +
      '<button class="btn ghost block mt" data-act="msg-copiar" data-p="' + esc(p) + '">Copiar mensagem</button>';
    openSheet('<h2 style="margin-bottom:4px">' + esc(p) + '</h2><div class="sm mut">' + (tel ? esc(tel) : 'Sem telefone') + '</div>' +
      '<div class="sm mut mt">' + (recebido ? 'Já recebido' : 'Deve') + ' na fatura de ' + dd(dueDate(m)) + '</div><div class="num" style="font-size:32px">' + brl(tot) + '</div>' +
      (its.length ? '<div class="list">' + its.map((i) => rowItem(i, m)).join('') + '</div>' : '') + envio +
      '<div class="two mt"><button class="btn ghost" data-act="pessoa-compra" data-p="' + esc(p) + '">+ Compra</button><button class="btn ghost" data-act="pessoa-edit" data-p="' + esc(p) + '">Editar dados</button></div>' +
      '<button class="btn ghost block mt bad" data-act="pessoa-del" data-p="' + esc(p) + '">Excluir pessoa</button>' +
      '<button class="btn ghost block mt" data-act="close">Fechar</button>');
  }

  function openPessoaEdit(p) {
    openSheet('<h2>Editar pessoa</h2><form data-form="pessoa-edit" data-p="' + esc(p) + '" autocomplete="off">' +
      '<label class="f"><span>Nome</span><input class="in" name="nome" required value="' + esc(p) + '"></label>' + campoTel((S.contatos[p] || {}).tel) +
      '<div class="row mt"><button class="btn grow">Salvar</button><button type="button" class="btn ghost" data-act="close">Cancelar</button></div></form>');
  }

  function savePessoaNova(f) {
    const fd = new FormData(f), nome = nomePessoa(fd.get('nome')), tel = String(fd.get('tel') || '').trim();
    if (!nome || nome === S.cfg.eu) return toast('Digite o nome da pessoa');
    if (tel && !zapNum(tel)) return toast('Confira o telefone: DDD + número');
    const [cn, cv, cx, cg, cm] = ['cn', 'cv', 'cx', 'cg', 'cm'].map((k) => fd.getAll(k));
    const novos = [];
    for (let k = 0; k < cn.length; k++) {
      const n = String(cn[k]).trim(), total = parseNum(cv[k]);
      if (!n && !String(cv[k]).trim()) continue;
      if (!n || !(total > 0)) return toast('Preencha o nome e o valor de cada compra');
      const x = Math.max(1, Math.min(60, Math.round(+cx[k]) || 1));
      const g = Math.max(0, Math.min(x - 1, Math.round(+cg[k]) || 0));
      novos.push({ id: uid(), nome: n, valor: total / x, cat: 'compra', forma: 'cartao', pessoa: nome, rec: 'parcelado', parcelas: x, inicio: addM(cm[k] || faturaNova(), -g) });
    }
    S.itens.push(...novos);
    if (!S.cfg.pessoas.includes(nome)) S.cfg.pessoas.push(nome);
    if (tel) S.contatos[nome] = { tel };
    save(); closeSheet(); ui.filtro = 'todos'; render();
    toast(novos.length && !comprasDe(nome, cartaoMes()).length ? 'Salvo. A cobrança está em outra fatura' : 'Pessoa salva');
  }

  function savePessoaEdit(f) {
    const fd = new FormData(f), antigo = f.dataset.p, tel = String(fd.get('tel') || '').trim();
    let nome = String(fd.get('nome') || '').trim();
    if (nome.toLowerCase() !== antigo.toLowerCase()) nome = nomePessoa(nome);
    if (!nome || nome === S.cfg.eu) return toast('Digite o nome da pessoa');
    if (nome !== antigo && pessoas().includes(nome)) return toast('Já existe alguém com esse nome');
    if (tel && !zapNum(tel)) return toast('Confira o telefone: DDD + número');
    if (nome !== antigo) {
      S.itens.forEach((i) => { if (i.pessoa === antigo) i.pessoa = nome; });
      S.cfg.pessoas = S.cfg.pessoas.map((p) => (p === antigo ? nome : p));
      Object.values(S.pagosPessoa).forEach((o) => { if (antigo in o) { o[nome] = o[antigo]; delete o[antigo]; } });
      delete S.contatos[antigo];
      if (ui.filtro === antigo) ui.filtro = 'todos';
    }
    if (tel) S.contatos[nome] = { tel }; else delete S.contatos[nome];
    save(); render(); openPessoa(nome); toast('Salvo');
  }

  function delPessoa(p) {
    const n = S.itens.filter((i) => i.pessoa === p).length;
    if (!confirm('Excluir ' + p + (n ? ' e as compras lançadas no nome dela (' + n + ')?' : '?'))) return;
    const grupos = new Set(S.itens.filter((i) => i.pessoa === p && i.grupo).map((i) => i.grupo));
    S.itens = S.itens.filter((i) => i.pessoa !== p);
    S.itens.forEach((i) => { if (grupos.has(i.grupo)) delete i.grupo; });
    S.cfg.pessoas = S.cfg.pessoas.filter((x) => x !== p);
    delete S.contatos[p];
    if (ui.filtro === p) ui.filtro = 'todos';
    save(); closeSheet(); render(); toast('Excluída');
  }

  function previaDivisao(f) {
    const el = f.querySelector('#splitprev');
    if (!el) return;
    const total = parseNum(f.elements.valor.value), raw = f.elements.minha.value.trim();
    const minha = raw ? parseNum(raw) : c2(total / 2);
    const n = f.elements.rec.value === 'parcelado' ? Math.max(1, +f.elements.parcelas.value || 1) : 1;
    const quem = f.elements.com.value.trim() || 'a outra pessoa';
    const x = (v) => brl(v) + (n > 1 ? ' (' + n + 'x de ' + brl(v / n) + ')' : '');
    el.textContent = !(total > 0) ? 'Preencha o valor da compra.' : !(minha > 0 && minha < total) ? 'Sua parte precisa ser menor que o total.'
      : 'Você paga ' + x(minha) + ' e ' + quem + ' paga ' + x(total - minha) + '.';
  }

  /* ---------- dinheiro que entrou por fora ---------- */
  const entradasDe = (m) => S.entradas[m] || [];
  function openEntrada() {
    openSheet('<h2>Dinheiro que entrou</h2><form data-form="entrada" autocomplete="off">' +
      '<label class="f"><span>Quanto você recebeu? (R$)</span><input class="in" name="v" inputmode="decimal" required placeholder="0,00"></label>' +
      '<label class="f"><span>De onde veio?</span><input class="in" name="desc" placeholder="Ex.: trabalho por fora, venda do fone"></label>' +
      '<label class="f"><span>Conta em qual mês?</span>' + mesInput('mes', ui.mes) + '</label>' +
      '<div class="note" style="margin:-4px 3px 12px">Soma na renda só desse mês. O salário e os outros meses não mudam.</div>' +
      '<div class="row"><button class="btn grow">Adicionar</button><button type="button" class="btn ghost" data-act="close">Cancelar</button></div></form>');
  }
  function cardEntradas(m) {
    const es = entradasDe(m);
    if (!es.length) return '';
    return '<section class="card"><div class="row sp"><h2>Dinheiro que entrou</h2><button class="btn sm" data-act="entrada">+ Valor</button></div>' +
      '<div class="num good" style="font-size:26px;margin-top:6px">+' + brl(sum(es.map((x) => x.v))) + '</div><div class="xs mut">Já somado na renda deste mês.</div>' +
      '<div class="list">' + es.slice().reverse().map((g) => '<div class="li"><div class="li-main" style="grid-template-columns:1fr auto"><span class="t">' + esc(g.desc) + '</span><span class="val">' + brl(g.v) + '</span></div><button class="btn sm ghost" data-act="entrada-del" data-id="' + g.id + '">Remover</button></div>').join('') + '</div></section>';
  }

  /* ---------- antecipar parcelas ---------- */
  const irmaosDe = (it) => (it.grupo ? S.itens.filter((x) => x.grupo === it.grupo && x.rec === it.rec) : [it]);
  /* parcelas que ainda viriam depois do mês m (a do próprio mês continua normal) */
  function restantes(it, m) {
    if (it.prog) return it.valor > 0 ? Math.max(0, Math.ceil(Math.max(0, it.prog.total - it.prog.pago) / it.valor - 1e-6) - (K.ativo(it, m) && !pagoDe(m, it.id) ? 1 : 0)) : 0;
    return it.parcelas - Math.max(0, Math.min(it.parcelas, diffM(it.inicio, m) + 1));
  }
  const mesAntecipa = (it) => (it.forma === 'cartao' ? faturaNova() : M0());
  const antecipaveis = () => {
    const visto = new Set();
    return S.itens.filter((i) => {
      if (i.antecipa || !(i.prog || i.rec === 'parcelado') || !(restantes(i, mesAntecipa(i)) > 0)) return false;
      if (i.grupo) { if (visto.has(i.grupo)) return false; visto.add(i.grupo); }
      return true;
    });
  };
  function openAntecipar() {
    const its = antecipaveis();
    openSheet('<h2>Antecipar parcelas</h2>' + (its.length ? '<div class="menu">' + its.map((i) => {
      const n = restantes(i, mesAntecipa(i)), v = sum(irmaosDe(i).map((x) => x.valor));
      return '<button data-act="antecipar" data-id="' + i.id + '">' + spr((CATS[i.cat] || CATS.outros).ic, 3) + '<span>' + esc(i.nome) + '<small>' + (i.grupo ? 'dividida · ' : i.forma === 'cartao' && !ehMeu(i) ? esc(i.pessoa) + ' · ' : '') + n + (n === 1 ? ' parcela' : ' parcelas') + ' de ' + brl(v) + ' pela frente</small></span></button>';
    }).join('') + '</div>' : '<div class="empty">Nenhuma parcela futura para antecipar.</div>') + '<button class="btn ghost block mt2" data-act="close">Fechar</button>');
  }
  function openAntecipa(id) {
    const it = S.itens.find((x) => x.id === id), m = mesAntecipa(it), max = restantes(it, m);
    openSheet('<h2>Antecipar ' + esc(it.nome) + '</h2><form data-form="antecipa" data-id="' + id + '" autocomplete="off">' +
      '<div class="two"><label class="f"><span>Quantas parcelas?</span><input class="in" name="n" type="number" inputmode="numeric" min="1" max="' + max + '" value="1" required></label>' +
      '<label class="f"><span>' + (it.forma === 'cartao' ? 'Entra na fatura de' : 'Pago em') + '</span>' + mesInput('mes', m) + '</label></div>' +
      '<label class="f"><span>Quanto vai pagar no total? (R$)</span><input class="in" name="v" inputmode="decimal" placeholder="valor já com desconto"></label>' +
      '<div class="previa" id="antprev" role="status"></div>' +
      '<div class="note mt">São antecipadas as últimas parcelas. ' + (it.prog ? 'Em financiamento, você tem direito a abatimento dos juros: peça o valor com desconto antes de pagar.' : 'O valor com desconto aparece no app do banco ou da loja.') + '</div>' +
      '<div class="row mt"><button class="btn grow">Antecipar</button><button type="button" class="btn ghost" data-act="close">Cancelar</button></div></form>');
    previaAntecipa($sheet.querySelector('form'));
  }
  function contaAntecipa(f) {
    const it = S.itens.find((x) => x.id === f.dataset.id), m = f.elements.mes.value || mesAntecipa(it);
    const its = irmaosDe(it), max = restantes(it, m), n = Math.round(+f.elements.n.value) || 0;
    if (m < M0()) return { erro: 'Escolha o mês atual ou um próximo.' };
    if (max < 1) return { erro: 'Não há parcela futura depois desse mês.' };
    if (n < 1 || n > max) return { erro: 'Escolha de 1 a ' + max + (max === 1 ? ' parcela.' : ' parcelas.') };
    const cheia = sum(its.map((x) => x.valor)), falta = it.prog ? it.prog.total - it.prog.pago : Infinity;
    const nominal = c2(Math.min(falta, cheia * n)), raw = f.elements.v.value.trim(), v = raw ? parseNum(raw) : nominal;
    if (!(v > 0)) return { erro: 'Informe quanto vai pagar.' };
    if (v > nominal + 0.01) return { erro: 'O valor passa das parcelas somadas (' + brl(nominal) + ').' };
    /* quanto essas parcelas valem hoje, se o dinheiro ficasse na reserva (rendimento líquido de IR) */
    const r = K.rendMensal(S.cfg) * 0.775;
    let vp = 0;
    for (let k = max - n + 1; k <= max; k++) vp += (nominal / n) / Math.pow(1 + r, k);
    const minha = sum(its.filter(ehMeu).map((x) => x.valor)) / cheia;
    return { it, its, m, n, max, nominal, v, vp, minha, sobra: resumo(S, m).sobra - v * minha, fimAntes: addM(m, max), fim: addM(m, max - n) };
  }
  function previaAntecipa(f) {
    const el = f.querySelector('#antprev'), c = contaAntecipa(f);
    if (c.erro) { el.className = 'previa'; el.textContent = c.erro; return; }
    const eco = c.nominal - c.v, vale = c.v <= c.vp, neg = c.minha > 0 && c.sobra < 0;
    el.className = 'previa ' + (vale && !neg ? 'ok' : 'warn');
    el.innerHTML = '<b>' + (neg ? 'Deixa ' + esc(fmtMes(c.m)) + ' no vermelho' : vale ? 'Compensa antecipar' : eco > 0.01 ? 'O desconto é pequeno' : 'Sem desconto, não compensa') + '</b>' +
      '<div>Você paga ' + brl(c.v) + ' por ' + brl(c.nominal) + ' em parcelas' + (eco > 0.01 ? ' e economiza ' + brl(eco) : '') + '.</div>' +
      '<div>' + (vale ? 'Na reserva, esse dinheiro renderia menos que o desconto.' : 'Na reserva, o mesmo dinheiro renderia mais. Vale a pena por até ' + brl(Math.floor(c.vp * 100) / 100) + '.') + '</div>' +
      '<div>Última parcela: ' + esc(fmtMes(c.fim)) + ' em vez de ' + esc(fmtMes(c.fimAntes)) + '.' + (c.minha > 0 ? ' Sobra em ' + esc(fmtMes(c.m)) + ': ' + brl(c.sobra) + '.' : '') + '</div>';
  }
  function saveAntecipa(f) {
    const c = contaAntecipa(f);
    if (c.erro) return toast(c.erro);
    const lote = uid(), cheia = sum(c.its.map((x) => x.valor));
    c.its.forEach((x) => {
      const p = x.valor / cheia, a = { lote, de: x.id, n: c.n, nominal: c.nominal * p };
      if (x.prog) { a.fim = x.fim || null; x.prog.pago = c2(Math.min(x.prog.total, x.prog.pago + a.nominal)); x.fim = c.fim; }
      else { x.parcelas -= c.n; x.adiantadas = (x.adiantadas || 0) + c.n; }
      S.itens.push({ id: uid(), nome: 'Antecipação: ' + x.nome, valor: c.v * p, cat: x.cat, forma: x.forma, pessoa: x.pessoa, rec: 'unico', inicio: c.m, antecipa: a, nota: c.n + (c.n === 1 ? ' parcela' : ' parcelas') });
    });
    save(); closeSheet(); render(); toast('Antecipação lançada em ' + fmtMes(c.m));
  }
  /* desfaz a antecipação inteira e devolve as parcelas ao fim da fila */
  function desfazAntecipa(lote) {
    S.itens.filter((i) => i.antecipa && i.antecipa.lote === lote).forEach((i) => {
      const x = S.itens.find((y) => y.id === i.antecipa.de);
      if (!x) return;
      if (x.prog) { x.prog.pago = c2(Math.max(0, x.prog.pago - i.antecipa.nominal)); if (i.antecipa.fim) x.fim = i.antecipa.fim; else delete x.fim; }
      else { x.parcelas += i.antecipa.n; x.adiantadas = Math.max(0, (x.adiantadas || 0) - i.antecipa.n); }
    });
    S.itens = S.itens.filter((i) => !(i.antecipa && i.antecipa.lote === lote));
  }
  function openAntecipada(it) {
    const a = it.antecipa;
    openSheet('<h2>' + esc(it.nome) + '</h2><div class="num" style="font-size:30px">' + brl(it.valor) + '</div><div class="note mt">' + a.n + (a.n === 1 ? ' parcela antecipada' : ' parcelas antecipadas') + ' em ' + esc(fmtMes(it.inicio, true)) + (a.nominal - it.valor > 0.01 ? '. Economia de ' + brl(a.nominal - it.valor) : '') + '.</div>' +
      '<button class="btn danger block mt2" data-act="antecipa-undo" data-l="' + a.lote + '">Desfazer antecipação</button><button class="btn ghost block mt" data-act="close">Fechar</button>');
  }

  function openItem(id, preset) {
    const it = id ? S.itens.find((x) => x.id === id) : null;
    if (it && it.antecipa) return openAntecipada(it);
    const d = Object.assign({ nome: '', valor: '', cat: 'outros', forma: 'conta', pessoa: S.cfg.eu, rec: 'mensal', freq: 'mes', inicio: M0(), parcelas: 1, meses: [], dia: '', logo: '', img: '', nota: '', est: false }, preset || {}, it || {});
    const irmaos = it && it.grupo ? S.itens.filter((x) => x.grupo === it.grupo) : it ? [it] : [];
    if (d.adiantadas) d.parcelas += d.adiantadas;
    const vezes = d.rec === 'parcelado' ? d.parcelas : 1;
    if (it) d.valor = sum(irmaos.map((x) => x.valor)) * vezes;
    if (it && it.grupo) {
      const meu = irmaos.find((x) => x.pessoa === S.cfg.eu), outro = irmaos.find((x) => x.pessoa !== S.cfg.eu);
      d.dividir = true; d.com = outro ? outro.pessoa : ''; d.minha = meu ? meu.valor * vezes : '';
    }
    ui.pendImg = undefined;
    const opt = (v, t, cur) => '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + t + '</option>';
    const meses = K.MES3.map((n, k) => '<label><input type="checkbox" name="mes" value="' + (k + 1) + '"' + ((d.meses || []).includes(k + 1) ? ' checked' : '') + '><span>' + n + '</span></label>').join('');
    openSheet('<h2>' + (it ? 'Editar' : 'Novo lançamento') + '</h2>' +
      '<form data-form="item" data-id="' + (it ? it.id : '') + '" autocomplete="off">' +
      '<label class="f"><span>Nome</span><input class="in" name="nome" required value="' + esc(d.nome) + '"></label>' +
      '<div data-show="cat=assinatura"><label class="f"><span>Serviço (para a foto)</span><select class="in" name="logo">' + opt('', 'Escolher…', d.logo || '') + Object.keys(LOGOS).map((k) => opt(k, LOGOS[k].nome, d.logo)).join('') + '</select></label></div>' +
      '<div class="two"><label class="f"><span data-show="rec=mensal|anual|unico">Valor (R$)</span><span data-show="rec=parcelado">Valor total (R$)</span><input class="in" name="valor" required inputmode="decimal" value="' + txtNum(d.valor) + '"></label>' +
      '<label class="f"><span>Categoria</span><select class="in" name="cat">' + Object.keys(CATS).filter((c) => c !== 'invest').map((c) => opt(c, CATS[c].n, d.cat)).join('') + '</select></label></div>' +
      '<div class="two"><label class="f"><span>Pago com</span><select class="in" name="forma">' + opt('conta', 'Débito ou Pix', d.forma) + opt('cartao', 'Cartão', d.forma) + '</select></label>' +
      '<label class="f"><span>Repete</span><select class="in" name="rec">' + opt('mensal', 'Todo mês', d.rec) + opt('parcelado', 'Parcelado', d.rec) + opt('anual', 'Todo ano', d.rec) + opt('unico', 'Uma vez só', d.rec) + '</select></label></div>' +
      '<div data-show="forma=cartao"><div data-show="dividir="><label class="f"><span>De quem é a compra?</span><input class="in" name="pessoa" list="pessoas" value="' + esc(d.pessoa || S.cfg.eu) + '"></label></div>' +
      '<datalist id="pessoas">' + pessoas().map((p) => '<option value="' + esc(p) + '">').join('') + '</datalist>' +
      '<label class="chk"><input type="checkbox" name="dividir"' + (d.dividir ? ' checked' : '') + '> Dividir com outra pessoa</label>' +
      '<div data-show="dividir=on"><div class="two"><label class="f"><span>Com quem?</span><input class="in" name="com" list="pessoas" value="' + esc(d.com || '') + '"></label>' +
      '<label class="f"><span>Minha parte (R$)</span><input class="in" name="minha" inputmode="decimal" placeholder="metade" value="' + txtNum(d.minha) + '"></label></div>' +
      '<div class="note" id="splitprev" style="margin:-4px 3px 12px"></div></div></div>' +
      '<div data-show="rec=mensal"><label class="f"><span>O valor é por</span><select class="in" name="freq">' + opt('mes', 'Mês', d.freq || 'mes') + opt('semana', 'Semana', d.freq) + '</select></label></div>' +
      '<div data-show="rec=parcelado"><div class="two"><label class="f"><span>Em quantas vezes</span><input class="in" name="parcelas" type="number" min="1" max="60" inputmode="numeric" value="' + esc(d.parcelas) + '"></label>' +
      '<label class="f"><span>1ª fatura</span>' + mesInput('inicioP', d.inicio) + '</label></div><div class="note" style="margin:-4px 3px 12px">Informe o valor total da compra; o app calcula cada parcela.</div></div>' +
      '<div data-show="rec=anual"><div class="f"><span>Em quais meses?</span><div class="mchips">' + meses + '</div></div></div>' +
      '<div data-show="rec=unico"><label class="f"><span>Em que mês?</span>' + mesInput('inicioU', d.inicio) + '</label></div>' +
      '<div data-show="forma=conta"><label class="f"><span>Dia do vencimento (opcional)</span><input class="in" name="dia" type="number" min="1" max="31" inputmode="numeric" value="' + esc(d.dia || '') + '"></label></div>' +
      '<div class="f"><span>Foto ou logo (opcional)</span><div class="prev" id="prev">' + (d.img ? logo(d, 52) : '') + '<span class="btn sm ghost fileb">Escolher imagem<input type="file" accept="image/*" data-act="img"></span>' + (d.img ? '<button type="button" class="btn sm ghost" data-act="img-rm">Remover</button>' : '') + '</div></div>' +
      '<details' + (d.prog ? ' open' : '') + '><summary>Acompanhar como dívida (opcional)</summary><div class="two mt"><label class="f"><span>Valor total (R$)</span><input class="in" name="ptotal" inputmode="decimal" value="' + (d.prog ? String(d.prog.total).replace('.', ',') : '') + '"></label>' +
      '<label class="f"><span>Já pago (R$)</span><input class="in" name="ppago" inputmode="decimal" value="' + (d.prog ? String(d.prog.pago).replace('.', ',') : '') + '"></label></div></details>' +
      '<label class="chk"><input type="checkbox" name="orc"' + (d.orc ? ' checked' : '') + '> É um teto que varia (lazer, mercado): sai da sobra, não é conta fixa</label>' +
      '<label class="chk"><input type="checkbox" name="est"' + (d.est ? ' checked' : '') + '> Valor estimado (ainda vou ajustar)</label>' +
      '<label class="f"><span>Observação</span><input class="in" name="nota" value="' + esc(d.nota || '') + '"></label>' +
      '<div class="row" style="flex-wrap:wrap"><button class="btn grow">Salvar</button><button type="button" class="btn ghost" data-act="close">Cancelar</button>' + (it ? '<button type="button" class="btn danger" data-act="del-item" data-id="' + it.id + '">Excluir</button>' : '') + '</div></form>');
    previaDivisao($sheet.querySelector('form'));
  }

  function saveItem(f) {
    const fd = new FormData(f), id = f.dataset.id, eu = S.cfg.eu;
    const old = id ? S.itens.find((x) => x.id === id) : null;
    const irmaos = !old ? [] : old.grupo ? S.itens.filter((x) => x.grupo === old.grupo) : [old];
    const rec = fd.get('rec'), forma = fd.get('forma');
    const it = Object.assign({}, old || {}, {
      nome: String(fd.get('nome')).trim(), cat: fd.get('cat'), forma, rec,
      nota: String(fd.get('nota') || '').trim(), est: fd.get('est') === 'on', orc: fd.get('orc') === 'on',
    });
    if (!it.nome) return toast('Dê um nome ao lançamento');
    const total = parseNum(fd.get('valor'));
    const n = rec === 'parcelado' ? Math.max(1, Math.min(60, Math.round(+fd.get('parcelas')) || 1)) : 1;
    const divide = forma === 'cartao' && fd.get('dividir') === 'on';
    let partes;
    if (divide) {
      const com = nomePessoa(fd.get('com'));
      if (!com || com === eu) return toast('Diga com quem vai dividir');
      const raw = String(fd.get('minha') || '').trim();
      const minha = raw ? parseNum(raw) : c2(total / 2);
      if (!(minha > 0 && minha < total)) return toast('Sua parte precisa ser menor que o total');
      partes = [[eu, minha], [com, total - minha]];
    } else partes = [[forma === 'cartao' ? nomePessoa(fd.get('pessoa')) || eu : undefined, total]];
    it.dia = forma === 'conta' && fd.get('dia') ? Math.max(1, Math.min(31, +fd.get('dia'))) : null;
    it.freq = rec === 'mensal' && !divide ? fd.get('freq') : 'mes';
    delete it.parcelas; delete it.meses; delete it.grupo;
    if (rec !== 'mensal') delete it.inicio;
    if (rec === 'parcelado') { const ad = Math.min(n, (old && old.adiantadas) || 0); it.adiantadas = ad; it.parcelas = n - ad; it.inicio = fd.get('inicioP') || M0(); }
    if (rec === 'unico') it.inicio = fd.get('inicioU') || M0();
    if (rec === 'anual') {
      it.meses = fd.getAll('mes').map(Number);
      if (!it.meses.length) return toast('Escolha ao menos um mês');
    }
    it.logo = it.cat === 'assinatura' ? fd.get('logo') || it.logo || '' : '';
    if (ui.pendImg !== undefined) it.img = ui.pendImg;
    const pt = parseNum(fd.get('ptotal')), pp = parseNum(fd.get('ppago'));
    if (pt > 0 && !divide) it.prog = { total: pt, pago: Math.min(pp, pt) }; else delete it.prog;
    if (old && JSON.stringify(old.prog) !== JSON.stringify(it.prog)) delete it.fim;
    const grupo = divide ? (old && old.grupo) || uid() : null;
    const novos = partes.map(([p, v]) => {
      const antes = partes.length === 1 && irmaos.length === 1 ? irmaos[0] : irmaos.find((x) => (x.pessoa || eu) === p);
      const o = Object.assign({}, it, { id: antes ? antes.id : uid(), valor: v / n, pessoa: p });
      if (grupo) o.grupo = grupo;
      if (p && !S.cfg.pessoas.includes(p)) S.cfg.pessoas.push(p);
      return o;
    });
    const pos = irmaos.length ? S.itens.indexOf(irmaos[0]) : S.itens.length;
    S.itens = S.itens.filter((x) => !irmaos.includes(x));
    S.itens.splice(pos, 0, ...novos);
    save(); closeSheet(); render();
    toast(forma === 'cartao' && !old && !K.ativo(novos[0], cartaoMes()) && (rec === 'parcelado' || rec === 'unico') ? 'Salvo na fatura de ' + fmtMes(novos[0].inicio) : 'Salvo');
  }

  function openLimite() {
    const m = cartaoMes(), c = S.cfg;
    openSheet('<h2>Limite e fatura</h2><form data-form="limite" autocomplete="off">' +
      '<label class="f"><span>Limite total do cartão (R$)</span><input class="in" name="limite" inputmode="decimal" value="' + String(c.limite).replace('.', ',') + '"></label>' +
      '<label class="f"><span>Limite disponível agora (R$)</span><input class="in" name="disp" inputmode="decimal" value="' + String(c.limiteDisp).replace('.', ',') + '"></label>' +
      '<div class="note" style="margin:-4px 3px 12px">Atualize quando abrir o app do banco. O simulador usa este valor.</div>' +
      '<label class="f"><span>Fatura de ' + esc(fmtMes(m, true)) + ' no app do banco (R$)</span><input class="in" name="banco" inputmode="decimal" value="' + (c.faturaBanco[m] != null ? String(c.faturaBanco[m]).replace('.', ',') : '') + '" placeholder="opcional"></label>' +
      '<div class="two"><label class="f"><span>Fecha no dia</span><input class="in" name="fecha" type="number" min="1" max="31" inputmode="numeric" value="' + c.fecha + '"></label>' +
      '<label class="f"><span>Pagar até o dia</span><input class="in" name="vence" type="number" min="1" max="31" inputmode="numeric" value="' + c.vence + '"></label></div>' +
      '<div class="row"><button class="btn grow">Salvar</button><button type="button" class="btn ghost" data-act="close">Cancelar</button></div></form>');
    $sheet.querySelector('form').dataset.m = m;
  }

  function openInvest(id) {
    const it = id ? S.invest.find((x) => x.id === id) : null;
    const d = Object.assign({ nome: '', tipo: 'outro', saldo: '', aporte: '', rend: false }, it || {});
    const opt = (v, t, cur) => '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + t + '</option>';
    openSheet('<h2>' + (it ? 'Editar investimento' : 'Novo investimento') + '</h2><form data-form="invest" data-id="' + (it ? it.id : '') + '" autocomplete="off">' +
      '<label class="f"><span>Nome</span><input class="in" name="nome" required value="' + esc(d.nome) + '"></label>' +
      '<label class="f"><span>Tipo</span><select class="in" name="tipo">' + opt('reserva', 'Reserva de emergência', d.tipo) + opt('acoes', 'Ações / renda variável', d.tipo) + opt('outro', 'Outro', d.tipo) + '</select></label>' +
      '<div class="two"><label class="f"><span>Saldo atual (R$)</span><input class="in" name="saldo" inputmode="decimal" value="' + (d.saldo === '' ? '' : String(d.saldo).replace('.', ',')) + '"></label>' +
      '<label class="f"><span>Aporte mensal (R$)</span><input class="in" name="aporte" inputmode="decimal" value="' + (d.aporte === '' ? '' : String(d.aporte).replace('.', ',')) + '"></label></div>' +
      '<label class="chk"><input type="checkbox" name="rend"' + (d.rend ? ' checked' : '') + '> Rende pelo CDI (usa a % do CDI dos ajustes)</label>' +
      '<div class="row mt" style="flex-wrap:wrap"><button class="btn grow">Salvar</button><button type="button" class="btn ghost" data-act="close">Cancelar</button>' + (it ? '<button type="button" class="btn danger" data-act="del-invest" data-id="' + it.id + '">Excluir</button>' : '') + '</div></form>');
  }

  function openCfg() {
    const c = S.cfg;
    const opt = (v, t, cur) => '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + t + '</option>';
    const rs = S.rendas.concat([{ nome: '', valor: '', fixa: true }, { nome: '', valor: '', fixa: false }]);
    openSheet('<h2>Ajustes</h2><form data-form="cfg" autocomplete="off">' +
      '<div class="two"><label class="f"><span>Seu nome</span><input class="in" name="nome" value="' + esc(c.nome) + '"></label>' +
      '<label class="f"><span>Tema</span><select class="in" name="tema">' + opt('auto', 'Automático', c.tema) + opt('dark', 'Escuro', c.tema) + opt('light', 'Claro', c.tema) + '</select></label></div>' +
      '<h3 class="mt">Renda</h3><div class="note" style="margin:2px 3px 8px">Marque “fixa” para o que cai todo mês. Renda variável só entra na conta se você ligar a opção abaixo.</div>' +
      rs.map((r, k) => '<div class="two" style="grid-template-columns:1.3fr 1fr auto;align-items:end"><label class="f"><span>' + (k < S.rendas.length ? 'Nome' : 'Nova renda') + '</span><input class="in" name="rn' + k + '" value="' + esc(r.nome) + '"></label>' +
        '<label class="f"><span>R$</span><input class="in" name="rv' + k + '" inputmode="decimal" value="' + (r.valor === '' ? '' : String(r.valor).replace('.', ',')) + '"></label>' +
        '<label class="chk" style="margin-bottom:12px"><input type="checkbox" name="rf' + k + '"' + (r.fixa ? ' checked' : '') + ' aria-label="Renda fixa"> fixa</label></div>').join('') +
      '<label class="chk"><input type="checkbox" name="contarVar"' + (c.contarVariavel ? ' checked' : '') + '> Contar renda variável (freela) nas projeções</label>' +
      '<label class="f mt"><span>Salário cai no … dia útil</span><input class="in" name="diaUtil" type="number" min="1" max="25" inputmode="numeric" value="' + c.diaUtilPgto + '"></label>' +
      '<div class="two"><label class="f"><span>Dia de pagar as contas</span><input class="in" name="diaPagar" type="number" min="1" max="28" inputmode="numeric" value="' + c.diaPagar + '"></label>' +
      '<label class="f"><span>Meta da reserva (salários)</span><input class="in" name="metaSal" type="number" min="1" max="36" inputmode="numeric" value="' + c.metaSalarios + '"></label></div>' +
      '<h3 class="mt">Cartão</h3><label class="f mt"><span>Quem usa o cartão (separe por vírgula)</span><input class="in" name="pessoas" value="' + esc(pessoas().join(', ')) + '"></label>' +
      '<div class="note" style="margin:-4px 3px 12px">Limite, vencimento e fechamento ficam em Cartão › Limite e fatura do banco.</div>' +
      '<h3>Investimento e alertas</h3><div class="two mt"><label class="f"><span>CDI (% ao ano)</span><input class="in" name="cdi" inputmode="decimal" value="' + String(c.cdi).replace('.', ',') + '"></label>' +
      '<label class="f"><span>% do CDI da reserva</span><input class="in" name="pct" inputmode="decimal" value="' + String(c.pctCdi).replace('.', ',') + '"></label></div>' +
      '<label class="f"><span>Sobra mínima para “não ficar apertado” (R$)</span><input class="in" name="colchao" inputmode="decimal" value="' + String(c.colchao).replace('.', ',') + '"></label>' +
      '<div class="row" style="flex-wrap:wrap"><button class="btn grow">Salvar ajustes</button><button type="button" class="btn ghost" data-act="close">Cancelar</button></div></form>' +
      '<h3 class="mt2">Simulador</h3><button class="btn ghost mt" data-act="ia">Identificação por IA: ' + (IA.chave() ? 'ativada' : 'ativar') + '</button>' +
      '<h3 class="mt2">Backup dos dados</h3><div class="note mt">Tudo fica só neste aparelho. Baixe um backup de vez em quando — se limpar os dados do Safari, o app começa do zero.</div>' +
      '<div class="row mt" style="flex-wrap:wrap"><button class="btn ghost" data-act="exp">Baixar backup</button><button class="btn ghost" data-act="exp-copy">Copiar texto</button><button class="btn ghost" data-act="exp-share">Compartilhar</button></div>' +
      '<div class="f mt"><span>Importar backup</span><div class="prev"><span class="btn ghost fileb">Escolher arquivo<input type="file" accept=".json,application/json" data-act="imp-file"></span></div></div>' +
      '<label class="f"><span>…ou cole o texto do backup aqui</span><textarea class="pre" id="imptxt" placeholder="{ ... }"></textarea></label><button class="btn ghost" data-act="imp-txt">Importar texto colado</button>' +
      '<h3 class="mt2">Zona de perigo</h3><button class="btn danger mt" data-act="reset">Apagar tudo e recomeçar</button>');
  }

  /* =====================================================================
     AÇÕES
     ===================================================================== */
  function exportJSON() { return JSON.stringify(S, null, 2); }
  function download() {
    const blob = new Blob([exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'cofre-backup-' + hojeISO() + '.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    toast('Backup gerado');
  }
  function importar(txt) {
    let o;
    try { o = JSON.parse(txt); } catch (e) { return toast('Texto inválido'); }
    if (!o || !Array.isArray(o.itens) || !o.cfg) return toast('Não parece um backup do Cofre');
    S = normaliza(o); save(); closeSheet(); render(); toast('Backup importado');
  }
  function lerImagem(file, cb) {
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas'); c.width = c.height = 96;
        const x = c.getContext('2d'), s = Math.min(im.width, im.height);
        x.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 96, 96);
        cb(c.toDataURL('image/jpeg', 0.85));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  function toggleAporte(id) {
    const m = ui.mes, inv = S.invest.find((x) => x.id === id);
    if (!inv) return;
    S.aportes[m] = S.aportes[m] || {};
    if (S.aportes[m][id]) { delete S.aportes[m][id]; inv.saldo = Math.max(0, inv.saldo - inv.aporte); toast('Aporte desfeito'); }
    else { S.aportes[m][id] = true; inv.saldo += inv.aporte; toast('+' + brl(inv.aporte) + ' em ' + inv.nome); }
    save(); render();
  }

  function registrarCompra() {
    const i = ui.simIn, o = ui.simOut;
    if (!i || !o) return;
    const base = { id: uid(), nome: i.nome || 'Compra simulada', est: false };
    let it;
    if (o.pag === 'debito') it = Object.assign(base, { valor: o.preco, cat: o.bem === 'duravel' ? 'compra' : 'outros', forma: 'conta', rec: 'unico', inicio: M0() });
    else if (o.pag === 'credito1') it = Object.assign(base, { valor: o.preco, cat: o.bem === 'duravel' ? 'compra' : 'outros', forma: 'cartao', pessoa: S.cfg.eu, rec: 'unico', inicio: o.first });
    else it = Object.assign(base, { valor: o.parcela, cat: 'compra', forma: 'cartao', pessoa: S.cfg.eu, rec: 'parcelado', parcelas: o.n, inicio: o.first });
    S.itens.push(it);
    if (o.pag !== 'debito') { S.cfg.limiteDisp = Math.max(0, S.cfg.limiteDisp - o.total); S.cfg.limiteEm = hojeISO(); }
    save(); ui.simOut = null; ui.simIn = null; ui.tab = 'contas'; render(); scrollTo(0, 0); toast('Compra registrada');
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || t.tagName === 'INPUT') return;
    const a = t.dataset.act, id = t.dataset.id;
    switch (a) {
      case 'tab': closeSheet(); ui.tab = t.dataset.t; render(); scrollTo(0, 0); break;
      case 'mes': {
        const k = t.dataset.k, d = +t.dataset.d;
        if (k === 'cmes') ui.cmes = d === 0 ? null : addM(cartaoMes(), d);
        else ui.mes = d === 0 ? M0() : addM(ui.mes, d);
        render(); break;
      }
      case 'donut': ui.donut = t.dataset.v; render(); break;
      case 'filtro': ui.filtro = t.dataset.p; render(); break;
      case 'premio-ok': proximoPremio(); break;
      case 'add': openAdd(); break;
      case 'close': closeSheet(); break;
      case 'add-cartao': openItem(null, { forma: 'cartao', cat: 'compra', rec: 'parcelado', inicio: faturaNova(), pessoa: ui.filtro !== 'todos' ? ui.filtro : S.cfg.eu }); break;
      case 'add-conta': openItem(null, { forma: 'conta', cat: 'casa', rec: 'mensal' }); break;
      case 'add-sub': openItem(null, { forma: 'cartao', cat: 'assinatura', rec: 'mensal' }); break;
      case 'add-evento': openItem(null, { forma: 'conta', cat: 'presente', rec: 'anual', est: true }); break;
      case 'edit-item': openItem(id); break;
      case 'entrada': openEntrada(); break;
      case 'entrada-del': if (confirm('Remover este valor recebido?')) { S.entradas[ui.mes] = entradasDe(ui.mes).filter((g) => g.id !== id); save(); render(); } break;
      case 'antecipar-lista': openAntecipar(); break;
      case 'antecipar': openAntecipa(id); break;
      case 'antecipa-undo': if (confirm('Desfazer? As parcelas voltam para os meses finais.')) { desfazAntecipa(t.dataset.l); save(); closeSheet(); render(); toast('Desfeita'); } break;
      case 'del-item': {
        const x = S.itens.find((i) => i.id === id);
        if (x && confirm(x.grupo ? 'Excluir a compra inteira, incluindo a parte da outra pessoa?' : 'Excluir este lançamento?')) {
          const fora = new Set(S.itens.filter((i) => (x.grupo ? i.grupo === x.grupo : i.id === id)).map((i) => i.id));
          S.itens = S.itens.filter((i) => !fora.has(i.id) && !(i.antecipa && fora.has(i.antecipa.de))); save(); closeSheet(); render(); toast('Excluído');
        }
        break;
      }
      case 'gasto-add': openSheet('<h2>Quanto você gastou?</h2><form data-form="gasto" autocomplete="off"><label class="f"><span>Valor (R$)</span><input class="in" name="v" inputmode="decimal" required></label><label class="f"><span>No que foi? (opcional)</span><input class="in" name="desc" placeholder="Ex.: lanche, cinema"></label><div class="row"><button class="btn grow">Registrar</button><button type="button" class="btn ghost" data-act="close">Cancelar</button></div></form>'); break;
      case 'gasto-del': S.orcGastos[ui.mes] = gastosLivres(ui.mes).filter((g) => g.id !== id); save(); render(); break;
      case 'pfil': ui.pfil = t.dataset.v; render(); break;
      case 'pgrupo': {
        const m = ui.mes, ids = pagRes(m).its.filter((i) => grupoDe(i) === t.dataset.g).map((i) => i.id);
        const v = !ids.every((x) => pagoDe(m, x)); const antes = pagRes(m).tudo; datarPagos(m, ids, v); setPagos(m, ids, v); festa(m, antes);
        save(); render(); toast(v ? 'Grupo marcado como pago' : 'Grupo desmarcado'); break;
      }
      case 'pago': {
        const m = ui.mes, v = !pagoDe(m, id), antes = pagRes(m).tudo; datarPagos(m, [id], v); setPagos(m, [id], v); festa(m, antes); save(); render(); break;
      }
      case 'fatpaga': {
        const m = cartaoMes(); S.pagos[m] = S.pagos[m] || {}; const v = !S.pagos[m].__fatura, antes = pagRes(m).tudo;
        const ids = resumo(S, m).cartaoAll.map((i) => i.id); datarPagos(m, ids.concat('__fatura'), v); S.pagos[m].__fatura = v || undefined;
        setPagos(m, ids, v); festa(m, antes); save(); render(); toast(v ? 'Fatura e compras marcadas como pagas' : 'Desmarcada'); break;
      }
      case 'pessoa-nova': openPessoaNova(); break;
      case 'compra-mais': document.getElementById('compras').insertAdjacentHTML('beforeend', linhaCompra()); break;
      case 'pessoa': openPessoa(t.dataset.p); break;
      case 'pessoa-edit': openPessoaEdit(t.dataset.p); break;
      case 'pessoa-del': delPessoa(t.dataset.p); break;
      case 'pessoa-compra': openItem(null, { forma: 'cartao', cat: 'compra', rec: 'parcelado', inicio: faturaNova(), pessoa: t.dataset.p }); break;
      case 'msg-copiar':
        (navigator.clipboard ? navigator.clipboard.writeText(mensagem(t.dataset.p, cartaoMes())) : Promise.reject()).then(() => toast('Mensagem copiada'), () => toast('Não consegui copiar'));
        break;
      case 'pgp': {
        const m = cartaoMes(), p = t.dataset.p; S.pagosPessoa[m] = S.pagosPessoa[m] || {}; S.pagosPessoa[m][p] = !S.pagosPessoa[m][p]; save(); render(); break;
      }
      case 'limite': openLimite(); break;
      case 'cfg': openCfg(); break;
      case 'aporte': toggleAporte(id); break;
      case 'add-invest': openInvest(null); break;
      case 'edit-invest': openInvest(id); break;
      case 'del-invest':
        if (confirm('Excluir este investimento?')) { S.invest = S.invest.filter((x) => x.id !== id); save(); closeSheet(); render(); }
        break;
      case 'ia': openIA(); break;
      case 'ia-off': IA.guardar(''); closeSheet(); render(); toast('IA desativada'); break;
      case 'ident-corrigir': document.getElementById('tipobox').hidden = false; break;
      case 'teto': S.tetos[ui.simOut.ident.id] = ui.simOut.preco / (ui.simOut.ident.qtd || 1); save(); document.querySelector('#simf').requestSubmit(); toast('Anotado para a próxima'); break;
      case 'sim-reg': registrarCompra(); break;
      case 'sim-novo': if (ui.simOut && ui.simOut.veredito !== 'COMPRAR') marca('segurou'); ui.simOut = null; ui.simIn = null; render(); scrollTo(0, 0); break;
      case 'img-rm': ui.pendImg = ''; { const p = document.getElementById('prev'); if (p) p.innerHTML = '<span class="note">Imagem removida ao salvar.</span>'; } break;
      case 'exp': marca('backup'); download(); render(); break;
      case 'ics': criarLembretes(); break;
      case 'equipar': S.equip = t.dataset.v; save(); applyTheme(); render(); toast('Tema aplicado'); break;
      case 'agpg': {
        const m = t.dataset.m, antes = pagRes(m).tudo;
        if (id === '__fatura') { const ids = resumo(S, m).cartaoAll.map((i) => i.id); S.pagos[m] = S.pagos[m] || {}; datarPagos(m, ids.concat(id), true); S.pagos[m].__fatura = true; setPagos(m, ids, true); }
        else { datarPagos(m, [id], true); setPagos(m, [id], true); }
        festa(m, antes); save(); render(); toast('Marcado como pago'); break;
      }
      case 'exp-copy':
        marca('backup'); render();
        (navigator.clipboard ? navigator.clipboard.writeText(exportJSON()) : Promise.reject()).then(() => toast('Backup copiado'), () => toast('Não consegui copiar'));
        break;
      case 'exp-share': {
        marca('backup'); render();
        const f = new File([exportJSON()], 'cofre-backup-' + hojeISO() + '.json', { type: 'application/json' });
        if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'Backup do Cofre' }).catch(() => {});
        else if (navigator.share) navigator.share({ title: 'Backup do Cofre', text: exportJSON() }).catch(() => {});
        else toast('Compartilhar não está disponível aqui');
        break;
      }
      case 'imp-txt': importar((document.getElementById('imptxt') || {}).value || ''); break;
      case 'reset':
        if (confirm('Apagar todos os dados e voltar ao início?')) { localStorage.removeItem(KEY); S = K.estadoInicial(hoje()); save(); closeSheet(); render(); toast('Tudo zerado'); }
        break;
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target, f = t.closest && t.closest('form');
    if (f) vis(f);
    if (f && f.id === 'simf' && t.name === 'bem') {
      const nome = f.elements.nome.value;
      S.aprendido[B.chave(nome)] = t.value; save(); mostrarIdent(f, B.identificar(nome, S)); toast('Anotado: ' + TIPO_NOME[t.value]);
    }
    if (f && f.id === 'simf' && t.name === 'nome' && IA.chave() && B.chave(t.value) && !S.iaCache[B.chave(t.value)]) {
      const nome = t.value;
      setTimeout(() => { const b = document.querySelector('#ident b'); if (b && emCurso[B.chave(nome)]) b.textContent = 'Identificando…'; }, 300);
      buscarIA(nome).catch(() => {}).finally(() => { setTimeout(() => { if (document.contains(f) && f.elements.nome.value === nome) mostrarIdent(f, B.identificar(nome, S)); }, 350); });
    }
    if (t.dataset && t.dataset.act === 'img' && t.files[0]) {
      lerImagem(t.files[0], (url) => { ui.pendImg = url; const p = document.getElementById('prev'); if (p) p.insertAdjacentHTML('afterbegin', '<img src="' + url + '" alt="" width="52" height="52" style="image-rendering:auto">'); });
    }
    if (t.dataset && t.dataset.act === 'imp-file' && t.files[0]) {
      const fr = new FileReader(); fr.onload = () => importar(fr.result); fr.readAsText(t.files[0]);
    }
    if (t.name === 'logo' && f && f.dataset.form === 'item') {
      const L = LOGOS[t.value];
      if (L) {
        if (!f.elements.nome.value) f.elements.nome.value = L.nome;
        if (!f.elements.valor.value && L.preco) f.elements.valor.value = String(L.preco).replace('.', ',');
      }
    }
  });

  document.addEventListener('input', (e) => {
    const f = e.target.closest && e.target.closest('form[data-form=item]');
    if (f) previaDivisao(f);
    const fa = e.target.closest && e.target.closest('form[data-form=antecipa]');
    if (fa) previaAntecipa(fa);
    const sf = e.target.name === 'nome' && e.target.closest('#simf');
    if (sf) {
      const nome = e.target.value, id = B.identificar(nome, S), p = B.precoNoTexto(nome), ep = sf.elements.preco;
      mostrarIdent(sf, id);
      if (p && (!ep.value || ep.dataset.auto)) { ep.value = String(p).replace('.', ','); ep.dataset.auto = '1'; }
    }
    if (e.target.name === 'preco') delete e.target.dataset.auto;
  });

  document.addEventListener('submit', (e) => {
    const f = e.target; e.preventDefault();
    const fd = new FormData(f);
    switch (f.dataset.form) {
      case 'item': saveItem(f); break;
      case 'pessoa-nova': savePessoaNova(f); break;
      case 'pessoa-edit': savePessoaEdit(f); break;
      case 'sim': {
        const nome = String(fd.get('nome') || '').trim();
        const inp = { nome, preco: parseNum(fd.get('preco')), juros: parseNum(fd.get('juros')), desconto: parseNum(fd.get('desconto')), pag: fd.get('pag'), n: +fd.get('n') || 10, parcela: parseNum(fd.get('parcela')), vida: +fd.get('vida') || '' };
        if (!nome) return toast('Diga o que você quer comprar');
        if (!(inp.preco > 0)) return toast('Informe o preço');
        const calcular = () => {
          inp.ident = B.identificar(nome, S);
          if (!inp.ident) return toast('Escreva o nome do item');
          ui.simIn = { nome, preco: fd.get('preco'), pag: inp.pag, n: inp.n, parcela: fd.get('parcela'), juros: fd.get('juros'), desconto: fd.get('desconto'), vida: inp.vida };
          ui.simOut = B.decidir(S, inp, hoje());
          const k = B.chave(nome);
          if (ui.simOut.travas.includes('espera72') && !S.esperas[k]) { S.esperas[k] = Date.now(); save(); }
          marca('simulou');
          render();
          const el = document.getElementById('simout'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
        if (!IA.chave() || S.iaCache[B.chave(nome)]) { calcular(); break; }
        const bt = f.querySelector('button.btn.block'); bt.disabled = true; bt.textContent = 'Identificando…';
        buscarIA(nome).catch((err) => toast(err.message + '. Usei a lista do app')).finally(() => { if (ui.tab === 'sim' && document.contains(f)) { bt.disabled = false; calcular(); } });
        break;
      }
      case 'ia': {
        const k = String(fd.get('chave') || '').trim(), msg = document.getElementById('iamsg'), bt = f.querySelector('button.btn.grow');
        bt.disabled = true; msg.textContent = 'Testando…';
        IA.classificar('banana', k).then(() => { IA.guardar(k); closeSheet(); render(); toast('IA ativada'); })
          .catch((err) => { bt.disabled = false; msg.textContent = err.message + '. ' + (err.cod === 'chave' ? 'Confira se copiou a chave inteira.' : err.cod === 'rede' ? 'Abra o Cofre pelo endereço publicado, não pela prévia do chat, e confira a internet.' : 'Tente de novo em alguns minutos.'); });
        break;
      }
      case 'antecipa': saveAntecipa(f); break;
      case 'entrada': {
        const v = parseNum(fd.get('v')), m = [String(fd.get('mes') || ui.mes), S.cfg.inicio].sort()[1];
        if (!(v > 0)) return toast('Informe o valor');
        (S.entradas[m] = entradasDe(m)).push({ id: uid(), desc: String(fd.get('desc') || '').trim() || 'Valor recebido', v });
        ui.mes = m; ui.tab = 'home'; save(); closeSheet(); render(); toast('+' + brl(v) + ' em ' + fmtMes(m)); break;
      }
      case 'gasto': {
        const v = parseNum(fd.get('v')); if (!(v > 0)) return toast('Informe o valor');
        (S.orcGastos[ui.mes] = gastosLivres(ui.mes)).push({ id: uid(), desc: String(fd.get('desc') || '').trim(), v });
        save(); closeSheet(); render(); toast('Gasto registrado'); break;
      }
      case 'limite': {
        const c = S.cfg, m = f.dataset.m;
        c.limite = parseNum(fd.get('limite')) || c.limite; c.limiteDisp = parseNum(fd.get('disp')); c.limiteEm = hojeISO();
        c.fecha = Math.max(1, Math.min(31, +fd.get('fecha') || c.fecha)); c.vence = Math.max(1, Math.min(31, +fd.get('vence') || c.vence));
        const b = String(fd.get('banco') || '').trim();
        if (b) c.faturaBanco[m] = parseNum(b); else delete c.faturaBanco[m];
        save(); closeSheet(); render(); toast('Atualizado'); break;
      }
      case 'invest': {
        const id = f.dataset.id, old = id ? S.invest.find((x) => x.id === id) : null;
        const o = Object.assign(old || { id: uid() }, { nome: String(fd.get('nome')).trim(), tipo: fd.get('tipo'), saldo: parseNum(fd.get('saldo')), aporte: parseNum(fd.get('aporte')), rend: fd.get('rend') === 'on' });
        if (!old) S.invest.push(o);
        save(); closeSheet(); render(); toast('Salvo'); break;
      }
      case 'cfg': {
        const c = S.cfg;
        c.nome = String(fd.get('nome') || '').trim() || ''; c.tema = fd.get('tema');
        const rendas = [];
        for (let k = 0; k < S.rendas.length + 2; k++) {
          const n = String(fd.get('rn' + k) || '').trim(), v = parseNum(fd.get('rv' + k));
          if (n && v > 0) rendas.push({ id: (S.rendas[k] && S.rendas[k].id) || uid(), nome: n, valor: v, fixa: fd.get('rf' + k) === 'on' });
        }
        S.rendas = rendas;
        c.contarVariavel = fd.get('contarVar') === 'on';
        c.diaUtilPgto = Math.max(1, +fd.get('diaUtil') || 5);
        const ps = String(fd.get('pessoas') || '').split(',').map((x) => x.trim()).filter(Boolean);
        c.pessoas = [c.eu].concat(ps.filter((p, i) => p !== c.eu && ps.indexOf(p) === i));
        c.diaPagar = Math.max(1, Math.min(28, +fd.get('diaPagar') || 10)); c.metaSalarios = Math.max(1, +fd.get('metaSal') || 4);
        c.cdi = parseNum(fd.get('cdi')) || c.cdi; c.pctCdi = parseNum(fd.get('pct')) || c.pctCdi; c.colchao = parseNum(fd.get('colchao'));
        save(); closeSheet(); applyTheme(); render(); toast('Ajustes salvos'); break;
      }
    }
  });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

  /* ---------- render ---------- */
  function render() {
    const y = window.scrollY;
    const trof = T.atualizar(S, hoje());
    if (trof.mudou) save();
    applyTheme();
    let body = '';
    switch (ui.tab) {
      case 'home': body = vMes('mes') + vHome(); break;
      case 'cartao': body = vCartao(); break;
      case 'contas': body = vContas(); break;
      case 'sim': body = vSim(); break;
      case 'invest': body = vInvest(); break;
      case 'trofeus': body = vTrofeus(); break;
    }
    $app.innerHTML = vTop() + body + vNav();
    const sf = document.getElementById('simf'); if (sf) vis(sf);
    window.scrollTo(0, y);
    premiar(trof.novos);
    selo();
  }

  if ((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone) marca('instalado');
  applyTheme();
  render();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$sheet.classList.contains('open')) render(); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  window.__cofre = { get S() { return S; }, ui, render };
})();
