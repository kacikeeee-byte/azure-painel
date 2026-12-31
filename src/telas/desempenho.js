/* Aba Desempenho: medições, dinamômetro e pista. */
import { $, fx, milhar, quando, maiuscula, volta as tempo, sinal, limita } from '../nucleo/util.js';
import { ouve } from '../nucleo/eventos.js';
import { ler, guardar, aj } from '../nucleo/armazem.js';
import { le, ligado, con } from '../nucleo/estado.js';
import { TIPOS, med, arma, cancela, melhorDe, dino, armaDino, paraDino } from '../carro/medidas.js';
import { ehAutomatico } from '../carro/motor.js';
import {
  vt,
  marcaLinha,
  zeraVoltas,
  apagaMelhor,
  tempoVolta,
  delta,
  g,
  ligaG,
  paraG,
  retomaG,
  temCurva,
  zeraG,
  fantasma,
} from '../carro/pista.js';
import { gps, quer, larga, gpsVivo, temGps } from '../carro/gps.js';
import { tela, abre, atual } from './rotas.js';
import { acao, botao, pedeCarro, linha, lista, secao, vazio, diz, confirma } from './ui.js';
import { traca, sobDedo, maisPerto } from './grafico.js';
import { nums } from './carro.js';

const s2 = t => fx(t, 1) + ' s',
  margemDe = x => `± ${fx(Math.max(0.1, x.m), 1)}`;
const pronto = () => ligado() && con.fonte !== 'replay';
const AVISO =
  '<p class="ds" style="margin-top:28px">Meça em lugar fechado ou pista. Na rua, respeite o limite e deixe a voz avisar em vez de olhar a tela.</p>';

tela('desempenho', {
  titulo: 'Desempenho',
  html: () => {
    const d = ler('dino', [])[0],
      m = vt.melhor;
    return `${secao(
      'Medições',
      lista(
        ['0100', '60120', '100200', '1000', '402'].map(k => {
          const t = TIPOS[k],
            b = melhorDe(k);
          return linha({
            t: t.n,
            d: b ? 'Melhor, ' + quando(b.d).split(',')[0] : t.como,
            v: b ? s2(b.t) + (b.m ? ` <span class="mut">${margemDe(b)}</span>` : '') : '',
            ir: 'desempenho/medir/' + k,
          });
        }),
      ),
    )}${secao('Potência', lista([linha({ t: 'Dinamômetro', d: d ? `Última puxada, ${quando(d.d).split(',')[0]}` : 'Estima potência e torque numa puxada em 3ª marcha', v: d ? fx(d.pc) + ' cv' : '', ir: 'desempenho/dino' })]))}${secao('Pista', lista([linha({ t: 'Voltas', d: m ? 'Melhor volta' : 'Cronômetro automático pelo GPS', v: m ? tempo(m.t) : '', ir: 'desempenho/voltas' }), linha({ t: 'Força G', d: 'Aceleração, freada e curvas pelos sensores do celular', ir: 'desempenho/forcag' })]))}${AVISO}`;
  },
});

/* ---------- 0 a 100, retomada, frenagem, 402 m ---------- */
const fraseMed = (k, m) => {
  const v = le('v');
  if (!m) return '';
  if (m.fase === 'fim') return m.res.rec ? 'Seu melhor tempo até agora.' : 'Medição guardada.';
  if (m.fase === 'medindo') return 'Medindo.';
  if (k === '0100' || k === '402') return m.pronto ? 'Pronto. Pode acelerar.' : 'Pare o carro por completo.';
  const T = TIPOS[k];
  if (T.de) return m.pronto && (v || 0) < T.de ? `Pronto. Acelere até ${T.ate}.` : `Reduza para menos de ${T.de} km/h.`;
  return (v || 0) >= 100 ? 'Pronto. Pode frear.' : 'Passe de 100 km/h.';
};
/* qual medição da lista está aberta no gráfico (0 = a última) */
let vista = 0,
  vistaDe = null;
