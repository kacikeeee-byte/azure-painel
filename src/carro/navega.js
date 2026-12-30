/* Rota, voz, limite da via e radares, com dados abertos do OpenStreetMap. Só trabalha com a página do mapa aberta ou com rota ativa. */
import { ouve, emite } from '../nucleo/eventos.js';
import { aj } from '../nucleo/armazem.js';
import { le } from '../nucleo/estado.js';
import { fala } from '../nucleo/voz.js';
import { distancia, falado } from '../nucleo/util.js';
import { gps, quer, larga, gpsVivo } from './gps.js';

export const nav = {
  falhas: 0,
  rota: null,
  passos: null,
  i: 0,
  destino: null,
  t: 0,
  dito: {},
  dist: 0,
  tempo: 0,
  falta: null,
  erro: null,
};
export const via = { lim: null, ways: [], cams: [], de: null, ocup: false, t: 0, avisou: 0, cam: {} };
const DIR = {
  left: 'à esquerda',
  'slight left': 'levemente à esquerda',
  'sharp left': 'fechado à esquerda',
  right: 'à direita',
  'slight right': 'levemente à direita',
  'sharp right': 'fechado à direita',
  straight: 'em frente',
};
export function frase(s) {
  const m = s.maneuver || {},
    d = DIR[m.modifier] || '',
    na = s.name ? ' na ' + s.name : '';
  if (m.type === 'arrive') return 'Chegada ao destino';
  if (m.type === 'roundabout' || m.type === 'rotary') return `Na rotatória, ${m.exit || 1}ª saída${na}`;
  if (m.modifier === 'uturn') return 'Faça o retorno' + na;
  if (m.type === 'merge') return `Entre ${d}${na}`;
  if (m.type === 'fork' || m.type === 'off ramp') return `Mantenha-se ${d}${na}`;
  if (m.type === 'depart' || m.modifier === 'straight' || m.type === 'continue' || m.type === 'new name')
    return 'Siga em frente' + na;
  return `Vire ${d}${na}`;
}
export const giroSeta = s => {
  const m = (s.maneuver || {}).modifier || '';
  return (
    {
      left: -90,
      'slight left': -45,
      'sharp left': -135,
      right: 90,
      'slight right': 45,
      'sharp right': 135,
      uturn: 180,
    }[m] || 0
  );
};
/** Procura endereço ou lugar. Devolve até 6 resultados. */
export async function procura(q) {
  const P = gps.pos,
    r = await fetch(
      'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=pt-BR&countrycodes=br&q=' +
        encodeURIComponent(q) +
        (P ? `&viewbox=${P[1] - 1},${P[0] + 1},${P[1] + 1},${P[0] - 1}` : ''),
    );
  if (!r.ok) throw new Error('busca');
  return (await r.json()).map(x => ({
    p: [+x.lat, +x.lon],
    n: x.name || x.display_name.split(',')[0],
    e: x.display_name,
  }));
}
export async function traca(destino) {
  if (destino) nav.destino = destino;
  if (!gps.pos) return 'Esperando a posição do GPS.';
  nav.t = Date.now();
  quer('rota');
  try {
    const [a, d] = [gps.pos, nav.destino.p],
      r = await (
        await fetch(
          `https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${d[1]},${d[0]}?overview=full&geometries=geojson&steps=true`,
        )
      ).json();
    if (!r.routes || !r.routes.length) throw new Error('sem rota');
    const R = r.routes[0];
    Object.assign(nav, {
      rota: R.geometry.coordinates.map(c => [c[1], c[0]]),
      passos: R.legs[0].steps,
      i: 1,
      falhas: 0,
      dito: {},
      dist: R.distance,
      tempo: R.duration,
    });
    fala(`Rota de ${falado(R.distance / 1000)} quilômetros até ${nav.destino.n}`);
    emite('rota');
    return '';
  } catch (e) {
    nav.falhas = Math.min(5, nav.falhas + 1);
    return 'Não consegui traçar a rota. Confira a internet.';
  }
}
export function encerra() {
  Object.assign(nav, { rota: null, passos: null, destino: null, falta: null });
  larga('rota');
  emite('rota');
}
const ateLinha = (p, a, b) => {
  const k = 111320,
    cy = Math.cos((p[0] * Math.PI) / 180),
    ax = (a[1] - p[1]) * k * cy,
    ay = (a[0] - p[0]) * k,
    dx = (b[1] - p[1]) * k * cy - ax,
    dy = (b[0] - p[0]) * k - ay,
    t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + t * dx, ay + t * dy);
};
ouve('segundo', () => {
  if (!nav.passos || !gpsVivo(8000)) return;
  const p = gps.pos;
  let m = 1e9;
  for (let i = 1; i < nav.rota.length; i++) m = Math.min(m, ateLinha(p, nav.rota[i - 1], nav.rota[i]));
  if (m > 70 && Date.now() - nav.t > 15000 * (1 + nav.falhas * 3)) {
    if (!nav.falhas) fala('Recalculando');
    traca();
    return;
  }
  while (nav.i < nav.passos.length - 1) {
    const l = nav.passos[nav.i].maneuver.location;
    if (distancia(p, [l[1], l[0]]) < 25) nav.i++;
    else break;
  }
  const s = nav.passos[nav.i],
    l = s.maneuver.location,
    d = distancia(p, [l[1], l[0]]);
  nav.falta = d;
  for (const x of [400, 120]) {
    const k = nav.i + '@' + x;
    if (d <= x && d > x / 3 && !nav.dito[k]) {
      nav.dito[k] = 1;
      fala((x === 400 ? `Em ${Math.round(d / 50) * 50} metros, ` : '') + frase(s));
      break;
    }
  }
  if (s.maneuver.type === 'arrive' && d < 30) {
    fala('Você chegou');
    encerra();
  }
});

