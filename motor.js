/* motor.js — cálculo financeiro e regras de decisão. Código puro: nenhum número aqui vem de IA. */
(function (root) {
  'use strict';
  const soma = (n, f) => { let t = 0; for (let k = 1; k <= n; k++) t += f(k); return t; };
  /* parcela pela tabela Price */
  const parcelaPrice = (valor, n, i) => (i > 0 ? (valor * i) / (1 - Math.pow(1 + i, -n)) : valor / n);

  function calcular(e) {
    const n = Math.max(1, Math.round(e.parcelas || 1));
    const r = e.rendimento_liquido_mensal == null ? 0.008 : e.rendimento_liquido_mensal;
    const avista = e.valor_avista * (1 - Math.min(100, Math.max(0, e.desconto_avista_pct || 0)) / 100);
    const parcela = e.valor_parcela > 0 ? e.valor_parcela : parcelaPrice(e.valor_avista, n, e.taxa_juros_mensal || 0);
    const total = parcela * n;
    const vp = soma(n, (k) => parcela / Math.pow(1 + r, k));
    const livre = (e.renda_mensal || 0) - (e.gasto_fixo_mensal || 0) - (e.parcelas_atuais || 0);
    const peso = n > 1 ? parcela : avista;
    return {
      parcelas: n, valor_parcela: parcela, valor_avista_com_desconto: avista,
      total_parcelado: total, juros_embutidos: total - e.valor_avista, vp_parcelas: vp,
      melhor_matematico: n > 1 && vp < avista ? 'parcelado' : 'a_vista', diferenca_vp: Math.abs(vp - avista),
      renda_livre: livre, comprometimento_livre: livre > 0 ? peso / livre : Infinity,
      comprometimento_renda: e.renda_mensal > 0 ? ((e.parcelas_atuais || 0) + (n > 1 ? parcela : 0)) / e.renda_mensal : Infinity,
      custo_mes_uso: avista / Math.max(e.vida_util_estimada_meses || 0, 1),
    };
  }

  /* c: resultado de calcular · x: {tipo_bem, essencialidade, vida_util_estimada_meses, possui_reserva_emergencia} */
  function melhorPagamento(c, x) {
    if (c.parcelas < 2) return { forma: 'a_vista', motivo: 'unico' };
    if (x.tipo_bem === 'nao_duravel') return { forma: 'a_vista', motivo: 'consumo' };
    if (c.parcelas > Math.max(1, x.vida_util_estimada_meses)) return { forma: 'a_vista', motivo: 'prazo' };
    return { forma: c.melhor_matematico, motivo: 'vp' };
  }

  /* devolve os códigos das regras que barraram a compra; o texto fica em bens.js */
  function regras(c, x) {
    const nao = [], adiar = [];
    if (x.aposta) nao.push('aposta');
    if (x.preco === 'absurdo') nao.push('preco');
    if (x.estoura_limite) adiar.push('limite');
    if (x.mes_negativo) adiar.push('negativo');
    if (x.pagando === 'parcelado') {
      if (x.tipo_bem === 'nao_duravel') adiar.push('consumo');
      else if (c.parcelas > Math.max(1, x.vida_util_estimada_meses)) adiar.push('prazo');
      if (c.comprometimento_livre > 0.2) adiar.push('livre20');
      if (c.comprometimento_renda > 0.3) adiar.push('renda30');
    }
    /* gasto que cabe no dinheiro já separado para lazer não esbarra nas regras de desejo */
    if (x.essencialidade === 'desejo' && !x.cabe_no_lazer) {
      if (!x.possui_reserva_emergencia) adiar.push('reserva');
      if (!x.ja_esperou && c.renda_livre > 0 && x.valor > c.renda_livre * 0.3) adiar.push('espera72');
    }
    return { veredito: nao.length ? 'NAO_COMPRAR' : adiar.length ? 'ADIAR' : 'COMPRAR', travas: nao.concat(adiar) };
  }

  const API = { calcular, parcelaPrice, melhorPagamento, regras };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.Motor = API;
})(typeof window !== 'undefined' ? window : globalThis);