/* com a margem conhecida, a segunda casa seria enfeite */
const tempoDe = x => (x.m ? `${fx(x.t, 1)} ${margemDe(x)}` : fx(x.t, 2));
tela('desempenho/medir', {
  titulo: k => (TIPOS[k] ? TIPOS[k].n : 'Medição'),
  html: k => {
    const T = TIPOS[k];
    if (!T) return vazio('Medição não encontrada', 'Volte e escolha outra.');
    if (vistaDe !== k) [vista, vistaDe] = [0, k];
    const L = ler('recordes', {})[k] || [],
      b = melhorDe(k),
      on = med && med.tipo === k,
      fim = on && med.fase === 'fim',
      a = fim && vista === 0 ? med.res : L[vista],
      livre = !on || fim,
      h = livre && a,
      frase = !h
        ? on
          ? fraseMed(k, med)
          : T.como
        : fim && vista === 0
          ? fraseMed(k, med)
          : `${maiuscula(quando(h.d))}.${b && h.d !== b.d ? ` ${fx(h.t - b.t, 1)} s acima da melhor.` : ' É a melhor até agora.'}`;
    return `<div class="heroi"><div class="gd" id="mdV">${h ? fx(h.t, 1) : '—'}<small>${!livre ? 'km/h' : h && h.m ? margemDe(h) + ' s' : 'segundos'}</small></div><p id="mdT">${frase}</p></div><div class="bts">${!pronto() ? pedeCarro() : on && !fim ? botao('Cancelar', 'cancelaMed') : botao(on ? 'Medir de novo' : 'Preparar', 'armaMed', { tipo: 'pri', dado: k })}</div>
      ${livre && a && a.c && a.c.length > 3 ? `<p class="mut" id="mdC" style="margin-top:22px;min-height:1.4em"></p><canvas class="gf" id="mdG"></canvas>${b && b.c && b.d !== a.d ? `<div class="lg-t"><span style="--c:var(--s1)">${quando(a.d)}</span><span style="--c:var(--s2)">Melhor, ${tempoDe(b)} s</span></div>` : ''}` : ''}
      ${b ? secao('Melhor', nums([['Tempo', tempoDe(b), 's'], b.vf && ['Velocidade no fim', fx(b.vf), 'km/h'], b.dist && ['Distância', fx(b.dist), 'm'], ['Quando', quando(b.d).split(',')[0]]])) : ''}${L.length ? secao('Últimas', lista(L.slice(0, 12).map((x, i) => linha({ t: quando(x.d), d: [x.vf ? fx(x.vf) + ' km/h no fim' : '', x.dist ? fx(x.dist) + ' m' : '', x === a || (fim && i === 0 && vista === 0) ? 'no gráfico' : ''].filter(Boolean).join(', '), v: tempoDe(x) + ' s', ...(x.c ? { ac: 'verTempo', dado: String(i) } : {}) }))) + `<div class="bts">${botao('Apagar tempos', 'apagaTempos', { tipo: 'txt', dado: k })}</div>`, L.some(x => x.c) && L.length > 1 ? 'Toque numa medição para comparar com a melhor.' : '') : ''}
      <p class="ds" style="margin-top:24px">A margem sai desta conta: o carro informa a velocidade em números inteiros e ${con.hz ? 'agora vêm ' + fx(con.hz, 0) + ' leituras por segundo' : 'poucas vezes por segundo'}. O velocímetro também pode marcar um pouco a mais: confira em Diagnóstico, Velocímetro e GPS.</p>`;
  },
  depois: (t, k) => {
    const havia = pronto();
    const f = () => {
      const e = $('#mdV');
      if (!e || !med || med.tipo !== k || med.fase === 'fim') return;
      e.firstChild.textContent = fx(le('v'));
      $('#mdT').textContent = fraseMed(k, med);
    };
    f();
    grafMed(k);
    const L = [
      ouve('quarto', f),
      ouve('medida', () => {
        vista = 0;
        if (atual && atual.k === 'desempenho/medir') abre();
      }),
      ouve('conexao', () => {
        if (!pronto() && med) cancela();
        else if (pronto() !== havia) abre();
      }),
    ];
    return () => L.forEach(x => x());
  },
});
/** Velocidade desta medição e da melhor, no mesmo tempo. O dedo mostra as duas no mesmo instante. */
function grafMed(k) {
  const cv = $('#mdG');
  if (!cv) return;
  const L = ler('recordes', {})[k] || [],
    a = med && med.tipo === k && med.fase === 'fim' && vista === 0 ? med.res : L[vista],
    b = melhorDe(k),
    par = b && b.c && b.d !== a.d ? b : null,
    S = [a, par].filter(Boolean),
    fimX = Math.max(...S.map(x => x.c[x.c.length - 1][0])),
    topo = Math.max(...S.flatMap(x => x.c.map(p => p[1])));
  let cur = null,
    conv = null;
  const f = () => {
    if (!$('#mdG')) return;
    conv = traca(cv, {
      series: S.map(x => ({ p: x.c, fim: 1 })),
      x: [0, fimX],
      y: [0, topo * 1.06],
      rx: v => fx(v, 0) + ' s',
      cur,
    });
    const v = x => fx(maisPerto(x.c, cur)[1]);
    $('#mdC').textContent =
      cur == null
        ? 'Velocidade, em km/h'
        : `Aos ${fx(cur, 1)} s: ${v(a)} km/h${par ? `, contra ${v(par)} na melhor` : ''}`;
  };
  sobDedo(cv, px => {
    cur = px == null || !conv ? null : conv(px);
    f();
  });
  f();
}
acao({
  verTempo(e, i) {
    vista = +i;
    abre();
  },
  armaMed(e, k) {
    vista = 0;
    arma(k);
  },
  cancelaMed() {
    cancela();
  },
  async apagaTempos(e, k) {
    if (await confirma('Apagar os tempos?', `Todos os tempos de ${TIPOS[k].n} serão apagados.`, 'Apagar')) {
      const r = ler('recordes', {});
      delete r[k];
      guardar('recordes', r);
      abre();
    }
  },
});

