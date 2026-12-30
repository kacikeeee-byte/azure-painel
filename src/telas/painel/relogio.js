/* Relógios redondos. O fundo é fixo; só o ponteiro (composto pela placa de vídeo), o anel e os números mudam. */
import { limita, fx, esc, milhar } from '../../nucleo/util.js';
import { le, nivel } from '../../nucleo/estado.js';
import { CANAIS, FAIXA_RELOGIO } from '../../carro/canais.js';
import { EH_E46 } from '../../nucleo/armazem.js';
import { vermelho, giroTroca, marcha, tabela } from '../../carro/motor.js';
import * as viagem from '../../carro/viagem.js';
import { tanque } from '../../carro/consumo.js';
import { leitura } from './leitura.js';
import { parteDaMedia } from './cantos.js';
import { tracos, icone } from '../icones.js';
import { imagem, imagemMini } from '../temas.js';
import { Anel, Mola, COR, apagado, vermelhoApagado } from './anel.js';

const G = Math.PI / 180,
  P = (a, r) => (100 + r * Math.cos(a * G)).toFixed(2) + ' ' + (100 + r * Math.sin(a * G)).toFixed(2);
const arco = (a, b, r) => `M${P(a, r)} A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${P(b, r)}`;
const risco = (a, r1, r2, w, c) => `<path d="M${P(a, r1)} L${P(a, r2)}" stroke="${c}" stroke-width="${w}"/>`;
const NV = 16; /* segmentos do arco de baixo */
let uid = 0;

/* escala de cada relógio grande */
const ESCALA = {
  r: { min: 0, max: 7000, n: 70, cada: 1000, medio: 500, menor: 250, num: x => x / 1000, rot: '×1000 rpm' },
  v: { min: 0, max: 260, n: 52, cada: 40, medio: 20, menor: 10, num: x => x, rot: 'km/h' },
};

