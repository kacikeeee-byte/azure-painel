/* A tela do painel: os modos, o estado da conexão e o laço de desenho.
   Um laço só, que dorme quando nada se mexe. */
import { $, limita, fx, milhar, hora, esc, deNoite } from '../../nucleo/util.js';
import { ouve, emite } from '../../nucleo/eventos.js';
import { aj, salvaAj, EH_E46, PERFIL, F30 } from '../../nucleo/armazem.js';
import { con, ehDemo } from '../../nucleo/estado.js';
import {
  rodizio,
  ligaVgate,
  ligaDemo,
  ligaCabo,
  desliga,
  tentaDeNovo,
  textoRegistro,
  gravacaoAtual,
  ligaReplay,
  elmAtual,
} from '../../carro/conexao.js';
import { LINK_BLUEFY, EH_IOS } from '../../carro/vgate.js';
import { temCabo } from '../../carro/ds2.js';
import { luzes } from '../../carro/vigias.js';
import { resumoAtual } from '../../carro/viagem.js';
import { gravando, comeca, para, tempoGravado } from '../../carro/gravador.js';
import { cronometro, copiaTexto } from '../../nucleo/util.js';
import { tela, atual, ir } from '../rotas.js';
import { icone } from '../icones.js';
import { acao, botao, diz, folhaAberta } from '../ui.js';
import { tema, temaNoite, fundo } from '../temas.js';
import { Grande, Pequeno } from './relogio.js';
import { Largo } from './largo.js';
import { Cantos } from './cantos.js';
import { comBase } from './leitura.js';
import { tanque, media } from '../../carro/consumo.js';
import { Digital, Foco } from './digital.js';
import { Mapa, zoomMapa } from './mapa.js';
import { Sport } from './sport.js';
import { Race } from './race.js';
import { Custom } from './custom.js';

/** Os modos mudam só o que aparece na tela. Nenhum mexe no carro. */
export const MODOS = [
  ['classic', 'Classic', 'Relógios de ponteiro'],
  ['sport', 'Sport', 'Conta-giros no centro e luzes de troca'],
  ['race', 'Race', 'Telemetria de pista, volta e força G'],
  ['digital', 'Digital', 'Arcos, Lâminas ou blocos de números'],
  ['night', 'Night', 'Só a velocidade acesa; o resto volta quando sai do normal'],
  ['focus', 'Focus', 'Três números grandes'],
  ['hud', 'HUD', 'Espelhado, para refletir no para-brisa'],
  ['custom', 'Custom', 'O painel que você montar'],
  ['mapa', 'Mapa', 'Mapa, rota e limite da via'],
];
const LUGARES = ['agua', 'bat', 'adm', 'carga', 'acel', 'avanco'];
let pecas = [],
  pg = null,
  modo = null,
  es = 'classico',
  raf = 0,
  ant = 0,
  varre = null,
  W = 0,
  H = 0,
  montado = false;
export const escuroAgora = () =>
  aj.claro === 'escuro' || (aj.claro === 'auto' && !matchMedia('(prefers-color-scheme: light)').matches);
const ret = () => H > W;

/* ---------- laço ---------- */
/* Celular quente ou fraco não segura 60 quadros por segundo e esquenta mais tentando. Seis segundos seguidos abaixo
   de 40 e o painel passa a 30, sem sombras. Volta a tentar depois de 10 minutos. */