/* Saiu da tela com a medição armada: volta a ler tudo. Ela lê quase só a velocidade, e os outros relógios ficariam vazios. */
ouve('tela', a => {
  const m = med && med.fase !== 'fim' && a.k !== 'desempenho/medir',
    d = dino.fase !== 'off' && a.k !== 'desempenho/dino';
  if (m) cancela();
  if (d) paraDino();
  if (m || d) diz(m ? 'Medição cancelada.' : 'Dinamômetro cancelado.');
});

/* ---------- dinamômetro ---------- */
tela('desempenho/dino', {
  titulo: 'Dinamômetro',
  html: () => {
    const L = ler('dino', []),
      R = dino.res || L[0],
      an = L.find(x => !R || x.d !== R.d),
      on = dino.fase !== 'off';
    return `${
      on
        ? `<div class="heroi"><div class="gd"><span id="diR">${fx(le('r'))}</span><small>rpm</small></div><p id="diT"></p></div>`
        : R
          ? `${nums([
              ['Potência', fx(R.pc), `cv a ${milhar(R.pr)} rpm`],
              ['Torque', fx(R.tn), `Nm a ${milhar(R.tr)} rpm`],
            ])}`
          : `<p class="ds">Numa reta plana e fechada, em 3ª marcha${ehAutomatico() ? ' no modo manual do câmbio,' : ''} abaixo de 2.000 rpm, pise fundo até perto de 6.000 rpm. O app calcula a potência pela aceleração.</p>${ehAutomatico() ? '<p class="ds">Pare antes do clique no fim do pedal, para o câmbio não reduzir. Abaixo de 2.500 rpm o conversor multiplica o torque e a curva sai alta demais.</p>' : ''}`
    }
      ${dino.erro ? `<p class="msg av">${dino.erro}</p>` : ''}<div class="bts">${!pronto() ? pedeCarro() : on ? botao('Cancelar', 'paraDino') : botao(R ? 'Nova puxada' : 'Preparar', 'armaDino', { tipo: 'pri' })}</div>
      ${R && !on ? `<p class="mut" id="diC" style="margin-top:20px;min-height:1.4em">Potência, em cv</p><canvas class="gf" id="diP"></canvas><p class="mut">Torque, em Nm</p><canvas class="gf" id="diN" style="height:150px"></canvas>${an ? `<div class="lg-t"><span style="--c:var(--s1)">${quando(R.d)}</span><span style="--c:var(--s2)">${quando(an.d)}</span></div>` : ''}` : ''}
      <p class="ds" style="margin-top:24px">Estimativa com ${milhar(aj.massa)} kg, que você ajusta em Ajustes, Carro. Serve para comparar antes e depois, não vale como número de bancada.</p>`;
  },
  depois: () => {
    let cur = null,
      conv = null;
    const L = ler('dino', []),
      R = dino.res || L[0],
      an = L.find(x => !R || x.d !== R.d);
    const f = () => {
      if (!$('#diP')) return;
      const x0 = Math.min(...R.c.map(p => p.r)),
        x1 = Math.max(...R.c.map(p => p.r));
      for (const [id, k] of [
        ['#diP', 'cv'],
        ['#diN', 'nm'],
      ]) {
        const S = [R, an].filter(Boolean).map(d => ({ p: d.c.map(p => [p.r, p[k]]), fim: 0 })),
          mx = Math.max(...S.flatMap(s => s.p.map(p => p[1])));
        conv = traca($(id), { series: S, x: [x0, x1], y: [0, mx * 1.08], rx: v => milhar(v), nx: 4, cur });
      }
      if (cur != null) {
        const p = maisPerto(
          R.c.map(q => [q.r, q.cv, q.nm]),
          cur,
        );
        $('#diC').textContent = `${milhar(p[0])} rpm: ${fx(p[1])} cv e ${fx(p[2])} Nm`;
      } else $('#diC').textContent = 'Potência, em cv';
    };
    if ($('#diP')) {
      for (const id of ['#diP', '#diN'])
        sobDedo($(id), px => {
          cur = px == null || !conv ? null : conv(px);
          f();
        });
      f();
    }
    const q = () => {
      const e = $('#diR');
      if (e) {
        e.textContent = fx(le('r'));
        $('#diT').textContent =
          dino.fase === 'gravando'
            ? 'Medindo. Segure o pé no fundo.'
            : `Em 3ª marcha${ehAutomatico() ? ', no modo manual' : ''}, abaixo de 2.000 rpm, pise fundo.`;
      }
    };
    q();
    const havia = pronto(),
      L2 = [
        ouve('quarto', q),
        ouve('dino', () => {
          if (atual && atual.k === 'desempenho/dino') abre();
        }),
        ouve('conexao', () => {
          if (!pronto() && dino.fase !== 'off') paraDino();
          else if (pronto() !== havia) abre();
        }),
      ];
    return () => L2.forEach(x => x());
  },
});
acao({ armaDino, paraDino });

