/* Mapa em tela cheia, virado para onde o carro anda. Pedaços do OpenStreetMap escurecidos na própria tela. */
import { fx, esc } from '../../nucleo/util.js';
import { le } from '../../nucleo/estado.js';
import { distancia } from '../../nucleo/util.js';
import { gps, gpsVivo } from '../../carro/gps.js';
import { nav, via, frase, giroSeta, abreMapa } from '../../carro/navega.js';
import { icone } from '../icones.js';

const peds = new Map();
let zx = 0;
const trilha = [];
let rumoS = 0;
/** Pedaço do mapa, com memória. `ok` quando já chegou, `ruim` quando falhou. */
export function pedaco(z, x, y) {
  const n = 2 ** z;
  if (y < 0 || y >= n) return null;
  x = ((x % n) + n) % n;
  const k = z + '/' + x + '/' + y;
  let t = peds.get(k);
  if (!t) {
    t = new Image();
    t.onload = () => {
      t.ok = 1;
    };
    t.onerror = () => {
      t.ruim = Date.now();
    };
    t.src = 'https://tile.openstreetmap.org/' + k + '.png';
    peds.set(k, t);
    if (peds.size > 260) peds.delete(peds.keys().next().value);
  } else if (t.ruim && Date.now() - t.ruim > 15000) {
    peds.delete(k);
    return pedaco(z, x, y);
  }
  return t;
}
/** Latitude e longitude em pixels do mundo inteiro na aproximação z. */
export const merc = (la, lo, z) => {
  const n = 256 * 2 ** z,
    s = Math.sin((la * Math.PI) / 180);
  return [((lo + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
};
export const zoomMapa = d => {
  zx = Math.max(-3, Math.min(2, zx + d));
};

export class Mapa {
  constructor(pai, { t }) {
    this.t = t;
    pai.insertAdjacentHTML(
      'beforeend',
      `<div class="mp"><canvas class="ba"></canvas><canvas class="so"></canvas><div class="mpn" hidden></div><div class="mpv"><b>—</b><small>km/h</small></div><div class="mpl" hidden></div><div class="mpb">${[
        ['mapaDestino', 'busca', 'Escolher destino'],
        ['mapaMais', 'mais', 'Aproximar'],
        ['mapaMenos', 'menos', 'Afastar'],
      ]
        .map(([a, i, n]) => `<button class="ib" data-ac="${a}" aria-label="${n}">${icone(i)}</button>`)
        .join('')}</div><p class="mpx" hidden></p><small class="mpc">© OpenStreetMap</small></div>`,
    );
    this.el = pai.lastElementChild;
    const q = c => this.el.querySelector(c);
    this.ba = q('.ba');
    this.so = q('.so');
    this.n = q('.mpn');
    this.v = q('.mpv b');
    this.l = q('.mpl');
    this.x = q('.mpx');
    abreMapa(true);
  }
  canais() {
    return ['v', 'r'];
  }
  sai() {
    abreMapa(false);
  }
  poe({ w, h }) {
    Object.assign(this.el.style, { width: w + 'px', height: h + 'px' });
    const d = Math.min(2, window.devicePixelRatio || 1);
    this.d = d;
    for (const c of [this.ba, this.so]) {
      c.width = Math.round(w * d);
      c.height = Math.round(h * d);
    }
    this.w = w;
    this.h = h;
    this.sempre = true;
  }
  quadro(dt, agora) {
    if (agora - (this.tq || 0) < 50) return true;
    this.tq = agora;
    const { w, h, d } = this,
      ok = gpsVivo(15000),
      v = le('v') ?? (ok ? gps.v : null),
      tv = v == null ? '—' : String(Math.round(v));
    if (this.v.textContent !== tv) this.v.textContent = tv;
    this.l.hidden = !via.lim;
    if (via.lim) {
      this.l.textContent = via.lim;
      this.l.classList.toggle('ac', (v || 0) > via.lim + 7);
    }
    const s = nav.passos && nav.passos[nav.i];
    this.n.hidden = !s;
    if (s) {
      const f = nav.falta,
        sig = nav.i + '|' + (f == null ? '' : f >= 1000 ? fx(f / 1000, 1) : Math.round(f / 10));
      if (sig !== this.ns) {
        this.ns = sig;
        this.n.innerHTML = `<span style="transform:rotate(${giroSeta(s)}deg)">${icone('seta')}</span><div><b>${f == null ? '' : f >= 1000 ? fx(f / 1000, 1) + ' km' : Math.round(f / 10) * 10 + ' m'}</b><small>${esc(frase(s))}</small></div>`;
      }
    }
    const b = this.ba.getContext('2d'),
      c = this.so.getContext('2d');
    b.setTransform(d, 0, 0, d, 0, 0);
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, w, h);
    b.fillStyle = '#E9E6E0';
    b.fillRect(0, 0, w, h);
    const tx = !ok
      ? gps.erro || 'Procurando o GPS. Ao ar livre leva alguns segundos.'
      : navigator.onLine === false
        ? 'Sem internet: mostrando só o caminho percorrido.'
        : '';
    this.x.hidden = !tx;
    if (tx) this.x.textContent = tx;
    this.el.classList.toggle('semgps', !ok);
    if (!ok) return true;
    const P = gps.pos,
      z = Math.max(11, Math.min(18, (v > 90 ? 15 : v > 45 ? 16 : 17) + zx));
    if (gps.h != null) rumoS += (((gps.h - rumoS + 540) % 360) - 180) * 0.12;
    const [cx, cy] = merc(P[0], P[1], z),
      ox = w / 2,
      oy = h * 0.66,
      g = (-rumoS * Math.PI) / 180;
    const R = Math.ceil((Math.hypot(w, h) * 0.72) / 256) + 1,
      x0 = Math.floor(cx / 256),
      y0 = Math.floor(cy / 256);
    b.save();
    b.translate(ox, oy);
    b.rotate(g);
    for (let i = -R; i <= R; i++)
      for (let j = -R; j <= R; j++) {
        const X = (x0 + i) * 256 - cx,
          Y = (y0 + j) * 256 - cy;
        if (Math.hypot(X + 128, Y + 128) > Math.hypot(w, h) * 0.72 + 190) continue;
        const t = pedaco(z, x0 + i, y0 + j);
        if (t && t.ok) b.drawImage(t, X, Y, 256.5, 256.5);
      }
    b.restore();
    if (!trilha.length || distancia(trilha[trilha.length - 1], P) > 8) trilha.push(P.slice());
    if (trilha.length > 600) trilha.shift();
    const linha = (L, cor, lg) => {
      c.beginPath();
      L.forEach((q, i) => {
        const [a, e] = merc(q[0], q[1], z);
        i ? c.lineTo(a - cx, e - cy) : c.moveTo(a - cx, e - cy);
      });
      c.strokeStyle = cor;
      c.lineWidth = lg;
      c.lineJoin = c.lineCap = 'round';
      c.stroke();
    };
    c.save();
    c.translate(ox, oy);
    c.rotate(g);
    if (trilha.length > 1) linha(trilha, 'rgba(255,255,255,.35)', 4);
    if (nav.rota) {
      linha(nav.rota, '#04101E', 12);
      linha(nav.rota, this.t.luz, 8);
    }
    c.restore();
    c.save();
    c.translate(ox, oy);
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = '#000';
    c.lineWidth = 3;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(0, -17);
    c.lineTo(12, 13);
    c.lineTo(0, 7);
    c.lineTo(-12, 13);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
    return true;
  }
}
