/* Desenho do trajeto de uma viagem: sobre o mapa, na página dela, e sozinho, na imagem para compartilhar. */
import { limita } from '../nucleo/util.js';
import { pedaco, merc } from './painel/mapa.js';

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mistura = (a, b, f) => {
  const x = hex(a),
    y = hex(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * f)).join(',')})`;
};
/** Um tom só: escuro devagar, quase branco rápido. */
export const corVel = (luz, f) =>
  f < 0.6 ? mistura('#39414A', luz, 0.35 + (f / 0.6) * 0.65) : mistura(luz, '#FFFFFF', ((f - 0.6) / 0.4) * 0.7);
export const teto = P => Math.max(40, ...P.map(q => q[2]));

/** Linha colorida pela velocidade. X e Y levam um ponto à tela. */
export function linhaVel(c, P, { X, Y, luz, larg, casca = null }) {
  const mx = teto(P);
  c.lineCap = c.lineJoin = 'round';
  if (casca) {
    c.beginPath();
    P.forEach((q, i) => (i ? c.lineTo(X(q), Y(q)) : c.moveTo(X(q), Y(q))));
    c.strokeStyle = casca;
    c.lineWidth = larg * 1.9;
    c.stroke();
  }
  c.lineWidth = larg;
  for (let i = 1; i < P.length; i++) {
    c.beginPath();
    c.moveTo(X(P[i - 1]), Y(P[i - 1]));
    c.lineTo(X(P[i]), Y(P[i]));
    c.strokeStyle = corVel(luz, limita((P[i - 1][2] + P[i][2]) / 2 / mx, 0, 1));
    c.stroke();
  }
}

/** Mapa parado com a viagem inteira. Devolve uma função que encerra. */
export function mapaDaViagem(el, { P, m }, luz) {
  const [ba, so] = el.querySelectorAll('canvas'),
    fim = performance.now() + 12000;
  let iv = null;
  const pinta = () => {
    const w = el.clientWidth,
      h = el.clientHeight,
      d = Math.min(3, window.devicePixelRatio || 1);
    if (!w) return true;
    for (const c of [ba, so])
      if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
        c.width = Math.round(w * d);
        c.height = Math.round(h * d);
      }
    /* maior aproximação em que a viagem cabe com folga; entre um nível e outro os pedaços são ampliados */
    const M0 = P.map(q => merc(q[0], q[1], 0)),
      ex = i => {
        const L = M0.map(q => q[i]);
        return [Math.min(...L), Math.max(...L)];
      },
      [x0, x1] = ex(0),
      [y0, y1] = ex(1),
      zf = limita(Math.log2(Math.min((w - 56) / (x1 - x0 || 1e-9), (h - 56) / (y1 - y0 || 1e-9))), 3, 17),
      z = Math.floor(zf),
      k = 2 ** (zf - z),
      T = 256 * k,
      cx = ((x0 + x1) / 2) * 2 ** zf,
      cy = ((y0 + y1) / 2) * 2 ** zf,
      b = ba.getContext('2d'),
      c = so.getContext('2d');
    let falta = false;
    b.setTransform(d, 0, 0, d, 0, 0);
    b.fillStyle = '#E9E6E0';
    b.fillRect(0, 0, w, h);
    for (let i = Math.floor((cx - w / 2) / T); i * T < cx + w / 2; i++)
      for (let j = Math.floor((cy - h / 2) / T); j * T < cy + h / 2; j++) {
        const t = pedaco(z, i, j);
        if (t && t.ok) b.drawImage(t, i * T - cx + w / 2, j * T - cy + h / 2, T + 0.5, T + 0.5);
        else if (t && !t.ruim) falta = true;
      }
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, w, h);
    const X = q => merc(q[0], q[1], zf)[0] - cx + w / 2,
      Y = q => merc(q[0], q[1], zf)[1] - cy + h / 2;
    linhaVel(c, P, { X, Y, luz, larg: 5, casca: 'rgba(0,0,0,.75)' });
    const bola = (q, r, cor) => {
      c.beginPath();
      c.arc(X(q), Y(q), r, 0, 7);
      c.fillStyle = cor;
      c.strokeStyle = '#000';
      c.lineWidth = 2;
      c.fill();
      c.stroke();
    };
    for (const q of m) bola(q, 5, '#FFB020');
    bola(P[0], 6, '#000');
    c.strokeStyle = '#fff';
    c.stroke();
    bola(P[P.length - 1], 7, '#fff');
    return falta;
  };
  const para = () => {
    clearInterval(iv);
    iv = null;
  };
  if (pinta())
    iv = setInterval(() => {
      if (!pinta() || performance.now() > fim) para();
    }, 350);
  addEventListener('resize', pinta);
  return () => {
    para();
    removeEventListener('resize', pinta);
  };
}