export const folego = { leve: false, ms: 0, t: 0 };
function mede60(passo, t) {
  if (passo > 200) return;
  folego.ms += (passo - folego.ms) * 0.05;
  if (folego.leve ? t - folego.t < 600000 : folego.ms < 25) {
    if (!folego.leve) folego.t = t;
    return;
  }
  if (!folego.leve && t - folego.t < 6000) return;
  folego.leve = !folego.leve;
  folego.t = t;
  folego.ms = 0;
  document.body.classList.toggle('leve', folego.leve || !!aj.economia);
}
function quadro(t) {
  raf = 0;
  const passo = ant ? t - ant : 0;
  if ((aj.economia || folego.leve) && passo && passo < 29) {
    raf = requestAnimationFrame(quadro);
    return;
  }
  if (passo && !aj.economia) mede60(passo, t);
  const dt = Math.min(0.1, passo / 1000);
  ant = t;
  let f = null;
  if (varre != null) {
    const k = (t - varre) / 1500;
    if (k >= 1) varre = null;
    else f = k < 0.5 ? 1 - (1 - k * 2) ** 3 : 1 - ((k - 0.5) * 2) ** 2 * (3 - 2 * (k - 0.5) * 2);
  }
  let mexe = varre != null;
  for (const p of pecas) mexe = p.quadro(dt, t, f) || mexe;
  if (mexe) agenda();
  else ant = 0;
}
function agenda() {
  if (!raf && montado && document.visibilityState === 'visible') raf = requestAnimationFrame(quadro);
}
ouve('dado', agenda);
ouve('segundo', agenda);
ouve('gps', agenda);
ouve('conexao', agenda);
document.addEventListener('visibilitychange', () => {
  ant = 0;
  agenda();
});
/** Os ponteiros vão até o fim e voltam, como ao ligar a ignição da E46. */
function varredura() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  varre = performance.now();
  agenda();
}
ouve('entrou', calado => {
  /* só agora se sabe o que a central informa */
  if (F30 && montado) monta();
  if (!calado || ehDemo()) varredura();
});

/* ---------- montagem ---------- */
/** O HUD espelha a tela para refletir no para-brisa, só com leituras ao vivo: parado, é preciso ler os botões. */
const espelha = () => document.body.classList.toggle('hud', montado && modo === 'hud' && con.estado === 'on');
/* Night, como o Night Panel da Saab: só a velocidade acesa, e cada relógio volta quando sai do normal.
   Vale com a barra de baixo escondida: tocar na tela mostra tudo por alguns segundos. */
