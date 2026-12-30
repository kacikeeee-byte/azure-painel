/* Anel de segmentos em canvas. Só redesenha quando algum segmento muda, então quase não gasta. */
const G = Math.PI / 180;
export class Anel {
  /** a0: ângulo do começo; sw: abertura; n: segmentos; r e esp em centésimos do lado; folga em graus.
      janela: [x, y, largura, altura] em partes do lado, para um arco pequeno não ocupar um canvas inteiro. */
  constructor(cv, { a0 = 135, sw = 270, n = 60, r = 47, esp = 5, folga = 1, janela = null }) {
    Object.assign(this, { cv, a0, sw, n, r, esp, folga, janela, D: 0, sig: '' });
    if (janela)
      ['left', 'top', 'width', 'height'].forEach((k, i) => {
        cv.style[k] = janela[i] * 100 + '%';
      });
  }
  mede(px) {
    const d = Math.min(3, window.devicePixelRatio || 1);
    this.D = Math.max(1, Math.round(px * d));
    const [, , w, h] = this.janela || [0, 0, 1, 1];
    this.cv.width = Math.round(this.D * w);
    this.cv.height = Math.round(this.D * h);
    this.sig = '';
  }
  /** cores: função i → cor. sig: texto que muda quando o desenho deve mudar. */
  pinta(sig, cor) {
    if (sig === this.sig || !this.D) return;
    this.sig = sig;
    const c = this.cv.getContext('2d'),
      D = this.D,
      m = D / 2,
      p = this.sw / this.n;
    if (this.janela) c.setTransform(1, 0, 0, 1, -this.janela[0] * D, -this.janela[1] * D);
    c.clearRect(0, 0, D, D);
    c.lineWidth = (this.esp / 100) * D;
    for (let i = 0; i < this.n; i++) {
      c.strokeStyle = cor(i);
      c.beginPath();
      c.arc(
        m,
        m,
        (this.r / 100) * D,
        (this.a0 + i * p + this.folga / 2) * G,
        (this.a0 + (i + 1) * p - this.folga / 2) * G,
      );
      c.stroke();
    }
  }
}
/** Segmentos ao longo de um caminho qualquer (arcos e lâminas dos painéis largos). */
export class Trilha {
  constructor({ pos, n, larg, folga = 0.22, corte = 0 }) {
    Object.assign(this, { pos, n, larg, folga, corte, sig: '' });
  }
  pinta(c, esc, cor) {
    for (let i = 0; i < this.n; i++) {
      const f = this.folga / this.n / 2,
        t0 = i / this.n + f,
        t1 = (i + 1) / this.n - f,
        a = this.pos(t0),
        b = this.pos(t1),
        w = this.larg / 2,
        k = this.corte;
      c.fillStyle = cor(i);
      c.beginPath();
      c.moveTo((a.x - a.nx * w - a.tx * k) * esc, (a.y - a.ny * w - a.ty * k) * esc);
      c.lineTo((a.x + a.nx * w + a.tx * k) * esc, (a.y + a.ny * w + a.ty * k) * esc);
      c.lineTo((b.x + b.nx * w + b.tx * k) * esc, (b.y + b.ny * w + b.ty * k) * esc);
      c.lineTo((b.x - b.nx * w - b.tx * k) * esc, (b.y - b.ny * w - b.ty * k) * esc);
      c.closePath();
      c.fill();
    }
  }
}
/** Mola do ponteiro: chega sem passar do ponto e não depende da taxa de quadros. */
export class Mola {
  constructor(x, w = 11) {
    this.x = x;
    this.v = 0;
    this.w = w;
  }
  /** Anda dt segundos em direção ao alvo. Devolve true enquanto ainda se mexe. */
  anda(alvo, dt, minimo = 0.02) {
    const w = this.w;
    let r = Math.min(dt, 0.1);
    while (r > 0) {
      const h = Math.min(r, 1 / 120),
        a = w * w * (alvo - this.x) - 2 * w * this.v;
      this.v += a * h;
      this.x += this.v * h;
      r -= h;
    }
    if (Math.abs(alvo - this.x) < minimo && Math.abs(this.v) < minimo * 4) {
      this.x = alvo;
      this.v = 0;
      return false;
    }
    return true;
  }
}
export const COR = { av: '#FFB020', al: '#FF453A', ok: '#3CCB7F' };
export const apagado = escuro => (escuro ? 'rgba(255,255,255,.12)' : 'rgba(11,13,16,.13)');
export const vermelhoApagado = escuro => (escuro ? 'rgba(255,69,58,.5)' : 'rgba(214,40,30,.42)');
