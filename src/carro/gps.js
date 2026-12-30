/* GPS do celular. Só liga quando alguma tela pede, para não gastar bateria nem pedir permissão à toa. */
import { emite, ouve } from '../nucleo/eventos.js';
import { aj, ler, guardar } from '../nucleo/armazem.js';
import { distancia } from '../nucleo/util.js';
import { brutaV, ehDemo, le, ligado, releFator } from '../nucleo/estado.js';
import { simulador } from './conexao.js';
import { EH_IOS } from './vgate.js';

export const gps = { pos: null, v: null, h: null, prec: null, t: 0, erro: null };
const quem = new Set();
let w = null,
  iv = null,
  modo = null,
  ang = 0,
  tS = 0;
export const temGps = () => 'geolocation' in navigator;
export const gpsVivo = (ms = 5000) => gps.pos && Date.now() - gps.t < ms;
function recebe(p) {
  const c = p.coords,
    ant = gps.pos,
    t0 = gps.t;
  gps.t = Date.now();
  gps.pos = [c.latitude, c.longitude];
  gps.prec = c.accuracy;
  gps.erro = null;
  if (c.speed != null && c.speed >= 0) gps.v = c.speed * 3.6;
  else if (ant && gps.t - t0 > 700 && gps.t - t0 < 5000 && c.accuracy < 25)
    gps.v = (distancia(ant, gps.pos) / (gps.t - t0)) * 3600; /* aparelho que não informa velocidade */
  if (c.heading != null && !isNaN(c.heading) && (gps.v || 0) > 3) gps.h = c.heading;
  emite('gps', gps);
}
/* na demonstração, um circuito de 1,2 km */
function simula() {
  const s = simulador();
  if (!s) return;
  const t = performance.now(),
    dt = tS ? Math.min(1, (t - tS) / 1000) : 0;
  tS = t;
  const R = 190,
    v = Math.max(24, le('v') || 0);
  ang += ((v / 3.6) * dt) / R;
  const c = [-23.55, -46.633];
  gps.pos = [
    c[0] + (R * Math.cos(ang)) / 111320,
    c[1] + (R * Math.sin(ang)) / (111320 * Math.cos((c[0] * Math.PI) / 180)),
  ];
  gps.v = v;
  gps.h = (((90 + (ang * 180) / Math.PI) % 360) + 360) % 360;
  gps.prec = 5;
  gps.t = Date.now();
  emite('gps', gps);
}
export function quer(nome) {
  quem.add(nome);
  const m = ehDemo() ? 'demo' : 'real';
  if (modo === m) return;
  para();
  modo = m;
  gps.erro = null;
  if (m === 'demo') {
    tS = 0;
    iv = setInterval(simula, 200);
    return;
  }
  if (!temGps()) {
    gps.erro = 'Este navegador não tem GPS.';
    emite('gps', gps);
    return;
  }
  w = navigator.geolocation.watchPosition(
    recebe,
    e => {
      gps.erro =
        e.code === 1
          ? EH_IOS
            ? 'A localização está bloqueada. Libere para o Bluefy em Ajustes do iPhone, Privacidade, Serviços de Localização.'
            : 'A localização está bloqueada para este site. Libere nas permissões do navegador.'
          : 'Sem sinal de GPS.';
      emite('gps', gps);
    },
    { enableHighAccuracy: true, maximumAge: 0 },
  );
}
function para() {
  if (w != null) navigator.geolocation.clearWatch(w);
  w = null;
  clearInterval(iv);
  iv = null;
  modo = null;
}
export function larga(nome) {
  quem.delete(nome);
  if (!quem.size) {
    para();
    gps.pos = null;
    gps.v = null;
  }
}
/* entrar ou sair da demonstração troca entre o GPS de verdade e o circuito simulado */
ouve('conexao', () => {
  if (quem.size && modo !== (ehDemo() ? 'demo' : 'real')) {
    gps.pos = null;
    quer([...quem][0]);
  }
});

/* ---------- velocímetro × GPS ---------- */
export const afer = { on: false, p: [], fim: null };
export function comecaAfer(fim) {
  afer.on = true;
  afer.p = [];
  afer.fim = fim;
  quer('afer');
}
export function paraAfer() {
  afer.on = false;
  larga('afer');
}
let auto = [];
ouve('gps', g => {
  const b = brutaV;
  if (
    !ligado() ||
    b == null ||
    g.v == null ||
    (g.prec != null && g.prec > 18) ||
    g.v < 30 ||
    b < 30 ||
    Math.abs(b / g.v - 1) > 0.15
  )
    return;
  if (afer.on) {
    afer.p.push(b / g.v);
    if (afer.p.length >= 25) {
      const r = afer.p.slice().sort((x, y) => x - y),
        e = (r[r.length >> 1] - 1) * 100,
        R = { d: Date.now(), e };
      if (!ehDemo()) guardar('ultAfer', R);
      releFator();
      const f = afer.fim;
      paraAfer();
      if (f) f(R);
    }
    return;
  }
  if (!aj.corVel || ehDemo()) return;
  auto.push(b / g.v);
  if (auto.length < 60) return;
  const r = auto.sort((x, y) => x - y),
    e = (r[30] - 1) * 100,
    a = ler('ultAfer');
  auto = [];
  if (!a || Math.abs(a.e - e) > 0.4) {
    guardar('ultAfer', { d: Date.now(), e, auto: 1 });
    releFator();
  }
});