let dispensa = false; /* outro modo escolhido à mão numa noite em que o Night entra sozinho */
/** Modo que está valendo: o escolhido, ou o Night quando ele entra sozinho à noite. */
function modoAgora() {
  const m = MODOS.some(x => x[0] === aj.modo) ? aj.modo : 'classic';
  if (!deNoite()) dispensa = false;
  const troca = ['classic', 'sport', 'race', 'digital', 'custom'].includes(m);
  return aj.nightSozinho && troca && deNoite() && !dispensa && con.estado === 'on' ? 'night' : m;
}
function cala() {
  const p = $('.painel');
  if (!p) return;
  if (montado && modo && modoAgora() !== modo) {
    monta();
    return;
  }
  const c = montado && modo === 'night' && con.estado === 'on';
  p.classList.toggle('quieto', c);
  if (!c) p.classList.remove('giro');
  Grande.calado = c && document.body.classList.contains('imerso');
}
/* na F30 o turbo e o óleo entram nos relógios pequenos; central que não informa o óleo mostra a carga no lugar */
const semOleo = () => !!elmAtual() && elmAtual().sup.size > 0 && !elmAtual().sup.has('5C');
const DA_F30 = { bat: 'oleo', carga: 'turbo', acel: 'bat', avanco: 'acel' };
const padraoDe = l => {
  const k = (F30 && DA_F30[l]) || l;
  return F30 && k === 'oleo' && semOleo() ? 'carga' : k;
};
const leituraDe = l => (aj.troca || {})[l] || padraoDe(l);
function clima() {
  const t = modo === 'night' ? temaNoite() : tema(),
    claro = !escuroAgora() && !t.arte && t.id !== 'noturno' && !t.sofundo && !fundo(t);
  const p = $('.painel');
  p.classList.toggle('claro', claro);
  p.style.setProperty('--luz', t.luz);
  p.style.setProperty('--ponteiro', t.ag);
  p.style.setProperty('--nu', claro ? '#0B0D10' : t.nu);
  return { t, escuro: !claro };
}
function monta() {
  const pal = $('#palco');
  if (!pal) return;
  for (const p of pecas) if (p.sai) p.sai();
  pecas = [];
  pal.innerHTML = '';
  modo = modoAgora();
  es = modo === 'digital' && aj.digital !== 'blocos' ? aj.digital : 'classico';
  pg =
    {
      classic: 'relogios',
      night: 'relogios',
      focus: 'foco',
      hud: 'foco',
      digital: es === 'classico' ? 'digital' : 'relogios',
    }[modo] || modo;
  const c = clima(),
    r = ret(),
    P = document.querySelector('.painel');
  pal.dataset.pg = P.dataset.pg = pg;
  pal.dataset.modo = P.dataset.modo = modo;
  P.classList.toggle('largo', es !== 'classico');
  espelha();
  if (pg === 'digital') pecas = [new Digital(pal, { ret: r })];
  else if (pg === 'foco') pecas = [new Foco(pal)];
  else if (pg === 'mapa') pecas = [new Mapa(pal, c)];
  else if (pg === 'sport') pecas = [new Sport(pal, { ret: r, ...c })];
  else if (pg === 'race') pecas = [new Race(pal, { ret: r, ...c })];
  else if (pg === 'custom') pecas = [new Custom(pal, c)];
  else if (es !== 'classico')
    pecas = [
      new Largo(pal, { tipo: es, ret: r, ...c }),
      new Cantos(pal, r ? ['b0', 'b1', 'b2'] : ['c0', 'c1', 'c2', 'c3']),
    ];
  else {
    pecas = r
      ? [
          new Grande(pal, {
            canal: aj.heroi === 'v' ? 'v' : 'r',
            centro: aj.heroi === 'v' ? 'r' : 'v',
            pe: 'g',
            vao: 'med',
            ...c,
          }),
        ]
      : [
          new Grande(pal, { canal: 'v', centro: 'v', ...(tanque() ? { pe: 'tq', vao: 'tq' } : { pe: 'km' }), ...c }),
          new Grande(pal, { canal: 'r', centro: 'g', pe: 'med', vao: 'med', ...c }),
        ];
    /* no Night sobra só o número da velocidade, que fica no primeiro */
    pecas[0].el.classList.add('qv');
    pecas[r ? 0 : 1].acorda = true;
    for (const l of LUGARES) pecas.push(new Pequeno(pal, { lugar: l, canal: leituraDe(l), ...c }));
    if (r) pecas.push(new Cantos(pal, ['p0', 'p1']));
    pal.insertAdjacentHTML('beforeend', '<div class="regua" aria-hidden="true"></div>');
  }
  const vis =
    pg !== 'relogios'
      ? pecas[0].canais()
      : es !== 'classico'
        ? ['r', 'v', 'agua', 'bat', ...pecas[1].canais()]
        : ['r', 'v', 'med', ...LUGARES.map(leituraDe), ...(r ? pecas[7].canais() : [])];
  rodizio.visiveis = comBase(vis);
  marcaModo();
  cala();
  arruma();
}
function arruma() {
  const pal = $('#palco'),
    luz = $('#luzes');
  if (!pal || !pecas.length) return;
  luz.style.top = '';
  const w = pal.clientWidth,
    h = pal.clientHeight;
  if (w < 50 || h < 50) return;
  if (pg !== 'relogios') {
    pecas.forEach(p => p.poe({ w, h }));
    agenda();
    return;
  }
  if (es !== 'classico') {
    if (!ret()) {
      const f = Math.round(limita(Math.min(h * 0.078, w * 0.028), 21, 46)),
        nome = Math.max(13, f * 0.55);
      pecas[0].poe({ w, h, canto: { w: nome * 8.2 + 10, h: (f + nome) * 1.12 + 6 } });
      pecas[1].poe({ f });
    } else {
      /* em pé: relógio e fila de leituras formam um bloco só, no meio da tela */
      const fila = 60,
        alto = pecas[0].altura(w),
        falta = h - fila - alto,
        /* com um aviso na tela o relógio encolhe um pouco antes de a fila de leituras sair */
        cabe = falta >= -alto * 0.3,
        sobra = Math.max(0, falta),
        cima = sobra * 0.36;
      pecas[0].poe({ w, h: !cabe ? h : falta < 0 ? h - fila : alto + 2 * cima });
      const fundo = Math.max(2, h - cima - alto - Math.min(24, sobra * 0.1) - fila) + 'px';
      pecas[1].poe({
        f: 26,
        some: !cabe,
        onde: { b0: { bottom: fundo }, b1: { bottom: fundo }, b2: { bottom: fundo } },
      });
    }
    agenda();
    return;
  }
  const reg = pal.querySelector('.regua');
  let faixa = null;
  if (ret()) {
    /* pela tela, não pelo espaço: com um aviso aberto o espaço pode ficar mais largo que alto */
    const g = 8,
      D = Math.min(w, h * 0.6, 460),
      m = Math.min((w - 2 * g) / 3, (h - D - g * 1.5) / 2, 190),
      us = D + 2 * m + g,
      sob = h - us - g,
      cabe = sob > 70,
      folga = cabe ? sob - 52 : sob,
      y0 = Math.max(0, folga * (cabe ? 0.12 : 0.5)),
      lm = 3 * m + 2 * g,
      x0 = (w - lm) / 2,
      y1 = y0 + D + g + (cabe ? folga * 0.4 : 0);
    pecas[0].poe({ x: (w - D) / 2, y: y0, d: D });
    /* no Night o número cresce até ocupar a largura, sem encostar nos relógios pequenos */
    const cr = limita(Math.min((w * 0.8) / (D * 0.3), (y1 - 16) / (D * 0.215)), 1.2, 3);
    quieta(pecas[0].el, cr, Math.min(h * 0.42, y1 - 10 - D * 0.12 * cr) - y0 - D * 0.7);
    for (let i = 0; i < 6; i++)
      pecas[i + 1].poe({ x: x0 + (i % 3) * (m + g), y: y1 + Math.floor(i / 3) * (m + g), d: m });
    const lado = Math.max(2, (w - D) / 2 - 10) + 'px',
      baixo = h - y0 - D + 'px';
    pecas[7].poe({
      f: Math.round(D * 0.068),
      onde: { p0: { left: lado, bottom: baixo }, p1: { right: lado, bottom: baixo } },
    });
    if (cabe) faixa = [0, y1 + 2 * m + g + folga * 0.28, w, 52];
  } else {
    const g = Math.max(6, w * 0.01),
      m = Math.min((h - 2 * g) / 3, w * 0.155),
      larg = w - 2 * (m + g * 1.5),
      tem = h - Math.min(larg / 2, h) > 40,
      D = Math.min(h - (tem ? 42 : 0), (larg - g) / 2),
      y = Math.max(0, (h - D - (tem ? 42 : 0)) / 2),
      cx = w / 2,
      ym = Math.max(0, (h - 3 * m - 2 * g) / 2),
      dx = Math.min(g / 2 + (larg - g - 2 * D) * 0.18, 40);
    pecas[0].poe({ x: cx - dx - D, y, d: D });
    /* sozinho, o número vai para o meio da tela; quando o conta-giros volta, ele dá lugar */
    quieta(pecas[0].el, 2.3, -D * 0.19, dx + D / 2);
    pecas[1].poe({ x: cx + dx, y, d: D });
    for (let i = 0; i < 6; i++) {
      const e = i < 3,
        lado = (larg - 2 * D - 2 * dx) / 4;
      pecas[i + 2].poe({
        x: e ? Math.max(0, cx - dx - D - m - g * 1.5 - lado) : Math.min(w - m, cx + dx + D + g * 1.5 + lado),
        y: ym + (i % 3) * (m + g),
        d: m,
      });
    }
    if (tem) faixa = [cx - larg / 2, y + D + 6, larg, 38];
    luz.style.top = pal.offsetTop + y + D - 32 + 'px'; /* no vão entre os dois relógios, embaixo */
  }
  reg.hidden = !faixa;
  if (faixa)
    Object.assign(reg.style, {
      left: faixa[0] + 'px',
      top: faixa[1] + 'px',
      width: faixa[2] + 'px',
      height: faixa[3] + 'px',
    });
  regua();
  agenda();
}
/** Quanto o número da velocidade cresce e sobe no Night. */
function quieta(e, escala, sobe, anda = 0) {
  e.style.setProperty('--qx', anda.toFixed(1) + 'px');
  e.style.setProperty('--qs', escala.toFixed(2));
  e.style.setProperty('--qy', sobe.toFixed(1) + 'px');
}
function regua() {
  const e = $('.regua');
  if (!e || e.hidden) return;
  const larga = !ret() && e.clientWidth > 620;
  const v = resumoAtual(),
    t = tanque(),
    L = [
      ['Viagem', v ? fx(v.dist, 1) + ' km' : '—'],
      ...(ret() ? [] : [[larga ? 'Consumo médio' : 'Média', media() == null ? '—' : fx(media(), 1) + ' km/l']]),
      ...(ret() && t ? [['Autonomia', t.aut != null ? milhar(t.aut) + ' km' : '—']] : []),
      ['Hora', hora(Date.now())],
    ],
    h = L.map(([n, x]) => `<span><small>${n}</small><b>${x}</b></span>`).join('');
  if (e.dataset.h !== h) {
    e.dataset.h = h;
    e.innerHTML = h;
  }
}