/* ---------- limite da via e radares ---------- */
let mapaAberto = false;
export function abreMapa(v) {
  mapaAberto = v;
  if (v) quer('mapa');
  else larga('mapa');
}
async function buscaVia(p) {
  if (via.ocup || Date.now() - via.t < 12000) return;
  via.ocup = true;
  via.t = Date.now();
  try {
    const q = `[out:json][timeout:15];(way(around:700,${p[0]},${p[1]})["highway"]["maxspeed"];node(around:2500,${p[0]},${p[1]})["highway"="speed_camera"];);out geom;`,
      j = await (
        await fetch('https://overpass-api.de/api/interpreter', {
          method: 'POST',
          body: 'data=' + encodeURIComponent(q),
        })
      ).json();
    via.ways = j.elements
      .filter(e => e.type === 'way' && e.geometry)
      .map(e => ({ lim: parseInt(e.tags.maxspeed), g: e.geometry.map(x => [x.lat, x.lon]) }))
      .filter(w => w.lim > 0);
    via.cams = j.elements
      .filter(e => e.type === 'node')
      .map(e => ({ id: e.id, p: [e.lat, e.lon], lim: parseInt((e.tags || {}).maxspeed) || null }));
    via.de = p;
  } catch (e) {
    /* sem internet: tenta de novo mais tarde */
  }
  via.ocup = false;
}
ouve('segundo', () => {
  if (!aj.viaLim || (!mapaAberto && !nav.passos) || !gpsVivo(8000)) {
    via.lim = null;
    return;
  }
  const p = gps.pos;
  if (!via.de || distancia(via.de, p) > 500) buscaVia(p.slice());
  let b = null,
    bd = 35;
  for (const w of via.ways)
    for (let i = 1; i < w.g.length; i++) {
      const d = ateLinha(p, w.g[i - 1], w.g[i]);
      if (d < bd) {
        bd = d;
        b = w;
      }
    }
  via.lim = b ? b.lim : null;
  const v = le('v') ?? gps.v ?? 0;
  if (via.lim && v > via.lim + 7 && Date.now() - via.avisou > 45000) {
    via.avisou = Date.now();
    fala('Limite da via, ' + via.lim);
  }
  if (gps.h == null) return;
  for (const c of via.cams) {
    const d = distancia(p, c.p);
    if (d > 350 || via.cam[c.id]) continue;
    const az =
      ((Math.atan2((c.p[1] - p[1]) * Math.cos((p[0] * Math.PI) / 180), c.p[0] - p[0]) * 180) / Math.PI + 360) % 360;
    if (Math.abs(((az - gps.h + 540) % 360) - 180) < 40) {
      via.cam[c.id] = 1;
      fala(`Radar a ${Math.round(d / 50) * 50} metros` + (c.lim ? ', limite ' + c.lim : ''));
      emite('radar', { d, lim: c.lim });
    }
  }
});
