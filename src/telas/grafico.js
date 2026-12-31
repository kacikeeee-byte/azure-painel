/* Gráficos de linha em canvas. Um eixo só, traço de 2 px, grade fina.
   O valor sob o dedo aparece num texto fixo em cima do gráfico: um balão ficaria coberto pela mão. */
import { limita, fx } from '../nucleo/util.js';

const claro = el =>
  el && el.closest('#cheia, .painel') ? false : document.documentElement.classList.contains('claro');
/* cores conferidas para daltonismo e contraste nos dois fundos */
const paleta = el =>
  claro(el)
    ? {
        s: ['#257DE0', '#D9571A'],
        fundo: '#F1F4F6',
        grade: '#D3DAE0',
        tx: '#535D67',
        forte: '#0B0D10',
        faixa: 'rgba(11,13,16,.06)',
        aviso: '#A86200',
      }
    : {
        s: ['#338CED', '#E76624'],
        fundo: '#000000',
        grade: '#272C33',
        tx: '#9BA4AE',
        forte: '#F2F5F7',
        faixa: 'rgba(255,255,255,.08)',
        aviso: '#FFB020',
      };

/** Valores redondos para o eixo. */
function degraus(a, b, n = 4) {
  const bruto = (b - a) / n || 1,
    p = 10 ** Math.floor(Math.log10(bruto)),
    f = bruto / p;
  const passo = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p,
    L = [];
  for (let x = Math.ceil(a / passo - 1e-9) * passo; x <= b + passo * 1e-6; x += passo) L.push(+x.toFixed(6));
  return L;
}
/** Limites do eixo com uma folga, sem deixar uma variação minúscula parecer enorme. */
export function limites(P, { minimo = 1, faixa = null } = {}) {
  let a = Infinity,
    b = -Infinity;
  for (const [, y] of P) {
    if (y < a) a = y;
    if (y > b) b = y;
  }
  if (faixa) {
    a = Math.min(a, faixa.lo);
    b = Math.max(b, faixa.hi);
  }
  if (!isFinite(a)) return [0, 1];
  if (b - a < minimo) {
    const m = (a + b) / 2;
    a = m - minimo / 2;
    b = m + minimo / 2;
  }
  const f = (b - a) * 0.08;
  return [a - f, b + f];
}
/* com mais pontos que pixels, guarda o menor e o maior de cada coluna: nenhum pico some */
function enxuga(P, larg, x0, x1) {
  if (P.length < larg * 2) return P;
  const C = new Map();
  for (const p of P) {
    const c = Math.floor(((p[0] - x0) / (x1 - x0)) * larg),
      q = C.get(c);
    if (!q) C.set(c, [p, p]);
    else {
      if (p[1] < q[0][1]) q[0] = p;
      if (p[1] > q[1][1]) q[1] = p;
    }
  }
  return [...C.values()].flatMap(([a, b]) => (a === b ? [a] : a[0] < b[0] ? [a, b] : [b, a]));
}
export const maisPerto = (P, x) => {
  if (!P.length) return null;
  let a = 0,
    b = P.length - 1;
  while (a < b) {
    const m = (a + b) >> 1;
    if (P[m][0] < x) a = m + 1;
    else b = m;
  }
  return a > 0 && x - P[a - 1][0] < P[a][0] - x ? P[a - 1] : P[a];
};