/* ---------- linha de estado e conexão ---------- */
const ERROS = {
  nav: [
    'Este navegador não acessa o Bluetooth',
    EH_IOS
      ? 'No iPhone, só o aplicativo Bluefy conversa com o Vgate. Ele é grátis na App Store.'
      : 'Abra este endereço no Chrome do Android ou do computador.',
  ],
  lista: [
    'Nenhum adaptador escolhido',
    'Procure por IOS-Vlink. Se não aparece, feche outros aplicativos de OBD, recoloque o Vgate e confira a permissão de Bluetooth do navegador.',
  ],
  bt: ['O Bluetooth não conectou', 'Tire o Vgate da tomada, espere 5 segundos, recoloque e tente de novo.'],
  canal: ['O adaptador não respondeu', 'O Bluetooth abriu, mas o Vgate não respondeu. Tire e recoloque ele na tomada.'],
  aparelho: ['Esse aparelho não é um adaptador OBD', 'Escolha o IOS-Vlink na lista.'],
  carro: ['O carro não respondeu', 'Ligue a ignição e tente de novo.'],
  perdeu: ['A conexão com o Vgate caiu', 'Tentei várias vezes. Confira se ele está encaixado e se a luz está acesa.'],
  semcabo: ['Este navegador não acessa cabos USB', 'Use o Chrome ou o Edge no computador.'],
  cabo: ['O cabo não abriu', 'Feche o INPA e outros programas que usam o cabo, e tente de novo.'],
  ms42: [
    'A MS42 não respondeu pelo cabo',
    'Confira a ignição ligada, a chave do cabo na posição dos pinos 7 e 8, e o driver FTDI.',
  ],
  cabosolto: ['O cabo desconectou', 'Confira o encaixe no carro e no computador.'],
};
const PASSOS = [
  ['bt', 'Bluetooth'],
  ['canal', 'Adaptador'],
  ['carro', 'Carro'],
];
function rotulo() {
  const f =
    {
      vgate: /v-?link|v-?gate/i.test(con.nome || 'Vgate') ? 'Vgate' : con.nome,
      cabo: 'Cabo',
      demo: 'Demonstração',
      replay: 'Gravação',
    }[con.fonte] || '';
  return {
    off: 'Desconectado',
    escolha: 'Escolhendo',
    conectando: 'Conectando',
    voltando: 'Reconectando',
    semcarro: 'Ignição desligada',
    on:
      con.fonte === 'demo' ? 'Demonstração' : con.fonte === 'replay' ? 'Gravação' : con.hz ? `${f} ${fx(con.hz)}/s` : f,
  }[con.estado];
}
function cartaz() {
  const e = $('#cartaz');
  if (!e) return;
  const s = con.estado;
  let h = '';
  const demo = botao('Demonstração', 'demo', { tipo: 'txt' }),
    cabo = temCabo() ? botao('Cabo USB', 'cabo', { tipo: 'txt', i: 'cabo' }) : '';
  if (s === 'off' && con.erro) {
    const [t, d] = ERROS[con.erro] || ['Não conectou', 'Tente de novo.'],
      b =
        con.erro === 'nav' && EH_IOS
          ? `<a class="bt pri" href="${esc(LINK_BLUEFY())}"><span>Abrir no Bluefy</span></a>${botao('Copiar endereço', 'copiaEnd', { tipo: 'txt' })}`
          : con.erro === 'nav'
            ? botao('Copiar endereço', 'copiaEnd', { tipo: 'pri' })
            : botao(
                'Tentar de novo',
                ['cabo', 'ms42', 'cabosolto', 'semcabo'].includes(con.erro)
                  ? 'cabo'
                  : ['bt', 'canal', 'carro', 'perdeu'].includes(con.erro)
                    ? 'deNovo'
                    : 'vgate',
                { tipo: 'pri' },
              ) + botao('Copiar registro', 'copiaReg', { tipo: 'txt' });
    h = `<div class="cz er"><div><b>${t}</b><p>${d}</p></div><div class="bts">${b}${con.erro === 'nav' ? demo : ''}</div></div>`;
  } else if (s === 'off')
    h = `<div class="cz"><div class="bts">${botao('Conectar ao Vgate', 'vgate', { tipo: 'pri', i: 'bt' })}${cabo}${demo}</div></div>`;
  else if (s === 'escolha')
    h = `<div class="cz"><div><b>${con.fonte === 'cabo' ? 'Escolha o cabo na lista' : 'Escolha o IOS-Vlink na lista'}</b></div><div class="bts">${botao('Cancelar', 'desliga', { tipo: 'txt' })}</div></div>`;
  else if (s === 'conectando' && con.fonte !== 'demo') {
    const i = PASSOS.findIndex(p => p[0] === con.etapa);
    h =
      con.fonte === 'cabo'
        ? `<div class="cz"><div><b>Falando com a MS42</b></div><div class="bts">${botao('Cancelar', 'desliga', { tipo: 'txt' })}</div></div>`
        : `<div class="cz"><ol class="et">${PASSOS.map(([, n], j) => `<li class="${j < i ? 'ok' : j === i ? 'ja' : ''}">${j < i ? icone('certo') : '<i></i>'}${n}</li>`).join('')}</ol><div class="bts">${botao('Cancelar', 'desliga', { tipo: 'txt' })}</div></div>`;
  } else if (s === 'voltando')
    h = `<div class="cz"><div><b>Reconectando ao ${esc(con.nome || 'Vgate')}</b></div><div class="bts">${botao('Parar', 'desliga', { tipo: 'txt' })}</div></div>`;
  else if (s === 'semcarro')
    h = `<div class="cz"><div><b>Ligue a ignição</b><p>O Vgate está pronto${con.volt ? `. Bateria em ${fx(+con.volt, 1)} V` : ''}. O painel acende sozinho.</p></div><div class="bts">${botao('Desconectar', 'desliga', { tipo: 'txt' })}</div></div>`;
  else if (con.fonte === 'demo')
    h = `<div class="cz fina"><span>Valores simulados</span><div class="bts">${botao('Sair', 'desliga', { tipo: 'txt' })}</div></div>`;
  else if (con.fonte === 'replay')
    h = `<div class="cz fina rp"><button class="ib" data-ac="rpToca" aria-label="Tocar ou pausar">${icone('pausa')}</button><input id="rpPos" type="range" min="0" max="1000" value="0" aria-label="Posição"><output id="rpT">0:00</output>${botao('1×', 'rpVel', { tipo: 'txt' })}${botao('Sair', 'desliga', { tipo: 'txt' })}</div>`;
  if (e.dataset.h !== h) {
    e.dataset.h = h;
    e.innerHTML = h;
    e.hidden = !h;
    $('.painel').classList.toggle('aviso', !!h && !h.includes('cz fina'));
    requestAnimationFrame(() => mede(true));
    if (con.fonte === 'replay' && $('#rpPos'))
      $('#rpPos').oninput = x => {
        const R = gravacaoAtual();
        if (R) R.t = (R.fim * x.target.value) / 1000;
      };
  }
}
function cabeca() {
  const e = $('#estado');
  if (!e) return;
  const t = rotulo(),
    c =
      con.estado === 'on'
        ? con.fonte === 'demo' || con.fonte === 'replay'
          ? 'si'
          : 'ok'
        : con.estado === 'off'
          ? con.erro
            ? 'al'
            : ''
          : 'av',
    h = `<i class="pt ${c}"></i><span>${esc(t)}</span>`;
  if (e.dataset.h !== h) {
    e.dataset.h = h;
    e.innerHTML = h;
  }
  const l = $('#luzes'),
    L = luzes(),
    hl = L.map(
      ([i, n, tx, para]) =>
        `<button class="lu ${n}" data-ir="${para}" aria-label="${esc(tx)}">${icone(i)}${L.length === 1 && ret() ? `<span>${esc(tx)}</span>` : ''}</button>`,
    ).join('');
  if (l.dataset.h !== hl) {
    l.dataset.h = hl;
    l.innerHTML = hl;
  }
  const r = $('#rec'),
    on = !!gravando,
    pode = con.estado === 'on' && con.fonte !== 'replay';
  r.hidden = !pode && !on;
  const hr = on ? icone('parar') + `<span>${cronometro(tempoGravado())}</span>` : icone('gravar');
  if (r.dataset.h !== hr) {
    r.dataset.h = hr;
    r.innerHTML = hr;
    r.classList.toggle('on', on);
    r.setAttribute('aria-label', on ? 'Parar gravação' : 'Gravar leituras');
  }
}

