/* Imagem da viagem para compartilhar: o trajeto sem o mapa e sem as pontas, os números e, se a pessoa quiser, uma foto. */
import { $, fx, dura, limita, enviaArquivo } from '../nucleo/util.js';
import { EH_E46, PERFIL } from '../nucleo/armazem.js';
import { semPontas, comprimento } from '../carro/trajeto.js';
import { economia } from '../carro/economia.js';
import { distancia } from '../nucleo/util.js';
import { acao, botao, campo, folha, diz } from './ui.js';
import { linhaVel, corVel, teto } from './caminho.js';
import { tema, imagem } from './temas.js';
import { esc } from '../nucleo/util.js';

const W = 1080,
  H = 1350,
  M = 84;
let C = null; /* { v, t, foto, titulo, cv } */
const carrega = src =>
  new Promise(r => {
    const i = new Image();
    i.onload = () => r(i);
    i.onerror = () => r(null);
    i.src = src;
  });
const dataDe = d => {
  const t = new Date(d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  return t[0].toUpperCase() + t.slice(1);
};
/** Velocidade média em `n` pedaços iguais do caminho, de 0 a 1. */
export function perfil(P, n = 60) {
  const t = comprimento(P),
    s = Array(n).fill(0),
    q = Array(n).fill(0),
    mx = teto(P);
  let d = 0;
  P.forEach((p, i) => {
    if (i) d += distancia(P[i - 1], p);
    const k = Math.min(n - 1, Math.floor((d / (t || 1)) * n));
    s[k] += p[2];
    q[k]++;
  });
  let u = P[0][2];
  return s.map((x, i) => (u = q[i] ? x / q[i] : u) / mx);
}

/** Desenha a imagem num canvas de 1080 por 1350. */
export async function desenhaCartao({ v, t, foto, titulo }) {
  const T = tema(),
    P = t && semPontas(t.P),
    cv = document.createElement('canvas'),
    c = cv.getContext('2d'),
    f = (px, w = 700) => `${w} ${px}px B612, system-ui, sans-serif`;
  cv.width = W;
  cv.height = H;
  try {
    await Promise.all([document.fonts.load(f(40)), document.fonts.load(f(40, 400))]);
  } catch (e) {
    /* usa a letra do sistema */
  }
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  const arte = !foto && T.arte ? await carrega(imagem(T, 'r')) : null;
  if (foto) {
    const k = Math.max(W / foto.width, H / foto.height),
      w = foto.width * k,
      h = foto.height * k;
    c.drawImage(foto, (W - w) / 2, (H - h) / 2, w, h);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,.62)');
    g.addColorStop(0.24, 'rgba(0,0,0,.18)');
    g.addColorStop(0.5, 'rgba(0,0,0,.35)');
    g.addColorStop(0.74, 'rgba(0,0,0,.86)');
    g.addColorStop(1, 'rgba(0,0,0,.95)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  } else if (arte) {
    c.globalAlpha = P ? 0.34 : 0.9;
    c.filter = T.filtro || 'none';
    c.drawImage(arte, 170, 190, 740, 740);
    c.filter = 'none';
    c.globalAlpha = 1;
    const g = c.createRadialGradient(W / 2, 560, 180, W / 2, 560, 420);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, '#000');
    c.fillStyle = g;
    c.fillRect(0, 130, W, 860);
  }
  const tx = (s, x, y, fo, cor, al = 'left') => {
    c.font = fo;
    c.fillStyle = cor;
    c.textAlign = al;
    c.textBaseline = 'alphabetic';
    c.fillText(s, x, y);
    return c.measureText(s).width;
  };
  const apoio = foto ? '#D5DBE1' : '#9BA4AE';
  /* cabeçalho: o título da pessoa, ou a data */
  let px = 58;
  const tt = titulo || dataDe(v.d);
  c.font = f(px);
  while (px > 34 && c.measureText(tt).width > W - 2 * M) c.font = f((px -= 2));
  tx(tt, M, 130, f(px), '#F2F5F7');
  tx(`${titulo ? dataDe(v.d) + ', ' : ''}${EH_E46 ? 'BMW E46 323i' : PERFIL}`, M, 184, f(32, 400), apoio);

  /* o caminho, no maior tamanho que cabe */
  if (P) {
    const kx = Math.cos((P[0][0] * Math.PI) / 180),
      X0 = P.map(q => q[1] * kx),
      Y0 = P.map(q => -q[0]),
      a = Math.min(...X0),
      b = Math.max(...X0),
      e = Math.min(...Y0),
      g = Math.max(...Y0),
      k = Math.min(800 / (b - a || 1e-9), 560 / (g - e || 1e-9)),
      X = q => W / 2 + (q[1] * kx - (a + b) / 2) * k,
      Y = q => 548 + (-q[0] - (e + g) / 2) * k;
    c.save();
    c.shadowColor = T.luz;
    c.shadowBlur = 46;
    c.globalAlpha = 0.55;
    c.beginPath();
    P.forEach((q, i) => (i ? c.lineTo(X(q), Y(q)) : c.moveTo(X(q), Y(q))));
    c.strokeStyle = T.luz;
    c.lineWidth = 9;
    c.lineCap = c.lineJoin = 'round';
    c.stroke();
    c.restore();
    linhaVel(c, P, { X, Y, luz: T.luz, larg: 13, casca: 'rgba(0,0,0,.6)' });
    const pt = (q, cheio) => {
      c.beginPath();
      c.arc(X(q), Y(q), 15, 0, 7);
      c.fillStyle = cheio ? '#F2F5F7' : '#000';
      c.strokeStyle = cheio ? '#000' : '#F2F5F7';
      c.lineWidth = 6;
      c.fill();
      c.stroke();
    };
    pt(P[0], false);
    pt(P[P.length - 1], true);
  } else if (!foto && !arte) {
    /* sem trajeto: o aro do painel, cheio até a média da viagem */
    const n = 60,
      fr = limita((v.kml || 0) / 20, 0, 1) * n;
    c.lineWidth = 34;
    for (let i = 0; i < n; i++) {
      c.beginPath();
      c.arc(W / 2, 580, 280, ((135 + i * 4.5 + 0.7) * Math.PI) / 180, ((135 + (i + 1) * 4.5 - 0.7) * Math.PI) / 180);
      c.strokeStyle = i < fr ? T.luz : 'rgba(255,255,255,.12)';
      c.stroke();
    }
    tx(fx(v.kml, 1), W / 2, 626, f(150), '#F2F5F7', 'center');
    tx('km/l', W / 2, 690, f(40, 400), apoio, 'center');
  }

  /* números */
  const w1 = tx(fx(v.dist, 1), M - 6, 1046, f(172), '#F2F5F7');
  tx('km', M + w1 + 14, 1046, f(56, 400), apoio);
  const e = economia(v),
    N = [
      ['Tempo', dura(v.dur)],
      v.kml && ['Média', fx(v.kml, 1) + ' km/l'],
      e && ['Nota de economia', String(e.nota)],
    ].filter(Boolean),
    col = (W - 2 * M) / N.length;
  N.forEach(([n, x], i) => {
    tx(n, M + i * col, 1126, f(30, 400), apoio);
    tx(x, M + i * col, 1178, f(48), '#F2F5F7');
  });
  /* embaixo, a velocidade ao longo do caminho; sem trajeto, uma linha simples */
  if (P) {
    const B = perfil(P),
      q = (W - 2 * M) / B.length;
    B.forEach((x, i) => {
      const h = 5 + x * 56;
      c.fillStyle = corVel(T.luz, x);
      c.fillRect(M + i * q, 1290 - h, q * 0.66, h);
    });
  } else {
    c.fillStyle = T.luz;
    c.fillRect(M, 1284, 120, 6);
  }
  return cv;
}