/* ---------- voltas ---------- */
tela('desempenho/voltas', {
  titulo: 'Voltas',
  html: () => `<div class="heroi"><div class="gd" id="vtT">—</div><p id="vtD"></p></div><div class="bts">${botao(vt.linha ? 'Mudar a linha para cá' : 'Marcar a linha aqui', 'marcaLinha', { tipo: vt.linha ? 'sec' : 'pri' })}</div>${nums(
    [
      ['Melhor', vt.melhor ? tempo(vt.melhor.t) : '—'],
      ['Última', vt.voltas.length ? tempo(vt.voltas[0]) : '—'],
      ['Velocidade', '<span id="vtV">—</span>', 'km/h'],
    ],
  )}<canvas class="gf" id="vtM" style="height:220px"></canvas>
    ${vt.voltas.length ? secao('Nesta sessão', lista(vt.voltas.map((t, i) => linha({ t: `Volta ${vt.voltas.length - i}`, v: tempo(t), st: vt.melhor && t === vt.melhor.t ? 'ok' : null }))) + `<div class="bts">${botao('Zerar sessão', 'zeraVoltas', { tipo: 'txt' })}</div>`) : ''}${vt.melhor ? `<div class="bts">${botao('Apagar melhor volta', 'apagaMelhor', { tipo: 'txt' })}</div>` : ''}<p class="ds">Pare sobre a linha de largada ou passe por ela e toque em marcar. O cronômetro dispara sozinho a cada passagem no mesmo sentido.</p><p class="ds">Precisão: uns 0,3 s para mais ou para menos em cada volta. O GPS do celular manda uma posição por segundo, e o app calcula o instante da passagem entre duas delas.</p>`,
  depois: () => {
    vt.on = true;
    quer('voltas');
    const caminho = [];
    let pd = 0;
    const f = () => {
      const e = $('#vtT');
      if (!e) return;
      const t = tempoVolta(),
        d = delta();
      e.textContent = t == null ? tempo(vt.voltas[0] ?? null) : tempo(t);
      $('#vtV').textContent = fx(le('v') ?? gps.v);
      $('#vtD').textContent =
        gps.erro ||
        (!temGps()
          ? 'Este navegador não tem GPS.'
          : !gpsVivo()
            ? 'Procurando o GPS.'
            : !vt.linha
              ? 'Marque a linha de largada.'
              : t == null
                ? 'Passe pela linha para começar.'
                : d != null
                  ? `${sinal(d, 2)} s em relação à melhor volta`
                  : 'Volta em andamento.');
      $('#vtD').className = d == null ? '' : d <= 0 ? 'ok-t' : 'av-t';
      if (t != null && atual && atual.k === 'desempenho/voltas') pd = requestAnimationFrame(f);
      else pd = 0;
    };
    const m = () => {
      const c = $('#vtM');
      if (!c) return;
      if (gps.pos) {
        caminho.push(gps.pos.slice());
        if (caminho.length > 3000) caminho.splice(0, 500);
      }
      desenhaPista(c, caminho);
      if (!pd) f();
    };
    f();
    m();
    const L = [
      ouve('gps', m),
      ouve('segundo', () => {
        if (!pd) f();
      }),
      ouve('volta', () => {
        if (atual && atual.k === 'desempenho/voltas') abre();
      }),
    ];
    return () => {
      L.forEach(x => x());
      cancelAnimationFrame(pd);
      vt.on = false;
      larga('voltas');
    };
  },
});
function desenhaPista(cv, P) {
  const d = Math.min(3, window.devicePixelRatio || 1),
    w = cv.clientWidth,
    h = cv.clientHeight,
    claro = document.documentElement.classList.contains('claro'),
    ref = vt.melhor && vt.melhor.ref ? vt.melhor.ref.filter(r => r[2] != null).map(r => [r[2], r[3]]) : [],
    T = ref.concat(P);
  cv.hidden = T.length < 4;
  if (T.length < 4 || !w) return;
  cv.width = w * d;
  cv.height = h * d;
  const c = cv.getContext('2d');
  c.scale(d, d);
  const la = T.map(p => p[0]),
    lo = T.map(p => p[1]),
    a0 = Math.min(...la),
    a1 = Math.max(...la),
    o0 = Math.min(...lo),
    o1 = Math.max(...lo),
    k = Math.cos((((a0 + a1) / 2) * Math.PI) / 180),
    e = Math.min((w - 40) / Math.max((o1 - o0) * k, 1e-4), (h - 40) / Math.max(a1 - a0, 1e-4)),
    X = p => w / 2 + (p[1] - (o0 + o1) / 2) * k * e,
    Y = p => h / 2 - (p[0] - (a0 + a1) / 2) * e;
  const l = (L, cor, lg) => {
      if (L.length < 2) return;
      c.beginPath();
      L.forEach((p, i) => (i ? c.lineTo(X(p), Y(p)) : c.moveTo(X(p), Y(p))));
      c.strokeStyle = cor;
      c.lineWidth = lg;
      c.lineJoin = c.lineCap = 'round';
      c.stroke();
    },
    bola = (p, cor, r) => {
      c.beginPath();
      c.arc(X(p), Y(p), r, 0, 7);
      c.fillStyle = cor;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = claro ? '#F1F4F6' : '#000';
      c.stroke();
    };
  l(ref, claro ? '#C3CBD2' : '#3A424B', 9);
  l(P.slice(-400), claro ? '#257DE0' : '#338CED', 3);
  if (vt.linha) {
    const p = vt.linha.p,
      r = ((vt.linha.h + 90) * Math.PI) / 180,
      x = X(p),
      y = Y(p);
    c.strokeStyle = claro ? '#0B0D10' : '#F2F5F7';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x - Math.sin(r) * 11, y + Math.cos(r) * 11);
    c.lineTo(x + Math.sin(r) * 11, y - Math.cos(r) * 11);
    c.stroke();
  }
  const fa = fantasma();
  if (fa) bola([fa.lat, fa.lon], claro ? '#7A848E' : '#9BA4AE', 5);
  if (gps.pos) bola(gps.pos, claro ? '#D9571A' : '#E76624', 7);
}
acao({
  marcaLinha() {
    const e = marcaLinha();
    if (e) diz(e);
    else {
      diz('Linha marcada.');
      abre();
    }
  },
  zeraVoltas() {
    zeraVoltas();
    abre();
  },
  async apagaMelhor() {
    if (await confirma('Apagar a melhor volta?', 'O fantasma e a comparação somem até a próxima volta.', 'Apagar')) {
      apagaMelhor();
      abre();
    }
  },
});