/** Giro em que o conta-giros volta a aparecer no modo silencioso. */
export const giroAcorda = () => Math.min(4500, giroTroca() - 300);
export class Grande {
  /** Modo silencioso em uso (quem liga é a tela do painel). */
  static calado = false;
  /** canal: 'r' ou 'v'. centro: o que aparece em número no meio ('v', 'r' ou 'g' de marcha). pe: idem, embaixo.
      vao: o arco que fecha o anel embaixo, como no painel original: 'med' (consumo médio) ou 'tq' (tanque). */
  constructor(pai, { canal, centro, pe, vao, t, escuro }) {
    Object.assign(this, { canal, centro, pe, vao, t, escuro });
    const e = (this.e = ESCALA[canal]),
      id = 'g' + ++uid;
    this.A0 = 135;
    this.SW = 270;
    this.mola = new Mola(this.A0, 10);
    this.pico = -1;
    this.picoT = 0;
    this.tx = {};
    this.so = centro;
    this.vivoAte = 0;
    const tk = escuro ? t.nu : '#0B0D10',
      fr = escuro ? '#7C858F' : '#66707A',
      img = imagem(t, canal),
      ang = x => this.A0 + (this.SW * (x - e.min)) / (e.max - e.min);
    let s = `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><radialGradient id="${id}f" cx="50%" cy="38%" r="66%"><stop offset="0" stop-color="${escuro ? '#171B20' : '#FFFFFF'}"/><stop offset="1" stop-color="${escuro ? '#030404' : '#DDE2E7'}"/></radialGradient><radialGradient id="${id}v"><stop offset=".42" stop-color="#000" stop-opacity="0"/><stop offset=".78" stop-color="#000" stop-opacity=".62"/><stop offset="1" stop-color="#000" stop-opacity=".9"/></radialGradient><clipPath id="${id}c"><circle cx="100" cy="100" r="89"/></clipPath></defs><circle cx="100" cy="100" r="89" fill="url(#${id}f)"/>`;
    if (img)
      s += `<image href="${img}" x="11" y="11" width="178" height="178" clip-path="url(#${id}c)"${t.filtro ? ` style="filter:${t.filtro}"` : ''}/><circle cx="100" cy="100" r="89" fill="url(#${id}v)"/>`;
    s += `<path d="${arco(135, 405, 88.6)}" fill="none" stroke="${escuro ? '#FFFFFF' : '#0B0D10'}" stroke-opacity=".16" stroke-width=".8"/>`;
    for (let x = e.min; x <= e.max; x += e.menor) {
      const a = ang(x),
        g = x % e.cada === 0,
        m = !g && x % e.medio === 0;
      s += g ? risco(a, 79, 87.5, 2.4, tk) : m ? risco(a, 81.5, 87.5, 1.4, tk) : risco(a, 84, 87.5, 0.9, fr);
    }
    for (let x = e.min; x <= e.max; x += e.cada) {
      const [px, py] = P(ang(x), 66.5).split(' ');
      s += `<text x="${px}" y="${py}" fill="${tk}"${img ? ' stroke="#000" stroke-width="3.500" stroke-opacity=".75" paint-order="stroke" stroke-linejoin="round"' : ''} font-size="${canal === 'r' ? 17.5 : 13}" font-weight="700" text-anchor="middle" dominant-baseline="central">${e.num(x)}</text>`;
    }
    s += '</svg>';
    const nm = canal === 'r' ? 'Conta-giros' : 'Velocímetro';
    pai.insertAdjacentHTML(
      'beforeend',
      `<button class="rel gr${vao ? ' vao' : ''}" data-ac="detalhe" data-d="${canal}" aria-label="${nm}, ver detalhes">${s}<canvas></canvas>${vao ? '<canvas class="va"></canvas>' : ''}<span class="ag"><svg viewBox="0 0 200 200" aria-hidden="true"><path d="M78 97.800 L108 97 L172 99.100 L181 100 L172 100.900 L108 103 L78 102.200Z" fill="${t.ag}"/></svg></span><svg class="cb" viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${escuro ? '#343B43' : '#4A525B'}"/><stop offset="1" stop-color="#0C0E11"/></linearGradient></defs><circle cx="100" cy="100" r="11.500" fill="url(#${id}h)" stroke="#000" stroke-opacity=".6"/></svg><span class="nm${img ? ' hl' : ''}"><b class="n1${centro === 'g' ? ' mr' : centro === 'r' ? ' r4' : ''}">—</b><small class="n2">${centro === 'v' ? 'km/h' : centro === 'r' ? 'rpm' : 'marcha'}</small>${pe ? `<em class="n3${pe === 'km' ? ' un' : pe === 'g' ? '' : ' un p-' + pe}">—</em>` : `<em class="n3 un">${e.rot}</em>`}</span></button>`,
    );
    this.el = pai.lastElementChild;
    this.agu = this.el.querySelector('.ag');
    this.n1 = this.el.querySelector('.n1');
    this.n2 = this.el.querySelector('.n2');
    this.n3 = this.el.querySelector('.n3');
    this.cv = this.el.querySelector('canvas');
    this.anel = new Anel(this.cv, {
      a0: this.A0,
      sw: this.SW,
      n: e.n,
      r: 47.3,
      esp: 4.6,
      folga: canal === 'r' ? 1.05 : 1.3,
    });
    if (vao)
      this.anelV = new Anel(this.el.querySelector('.va'), {
        a0: 53,
        sw: 74,
        n: NV,
        r: 47.3,
        esp: 4.6,
        folga: 1.1,
        janela: [0.19, 0.845, 0.62, 0.155],
      });
  }
  pintaVao() {
    if (!this.anelV) return;
    let f = null,
      cor = this.t.luz;
    if (this.vao === 'med') f = parteDaMedia();
    else {
      const t = tanque();
      f = t && t.f;
      if (f != null && f < 0.12) cor = COR.av;
    }
    const ac = f == null ? 0 : Math.max(1, Math.round(f * NV)),
      at = apagado(this.escuro);
    /* o ângulo cresce da direita para a esquerda, por isso o índice é invertido */
    this.anelV.pinta(ac + cor, i => (NV - 1 - i < ac ? cor : at));
  }
  poe({ x, y, d }) {
    Object.assign(this.el.style, { left: x + 'px', top: y + 'px', width: d + 'px', height: d + 'px' });
    this.el.style.setProperty('--d', d + 'px');
    this.anel.mede(d);
    this.pintaAnel();
    if (this.anelV) {
      this.anelV.mede(d);
      this.pintaVao();
    }
  }
  texto(q) {
    if (q === 'med') return leitura('med').t + ' km/l';
    if (q === 'tq') {
      const t = tanque();
      return t && t.aut != null ? milhar(t.aut) + ' km' : '';
    }
    if (q === 'km') {
      const a = viagem.atual;
      return a && a.dist >= 0.1 ? 'viagem ' + fx(a.dist, 1) + ' km' : '';
    }
    if (q === 'g') {
      const m = marcha();
      return m == null ? (le('r') == null || this.centro === 'g' ? '—' : '') : typeof m === 'number' ? m + 'ª' : m;
    }
    if (q === 'r') {
      const x = le('r');
      return x == null ? '—' : String(Math.round((this.canal === 'r' ? this.valor() : x) / 10) * 10);
    }
    const x = le(q);
    return fx(x, CANAIS[q].d);
  }
  valor() {
    return this.e.min + ((this.mola.x - this.A0) / this.SW) * (this.e.max - this.e.min);
  }
  numeros() {
    /* sem saber as relações do câmbio ainda, o centro mostra a rotação em vez de um traço */
    const so =
      this.centro === 'g' && le('r') != null && !tabela().t.length
        ? 'r'
        : this.centro === 'r' && Grande.calado && !this.vivo
          ? 'v'
          : this.centro;
    if (so !== this.so) {
      this.so = so;
      this.n2.textContent = { r: 'rpm', v: 'km/h', g: 'marcha' }[so];
      this.n1.classList.toggle('mr', so === 'g');
      this.n1.classList.toggle('r4', so === 'r');
    }
    const a = this.texto(so);
    if (a !== this.tx.a) this.n1.textContent = this.tx.a = a;
    if (this.pe) {
      const b = this.texto(this.pe);
      if (b !== this.tx.b) {
        this.tx.b = b;
        if (this.pe === 'tq' && b) this.n3.innerHTML = icone('bomba') + b;
        else this.n3.textContent = b;
      }
    }
  }
  pintaAnel(agora = 0) {
    const n = this.e.n,
      x = this.valor(),
      viva = le(this.canal) != null || this.varre,
      ac = viva ? Math.round(limita((x - this.e.min) / (this.e.max - this.e.min), 0, 1) * n) : 0,
      at = apagado(this.escuro);
    if (ac - 1 >= this.pico) {
      this.pico = ac - 1;
      this.picoT = agora;
    } else if (agora - this.picoT > 2500) this.pico = Math.max(ac - 1, this.pico - 1);
    if (this.canal === 'v') {
      this.anel.pinta(ac + '|' + this.pico, i => (i < ac || (i === this.pico && ac) ? this.t.luz : at));
      return;
    }
    const iv = Math.round(vermelho() / 100),
      it = Math.round(giroTroca() / 100),
      va = vermelhoApagado(this.escuro);
    this.anel.pinta(ac + '|' + this.pico + '|' + iv + '|' + it, i =>
      i < ac || (i === this.pico && ac) ? (i >= iv ? COR.al : i >= it ? COR.av : this.t.luz) : i >= iv ? va : at,
    );
    const troca = le('r') != null && le('r') >= giroTroca();
    if (troca !== this.troca) {
      this.troca = troca;
      this.el.classList.toggle('troca', troca);
    }
  }
  /** Um quadro. Devolve true enquanto precisa de outro. */
  quadro(dt, agora, varre) {
    const e = this.e,
      v = le(this.canal);
    this.varre = varre != null;
    const x = varre != null ? e.min + (e.max - e.min) * varre : v == null ? e.min : v,
      alvo = this.A0 + this.SW * limita((x - e.min) / (e.max - e.min), -0.01, 1.012);
    const mexe = this.mola.anda(alvo, dt);
    this.agu.style.transform = `rotate(${this.mola.x.toFixed(2)}deg)`;
    this.pintaAnel(agora);
    /* no modo silencioso o conta-giros só aparece perto da troca, e fica mais 3 segundos */
    if (this.acorda) {
      if ((le('r') || 0) >= giroAcorda()) this.vivoAte = agora + 3000;
      const viv = agora < this.vivoAte;
      if (viv !== this.vivo) {
        this.vivo = viv;
        this.el.classList.toggle('vivo', viv);
      }
    }
    if (agora - (this.nT || 0) > 90 || !mexe) {
      this.nT = agora;
      this.numeros();
      this.pintaVao();
    }
    return mexe || (agora - this.picoT < 2600 && this.pico > 0);
  }
}

