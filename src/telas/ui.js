/* Peças de interface. Cada uma devolve HTML; os toques são tratados num lugar só. */
import { $, $$, esc, limita, fx } from '../nucleo/util.js';
import { emite, ouve } from '../nucleo/eventos.js';
import { aj, salvaAj } from '../nucleo/armazem.js';
import { icone } from './icones.js';
import { ir, volta, abre } from './rotas.js';
import { con } from '../nucleo/estado.js';

export const acoes = {};
/** Registra ações: acao({ apagar(el, dado) {…} }). */
export const acao = o => {
  /* dois donos para o mesmo nome: o segundo calaria o primeiro sem ninguém perceber */
  for (const k in o) if (acoes[k]) console.error('[azure] ação repetida: ' + k);
  return Object.assign(acoes, o);
};
export function mudaAj(k, v) {
  const p = k.split('.'),
    u = p.pop();
  let o = aj;
  for (const x of p) o = o[x] = o[x] || {};
  o[u] = v;
  salvaAj();
  emite('ajustes', k);
}
const leAj = k => k.split('.').reduce((o, x) => (o == null ? o : o[x]), aj);

const at = o =>
  Object.entries(o)
    .filter(([, v]) => v != null && v !== false)
    .map(([k, v]) => ` ${k}="${esc(v === true ? '' : v)}"`)
    .join('');
export const botao = (t, ac, { tipo = 'sec', i, dado, ir: para, off } = {}) =>
  `<button class="bt ${tipo}"${at({ 'data-ac': ac, 'data-d': dado, 'data-ir': para, disabled: off })}>${i ? icone(i) : ''}<span>${t}</span></button>`;
/** Linha de lista: título, detalhe, valor, estado; vira botão quando leva a algum lugar. */
export function linha({ t, d, v, st, i, ir: para, ac, dado, vivo, segue, dentro = '' }) {
  const b = para || ac,
    c = `${i ? `<span class="li">${icone(i)}</span>` : ''}${st != null ? `<i class="pt ${st}"></i>` : ''}<span class="lt"><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span>${v != null || vivo ? `<span class="lv"${at({ 'data-vivo': vivo })}>${v ?? '—'}</span>` : ''}${dentro}${b && segue !== false ? icone('segue', 'sg') : ''}`;
  return b
    ? `<button class="ln"${at({ 'data-ir': para, 'data-ac': ac, 'data-d': dado })}>${c}</button>`
    : `<div class="ln">${c}</div>`;
}
export const lista = L => `<div class="lista">${L.filter(Boolean).join('')}</div>`;
export const secao = (t, h, d = '') =>
  `<section class="bloco">${t ? `<h2>${t}</h2>` : ''}${d ? `<p class="ds">${d}</p>` : ''}${h}</section>`;
export const chave = (k, t, d) => {
  const v = !!leAj(k);
  return `<button class="ln" role="switch" aria-checked="${v}" data-sw="${k}"><span class="lt"><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span><i class="cv"></i></button>`;
};
/** Escolha entre poucas opções. Grava em aj[k], ou chama a ação `ac`. */
export const opcoes = (k, L, { ac, valor } = {}) => {
  const v = valor !== undefined ? valor : leAj(k);
  return `<div class="op" role="radiogroup">${L.map(([x, n]) => `<button role="radio" aria-checked="${String(x) === String(v)}"${at(ac ? { 'data-ac': ac, 'data-d': x } : { 'data-op': k, 'data-v': x })}>${n}</button>`).join('')}</div>`;
};
export const passo = (k, t, { min, max, de = 1, u = '', d = 0, dica } = {}) =>
  `<div class="ln"><span class="lt"><b>${t}</b>${dica ? `<small>${dica}</small>` : ''}</span><span class="ps" data-ps="${k}" data-min="${min}" data-max="${max}" data-de="${de}" data-dc="${d}" data-u="${esc(u)}"><button aria-label="Diminuir">${icone('menos')}</button><output>${fx(leAj(k), d)}${u ? ' ' + u : ''}</output><button aria-label="Aumentar">${icone('mais')}</button></span></div>`;
export const campo = (id, t, { v = '', tipo = 'text', dica = '', max, passo: st } = {}) =>
  `<label class="cp"><span>${t}</span><input id="${id}"${at({ type: tipo === 'num' ? 'text' : tipo, inputmode: tipo === 'num' ? 'decimal' : null, value: v == null ? '' : v, placeholder: dica, maxlength: max, step: st, autocomplete: 'off' })}></label>`;
