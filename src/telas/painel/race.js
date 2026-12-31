/* Modo Race: telemetria de pista. Faixa de giro na largura toda, marcha no centro, volta ou força G ao lado,
   quatro leituras que mudam de cor quando saem do normal e o traço dos últimos 20 segundos. */
import { limita, fx, sinal, volta as tempo } from '../../nucleo/util.js';
import { le, situacao } from '../../nucleo/estado.js';
import { F30 } from '../../nucleo/modelo.js';
import { caboAtual, elmAtual } from '../../carro/conexao.js';
import { vermelho, giroTroca, marcha } from '../../carro/motor.js';
import { vt, tempoVolta, delta, g, retomaG, paraG, temCurva } from '../../carro/pista.js';
import { quer, larga } from '../../carro/gps.js';
import { Mola, COR, apagado, vermelhoApagado } from './anel.js';
import { Barrinha, noLugar } from './barrinha.js';

const N = 70,
  JANELA = 20;
const PADRAO = () =>
  F30
    ? { t0: 'turbo', t1: elmAtual() && elmAtual().sup.size && !elmAtual().sup.has('5C') ? 'agua' : 'oleo', t2: 'adm', t3: 'avanco' }
    : { t0: 'agua', t1: caboAtual() ? 'oleo' : 'adm', t2: 'bat', t3: 'avanco' };