/* ---------- força G ---------- */
tela('desempenho/forcag', {
  titulo: 'Força G',
  html: () =>
    `<canvas class="gf" id="fgC" style="height:min(74vw,46vh,360px)"></canvas><div id="fgN"></div><div class="bts">${g.e || g.cal ? botao('Calibrar de novo', 'ligaG') + botao('Zerar picos', 'zeraG', { tipo: 'txt' }) : botao('Ligar sensores', 'ligaG', { tipo: 'pri' })}</div><p class="ds" style="margin-top:16px">${temCurva() ? '' : 'Sem os sensores, frente e trás saem da velocidade do carro e as curvas não aparecem. '}Prenda o celular no suporte e calibre com o carro parado no plano. ${g.e ? 'Se acelerar aparecer como freada, inverta.' : ''}</p>${g.e ? `<div class="bts">${botao('Inverter frente e trás', 'invG', { dado: '1', tipo: 'txt' })}${botao('Inverter lados', 'invG', { dado: '2', tipo: 'txt' })}</div>` : ''}`,
  depois: () => {
    vt.on = true;
    retomaG();
    const f = () => {
      const c = $('#fgC');
      if (!c) return;
      desenhaG(c);
      const p = g.pk,
        h = nums([
          ['Acelerando', fx(p.a, 2), 'g'],
          ['Freando', fx(p.f, 2), 'g'],
          ['Curva à esquerda', temCurva() ? fx(p.e, 2) : '—', 'g'],
          ['Curva à direita', temCurva() ? fx(p.d, 2) : '—', 'g'],
        ]),
        n = $('#fgN');
      if (n.dataset.h !== h) {
        n.dataset.h = h;
        n.innerHTML = h;
      }
    };
    f();
    const t = setInterval(f, 80),
      b = ouve('forcag', abre);
    return () => {
      clearInterval(t);
      b();
      vt.on = false;
      paraG();
    };
  },
});
function desenhaG(cv) {
  const d = Math.min(3, window.devicePixelRatio || 1),
    w = cv.clientWidth,
    h = cv.clientHeight;
  if (!w) return;
  if (cv.width !== Math.round(w * d)) {
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
  }
  const c = cv.getContext('2d'),
    claro = document.documentElement.classList.contains('claro');
  c.setTransform(d, 0, 0, d, 0, 0);
  c.clearRect(0, 0, w, h);
  const x = w / 2,
    y = h / 2,
    R = Math.min(w, h) / 2 - 14,
    e = R / 1.2;
  c.lineWidth = 1;
  c.font = '12px B612, system-ui, sans-serif';
  c.textAlign = 'left';
  for (const q of [0.4, 0.8, 1.2]) {
    c.beginPath();
    c.arc(x, y, q * e, 0, 7);
    c.strokeStyle = claro ? '#C3CBD2' : '#2F363E';
    c.stroke();
    c.fillStyle = claro ? '#535D67' : '#9BA4AE';
    c.fillText(fx(q, 1), x + 4, y - q * e + 13);
  }
  c.beginPath();
  c.moveTo(x - R, y);
  c.lineTo(x + R, y);
  c.moveTo(x, y - R);
  c.lineTo(x, y + R);
  c.stroke();
  const px = v => x + limita(v, -1.25, 1.25) * e,
    py = v => y + limita(v, -1.25, 1.25) * e;
  g.tr.forEach(([a, b], i) => {
    c.beginPath();
    c.arc(px(a), py(-b), 2.5, 0, 7);
    c.globalAlpha = (i / g.tr.length) * 0.6;
    c.fillStyle = claro ? '#257DE0' : '#338CED';
    c.fill();
  });
  c.globalAlpha = 1;
  c.beginPath();
  c.arc(px(g.lat), py(-g.lon), 9, 0, 7);
  c.fillStyle = claro ? '#D9571A' : '#E76624';
  c.fill();
}
acao({
  async ligaG() {
    const e = await ligaG();
    if (e) diz(e, 5000);
    else {
      diz('Calibrando. Deixe o carro parado.');
      abre();
    }
  },
  zeraG() {
    zeraG();
  },
  invG(e, d) {
    g.inv ^= +d;
    diz('Invertido.');
  },
});
