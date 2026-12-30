/* Caminho de cada viagem, pelo GPS do celular. Só liga se a pessoa pedir, em Carro, Viagens. Nada sai do aparelho.
   Fica guardado enxuto: a linha perde os pontos que não mudam o desenho, e 20 km cabem em pouco mais de 1 KB. */
import { ouve, emite } from '../nucleo/eventos.js';
import { aj, ler, guardar, apagar } from '../nucleo/armazem.js';
import { ehDemo, con } from '../nucleo/estado.js';
import { distancia } from '../nucleo/util.js';
import { gps, quer, larga } from './gps.js';
import * as viagem from './viagem.js';

/* ---------- guardar em pouco espaço ---------- */
/* mesma ideia do formato de linha dos mapas do Google: diferenças de 1 metro, em letras */
const num = n => {
  let x = n < 0 ? ~(n << 1) : n << 1,
    s = '';
  while (x >= 0x20) {
    s += String.fromCharCode((0x20 | (x & 0x1f)) + 63);
    x >>= 5;
  }
  return s + String.fromCharCode(x + 63);
};
/** [[lat, lon, km/h], …] vira { p, v }. */
export function codifica(P) {
  let a = 0,
    b = 0,
    p = '',
    v = '';
  for (const [la, lo, k] of P) {
    const x = Math.round(la * 1e5),
      y = Math.round(lo * 1e5);
    p += num(x - a) + num(y - b);
    a = x;
    b = y;
    v += String.fromCharCode(40 + Math.min(80, Math.round((k || 0) / 3)));
  }
  return { p, v };
}
export function decodifica({ p = '', v = '' } = {}) {
  const P = [];
  let i = 0,
    a = 0,
    b = 0;
  const le = () => {
    let x = 0,
      d = 0,
      c;
    do {
      c = p.charCodeAt(i++) - 63;
      x |= (c & 0x1f) << d;
      d += 5;
    } while (c >= 0x20 && i < p.length);
    return x & 1 ? ~(x >> 1) : x >> 1;
  };
  while (i < p.length) {
    a += le();
    b += le();
    P.push([a / 1e5, b / 1e5, (v.charCodeAt(P.length) - 40) * 3 || 0]);
  }
  return P;
}
/** Tira os pontos que ficam a menos de `tol` metros da linha entre os vizinhos que sobram. */
export function enxuga(P, tol = 4) {
  if (P.length < 3) return P;
  const kx = 111320 * Math.cos((P[0][0] * Math.PI) / 180),
    Q = P.map(q => [(q[1] - P[0][1]) * kx, (q[0] - P[0][0]) * 111320]),
    fica = new Uint8Array(P.length),
    F = [[0, P.length - 1]];
  fica[0] = fica[P.length - 1] = 1;
  while (F.length) {
    const [i, j] = F.pop(),
      dx = Q[j][0] - Q[i][0],
      dy = Q[j][1] - Q[i][1],
      c2 = dx * dx + dy * dy;
    let m = 0,
      k = -1;
    for (let n = i + 1; n < j; n++) {
      const t = c2 ? Math.max(0, Math.min(1, ((Q[n][0] - Q[i][0]) * dx + (Q[n][1] - Q[i][1]) * dy) / c2)) : 0,
        d = Math.hypot(Q[n][0] - Q[i][0] - t * dx, Q[n][1] - Q[i][1] - t * dy);
      if (d > m) {
        m = d;
        k = n;
      }
    }
    /* sem curva, ainda assim guarda um ponto a cada tanto: a cor da linha é a velocidade */
    if (m > tol) {
      fica[k] = 1;
      F.push([i, k], [k, j]);
    } else if (c2 > 250000 && j - i > 2) {
      const q = (i + j) >> 1;
      fica[q] = 1;
      F.push([i, q], [q, j]);
    }
  }
  return P.filter((_, i) => fica[i]);
}
export const comprimento = P => P.reduce((s, q, i) => (i ? s + distancia(P[i - 1], q) : 0), 0);
/** Tira `m` metros de cada ponta, para uma imagem não mostrar onde a pessoa mora. Null se sobra pouco. */
export function semPontas(P, m = 400) {
  const t = comprimento(P);
  if (t < m * 3) return null;
  const Q = [];
  let s = 0;
  P.forEach((q, i) => {
    if (i) s += distancia(P[i - 1], q);
    if (s >= m && s <= t - m) Q.push(q);
  });
  return Q.length > 2 ? Q : null;
}

/* ---------- gravar a viagem de agora ---------- */
let T = null /* { d, P, m } */,
  resto = null,
  salvo = 0;
const pacote = t => ({ d: t.d, ...codifica(enxuga(t.P)), m: codifica(t.m).p });
const guardaAberto = () => {
  if (!T || T.P.length < 2) return;
  salvo = Date.now();
  guardar('trajAberto', pacote(T));
};
addEventListener('pagehide', guardaAberto);
/** Trajeto guardado de uma viagem: { P: [[lat, lon, km/h]], m: freadas fortes } ou null. */
export function trajeto(d) {
  const t = ler('tj' + d);
  return t ? { P: decodifica(t), m: decodifica({ p: t.m }) } : null;
}
export const apagaTrajeto = d => {
  apagar('tj' + d);
  guardar(
    'tjs',
    ler('tjs', []).filter(x => x !== d),
  );
};
function guarda(t) {
  if (comprimento(t.P) < 200) return;
  guardar('tj' + t.d, pacote(t));
  /* some junto com a viagem, quando ela sai da lista */
  const vivas = new Set(ler('viagens', []).map(v => v.d)),
    L = [t.d, ...ler('tjs', []).filter(x => x !== t.d)];
  for (const d of L) if (!vivas.has(d)) apagar('tj' + d);
  guardar(
    'tjs',
    L.filter(d => vivas.has(d)),
  );
}
/* o app foi fechado no meio: a viagem já foi para a lista, e pode continuar se o motor voltar logo */
(() => {
  const a = ler('trajAberto');
  if (!a) return;
  apagar('trajAberto');
  resto = { d: a.d, P: decodifica(a), m: decodifica({ p: a.m }) };
  if (ler('viagens', []).some(v => v.d === a.d)) guarda(resto);
})();
viagem.quandoFrear(() => {
  if (T && gps.pos && Date.now() - gps.t < 4000) T.m.push([...gps.pos, 0]);
});
ouve('segundo', () => {
  const a = viagem.atual,
    on = !!(a && aj.trajeto && !ehDemo() && con.fonte !== 'replay');
  if (on && (!T || T.d !== a.ini)) {
    T = resto && resto.d === a.ini ? resto : { d: a.ini, P: [], m: [] };
    resto = null;
    quer('trajeto');
  } else if (!on && T) {
    T = null;
    larga('trajeto');
    /* desligou no meio da viagem: o que já tinha sido anotado também some */
    if (!aj.trajeto) apagar('trajAberto');
  }
  if (T && Date.now() - salvo > 20000) guardaAberto();
});
ouve('gps', g => {
  if (!T || ehDemo() || !g.pos || (g.prec != null && g.prec > 35)) return;
  const u = T.P[T.P.length - 1];
  if (u && distancia(u, g.pos) < 10) return;
  T.P.push([g.pos[0], g.pos[1], g.v || 0]);
});
ouve('viagem', v => {
  const t = T;
  T = null;
  apagar('trajAberto');
  if (!t) return;
  larga('trajeto');
  if (v && !v.demo && v.d === t.d) {
    guarda(t);
    emite('trajeto', v.d);
  }
});
