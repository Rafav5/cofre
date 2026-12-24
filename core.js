/* core.js — lógica financeira pura (sem DOM). Testável no Node e no navegador. */
(function (root) {
  'use strict';

  /* ---------- datas ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const ym = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1);
  const addM = (m, n) => {
    const [y, mo] = m.split('-').map(Number);
    const t = y * 12 + (mo - 1) + n;
    return Math.floor(t / 12) + '-' + pad((t % 12) + 1);
  };
  const diffM = (a, b) => {
    const [ya, ma] = a.split('-').map(Number);
    const [yb, mb] = b.split('-').map(Number);
    return (yb - ya) * 12 + (mb - ma);
  };
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const fmtMes = (m, longo) =>
    longo ? MESES[+m.slice(5) - 1] + ' de ' + m.slice(0, 4) : MES3[+m.slice(5) - 1] + '/' + m.slice(2, 4);
  const sum = (a) => a.reduce((s, x) => s + (Number(x) || 0), 0);
  const uid = () => Math.random().toString(36).slice(2, 9);

  /* n-ésimo dia útil (seg–sex, pulando feriados nacionais de data fixa) */
  const FERIADOS = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];
  const INICIO = '2027-01';
  const mesBase = (cfg, d) => { const m = ym(d); return cfg.inicio && m < cfg.inicio ? cfg.inicio : m; };
  function diaUtil(m, n) {
    const [y, mo] = m.split('-').map(Number);
    let c = 0;
    for (let d = 1; d <= 31; d++) {
      const dt = new Date(y, mo - 1, d);
      if (dt.getMonth() !== mo - 1) break;
      const w = dt.getDay();
      if (w > 0 && w < 6 && !FERIADOS.includes(pad(mo) + '-' + pad(d)) && ++c === n) return d;
    }
    return 1;
  }

  /* número no formato brasileiro: "1.900", "1.900,50", "R$ 55" */
  function parseNum(s) {
    if (typeof s === 'number') return isFinite(s) ? s : 0;
    s = String(s == null ? '' : s).trim().replace(/[R$\s]/g, '');
    if (!s) return 0;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }

  /* ---------- estado inicial: app vazio. Nenhum dado pessoal no código. ---------- */
  function estadoInicial(hoje) {
    hoje = hoje || new Date();
    return {
      v: 1,
      cfg: {
        nome: '', inicio: INICIO, eu: 'Eu', tema: 'auto', diaUtilPgto: 5, versao: 8, diaPagar: 10, limiteDia: 15,
        metaSalarios: 4, fecha: 1, vence: 10, limite: 0, limiteDisp: 0, limiteEm: hoje.toISOString().slice(0, 10),
        cdi: 13.65, pctCdi: 100, colchao: 0, contarVariavel: false, pessoas: ['Eu'], faturaBanco: {},
      },
      rendas: [],
      itens: [],
      invest: [
        { id: 'reserva', nome: 'Reserva de emergência', tipo: 'reserva', saldo: 0, aporte: 0, rend: true },
        { id: 'acoes', nome: 'Ações', tipo: 'acoes', saldo: 0, aporte: 0, rend: false },
      ],
      pagos: {}, pagosPessoa: {}, aportes: {}, orcGastos: {}, entradas: {}, contatos: {}, trof: {}, aprendido: {},
      tetos: {}, iaCache: {}, esperas: {}, pagoEm: {}, flags: {}, equip: '',
    };
  }

  /* ---------- itens por mês ---------- */
  const valorMes = (it) => (it.freq === 'semana' ? (it.valor * 52) / 12 : Number(it.valor) || 0);

  function ativo(it, m) {
    switch (it.rec) {
      case 'mensal':
        return (!it.inicio || diffM(it.inicio, m) >= 0) && (!it.fim || diffM(m, it.fim) >= 0);
      case 'parcelado': {
        const o = diffM(it.inicio, m);
        return o >= 0 && o < it.parcelas;
      }
      case 'anual':
        return (it.meses || []).includes(+m.slice(5));
      case 'unico':
        return it.inicio === m;
    }
    return false;
  }
  const parcelaN = (it, m) => (it.rec === 'parcelado' ? diffM(it.inicio, m) + 1 : null);

  /* fatura (mês de vencimento) em que uma compra feita no dia `d` cai */
  function faturaDoDia(d, cfg) {
    const m = ym(d);
    const fecha = d.getDate() <= cfg.fecha ? m : addM(m, 1);
    return cfg.vence > cfg.fecha ? fecha : addM(fecha, 1);
  }

  /* ---------- resumo do mês ---------- */
  function resumo(S, m) {
    const cfg = S.cfg;
    const eu = cfg.eu || 'Eu';
    const contaRenda = (r) => r.fixa || cfg.contarVariavel;
    const extra = sum(((S.entradas || {})[m] || []).map((x) => x.v));
    const renda = sum(S.rendas.filter(contaRenda).map((r) => r.valor)) + extra;
    const rendaFora = sum(S.rendas.filter((r) => !contaRenda(r)).map((r) => r.valor));
    const ativos = S.itens.filter((i) => ativo(i, m));
    const cartaoAll = ativos.filter((i) => i.forma === 'cartao');
    const meu = ativos.filter((i) => i.forma !== 'cartao' || (i.pessoa || eu) === eu);
    const cartaoMeu = sum(cartaoAll.filter((i) => (i.pessoa || eu) === eu).map(valorMes));
    const cartaoTotal = sum(cartaoAll.map(valorMes));
    const fixos = meu.filter((i) => !i.orc);
    const orc = sum(meu.filter((i) => i.orc).map(valorMes));
    const gastos = sum(fixos.map(valorMes));
    const invest = sum(S.invest.map((i) => i.aporte));
    const porCat = {};
    fixos.forEach((i) => (porCat[i.cat] = (porCat[i.cat] || 0) + valorMes(i)));
    return {
      m, renda, extra, rendaFora, gastos, invest, orc, min: Math.max(cfg.colchao || 0, orc),
      sobra: renda - gastos - invest,
      cartaoMeu, cartaoTotal, aReceber: cartaoTotal - cartaoMeu,
      debito: gastos - cartaoMeu,
      porCat, ativos, meu, cartaoAll,
    };
  }
  const projecao = (S, m0, n) => Array.from({ length: n || 12 }, (_, k) => resumo(S, addM(m0, k)));

  /* ---------- juros ---------- */
  const rendMensal = (cfg) => Math.pow(1 + ((cfg.cdi / 100) * cfg.pctCdi) / 100, 1 / 12) - 1;

  /* taxa mensal implícita: preço à vista = soma das parcelas descontadas (1ª parcela daqui a 1 mês) */
  function taxaImplicita(vista, parcela, n) {
    if (parcela * n <= vista + 0.005) return 0;
    let lo = 0, hi = 1;
    for (let i = 0; i < 80; i++) {
      const r = (lo + hi) / 2;
      let pv = 0;
      for (let k = 1; k <= n; k++) pv += parcela / Math.pow(1 + r, k);
      if (pv > vista) lo = r; else hi = r;
    }
    return (lo + hi) / 2;
  }

  /* ---------- simulador de compra ---------- */
  function simular(S, inp, hoje) {
    hoje = hoje || new Date();
    const cfg = S.cfg;
    const m0 = mesBase(cfg, hoje);
    const preco = Number(inp.preco) || 0;
    const parcelado = inp.pag === 'parcelado';
    const n = parcelado ? Math.max(2, Math.round(inp.n) || 2) : 1;
    const parcela = parcelado ? Number(inp.parcela) || preco / n : preco;
    const total = parcela * n;
    const first = inp.pag === 'debito' ? m0 : [m0, faturaDoDia(hoje, cfg)].sort()[1];
    const off = diffM(m0, first);
    const L = Math.max(12, off + n);
    const base = projecao(S, m0, L);
    const extra = base.map((_, k) => (k >= off && k < off + n ? parcela : 0));
    const meses = base.map((b, k) => ({ m: b.m, min: b.min, base: b.sobra, com: b.sobra - extra[k], extra: extra[k] }));
    const rm = rendMensal(cfg);
    const duravel = inp.bem === 'duravel';
    const motivos = [];
    const add = (t, txt) => motivos.push({ t, txt });
    const brl = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    /* 1) regra do bem */
    if (parcelado && !duravel) add('bad', `Pela sua regra, ${inp.rotulo || 'bem consumível'} não se parcela. Compre à vista.`);
    if (parcelado && duravel) {
      const vida = Number(inp.vida) || 0;
      if (vida && vida <= n) add('bad', `Vida útil estimada (${vida} meses) não passa do prazo das ${n} parcelas — você acabaria pagando por algo que já acabou.`);
      else add('ok', `Bem durável: tende a durar mais que as ${n} parcelas.`);
    }
    if (!parcelado && !duravel && inp.pag === 'credito1') add('warn', 'Consumível no crédito: só vale se você pagar a fatura inteira — vai pesar na fatura do mês seguinte.');

    /* 2) limite do cartão */
    let usoLimite = null;
    if (inp.pag !== 'debito') {
      const disp = cfg.limiteDisp;
      usoLimite = total / disp;
      if (total > disp) add('bad', `Passa do limite disponível (${brl(disp)}). Faltam ${brl(total - disp)}.`);
      else if (total > disp * 0.8) add('warn', `Usa ${Math.round(usoLimite * 100)}% do limite que sobra. Ficam só ${brl(disp - total)}.`);
      else add('ok', `Cabe no limite. Sobram ${brl(disp - total)} disponíveis.`);
    }

    /* 3) fôlego mês a mês */
    const tocados = meses.filter((x) => x.extra > 0);
    const neg = tocados.filter((x) => x.com < 0);
    const apertados = tocados.filter((x) => x.com >= 0 && x.com < x.min);
    const pior = tocados.reduce((a, b) => (b.com < a.com ? b : a), tocados[0] || { com: 0, m: m0 });
    if (neg.length) {
      add('bad', `Estoura o orçamento em ${neg.slice(0, 4).map((x) => fmtMes(x.m)).join(', ')}${neg.length > 4 ? '…' : ''}. Pior mês ${fmtMes(pior.m)}: faltam ${brl(-pior.com)}.`);
    } else if (apertados.length) {
      add('warn', `Fica apertado em ${apertados.slice(0, 4).map((x) => fmtMes(x.m)).join(', ')}${apertados.length > 4 ? '…' : ''} (sobra menor que o que você reserva para lazer, ${brl(pior.min)}). Pior: ${brl(pior.com)} em ${fmtMes(pior.m)}.`);
    } else if (tocados.length) {
      add('ok', `Sobra mínima depois da compra: ${brl(pior.com)} (${fmtMes(pior.m)}).`);
    }
    const renda = base[0].renda || 1;
    if (parcela / renda > 0.25) add('warn', `A parcela pesa ${Math.round((parcela / renda) * 100)}% do seu salário.`);

    /* 4) à vista x parcelado */
    let comparacao = null;
    let melhorForma = parcelado ? 'parcelado' : inp.pag === 'debito' ? 'avista' : 'avista';
    if (parcelado) {
      const vista = preco > 0 ? preco : total;
      const juros = total - vista;
      const taxa = taxaImplicita(vista, parcela, n);
      let pv = 0;
      for (let k = 1; k <= n; k++) pv += parcela / Math.pow(1 + rm, k);
      const economia = pv - vista; /* >0: à vista é mais barato em valor de hoje */
      const caixa = vista <= Math.max(0, base[0].sobra);
      comparacao = { vista, juros, taxa, rm, pv, economia, caixa };
      if (!duravel) {
        melhorForma = 'avista';
      } else if (juros <= vista * 0.005) {
        add('ok', 'Sem juros: parcelar é melhor que pagar à vista — seu dinheiro fica rendendo enquanto você paga.');
        melhorForma = 'parcelado';
      } else if (economia > 1) {
        if (caixa) {
          add('warn', `Pagar à vista compensa: o parcelado custa ${brl(juros)} a mais (${(taxa * 100).toFixed(2).replace('.', ',')}% ao mês contra ${(rm * 100).toFixed(2).replace('.', ',')}% da sua reserva). Você tem ${brl(base[0].sobra)} de sobra este mês.`);
          melhorForma = 'avista';
        } else {
          add('warn', `O parcelado tem juros de ${brl(juros)} (${(taxa * 100).toFixed(2).replace('.', ',')}% ao mês). À vista seria mais barato, mas passa da sobra deste mês — só se for juntando antes.`);
          melhorForma = 'parcelado';
        }
      } else {
        add('ok', `Os juros (${(taxa * 100).toFixed(2).replace('.', ',')}% ao mês) ficam abaixo do que a reserva rende — parcelar não perde para o à vista.`);
      }
    }

    /* 5) débito / à vista no mês */
    if (inp.pag === 'debito') {
      const s0 = base[0].sobra;
      if (preco > s0) add(s0 < 0 ? 'bad' : preco > s0 + base[0].invest ? 'bad' : 'warn', `Passa da sobra deste mês (${brl(s0)}). Você teria que mexer no que ia investir ou na reserva.`);
    }

    const veredito = motivos.some((x) => x.t === 'bad') ? 'nao' : motivos.some((x) => x.t === 'warn') ? 'cuidado' : 'sim';
    return {
      veredito, motivos, melhorForma, comparacao, meses: meses.slice(0, 12),
      total, parcela, n, first, usoLimite, pior, preco,
    };
  }

  /* ---------- dívidas e investimentos ---------- */
  function divida(it, m) {
    if (it.prog) {
      const { total, pago } = it.prog;
      const rest = Math.max(0, total - pago);
      return { pct: Math.min(1, pago / total), pago, total, rest, faltam: Math.ceil(rest / it.valor), tipo: 'valor' };
    }
    if (it.rec === 'parcelado') {
      const ad = it.adiantadas || 0, n = it.parcelas + ad;
      const passadas = Math.max(0, Math.min(it.parcelas, diffM(it.inicio, m))), feitas = passadas + ad;
      const faltam = it.parcelas - passadas;
      return {
        pct: feitas / n, feitas, atual: Math.min(passadas + 1, n), faltam,
        pago: feitas * it.valor, total: n * it.valor, rest: faltam * it.valor, tipo: 'parcelas',
      };
    }
    return null;
  }

  const totalInvestido = (S) => sum(S.invest.map((i) => i.saldo));
  function mesesReserva(S, m) {
    const r = S.invest.filter((i) => i.tipo === 'reserva');
    const saldo = sum(r.map((i) => i.saldo));
    const gm = resumo(S, m).gastos || 1;
    return saldo / gm;
  }
  function projInvest(S, n) {
    const rm = rendMensal(S.cfg);
    const aportes = sum(S.invest.map((i) => i.aporte));
    return S.invest.map((i) => {
      let s = i.saldo;
      for (let k = 0; k < n; k++) s = s * (i.rend ? 1 + rm : 1) + i.aporte;
      return { id: i.id, saldo: s };
    }).concat([{ id: 'aportes', saldo: aportes }]);
  }

  const API = {
    INICIO, mesBase, pad, ym, addM, diffM, MESES, MES3, fmtMes, sum, uid, diaUtil, parseNum, estadoInicial,
    valorMes, ativo, parcelaN, faturaDoDia, resumo, projecao, rendMensal, taxaImplicita, simular,
    divida, totalInvestido, mesesReserva, projInvest,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.Core = API;
})(typeof window !== 'undefined' ? window : globalThis);
