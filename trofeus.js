/* trofeus.js — conquistas, XP, nível e recompensas (lógica pura) */
(function (root) {
  'use strict';
  const K = typeof module !== 'undefined' && module.exports ? require('./core.js') : root.Core;
  const TIER = {
    bronze: { n: 'Bronze', xp: 20 }, prata: { n: 'Prata', xp: 40 }, ouro: { n: 'Ouro', xp: 90 },
    platina: { n: 'Platina', xp: 300 }, suprema: { n: 'Suprema', xp: 500 },
  };
  const iso = (d) => d.getFullYear() + '-' + K.pad(d.getMonth() + 1) + '-' + K.pad(d.getDate());
  const diaNoMes = (m, dia) => m + '-' + K.pad(Math.min(dia, new Date(+m.slice(0, 4), +m.slice(5), 0).getDate()));
  const salario = (S) => K.sum(S.rendas.filter((r) => r.fixa).map((r) => r.valor));
  const saldoTipo = (S, t) => K.sum(S.invest.filter((i) => i.tipo === t).map((i) => i.saldo));
  const meu = (S, i) => i.forma !== 'cartao' || (i.pessoa || S.cfg.eu) === S.cfg.eu;

  /* contas com vencimento (débito/Pix): fixas do mês e IPVA */
  const contasDoMes = (S, m) => S.itens.filter((i) => i.forma === 'conta' && !i.orc && i.freq !== 'semana' && K.ativo(i, m) &&
    (i.rec === 'mensal' || i.rec === 'parcelado' || i.cat === 'imposto'));
  const vencimento = (S, i, m) => diaNoMes(m, i.dia || S.cfg.limiteDia || 15);
  const venceFatura = (S, m) => diaNoMes(m, S.cfg.vence);
  const noPrazo = (S, m, id, limite) => { const q = ((S.pagoEm || {})[m] || {})[id]; return !q || q <= limite; };

  /* situação da fatura (a minha parte): null = não houve fatura */
  function fatura(S, m) {
    const its = S.itens.filter((i) => i.forma === 'cartao' && meu(S, i) && K.ativo(i, m));
    if (!its.length) return null;
    const p = S.pagos[m] || {};
    if (p.__fatura) return noPrazo(S, m, '__fatura', venceFatura(S, m));
    return its.every((i) => p[i.id] && noPrazo(S, m, i.id, venceFatura(S, m)));
  }
  function contasEmDia(S, m) {
    const its = contasDoMes(S, m), p = S.pagos[m] || {};
    if (!its.length) return false;
    return its.every((i) => p[i.id] && noPrazo(S, m, i.id, vencimento(S, i, m))) && fatura(S, m) !== false;
  }

  /* meses do controle até o mês atual (nunca conta mês futuro) */
  function meses(S, hoje) {
    const out = [], fim = K.ym(hoje);
    for (let m = S.cfg.inicio || K.INICIO; m <= fim && out.length < 600; m = K.addM(m, 1)) out.push(m);
    return out;
  }
  function sequencia(lista, ok) {
    let atual = 0, melhor = 0;
    lista.forEach((m) => { atual = ok(m) ? atual + 1 : 0; melhor = Math.max(melhor, atual); });
    return melhor;
  }

  function contexto(S, hoje) {
    const ms = meses(S, hoje), agora = K.ym(hoje), f = S.flags || {};
    const internet = (m) => S.itens.some((i) => /internet/i.test(i.nome) && K.ativo(i, m) && (S.pagos[m] || {})[i.id] && noPrazo(S, m, i.id, diaNoMes(m, 15)));
    const aportou = (m) => { const ap = S.aportes[m] || {}, fix = S.invest.filter((i) => i.aporte > 0); return fix.length > 0 && fix.every((i) => ap[i.id]); };
    const moto = S.itens.find((i) => i.prog && (i.cat === 'moto' || /moto/i.test(i.nome)));
    const lazerOk = (m) => {
      const g = K.sum(((S.orcGastos || {})[m] || []).map((x) => x.v));
      return m < agora && g > 0 && g <= K.resumo(S, m).orc;
    };
    const recebeu = ms.some((m) => {
      const devem = new Set(K.resumo(S, m).cartaoAll.filter((i) => !meu(S, i)).map((i) => i.pessoa));
      return devem.size > 0 && [...devem].every((p) => ((S.pagosPessoa || {})[m] || {})[p]);
    });
    const quitou = S.itens.some((i) => {
      if (i.rec !== 'parcelado' || i.parcelas < 2 || !meu(S, i)) return false;
      const ultimo = K.addM(i.inicio, i.parcelas - 1);
      return ultimo <= agora && !!(S.pagos[ultimo] || {})[i.id];
    });
    const atual = [S.cfg.inicio || K.INICIO, agora].sort()[1];
    return {
      total: K.totalInvestido(S), acoes: saldoTipo(S, 'acoes'), reserva: saldoTipo(S, 'reserva'), salario: salario(S),
      aportes: sequencia(ms, aportou), faturas: sequencia(ms, (m) => fatura(S, m) === true), contas: sequencia(ms, (m) => contasEmDia(S, m)),
      internet: ms.filter(internet).length, lazer: sequencia(ms, lazerOk),
      moto: moto ? Math.min(100, (moto.prog.pago / moto.prog.total) * 100) : 0,
      uso: S.cfg.limite ? ((S.cfg.limite - S.cfg.limiteDisp) / S.cfg.limite) * 100 : 100,
      azul: K.resumo(S, atual).sobra > 0, recebeu, quitou, flags: f,
      extra: K.sum(Object.values(S.entradas || {}).flat().map((x) => x.v)), antecipou: S.itens.some((i) => i.antecipa && meu(S, i)),
    };
  }

  const L = [];
  const add = (cat, id, tier, ic, nome, desc, v, fmt) => L.push({ cat, id, tier, ic, nome, desc, v, fmt: fmt || 'n' });
  const sim = (x) => [x ? 1 : 0, 1];
  const val = (k, alvo) => (c) => [c[k], alvo];
  const sal = (n) => (c) => [c.reserva, Math.max(1, c.salario * n)];

  const R = 'Reserva de emergência';
  add(R, 'res500', 'bronze', 'shield', 'Primeiro tijolo', 'R$ 500 na reserva', val('reserva', 500), 'brl');
  add(R, 'res1s', 'prata', 'shield', 'Escudo de um salário', 'Reserva com 1 salário inteiro', sal(1), 'brl');
  add(R, 'res2s', 'prata', 'shield', 'Muralha', 'Reserva com 2 salários', sal(2), 'brl');
  add(R, 'res3s', 'ouro', 'castelo', 'Fortaleza', 'Reserva com 3 salários', sal(3), 'brl');
  add(R, 'res4s', 'suprema', 'diamond', 'Cofre blindado', 'Reserva completa: 4 salários guardados', sal(4), 'brl');
  const I = 'Patrimônio';
  add(I, 'inv500', 'bronze', 'coin', 'Meio milhar', 'R$ 500 investidos no total', val('total', 500), 'brl');
  add(I, 'inv1k', 'bronze', 'coin', 'Primeiro milhar', 'R$ 1.000 investidos', val('total', 1000), 'brl');
  add(I, 'inv2k', 'prata', 'chest', 'Tomando corpo', 'R$ 2.500 investidos', val('total', 2500), 'brl');
  add(I, 'inv5k', 'prata', 'chest', 'Cinco mil', 'R$ 5.000 investidos', val('total', 5000), 'brl');
  add(I, 'inv10k', 'ouro', 'crown', 'Cinco dígitos', 'R$ 10.000 investidos', val('total', 10000), 'brl');
  add(I, 'inv25k', 'ouro', 'rocket', 'Decolou', 'R$ 25.000 investidos', val('total', 25000), 'brl');
  add(I, 'inv50k', 'ouro', 'crown', 'Meio caminho dos cem', 'R$ 50.000 investidos', val('total', 50000), 'brl');
  const B = 'Bolsa de valores';
  add(B, 'acao1', 'bronze', 'chest', 'Sócio', 'Ter o primeiro dinheiro em ações', (c) => sim(c.acoes > 0));
  add(B, 'acao500', 'prata', 'chest', 'Acionista', 'R$ 500 em ações', val('acoes', 500), 'brl');
  add(B, 'acao1k', 'prata', 'rocket', 'Carteira de mil', 'R$ 1.000 em ações', val('acoes', 1000), 'brl');
  add(B, 'acao5k', 'ouro', 'rocket', 'Touro', 'R$ 5.000 em ações', val('acoes', 5000), 'brl');
  const A = 'Constância nos aportes';
  add(A, 'ap1', 'bronze', 'sprout', 'Plantou', 'Fazer os aportes de um mês', val('aportes', 1));
  add(A, 'ap3', 'prata', 'sprout', 'Criando raiz', '3 meses seguidos aportando', val('aportes', 3));
  add(A, 'ap6', 'prata', 'fogo', 'Hábito', '6 meses seguidos aportando', val('aportes', 6));
  add(A, 'ap12', 'ouro', 'fogo', 'Ano inteiro', '12 meses seguidos aportando', val('aportes', 12));
  const F = 'Fatura do cartão';
  add(F, 'fat1', 'bronze', 'card', 'Primeira em dia', 'Pagar uma fatura sem atraso', val('faturas', 1));
  add(F, 'fat3', 'prata', 'card', 'Trimestre limpo', '3 faturas seguidas em dia', val('faturas', 3));
  add(F, 'fat6', 'ouro', 'fogo', 'Meio ano sem atraso', '6 faturas seguidas em dia', val('faturas', 6));
  add(F, 'fat12', 'ouro', 'crown', 'Nome limpo', '12 faturas seguidas em dia', val('faturas', 12));
  add(F, 'lim50', 'prata', 'card', 'Folga no limite', 'Usar menos de 50% do limite', (c) => sim(c.uso < 50));
  add(F, 'lim30', 'ouro', 'leaf', 'Cartão sob controle', 'Usar menos de 30% do limite', (c) => sim(c.uso < 30));
  const C = 'Contas do mês';
  add(C, 'ct1', 'bronze', 'check', 'Mês fechado', 'Todas as contas de um mês pagas em dia', val('contas', 1));
  add(C, 'ct3', 'prata', 'check', 'Relógio', '3 meses seguidos com tudo em dia', val('contas', 3));
  add(C, 'ct6', 'ouro', 'crown', 'Impecável', '6 meses seguidos com tudo em dia', val('contas', 6));
  add(C, 'ct12', 'ouro', 'star', 'Ano perfeito', '12 meses seguidos com tudo em dia', val('contas', 12));
  add(C, 'net1', 'bronze', 'wifi', 'Adiantado', 'Pagar a internet até o dia 15', val('internet', 1));
  add(C, 'net6', 'prata', 'bolt', 'Sempre na frente', 'Internet adiantada em 6 meses', val('internet', 6));
  const M = 'Moto e dívidas';
  add(M, 'moto50', 'bronze', 'wheel', 'Meia moto', 'Moto 50% quitada', val('moto', 50), 'pct');
  add(M, 'moto75', 'prata', 'wheel', 'Reta final', 'Moto 75% quitada', val('moto', 75), 'pct');
  add(M, 'moto90', 'prata', 'flag', 'Quase lá', 'Moto 90% quitada', val('moto', 90), 'pct');
  add(M, 'moto100', 'ouro', 'flag', 'A moto é sua', 'Moto 100% quitada', val('moto', 100), 'pct');
  add(M, 'quit', 'prata', 'check', 'Uma a menos', 'Terminar de pagar uma compra parcelada', (c) => sim(c.quitou));
  add(M, 'antec', 'prata', 'bolt', 'Um passo à frente', 'Antecipar parcelas de uma dívida', (c) => sim(c.antecipou));
  const D = 'Controle';
  add(D, 'extra1', 'bronze', 'coin', 'Corre por fora', 'Registrar o primeiro dinheiro extra', (c) => sim(c.extra > 0));
  add(D, 'extra1k', 'prata', 'rocket', 'Segunda renda', 'R$ 1.000 em dinheiro extra', val('extra', 1000), 'brl');
  add(D, 'azul', 'bronze', 'heart', 'No azul', 'Ter sobra positiva no mês', (c) => sim(c.azul));
  add(D, 'laz1', 'bronze', 'dice', 'Curtiu sem estourar', 'Fechar um mês dentro da estimativa de lazer', val('lazer', 1));
  add(D, 'laz3', 'prata', 'dice', 'Pé no chão', '3 meses seguidos dentro do lazer', val('lazer', 3));
  add(D, 'sim1', 'bronze', 'brain', 'Pensou antes', 'Testar uma compra no simulador', (c) => sim(c.flags.simulou));
  add(D, 'nao', 'prata', 'lock', 'Segurou o impulso', 'Desistir de uma compra que não compensava', (c) => sim(c.flags.segurou));
  add(D, 'cobra', 'bronze', 'coin', 'Cobrador oficial', 'Receber de todo mundo que usou o cartão no mês', (c) => sim(c.recebeu));
  add(D, 'bkp', 'bronze', 'lock', 'Cópia de segurança', 'Fazer um backup dos dados', (c) => sim(c.flags.backup));
  add(D, 'lemb', 'bronze', 'bell', 'Despertador', 'Criar os lembretes no Calendário', (c) => sim(c.flags.lembretes));
  add(D, 'pwa', 'bronze', 'phone', 'No bolso', 'Instalar o Cofre na tela de início', (c) => sim(c.flags.instalado));
  add('Platina', 'platina', 'platina', 'trophy', 'Platina do Cofre', 'Desbloquear todos os outros troféus', (c) => [c.ganhos, L.length - 1]);

  function avaliar(S, hoje) {
    const c = contexto(S, hoje || new Date());
    c.ganhos = Object.keys(S.trof || {}).filter((id) => id !== 'platina' && L.some((t) => t.id === id)).length;
    return L.map((t) => {
      const [atual, alvo] = t.v(c);
      return Object.assign({}, t, { atual, alvo, pct: Math.max(0, Math.min(1, atual / alvo)), ok: atual >= alvo - 1e-9, em: (S.trof || {})[t.id] || null });
    });
  }

  /* grava os novos; o que foi ganho fica, exceto toque errado desfeito no mesmo dia */
  function atualizar(S, hoje) {
    hoje = hoje || new Date();
    S.trof = S.trof || {};
    const dia = iso(hoje), novos = [];
    let mudou = false;
    const passo = (filtro) => avaliar(S, hoje).filter(filtro).forEach((t) => {
      if (t.ok && !t.em) { S.trof[t.id] = dia; novos.push(t); mudou = true; }
      else if (!t.ok && t.em === dia) { delete S.trof[t.id]; mudou = true; }
    });
    passo((t) => t.id !== 'platina');
    passo((t) => t.id === 'platina');
    return { novos, mudou };
  }

  const xp = (S) => K.sum(L.filter((t) => (S.trof || {})[t.id]).map((t) => TIER[t.tier].xp));
  const NIVEIS = [[0, 'Iniciante'], [60, 'Poupador'], [160, 'Organizado'], [320, 'Disciplinado'], [550, 'Estrategista'],
    [850, 'Investidor'], [1200, 'Guardião do cofre'], [1600, 'Mestre'], [2100, 'Lenda']];
  function nivel(pontos) {
    let i = 0;
    while (i + 1 < NIVEIS.length && pontos >= NIVEIS[i + 1][0]) i++;
    const ini = NIVEIS[i][0], prox = NIVEIS[i + 1] || null;
    return { n: i + 1, nome: NIVEIS[i][1], prox: prox && prox[0], proxNome: prox && prox[1], pct: prox ? (pontos - ini) / (prox[0] - ini) : 1 };
  }

  /* recompensas: temas (um por vez) e poderes (ligam sozinhos) */
  const TEMAS = [
    { id: '', nome: 'Brasa', ic: 'fogo', cor: '#c04a14', de: null },
    { id: 'mata', nome: 'Mata', ic: 'leaf', cor: '#1f7a4d', de: 'res1s' },
    { id: 'oceano', nome: 'Oceano', ic: 'onda', cor: '#17657d', de: 'inv2k' },
    { id: 'ouro', nome: 'Ouro', ic: 'crown', cor: '#8a6000', de: 'inv10k' },
    { id: 'diamante', nome: 'Diamante', ic: 'diamond', cor: '#1d4f8f', de: 'res4s' },
  ];
  const PODERES = [
    { id: 'confete', nome: 'Chuva de confete', ic: 'star', de: 'ct1', efeito: 'Confete ao deixar o mês todo pago' },
    { id: 'chama', nome: 'Chama da sequência', ic: 'fogo', de: 'fat3', efeito: 'Mostra no topo quantas faturas seguidas em dia' },
    { id: 'coroa', nome: 'Coroa', ic: 'crown', de: 'ct6', efeito: 'Coroa ao lado do seu nome' },
    { id: 'brilho', nome: 'Brilho supremo', ic: 'diamond', de: 'res4s', efeito: 'Seu cartão de sobra passa a brilhar' },
  ];

  const API = { TIER, LISTA: L, NIVEIS, TEMAS, PODERES, avaliar, atualizar, contexto, xp, nivel, contasDoMes, vencimento, venceFatura, salario, iso, diaNoMes };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.Trofeus = API;
})(typeof window !== 'undefined' ? window : globalThis);