/* ---------- barra que some ---------- */
let toque = 0;
const podeSumir = () => montado && con.estado === 'on' && !folhaAberta();
function mostraBarra() {
  toque = Date.now();
  if (document.body.classList.contains('imerso')) {
    document.body.classList.remove('imerso');
    cala();
    requestAnimationFrame(() => mede(true));
    return true;
  }
  return false;
}
ouve('segundo', () => {
  if (!montado) return;
  cabeca();
  cala();
  regua();
  if (podeSumir() && Date.now() - toque > 6000 && !document.body.classList.contains('imerso')) {
    document.body.classList.add('imerso');
    cala();
    requestAnimationFrame(() => mede(true));
  } else if (!podeSumir() && document.body.classList.contains('imerso')) mostraBarra();
});
/* o primeiro toque com a barra escondida só traz a barra de volta */
let engole = 0;
document.addEventListener(
  'pointerdown',
  e => {
    if (
      montado &&
      document.body.classList.contains('imerso') &&
      e.target.closest('.painel') &&
      !e.target.closest('#rec,.mpb,.lu,#cartaz')
    ) {
      if (mostraBarra()) engole = Date.now();
    }
    toque = Date.now();
  },
  true,
);
document.addEventListener(
  'click',
  e => {
    if (Date.now() - engole < 600) {
      e.stopPropagation();
      e.preventDefault();
      engole = 0;
    }
  },
  true,
);

