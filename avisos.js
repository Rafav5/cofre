/* avisos.js — próximos vencimentos e lembretes para o Calendário (lógica pura) */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const K = node ? require('./core.js') : root.Core;
  const T = node ? require('./trofeus.js') : root.Trofeus;
  const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

  /* contas ainda não pagas: atrasadas primeiro, depois as próximas */
  function agenda(S, hoje) {
    hoje = hoje || new Date();
    const h = T.iso(hoje), inicio = S.cfg.inicio || K.INICIO;
    const base = [inicio, K.ym(hoje)].sort()[1];
    const lista = [];
    const meses = [K.addM(base, -1), base, K.addM(base, 1)].filter((m) => m >= inicio);
    meses.forEach((m) => {
      const pg = S.pagos[m] || {};
      T.contasDoMes(S, m).forEach((i) => {
        if (!pg[i.id]) lista.push({ id: i.id, m, nome: i.nome, valor: K.valorMes(i), data: T.vencimento(S, i, m), comDia: !!i.dia });
      });
      const cart = K.resumo(S, m).cartaoAll;
      const tot = K.sum(cart.map(K.valorMes));
      const minhas = cart.filter((i) => (i.pessoa || S.cfg.eu) === S.cfg.eu);
      if (tot > 0 && !pg.__fatura && !(minhas.length && minhas.every((i) => pg[i.id]))) lista.push({ id: '__fatura', m, nome: 'Fatura do cartão', valor: tot, data: T.venceFatura(S, m), comDia: true });
    });
    return lista.map((x) => Object.assign(x, { dias: dias(h, x.data) })).sort((a, b) => a.data.localeCompare(b.data));
  }

  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const brl = (v) => 'R$ ' + (Number(v) || 0).toFixed(2).replace('.', ',');
  /* linhas do arquivo .ics limitadas a 75 bytes, como pede o padrão */
  const dobra = (l) => {
    let out = '', n = 0;
    for (const ch of l) {
      const b = encodeURIComponent(ch).replace(/%../g, '_').length;
      if (n + b > 74) { out += '\r\n '; n = 1; }
      out += ch; n += b;
    }
    return out;
  };

  function ics(S, hoje, hora) {
    hoje = hoje || new Date();
    const inicio = S.cfg.inicio || K.INICIO;
    const desde = [inicio + '-01', T.iso(hoje)].sort()[1];
    const HH = K.pad(hora == null ? 9 : hora);
    const stamp = T.iso(hoje).replace(/-/g, '') + 'T000000Z';
    const ev = [];
    const primeiraData = (dia) => {
      let m = desde.slice(0, 7);
      if (T.diaNoMes(m, dia) < desde) m = K.addM(m, 1);
      return T.diaNoMes(m, dia);
    };
    const mensal = (dia) => 'FREQ=MONTHLY;BYMONTHDAY=' + (dia >= 29 ? -1 : dia);
    function add(uid, data, regra, titulo, desc, antes) {
      const d = data.replace(/-/g, '');
      ev.push('BEGIN:VEVENT', 'UID:' + uid + '@cofre', 'DTSTAMP:' + stamp, 'DTSTART:' + d + 'T' + HH + '0000', 'DURATION:PT15M', 'RRULE:' + regra,
        'SUMMARY:' + esc(titulo), 'DESCRIPTION:' + esc(desc || titulo), ...[].concat(antes || 'PT0M').flatMap((t) => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(titulo), 'TRIGGER:' + t, 'END:VALARM']), 'END:VEVENT');
    }
    const pagar = S.cfg.diaPagar || 10;
    const m0 = primeiraData(pagar).slice(0, 7);
    const fixas = T.contasDoMes(S, m0).filter((i) => i.rec !== 'anual');
    const juntas = fixas.filter((i) => (i.dia || S.cfg.limiteDia || 15) >= pagar);
    if (juntas.length) {
      add('pagar', primeiraData(pagar), mensal(pagar), 'Pagar as contas do mês',
        juntas.map((i) => i.nome + ': ' + brl(K.valorMes(i)) + (i.dia ? ' (vence dia ' + i.dia + ')' : '')).join('\n') + '\nTotal: ' + brl(K.sum(juntas.map(K.valorMes))));
    }
    fixas.forEach((i) => {
      if (!i.dia || i.dia === pagar) return;
      add('conta-' + i.id, primeiraData(i.dia), mensal(i.dia), i.nome + ' vence hoje', i.nome + ': ' + brl(K.valorMes(i)) + '. Confira se já foi paga.');
    });
    const v = S.cfg.vence;
    const fe = S.cfg.fecha;
    if (fe !== v) add('fatura-fechou', primeiraData(fe), mensal(fe), 'Fatura do cartão fechou', 'Já dá para pagar. O prazo vai até o dia ' + v + '.');
    add('fatura', primeiraData(v), mensal(v), 'Pagar a fatura até o dia ' + v, 'Confira o valor no Cofre e no app do banco.', ['-P2D', 'PT0M']);
    S.itens.filter((i) => i.rec === 'anual' && (i.meses || []).length && (i.forma !== 'cartao' || (i.pessoa || S.cfg.eu) === S.cfg.eu)).forEach((i) => {
      i.meses.forEach((mes) => {
        const dia = i.dia || 1;
        let ano = +desde.slice(0, 4);
        if (T.diaNoMes(ano + '-' + K.pad(mes), dia) < desde) ano++;
        add('ano-' + i.id + '-' + mes, T.diaNoMes(ano + '-' + K.pad(mes), dia), 'FREQ=YEARLY', i.dia ? i.nome : i.nome + ' é este mês',
          'Separe ' + brl(i.valor) + '.', i.dia ? ['-P2D', 'PT0M'] : 'PT0M');
      });
    });
    const quinto = (m) => {
      let n = 0;
      for (let d = 1; d <= 31; d++) {
        const w = new Date(+m.slice(0, 4), +m.slice(5) - 1, d).getDay();
        if (w && w < 6 && ++n === S.cfg.diaUtilPgto) return T.diaNoMes(m, d);
      }
      return T.diaNoMes(m, 7);
    };
    let ms = desde.slice(0, 7);
    if (quinto(ms) < desde) ms = K.addM(ms, 1);
    const aporte = K.sum(S.invest.map((i) => i.aporte));
    if (aporte > 0) add('salario', quinto(ms), 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=' + S.cfg.diaUtilPgto, 'Salário caiu? Guarde ' + brl(aporte), 'Faça o aporte antes de gastar e marque no Cofre.');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cofre//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'].concat(ev, 'END:VCALENDAR').map(dobra).join('\r\n') + '\r\n';
  }

  const API = { agenda, ics };
  if (node) module.exports = API;
  root.Avisos = API;
})(typeof window !== 'undefined' ? window : globalThis);
