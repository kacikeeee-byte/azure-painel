/* Modo Sport: o conta-giros manda. A escala começa embaixo e o ponteiro chega em pé, no alto, perto da hora de trocar.
   A marcha fica no centro; a velocidade sai pelo lado aberto do relógio. */
import { limita, fx } from '../../nucleo/util.js';
import { le } from '../../nucleo/estado.js';
import { F30 } from '../../nucleo/modelo.js';
import { caboAtual, elmAtual } from '../../carro/conexao.js';
import { vermelho, giroTroca, marcha } from '../../carro/motor.js';
import { tanque } from '../../carro/consumo.js';
import { imagem, fundo, camada, tom } from '../temas.js';
import { Anel, Mola, COR, apagado, vermelhoApagado } from './anel.js';
import { Barrinha, noLugar } from './barrinha.js';

const G = Math.PI / 180,
  A0 = 90 /* 0 rpm às 6 horas */,
  SW = 210 /* 6.000 rpm às 12 horas, 7.000 à 1 */,
  MAX = 7000,
  LEDS = 17;
const P = (a, r) => (100 + r * Math.cos(a * G)).toFixed(2) + ' ' + (100 + r * Math.sin(a * G)).toFixed(2);
const PADRAO = () => ({
  s0: F30 ? 'turbo' : 'agua',
  s1: F30 ? (semOleo() ? 'adm' : 'oleo') : caboAtual() ? 'oleo' : 'adm',
  s2: F30 ? 'agua' : 'bat',
  s3: 'med',
  s4: tanque() ? 'aut' : 'viagem',
});
const semOleo = () => !!elmAtual() && elmAtual().sup.size > 0 && !elmAtual().sup.has('5C');
let uid = 0;