/* ---------- deslizar entre páginas ---------- */
let sw = null;
document.addEventListener(
  'pointerdown',
  e => {
    sw =
      montado && e.target.closest('#palco') && !e.target.closest('.mpb')
        ? { x: e.clientX, y: e.clientY, t: Date.now() }
        : null;
  },
  true,
);
document.addEventListener(
  'pointerup',
  e => {
    if (!sw) return;
    const dx = e.clientX - sw.x,
      dy = e.clientY - sw.y,
      t = Date.now() - sw.t;
    sw = null;
    if (t > 700 || Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    engole = Date.now();
    const i = MODOS.findIndex(p => p[0] === modo),
      j = limita(i + (dx < 0 ? 1 : -1), 0, MODOS.length - 1);
    if (j !== i) vaiModo(MODOS[j][0], dx < 0 ? 'dir' : 'esq');
  },
  true,
);
/** Acende o modo em uso na faixa e traz ele para o meio dela. */
function marcaModo() {
  const f = $('.modos');
  if (!f) return;
  for (const b of f.children) b.setAttribute('aria-current', b.dataset.d === modo);
  const b = f.querySelector('[aria-current=true]');
  if (b) f.scrollTo({ left: b.offsetLeft - (f.clientWidth - b.offsetWidth) / 2, behavior: 'auto' });
}
function vaiModo(p, lado) {
  if (aj.nightSozinho && deNoite()) dispensa = p !== 'night';
  aj.modo = p;
  salvaAj();
  if (!montado) return;
  monta();
  const pal = $('#palco');
  pal.classList.remove('dir', 'esq');
  if (lado) {
    void pal.offsetWidth;
    pal.classList.add(lado);
  }
}

function mede(forca) {
  const a = $('#app');
  if (!a) return;
  const w = innerWidth,
    h = innerHeight;
  const virou = h > w !== ret();
  W = w;
  H = h;
  document.body.classList.toggle('ret', h > w);
  if (montado) {
    if (virou) monta();
    else if (forca !== false) arruma();
  }
}
addEventListener('resize', () => mede(true));
ouve('tamanho', () => requestAnimationFrame(() => mede(true)));
addEventListener('orientationchange', () => setTimeout(() => mede(true), 250));
W = innerWidth;
H = innerHeight;
document.body.classList.toggle('ret', H > W);

acao({
  vgate: () => ligaVgate(),
  deNovo: () => tentaDeNovo(),
  demo: () => {
    ligaDemo();
  },
  cabo: () => ligaCabo(),
  desliga: () => desliga(),
  modo: (e, d) => {
    if (d !== modo) vaiModo(d);
  },
  copiaEnd: async () =>
    diz((await copiaTexto(location.href.split('#')[0])) ? 'Endereço copiado. Cole no Bluefy.' : 'Não consegui copiar.'),
  copiaReg: async () =>
    diz((await copiaTexto(textoRegistro())) ? 'Registro copiado. Cole no chat.' : 'Não consegui copiar.'),
  grava: async () => {
    if (gravando) {
      const r = await para();
      cabeca();
      diz(
        !r
          ? 'Gravação curta demais, não foi guardada.'
          : r.guardado
            ? 'Gravação guardada em Diagnóstico.'
            : 'Sem espaço: a gravação só dura até fechar o app.',
      );
      if (r) emite('gravou', r);
    } else if (comeca()) {
      diz('Gravando. Toque de novo para parar.');
      cabeca();
    }
  },
  mapaMais: () => zoomMapa(1),
  mapaMenos: () => zoomMapa(-1),
  rpToca: () => {
    const R = gravacaoAtual();
    if (!R) return;
    if (R.t >= R.fim) R.t = 0;
    R.anda = !R.anda;
  },
  rpVel: e => {
    const R = gravacaoAtual();
    if (!R) return;
    R.vel = R.vel === 1 ? 2 : R.vel === 2 ? 4 : 1;
    e.querySelector('span').textContent = R.vel + '×';
  },
});
export function reve(s) {
  ligaReplay(s);
  if (aj.modo === 'mapa') aj.modo = 'classic';
}
ouve('replay', R => {
  const p = $('#rpPos');
  if (!p) return;
  if (document.activeElement !== p) p.value = (R.t / R.fim) * 1000;
  $('#rpT').textContent = cronometro(R.t);
  const b = $('[data-ac=rpToca]'),
    i = R.anda ? 'pausa' : 'toca';
  if (b.dataset.i !== i) {
    b.dataset.i = i;
    b.innerHTML = icone(i);
  }
});
ouve('conexao', () => {
  cartaz();
  cabeca();
  cala();
  espelha();
});
ouve('gravador', cabeca);
ouve('aviso', cabeca);
ouve('ajustes', k => {
  if (k === 'economia') document.body.classList.toggle('leve', folego.leve || !!aj.economia);
  if (
    montado &&
    [
      'tema',
      'cor',
      'agulha',
      'fundo',
      'modo',
      'digital',
      'custom',
      'night',
      'claro',
      'blocos',
      'foco',
      'troca',
      undefined,
    ].some(x => x === k || (x && String(k).startsWith(x)))
  )
    monta();
});
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
  emite('ajustes', 'claro');
});

tela('painel', {
  titulo: 'Painel',
  html: () =>
    `<section class="painel"><header class="es"><button id="estado" data-ac="estadoToque"></button><button id="rec" data-ac="grava" hidden></button></header><div id="luzes"></div><div id="palco"></div><div id="cartaz" hidden></div><nav class="modos" aria-label="Modos do painel">${MODOS.map(([k, n]) => `<button data-ac="modo" data-d="${k}">${n}</button>`).join('')}</nav></section>`,
  depois: () => {
    montado = true;
    toque = Date.now();
    cartaz();
    cabeca();
    monta();
    cala();
  },
  sai: () => {
    montado = false;
    Grande.calado = false;
    for (const p of pecas) if (p.sai) p.sai();
    pecas = [];
    document.body.classList.remove('imerso', 'hud');
    rodizio.visiveis = new Set();
    modo = null;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    ant = 0;
  },
});
acao({
  estadoToque: () => {
    if (con.estado === 'off') ligaVgate();
    else ir('ajustes/conexao');
  },
});
export { atual, EH_E46, PERFIL };
document.body.classList.toggle('leve', !!aj.economia);