export const numero = id => {
  const e = $('#' + id);
  if (!e) return null;
  const x = parseFloat(
    e.value
      .replace(/\s/g, '')
      .replace(/\.(?=\d{3}(\D|$))/g, '')
      .replace(',', '.'),
  );
  return isNaN(x) ? null : x;
};
/** Barra de segmentos, a marca do app: tanque, revisão, nota. */
export const segs = (f, st = '', n = 24) => {
  const c = f == null ? 0 : f <= 0 ? 0 : Math.max(1, Math.round(limita(f, 0, 1) * n));
  return `<div class="sgs ${st}" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i${i < c ? ' class="a"' : ''}></i>`).join('')}</div>`;
};
export const vazio = (t, d, b = '') => `<div class="vz"><b>${t}</b><p>${d}</p>${b}</div>`;

/* ---------- mensagem curta ---------- */
let tm = null;
/** `extra`: HTML de um botão ao lado do texto. */
export function diz(t, ms = 3200, extra = '') {
  const m = $('#diz');
  m.textContent = t;
  if (extra) m.insertAdjacentHTML('beforeend', extra);
  m.classList.toggle('ac', !!extra);
  m.classList.add('v');
  clearTimeout(tm);
  tm = setTimeout(() => m.classList.remove('v', 'ac'), ms);
}

/* ---------- folha que sobe de baixo ---------- */
/* No iPhone o teclado cobre a página em vez de encolhê-la: a folha sobe junto, para o botão de salvar não ficar atrás dele. */
const vv = window.visualViewport;
if (vv) {
  const sobe = () => {
    const h = vv.scale > 1.05 ? 0 : Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop));
    document.documentElement.style.setProperty('--tec', h + 'px');
  };
  vv.addEventListener('resize', sobe);
  vv.addEventListener('scroll', sobe);
}
let aoFechar = null,
  foco = null;
export function folha(titulo, html, { fecha, larga } = {}) {
  const f = $('#folha');
  if (aoFechar) {
    const x = aoFechar;
    aoFechar = null;
    x();
  }
  $('#folhaC').className = 'fc' + (larga ? ' larga' : '');
  $('#folhaC').innerHTML =
    `<header><h2>${titulo}</h2><button class="ib" data-ac="fechaFolha" aria-label="Fechar">${icone('fecha')}</button></header><div class="fb">${html}</div>`;
  if (!f.classList.contains('v')) foco = document.activeElement;
  f.classList.add('v');
  f.inert = false;
  aoFechar = fecha || null;
  $('#folhaC').scrollTop = 0;
  return $('#folhaC .fb');
}
export const folhaAberta = () => $('#folha').classList.contains('v');
export function fechaFolha() {
  const f = $('#folha');
  if (!f.classList.contains('v')) return;
  f.classList.remove('v');
  f.inert = true;
  const x = aoFechar;
  aoFechar = null;
  if (x) x();
  if (foco && foco.focus) foco.focus({ preventScroll: true });
}
/** Pergunta antes de algo sem volta. */
export function confirma(titulo, texto, sim = 'Confirmar') {
  return new Promise(r => {
    let ok = false;
    folha(
      titulo,
      `<p>${texto}</p><div class="bts">${botao(sim, 'confirmaSim', { tipo: 'per' })}${botao('Cancelar', 'fechaFolha')}</div>`,
      { fecha: () => r(ok) },
    );
    acoes.confirmaSim = () => {
      ok = true;
      fechaFolha();
    };
  });
}

/** O que mostrar numa tela que precisa do carro. Com o Vgate já ligado, tocar em conectar derrubaria a conexão. */
export const pedeCarro = () =>
  `<span class="precisa">${con.estado === 'semcarro' ? 'Ligue a ignição. O adaptador já está conectado.' : ['escolha', 'conectando', 'voltando'].includes(con.estado) ? 'Conectando ao adaptador.' : con.fonte === 'replay' ? 'Saia da gravação para usar com o carro.' : botao('Conectar ao Vgate', 'vaiConectar', { tipo: 'pri', i: 'bt' })}</span>`;
let estAnt = '';
ouve('conexao', () => {
  if (con.estado === estAnt) return;
  estAnt = con.estado;
  if ($('.pagina .precisa') && !folhaAberta() && $('#cheia').hidden) abre();
});

/* ---------- toques ---------- */
export function iniciaUi() {
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-ac],[data-ir],[data-volta],[data-sw],[data-op],[data-ps] button');
    if (!a || a.disabled) {
      if (e.target.id === 'folha') fechaFolha();
      return;
    }
    const s = a.dataset;
    if (s.volta != null) {
      volta();
      return;
    }
    if (s.ir) {
      fechaFolha();
      ir(s.ir);
      return;
    }
    if (s.sw) {
      const v = a.getAttribute('aria-checked') !== 'true';
      a.setAttribute('aria-checked', v);
      mudaAj(s.sw, v ? 1 : 0);
      return;
    }
    if (s.op) {
      $$('[role=radio]', a.parentElement).forEach(b => b.setAttribute('aria-checked', b === a));
      mudaAj(s.op, /^-?\d+(\.\d+)?$/.test(s.v) ? +s.v : s.v);
      return;
    }
    const p = a.closest('[data-ps]');
    if (p && !s.ac) {
      const q = p.dataset,
        de = +q.de,
        x = limita(+((leAj(q.ps) || 0) + (a === p.firstElementChild ? -de : de)).toFixed(4), +q.min, +q.max);
      mudaAj(q.ps, x);
      $('output', p).textContent = fx(x, +q.dc) + (q.u ? ' ' + q.u : '');
      return;
    }
    const f = acoes[s.ac];
    if (f) f(a, s.d);
    else console.error('[azure] ação sem dono: ' + s.ac);
  });
  acao({ fechaFolha });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (folhaAberta()) fechaFolha();
    }
  });
  /* arrastar a folha para baixo fecha */
  let y0 = null;
  const c = $('#folhaC');
  c.addEventListener('pointerdown', e => {
    y0 =
      e.target.closest('header') || c.scrollTop <= 0
        ? e.target.closest('input,select,canvas,.ps')
          ? null
          : e.clientY
        : null;
  });
  c.addEventListener('pointerup', e => {
    if (y0 != null && e.clientY - y0 > 90 && c.scrollTop <= 0) fechaFolha();
    y0 = null;
  });
}
ouve('tela', () => fechaFolha());