/** Relógio pequeno: anel, símbolo ou desenho do tema, número grande e nome. Sem ponteiro, para o número mandar. */
export class Pequeno {
  constructor(pai, { lugar, canal, t, escuro }) {
    Object.assign(this, { lugar, canal, t, escuro });
    const c = (this.c = CANAIS[canal]),
      img = imagemMini(t, lugar),
      fn = EH_E46 && FAIXA_RELOGIO[canal];
    this.A0 = 145;
    this.SW = 250;
    this.mola = new Mola(0, 7);
    const an = x => this.A0 + this.SW * limita((x - c.min) / (c.max - c.min), 0, 1);
    const s = `<svg viewBox="0 0 200 200" aria-hidden="true">${img ? '' : `<g transform="translate(76 34) scale(2)" fill="none" stroke="${escuro ? '#8A929C' : '#56606B'}" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" class="sb">${tracos(c.i)}</g>`}${fn ? `<path d="${arco(an(fn[0]), an(fn[1]), 81)}" fill="none" stroke="${escuro ? '#FFFFFF' : '#0B0D10'}" stroke-opacity=".5" stroke-width="2.200" stroke-linecap="round"/>` : ''}</svg>`;
    pai.insertAdjacentHTML(
      'beforeend',
      `<button class="rel pq" data-ac="detalhe" data-d="${canal}" data-lugar="${lugar}" aria-label="${esc(c.n)}, ver detalhes">${img ? `<img src="${img}" alt=""${t.filtro ? ` style="filter:${t.filtro}"` : ''}>` : ''}${s}<canvas></canvas><span class="nm${img ? ' hl' : ''}"><b class="n1">—</b><small class="n2">${esc(c.c)} ${c.u}</small></span></button>`,
    );
    this.el = pai.lastElementChild;
    this.n1 = this.el.querySelector('.n1');
    this.n2 = this.el.querySelector('.n2');
    this.un = c.u;
    this.anel = new Anel(this.el.querySelector('canvas'), {
      a0: this.A0,
      sw: this.SW,
      n: 36,
      r: 46.5,
      esp: 6.2,
      folga: 1.8,
    });
  }
  poe({ x, y, d }) {
    Object.assign(this.el.style, { left: x + 'px', top: y + 'px', width: d + 'px', height: d + 'px' });
    this.el.style.setProperty('--d', d + 'px');
    this.anel.mede(d);
    this.quadro(0, 0);
  }
  quadro(dt, agora, varre) {
    const q = leitura(this.canal),
      v = q.x,
      c = this.c,
      f = varre != null ? varre : v == null ? 0 : limita((v - c.min) / (c.max - c.min), 0, 1),
      mexe = this.mola.anda(f, dt, 0.002),
      n = 36,
      ac = v == null && varre == null ? 0 : Math.max(v != null ? 1 : 0, Math.round(this.mola.x * n)),
      nv = varre != null ? '' : nivel(this.canal),
      at = apagado(this.escuro),
      lz = nv ? COR[nv] : this.t.luz;
    this.anel.pinta(ac + nv, i => (i < ac ? lz : at));
    if (nv !== this.nv) {
      this.nv = nv;
      this.el.classList.toggle('av', nv === 'av');
      this.el.classList.toggle('al', nv === 'al');
    }
    if (q.t !== this.tx) this.n1.textContent = this.tx = q.t;
    if (q.u !== this.un) {
      this.un = q.u;
      this.n2.textContent = c.c + ' ' + q.u;
    }
    return mexe;
  }
}