async function pinta() {
  const eu = C;
  const cv = await desenhaCartao(C);
  if (C !== eu || !$('#ctI')) return;
  C.cv = cv;
  $('#ctI').src = cv.toDataURL('image/png');
}
export function abreCartao(v, t) {
  C = { v, t, foto: null, titulo: '', cv: null };
  const P = t && semPontas(t.P);
  folha(
    'Imagem da viagem',
    `<img id="ctI" class="cta" alt="Imagem com os números da viagem"><div class="bts">${botao('Compartilhar', 'mandaCartao', { tipo: 'pri', i: 'envia' })}<label class="bt sec"><input type="file" accept="image/*" id="ctF"><span id="ctN">Pôr uma foto</span></label></div>${campo('ctT', 'Título', { dica: esc(dataDe(v.d)), max: 32 })}<p class="ds">Se o botão não abrir nada, segure o dedo na imagem e salve em Fotos.${P ? ' O começo e o fim do trajeto ficam de fora, para não mostrar onde você mora.' : t ? ' O trajeto é curto demais para aparecer sem mostrar onde começa.' : ''}</p>`,
    {
      larga: true,
      fecha: () => {
        C = null;
      },
    },
  );
  $('#ctF').addEventListener('change', async x => {
    const a = x.target.files[0];
    if (!a || !C) return;
    const u = URL.createObjectURL(a),
      i = await carrega(u);
    URL.revokeObjectURL(u);
    if (!C) return;
    if (!i) {
      diz('Não consegui abrir essa foto.');
      return;
    }
    C.foto = i;
    $('#ctN').textContent = 'Trocar a foto';
    pinta();
  });
  let tm = null;
  $('#ctT').addEventListener('input', x => {
    clearTimeout(tm);
    tm = setTimeout(() => {
      if (!C) return;
      C.titulo = x.target.value.trim();
      pinta();
    }, 350);
  });
  pinta();
}
acao({
  async mandaCartao() {
    if (!C || !C.cv) return;
    const b = await new Promise(r => C.cv.toBlob(r, 'image/png'));
    const q = await enviaArquivo('azure-viagem.png', b, 'image/png', 'Minha viagem');
    if (q === 'baixado') diz('Imagem salva em Arquivos ou Transferências.', 5000);
  },
});