/** Desenha. series: [{ p: [[x, y], …], cor?, ponto? }]. Devolve a conversão de pixel para x. */
export function traca(
  cv,
  {
    series,
    x,
    y,
    faixa,
    limite,
    rx = v => fx(v),
    ry = v => fx(v),
    nx = 4,
    ny = 3,
    xs = null,
    cur = null,
    marca = null,
    eixos = true,
  },
) {
  const C = paleta(cv),
    d = Math.min(3, window.devicePixelRatio || 1),
    w = cv.clientWidth,
    h = cv.clientHeight;
  if (!w || !h) return () => 0;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
  }
  const c = cv.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  c.clearRect(0, 0, w, h);
  c.font = '12px B612, system-ui, sans-serif';
  const ty = eixos ? degraus(y[0], y[1], ny) : [],
    ml = eixos ? Math.ceil(Math.max(0, ...ty.map(v => c.measureText(ry(v)).width))) + 10 : 0;
  const cx = [ml, w - 8],
    cy = [h - (eixos ? 22 : 3), eixos ? 8 : 3];
  const X = v => cx[0] + ((v - x[0]) / (x[1] - x[0] || 1)) * (cx[1] - cx[0]),
    Y = v => cy[0] + ((v - y[0]) / (y[1] - y[0] || 1)) * (cy[1] - cy[0]);
  if (faixa) {
    const a = Y(limita(faixa.hi, y[0], y[1])),
      b = Y(limita(faixa.lo, y[0], y[1]));
    c.fillStyle = C.faixa;
    c.fillRect(cx[0], a, cx[1] - cx[0], b - a);
  }
  c.lineWidth = 1;
  c.strokeStyle = C.grade;
  c.fillStyle = C.tx;
  c.textBaseline = 'middle';
  c.textAlign = 'right';
  for (const v of ty) {
    const q = Math.round(Y(v)) + 0.5;
    c.beginPath();
    c.moveTo(cx[0], q);
    c.lineTo(cx[1], q);
    c.stroke();
    c.fillText(ry(v), ml - 6, q);
  }
  if (eixos) {
    c.textBaseline = 'alphabetic';
    for (const v of xs || degraus(x[0], x[1], nx)) {
      const t = rx(v),
        m = c.measureText(t).width / 2;
      c.textAlign = 'left';
      c.fillText(t, limita(X(v) - m, cx[0], w - 2 * m), h - 5);
    }
  }
  if (limite) {
    const q = Y(limite.v);
    c.lineWidth = 1.5;
    c.strokeStyle = C.tx;
    c.beginPath();
    c.moveTo(cx[0], q);
    c.lineTo(cx[1], q);
    c.stroke();
    c.textAlign = 'right';
    c.fillText(limite.n, cx[1], q - 6);
  }
  /* o momento de um aviso */
  if (marca != null) {
    c.lineWidth = 1.5;
    c.strokeStyle = C.aviso;
    c.beginPath();
    c.moveTo(X(marca), cy[1]);
    c.lineTo(X(marca), cy[0]);
    c.stroke();
  }
  c.lineJoin = c.lineCap = 'round';
  c.lineWidth = 2;
  series.forEach((s, i) => {
    const P = enxuga(s.p, w, x[0], x[1]),
      cor = s.cor || C.s[i % C.s.length];
    if (!P.length) return;
    c.strokeStyle = cor;
    c.beginPath();
    let ant = null;
    for (const p of P) {
      const q = X(p[0]),
        r = Y(limita(p[1], y[0], y[1]));
      if (ant == null || (s.furo && p[0] - ant > s.furo)) c.moveTo(q, r);
      else c.lineTo(q, r);
      ant = p[0];
    }
    c.stroke();
    const ponto = (p, miudo) => {
      c.beginPath();
      c.arc(X(p[0]), Y(limita(p[1], y[0], y[1])), miudo ? 3.5 : 4.5, 0, 7);
      c.fillStyle = cor;
      c.fill();
      /* o contorno solta o ponto do fundo; numa fila de pontos ele picotaria a linha */
      if (miudo) return;
      c.lineWidth = 2;
      c.strokeStyle = C.fundo;
      c.stroke();
    };
    if (s.pontos) P.forEach(p => ponto(p, true));
    else if (cur != null) {
      const p = maisPerto(s.p, cur);
      if (p) ponto(p);
    } else if (s.fim) ponto(P[P.length - 1]);
  });
  if (cur != null) {
    const q = Math.round(X(cur)) + 0.5;
    c.lineWidth = 1;
    c.strokeStyle = C.tx;
    c.globalAlpha = 0.7;
    c.beginPath();
    c.moveTo(q, cy[1]);
    c.lineTo(q, cy[0]);
    c.stroke();
    c.globalAlpha = 1;
  }
  return px => x[0] + limita((px - cx[0]) / (cx[1] - cx[0] || 1), 0, 1) * (x[1] - x[0]);
}
/** Liga o dedo (ou o mouse) ao cursor. `fn(px)` recebe a posição em pixels, ou null ao soltar. */
export function sobDedo(cv, fn, { segura = false } = {}) {
  const v = e => fn(e.clientX - cv.getBoundingClientRect().left);
  cv.addEventListener('pointerdown', v);
  cv.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' || e.buttons) v(e);
  });
  if (!segura)
    for (const ev of ['pointerleave', 'pointerup', 'pointercancel'])
      cv.addEventListener(ev, e => {
        if (ev !== 'pointerup' || e.pointerType !== 'mouse') fn(null);
      });
}
