/* Leituras ao vivo. Cada valor tem hora: o que envelhece deixa de valer, em vez de ficar parado na tela. */
import { emite, ouve } from './eventos.js';
import { CANAIS, faixaNormal } from '../carro/canais.js';
import { aj, ler, MODELO } from './armazem.js';

const val = {},
  hora = {},
  vida = {};
export const min = {},
  max = {},
  hist = {};
export let brutaV = null;

/** estado: off, escolha, conectando, on, voltando, semcarro · fonte: vgate, cabo, demo, replay */
export const con = { estado: 'off', fonte: null, nome: '', etapa: '', erro: null, hz: null, volt: '', resp: '' };
let origem = 'carro';
export function mudaCon(o) {
  /* carro, demonstração e gravação não se misturam: ao trocar, menor, maior e gráfico começam do zero */
  const g = !('fonte' in o) ? origem : o.fonte === 'demo' || o.fonte === 'replay' ? o.fonte : 'carro';
  if (g !== origem) {
    origem = g;
    /* quem escuta ainda acha as leituras e a fonte de antes: a viagem fecha e a caixa-preta termina de guardar */
    emite('origem', g);
    for (const L of [min, max, hist]) for (const k in L) delete L[k];
  }
  Object.assign(con, o);
  emite('conexao', con);
}
export const ligado = () => con.estado === 'on';
export const ehDemo = () => con.fonte === 'demo';

/** Correção do velocímetro pelo GPS, quando ligada. */
function fatorVel() {
  if (!aj.corVel) return 1;
  const a = ler('ultAfer');
  return a && a.e != null && Math.abs(a.e) <= 15 ? 1 + a.e / 100 : 1;
}
let fv = 1;
export function releFator() {
  fv = fatorVel();
}

/** Recebe uma leitura nova. `dur`: por quantos ms ela vale. */
export function poe(k, x, dur = 5000) {
  if (x == null || !isFinite(x)) return;
  if (k === 'v') {
    brutaV = x;
    x /= fv;
  }
  const t = performance.now();
  val[k] = x;
  hora[k] = t;
  vida[k] = dur;
  if (min[k] == null || x < min[k]) min[k] = x;
  if (max[k] == null || x > max[k]) max[k] = x;
  const h = hist[k] || (hist[k] = []);
  if (!h.length || t - h[h.length - 1][0] >= 450) {
    h.push([t, x]);
    /* a caixa-preta precisa de 3 minutos antes do aviso e 1 depois */
    while (h.length && t - h[0][0] > 270000) h.shift();
  }
  emite('dado', k);
}
/** Valor atual, ou null se nunca veio ou já venceu. */
export function le(k) {
  return hora[k] != null && performance.now() - hora[k] <= vida[k] ? val[k] : null;
}
/** Já chegou alguma vez nesta conexão. */
export const existe = k => hora[k] != null;
export function esquece() {
  for (const k in val) {
    delete val[k];
    delete hora[k];
  }
  brutaV = null;
}
export function zeraPicos() {
  for (const k in min) {
    const x = le(k);
    if (x == null) {
      delete min[k];
      delete max[k];
    } else {
      min[k] = x;
      max[k] = x;
    }
  }
}

export function situacao() {
  const r = le('r'),
    v = le('v') || 0,
    a = le('acel'),
    ag = le('agua');
  if (!ligado() || r == null || r < 300) return 'off';
  if (v < 3 && r < 1150 && (a == null || a < 25)) return ag == null || ag >= 75 ? 'lenta' : 'fria';
  return 'roda';
}
/** '' normal, 'av' atenção, 'al' perigo. */
export function nivel(k, x = le(k)) {
  if (x == null) return '';
  if (k === 'bat') {
    const gira = (le('r') || 0) > 900;
    if (x > MODELO.tensao.alta) return 'al';
    if (gira) return x < aj.bat - 0.6 ? 'al' : x < aj.bat ? 'av' : '';
    return x < 11.5 ? 'al' : x < 12 ? 'av' : '';
  }
  const c = CANAIS[k],
    y = c.abs ? Math.abs(x) : x;
  if (c.al && y >= c.al()) return 'al';
  if (c.av && y >= c.av()) return 'av';
  return '';
}
export const normalAgora = k => faixaNormal(k, situacao());
/** true fora da faixa, false dentro, null sem como julgar. Água e óleo ainda frios não contam: quem cuida disso é o vigia do termostato. */
export function foraDoNormal(k) {
  const f = normalAgora(k),
    x = le(k);
  if (!f || x == null || ((k === 'agua' || k === 'oleo') && x < f.lo)) return null;
  return x < f.lo || x > f.hi;
}

/* ---------- quantas leituras por segundo ---------- */
let n = 0,
  n0 = 0,
  t0 = 0;
export const contaLeitura = (q = 1) => {
  n += q;
};
export const totalLeituras = () => n;
ouve('segundo', t => {
  if (!ligado()) {
    con.hz = null;
    t0 = 0;
    return;
  }
  if (!t0) {
    t0 = t;
    n0 = n;
    return;
  }
  if (t - t0 >= 2000) {
    con.hz = ((n - n0) * 1000) / (t - t0);
    n0 = n;
    t0 = t;
  }
});
releFator();