export class Race {
  constructor(pai, { ret, t, escuro }) {
    Object.assign(this, { t, escuro });
    pai.insertAdjacentHTML(
      'beforeend',
      `<div class="rc ${ret ? 'ep' : 'dt'}"><span class="rcf" aria-hidden="true"><canvas></canvas></span><span class="rcb pd" aria-hidden="true"><i><u></u></i><small>pedal</small></span><button class="rcv" data-ac="detalhe" data-d="v" aria-label="Velocidade, ver detalhes"><b>—</b><small>km/h</small></button><button class="rcg" data-ac="detalhe" data-d="r" aria-label="Marcha e rotação, ver detalhes"><b>—</b></button><button class="rcl" data-ir="desempenho/${vt.linha ? 'voltas' : 'forcag'}"></button><span class="rcb fr" aria-hidden="true"><i><u></u></i><small>freada</small></span><div class="rct"></div><div class="rcc" aria-hidden="true"><small><i></i>velocidade<i></i>pedal</small><canvas></canvas></div></div>`,
    );
    this.el = pai.lastElementChild;
    const q = c => this.el.querySelector(c);
    this.f = q('.rcf canvas');
    this.c = q('.rcc canvas');
    this.l = q('.rcl');
    this.els = { vel: q('.rcv b'), mar: q('.rcg b') };
    this.pd = q('.pd u');
    this.fr = q('.fr u');
    this.tx = {};
    this.mola = new Mola(0, 14);
    this.tr = [];
    const p = PADRAO();
    this.it = Object.keys(p).map(
      l => new Barrinha(q('.rct'), { lugar: l, k: noLugar(l, p[l]), barra: false, classe: 'tj' }),
    );
    /* voltas e força G só trabalham com alguma tela pedindo */
    vt.on = true;
    retomaG();
    if (vt.linha) quer('voltas');
  }
  sai() {
    vt.on = false;
    paraG();
    larga('voltas');
  }
  canais() {
    return ['r', 'v', 'acel', ...this.it.map(i => i.k)];
  }
  poe({ w, h }) {
    this.el.style.setProperty('--h', h + 'px');
    this.el.style.setProperty('--w', w + 'px');
    /* em tela pequena em pé o traço sai: as leituras valem mais */
    this.el.classList.toggle('min', h > w && h < 500);
    const d = Math.min(3, window.devicePixelRatio || 1);
    for (const c of [this.f, this.c]) {
      c.width = Math.round(c.clientWidth * d);
      c.height = Math.round(c.clientHeight * d);
    }
    this.d = d;
    this.sig = '';
    this.quadro(0, performance.now());
  }
  t1(k, v) {
    if (this.tx[k] !== v) this.els[k].textContent = this.tx[k] = v;
  }
  faixa(varre) {
    const viva = le('r') != null || varre != null,
      ac = viva ? Math.round(limita(this.mola.x, 0, 1) * N) : 0,
      iv = Math.round(vermelho() / 100),
      it = Math.round(giroTroca() / 100),
      sig = [ac, iv, it].join();
    if (sig === this.sig || !this.f.width) return;
    this.sig = sig;
    const c = this.f.getContext('2d'),
      W = this.f.width,
      H = this.f.height,
      num = Math.min(H * 0.3, 17 * this.d),
      alto = H - num - 3 * this.d,
      inc = alto * 0.28,
      p = (W - inc) / N,
      at = apagado(this.escuro),
      va = vermelhoApagado(this.escuro);
    c.clearRect(0, 0, W, H);
    for (let i = 0; i < N; i++) {
      const a = alto * (0.4 + 0.6 * (i / N) ** 1.5),
        x = i * p,
        s = (a / alto) * inc;
      c.fillStyle = i < ac ? (i >= it ? COR.al : i >= it - 7 ? COR.av : this.t.luz) : i >= iv ? va : at;
      c.beginPath();
      c.moveTo(x, alto);
      c.lineTo(x + s, alto - a);
      c.lineTo(x + s + p * 0.78, alto - a);
      c.lineTo(x + p * 0.78, alto);
      c.fill();
    }
    c.font = `700 ${Math.round(num * 0.92)}px B612, system-ui, sans-serif`;
    c.textBaseline = 'alphabetic';
    for (let k = 0; k <= 7; k++) {
      c.fillStyle = k * 10 <= ac ? this.t.nu || '#F2F5F7' : '#9BA4AE';
      c.textAlign = k ? (k === 7 ? 'right' : 'center') : 'left';
      c.fillText(String(k), k === 7 ? W - inc : k * 10 * p, H - this.d);
    }
  }
  traco(agora) {
    const v = le('v'),
      a = le('acel');
    this.tr.push([agora / 1000, v, a]);
    while (this.tr.length && agora / 1000 - this.tr[0][0] > JANELA) this.tr.shift();
    const cv = this.c;
    if (!cv.width || !cv.height) return;
    const c = cv.getContext('2d'),
      W = cv.width,
      H = cv.height,
      topo = Math.max(60, ...this.tr.map(q => q[1] || 0)) * 1.12,
      X = q => W - ((agora / 1000 - q[0]) / JANELA) * W,
      linha = (j, m) => {
        let on = false;
        c.beginPath();
        for (const q of this.tr) {
          if (q[j] == null) {
            on = false;
            continue;
          }
          const y = H - 2 * this.d - (q[j] / m) * (H - 4 * this.d);
          if (on) c.lineTo(X(q), y);
          else c.moveTo(X(q), y);
          on = true;
        }
      };
    c.clearRect(0, 0, W, H);
    c.lineJoin = 'round';
    c.strokeStyle = apagado(this.escuro);
    c.lineWidth = this.d;
    for (const f of [0.25, 0.5, 0.75]) {
      c.beginPath();
      c.moveTo(0, H * f);
      c.lineTo(W, H * f);
      c.stroke();
    }
    c.lineWidth = 2 * this.d;
    c.strokeStyle = COR.ok;
    linha(2, 100);
    c.stroke();
    c.lineWidth = 2.6 * this.d;
    c.strokeStyle = this.escuro ? '#F2F5F7' : '#0B0D10';
    linha(1, topo);
    c.stroke();
  }
  lado() {
    let h;
    if (vt.linha) {
      const te = tempoVolta(),
        d = delta();
      h = `<small>${te == null ? 'Passe pela linha' : 'Volta ' + (vt.voltas.length + 1)}</small><b class="tp">${te == null ? tempo(vt.voltas[0] ?? null) : tempo(te).replace(/\d$/, '')}</b><span class="${d == null ? '' : d <= 0 ? 'ok-t' : 'av-t'}">${d == null ? '&nbsp;' : sinal(d, 2) + ' s'}</span><small>${vt.melhor ? 'Melhor ' + tempo(vt.melhor.t) : 'Sem melhor volta'}</small>`;
    } else {
      const cv = temCurva(),
        m = cv ? Math.hypot(g.lat, g.lon) : Math.abs(g.lon),
        e = 38;
      if (!this.l.querySelector('.gb'))
        this.l.innerHTML = '<span class="gb"><i></i></span><span class="gt"><b></b><small class="px"></small></span>';
      this.l.querySelector('.gb i').style.transform =
        `translate(${(limita(cv ? g.lat : 0, -1.2, 1.2) * e).toFixed(1)}%, ${(limita(-g.lon, -1.2, 1.2) * e).toFixed(1)}%)`;
      const a = fx(m, 2) + ' g',
        b = `Freada ${fx(g.pk.f, 2)}<br>Saída ${fx(g.pk.a, 2)}${cv ? '' : '<br><u>Ligar sensor de curva</u>'}`;
      if (this.tx.g !== a + b) {
        this.tx.g = a + b;
        this.l.querySelector('.gt b').textContent = a;
        this.l.querySelector('.px').innerHTML = b;
      }
      return;
    }
    if (this.tx.l !== h) this.l.innerHTML = this.tx.l = h;
  }
  quadro(dt, agora, varre) {
    const r = le('r'),
      mexe = this.mola.anda(varre != null ? varre : limita((r ?? 0) / 7000, 0, 1), dt, 0.001);
    this.faixa(varre);
    const tr = r != null && r >= giroTroca();
    if (tr !== this.troca) {
      this.troca = tr;
      this.el.classList.toggle('troca', tr);
    }
    if (agora - (this.nT || 0) > 95 || !dt) {
      this.nT = agora;
      const m = marcha(),
        a = le('acel');
      this.t1('vel', fx(le('v')));
      this.t1('mar', m == null ? '–' : String(m));
      this.pd.style.transform = `scaleY(${limita((a ?? 0) / 100, 0, 1).toFixed(3)})`;
      this.fr.style.transform = `scaleY(${limita(-g.lon, 0, 1).toFixed(3)})`;
      this.traco(agora);
      this.lado();
      for (const i of this.it) i.pinta();
      /* motor frio: a água fica azul até 75 °C, como num painel de aquecimento */
      const frio = situacao() !== 'off' && (le('agua') ?? 99) < 75;
      if (frio !== this.frio) {
        this.frio = frio;
        for (const i of this.it) i.el.classList.toggle('fr', frio && (i.k === 'agua' || i.k === 'oleo'));
      }
    }
    return mexe;
  }
}