export class Sport {
  constructor(pai, { ret, t, escuro }) {
    Object.assign(this, { ret, t, escuro });
    const id = 's' + ++uid,
      fd = escuro ? fundo(t) : null,
      img = imagem(t, 'r'),
      tk = escuro ? t.nu : '#0B0D10';
    let s = `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="${id}a" x1=".1" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#C9D0D7"/><stop offset=".35" stop-color="#5B646D"/><stop offset=".7" stop-color="#1B1F24"/><stop offset="1" stop-color="#7F8993"/></linearGradient></defs><path d="M${P(A0 - 2, 80.6)} A80.600 80.600 0 1 1 ${P(A0 + SW + 2, 80.6)}" fill="none" stroke="${escuro ? `url(#${id}a)` : '#0B0D10'}" stroke-width="1.500"/>`,
      n = '<svg class="nus" viewBox="0 0 200 200" aria-hidden="true">';
    for (let i = 0; i <= 28; i++) {
      const a = A0 + (SW * i) / 28,
        g = i % 4 === 0,
        m = i % 4 === 2;
      s += `<path d="M${P(a, g ? 69 : m ? 73 : 75.5)} L${P(a, 79)}" stroke="${tk}" stroke-width="${g ? 2.6 : 1.3}" stroke-opacity="${g ? 1 : 0.6}"/>`;
      if (g) {
        const [x, y] = P(a, 57.5).split(' ');
        n += `<text x="${x}" y="${y}" fill="${tk}" stroke="#000" stroke-width="${escuro ? 3.5 : 0}" stroke-opacity=".8" font-size="19" font-weight="700" text-anchor="middle" dominant-baseline="central">${i / 4}</text>`;
      }
    }
    pai.insertAdjacentHTML(
      'beforeend',
      `<div class="sp ${ret ? 'ep' : 'dt'}"><button class="spm" data-ac="detalhe" data-d="r" aria-label="Conta-giros, ver detalhes"><span class="spf">${fd ? camada(fd, t.luz) : '<i class="fd li"></i>'}${img && (fd || t.arte) ? `<img class="art${fd ? '' : ' so'}" src="${img}" alt=""${t.filtro ? ` style="filter:${t.filtro}"` : ''}>` : ''}</span>${s}</svg>${n}</svg><canvas></canvas><canvas class="led"></canvas><span class="ag"><svg viewBox="0 0 200 200" aria-hidden="true"><path d="M137 96.800L170 98.700L180.500 100L137 100Z" fill="${tom(t.ag, 0.34)}"/><path d="M137 103.200L170 101.300L180.500 100L137 100Z" fill="${tom(t.ag, -0.24)}"/></svg></span><b class="mar">—</b><small class="rot">—</small></button><button class="spv" data-ac="detalhe" data-d="v" aria-label="Velocidade, ver detalhes"><b>—</b><small>km/h</small></button><div class="spe"></div><div class="spd"></div></div>`,
    );
    this.el = pai.lastElementChild;
    const q = c => this.el.querySelector(c);
    this.m = q('.spm');
    this.agu = q('.ag');
    this.els = { mar: q('.mar'), rot: q('.rot'), vel: q('.spv b') };
    this.nus = [...this.el.querySelectorAll('.nus text')];
    this.tx = {};
    this.perto = -1;
    this.mola = new Mola(A0, 11);
    this.anel = new Anel(this.el.querySelector('canvas'), { a0: A0, sw: SW, n: 70, r: 43.2, esp: 5.2, folga: 0.8 });
    this.led = new Anel(q('.led'), { a0: 270 - 52, sw: 104, n: LEDS, r: 48.2, esp: 2.6, folga: 1.5 });
    this.pico = -1;
    this.picoT = 0;
    const p = PADRAO();
    this.it = ['s0', 's1', 's2'].map(l => new Barrinha(q('.spe'), { lugar: l, k: noLugar(l, p[l]) }));
    this.it.push(
      ...['s3', 's4'].map(l => new Barrinha(q('.spd'), { lugar: l, k: noLugar(l, p[l]), barra: false, classe: l })),
    );
  }
  canais() {
    return ['r', 'v', ...this.it.map(i => i.k)];
  }
  poe({ w, h }) {
    const st = this.el.style,
      r = this.ret;
    /* deitado, relógio e velocidade formam um bloco no centro; em pé, o relógio ocupa a largura */
    const D = Math.round(r ? Math.min(w * 1.02, h * 0.64) : Math.min(h, w * 0.5)),
      x = r ? (w - D) / 2 - D * 0.03 : (w - D * 1.27) / 2,
      y = r ? Math.max(0, (h - D) * 0.1) : (h - D) / 2;
    st.setProperty('--d', D + 'px');
    st.setProperty('--x', x + 'px');
    st.setProperty('--y', y + 'px');
    this.anel.mede(D);
    this.led.mede(D);
    if (r) {
      this.it.forEach(i => i.el.removeAttribute('style'));
      st.setProperty('--b', y + D * 1.02 + 'px');
    } else {
      /* as três leituras da esquerda acompanham a curva do relógio */
      const cx = x + D / 2,
        R = D * 0.5 + 12;
      [-0.31, 0.02, 0.35].forEach((f, i) => {
        const dir = cx - Math.sqrt(Math.max(0, R * R - (f * D) ** 2)),
          e = this.it[i].el.style;
        e.right = w - dir + 'px';
        e.top = h / 2 + f * D + 'px';
        e.width = Math.min(dir - 4, D * 0.44) + 'px';
      });
    }
    this.quadro(0, performance.now());
  }
  t1(k, v) {
    if (this.tx[k] !== v) this.els[k].textContent = this.tx[k] = v;
  }
  quadro(dt, agora, varre) {
    const r = le('r'),
      x = varre != null ? MAX * varre : (r ?? 0),
      mexe = this.mola.anda(A0 + SW * limita(x / MAX, -0.01, 1.02), dt),
      f = (this.mola.x - A0) / SW,
      viva = r != null || varre != null,
      ac = viva ? Math.round(limita(f, 0, 1) * 70) : 0,
      iv = Math.round(vermelho() / 100),
      gt = giroTroca(),
      it = Math.round(gt / 100),
      at = apagado(this.escuro),
      va = vermelhoApagado(this.escuro);
    this.agu.style.transform = `rotate(${this.mola.x.toFixed(2)}deg)`;
    if (ac - 1 >= this.pico) {
      this.pico = ac - 1;
      this.picoT = agora;
    } else if (agora - this.picoT > 2500) this.pico = Math.max(ac - 1, this.pico - 1);
    this.anel.pinta([ac, this.pico, iv, it].join(), i =>
      i < ac || (i === this.pico && ac) ? (i >= iv ? COR.al : i >= it ? COR.av : this.t.luz) : i >= iv ? va : at,
    );
    /* luzes de troca: acendem das pontas para o centro nos 2.000 rpm antes da troca */
    const l = r == null ? 0 : limita(Math.ceil(((r - (gt - 2000)) / 2000) * 9), 0, 9);
    this.led.pinta(l + '|' + this.t.luz, i => {
      const d = Math.min(i, LEDS - 1 - i);
      return d < l ? (d >= 7 ? COR.al : d >= 4 ? COR.av : this.t.luz) : at;
    });
    const tr = r != null && r >= gt;
    if (tr !== this.troca) {
      this.troca = tr;
      this.el.classList.toggle('troca', tr);
    }
    const q = f * 7,
      p = viva && Math.abs(q - Math.round(q)) < 0.42 ? Math.round(q) : -1;
    if (p !== this.perto) {
      if (this.nus[this.perto]) this.nus[this.perto].classList.remove('on');
      if (this.nus[p]) this.nus[p].classList.add('on');
      this.perto = p;
    }
    if (agora - (this.nT || 0) > 90 || !mexe) {
      this.nT = agora;
      const m = marcha();
      this.t1('mar', m == null ? '–' : String(m));
      this.t1('rot', r == null ? '— rpm' : Math.round((f * MAX) / 10) * 10 + ' rpm');
      this.t1('vel', fx(le('v')));
      if (agora - (this.bT || 0) > 200 || !dt) {
        this.bT = agora;
        this.it.forEach(i => i.pinta());
      }
    }
    return mexe || (agora - this.picoT < 2600 && this.pico > 0);
  }
}
