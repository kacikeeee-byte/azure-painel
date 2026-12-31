/* Tudo que fica guardado no aparelho. Mesmas chaves da versão antiga (azp_…), para não perder viagens nem manutenção. */
import { MODELO, F30 } from './modelo.js';
export { MODELO, F30 };

const CARRO_PADRAO = MODELO.padrao,
  PRE = MODELO.pre;
const cru = {
  le(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  poe(k, v) {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch (e) {
      return false;
    }
  },
  tira(k) {
    try {
      localStorage.removeItem(k);
    } catch (e) {
      /* sem armazenamento */
    }
  },
};
/* o Azure F30 atende um carro só; quem quer vários usa o Azure */
export const PERFIL = (!F30 && cru.le('azp_perfil')) || CARRO_PADRAO;
/** Só o carro original usa as faixas normais do M52TU. */
export const EH_E46 = !F30 && PERFIL === CARRO_PADRAO;
/** O carro para o qual o app foi montado: valem os dados de fábrica. */
export const DE_FABRICA = PERFIL === CARRO_PADRAO;
/** Nome do carro nas telas, no relatório e na imagem da viagem. */
export const CARRO = DE_FABRICA ? MODELO.titulo : PERFIL;

/* chaves que cada carro guarda separado */
const POR_CARRO = new Set([
  'aj',
  'vigiaCat',
  'dino',
  'lenta',
  'viagens',
  'recordes',
  'abast',
  'testes',
  'guiados',
  'viagemAberta',
  'ultDtc',
  'ultPront',
  'ultFreeze',
  'ultSonda',
  'ultTermo',
  'ultAfer',
  'kAmost',
  'cfg',
  'linha',
  'melhorVolta',
  'batRep',
  'testesCarro',
  'pedalMin',
  'medCons',
  'consVel',
  'consHist',
  'tanqueReal',
  'trajAberto',
  'tjs',
  'histAvisos',
  'guardianDito',
]);
const chave = k => (DE_FABRICA || !POR_CARRO.has(k) ? PRE + k : PRE + PERFIL + '__' + k);

export function ler(k, d = null) {
  const v = cru.le(chave(k));
  if (v == null) return d;
  try {
    return JSON.parse(v);
  } catch (e) {
    return d;
  }
}
/* depois de restaurar uma cópia, nada mais é gravado até a página recarregar */
let trancado = false;
export function guardar(k, v) {
  return trancado || cru.poe(chave(k), JSON.stringify(v));
}
export function apagar(k) {
  if (!trancado) cru.tira(chave(k));
}

/* ---------- ajustes ---------- */
const MANUT = [
  ['Óleo e filtro de óleo', 10000],
  ['Filtro de ar', 30000],
  ['Velas de ignição', 60000],
  ['Filtro de combustível', 60000],
  ['Fluido de arrefecimento', 60000],
  ['Bomba d’água e termostato', 80000],
  ['Reservatório de expansão e radiador', 100000],
  ['Correia, tensor e polias', 80000],
  ['Respiro do cárter (CCV)', 100000],
  ['Fluido de freio', 40000],
];
const PADRAO = {
  tema: 'azure',
  cor: {},
  agulha: null,
  fundo: 'tema',
  heroi: 'r',
  digital: 'arcos',
  troca: {},
  blocos: ['agua', 'bat', 'adm', 'carga', 'acel', 'avanco', 'maf', 'med', 'stft1', 'ltft1', 'stft2', 'ltft2'],
  foco: { a: 'v', b: 'r', c: 'g' },
  custom: null,
  nightCor: 'ambar',
  nightSozinho: 0,
  economia: 0,
  paineis: [],
  claro: 'auto',
  noite: 'auto',
  refs: 1,
  voz: 1,
  sons: 1,
  agua: 108,
  bat: 12.8,
  giro: 6000,
  trocaModo: 'fixo',
  avisos: [],
  autoCon: 1,
  rapida: 1,
  ultDev: null,
  corVel: 0,
  viaLim: 1,
  cambio: 'auto',
  marchas: [null, null, null, null, null],
  comb: 'comum',
  ajBomba: 1,
  tanque: 63,
  massa: 1530,
  preco: null,
  odo: null,
  kmApp: 0,
  lApp: 0,
  avCod: 1,
  trajeto: 0,
  manut: null,
  avManut: null,
  motor: null,
  ...MODELO.ajustes,
};

function importaAntigo() {
  const c = F30 ? null : ler('cfg'),
    n = {};
  if (!c) return n;
  for (const k of [
    'voz',
    'sons',
    'agua',
    'trocaModo',
    'autoCon',
    'rapida',
    'ultDev',
    'corVel',
    'viaLim',
    'marchas',
    'tanque',
    'massa',
    'preco',
    'odo',
    'kmApp',
    'manut',
    'avManut',
    'refs',
  ])
    if (c[k] != null) n[k] = c[k];
  if (c.shift) n.giro = c.shift;
  if (c.bat && c.bat !== 12.2) n.bat = c.bat;
  if (c.alertasP) n.avisos = c.alertasP.map(a => ({ k: a.k, op: a.op, lim: a.lim, s: a.s }));
  if (c.skin && c.skin !== 'minha') n.tema = c.skin === 'laranja' ? 'noturno' : c.skin;
  if (c.agCor) n.agulha = c.agCor;
  if (c.skinCor) {
    n.cor = {};
    for (const k in c.skinCor) if (c.skinCor[k] && c.skinCor[k].c) n.cor[k] = c.skinCor[k].c;
  }
  if (Array.isArray(c.blocos)) n.blocos = c.blocos;
  if (c.layout === 'id7') n.estilo = 'arcos';
  else if (c.layout === 'id8') n.estilo = 'laminas';
  return n;
}
/** Até a 2.2 o painel tinha páginas, estilos e um modo silencioso, cada um num lugar. Desde a 3.0 tudo é modo. */
export function modoDe({ pagina, estilo, hud, silencio }) {
  if (pagina === 'mapa') return { modo: 'mapa' };
  if (pagina === 'foco') return { modo: hud ? 'hud' : 'focus' };
  if (pagina === 'digital') return { modo: 'digital', digital: 'blocos' };
  if (estilo === 'arcos' || estilo === 'laminas') return { modo: 'digital', digital: estilo };
  return { modo: silencio === 1 ? 'night' : 'classic' };
}
export const aj = Object.assign({}, PADRAO, ler('aj') || importaAntigo());
for (const v of [aj, ...aj.paineis.map(x => x.v || {})]) {
  if (v.modo) continue;
  Object.assign(v, modoDe(v));
  if (v.silencio === 'noite') v.nightSozinho = 1;
  for (const k of ['pagina', 'estilo', 'hud', 'silencio']) delete v[k];
}
/* Onde aparecia o consumo imediato, que pula a cada pisada, passa a aparecer o médio, inclusive nos painéis salvos.
   Só uma vez: quem quiser o imediato pode escolher de novo. */
if (!aj.medio) {
  const t = x => (x === 'cons' ? 'med' : x);
  for (const p of [aj, ...aj.paineis.map(x => x.v || {})]) {
    if (Array.isArray(p.blocos)) p.blocos = p.blocos.map(t);
    for (const q of ['troca', 'foco'])
      if (p[q]) p[q] = Object.fromEntries(Object.entries(p[q]).map(([a, b]) => [a, t(b)]));
  }
  aj.medio = 1;
}
if (!Array.isArray(aj.manut)) aj.manut = [];
for (const m of aj.manut) m.n = m.n.replace(' (ponto fraco da E46)', '');
for (const [n, i] of MANUT)
  if (EH_E46 && !aj.manutPronta && !aj.manut.some(m => m.n === n)) aj.manut.push({ n, i, u: null });
if (F30 && !aj.manutPronta)
  for (const [n, i, m, gas] of MODELO.manut) aj.manut.push({ n, i, u: null, ...(m ? { m } : {}), ...(gas ? { gas } : {}) });
aj.manutPronta = 1;
/* O dono informou em 31/12/2026 que o câmbio é automático. Só troca quem ainda estava em "descobrir sozinho". */
if (EH_E46 && !aj.cambioInformado) {
  if (aj.cambio === 'auto') aj.cambio = 'automatico';
  aj.cambioInformado = 1;
}
/* O óleo vence também pela gasolina queimada, como no painel da E46, e alguns itens vencem pelo tempo. Uma vez só. */
if (EH_E46 && !aj.manutTempo) {
  for (const [n, m, gas] of [
    ['Óleo e filtro de óleo', 12, 1],
    ['Fluido de freio', 24],
    ['Fluido de arrefecimento', 48],
  ]) {
    const x = aj.manut.find(q => q.n === n);
    if (!x) continue;
    x.m ??= m;
    if (gas) x.gas ??= 1;
  }
  aj.manutTempo = 1;
}
let pend = null;
export function salvaAj() {
  clearTimeout(pend);
  pend = null;
  return guardar('aj', aj);
}
/** Junta gravações seguidas (quilometragem, por exemplo) numa só. */
export function salvaDepois() {
  if (!pend) pend = setTimeout(salvaAj, 4000);
}
addEventListener('pagehide', () => {
  if (pend) salvaAj();
});

/* ---------- carros ---------- */
export function carros() {
  if (F30) return [CARRO_PADRAO];
  try {
    return JSON.parse(cru.le('azp_perfis')) || [CARRO_PADRAO];
  } catch (e) {
    return [CARRO_PADRAO];
  }
}
export function trocaCarro(n) {
  cru.poe('azp_perfil', n);
  location.reload();
}
export function criaCarro(n) {
  const l = carros();
  if (l.includes(n)) return false;
  l.push(n);
  cru.poe('azp_perfis', JSON.stringify(l));
  return true;
}
export function apagaCarro(n) {
  if (n === CARRO_PADRAO) return false;
  const pre = 'azp_' + n + '__';
  try {
    Object.keys(localStorage)
      .filter(k => k.startsWith(pre))
      .forEach(cru.tira);
  } catch (e) {
    /* sem armazenamento */
  }
  cru.poe('azp_perfis', JSON.stringify(carros().filter(x => x !== n)));
  if (PERFIL === n) cru.poe('azp_perfil', CARRO_PADRAO);
  return true;
}

/* ---------- backup ---------- */
export function backup() {
  const o = { app: F30 ? MODELO.nome : 'Azure Painel OBD2', v: 2, d: new Date().toISOString(), dados: {} };
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith(PRE)) o.dados[k] = localStorage.getItem(k);
    }
  } catch (e) {
    /* sem armazenamento */
  }
  return JSON.stringify(o);
}
export function leBackup(txt) {
  try {
    const o = JSON.parse(txt);
    /* a cópia de um app não serve no outro */
    return o && o.dados && typeof o.dados === 'object' && Object.keys(o.dados).some(k => k.startsWith(PRE)) ? o : null;
  } catch (e) {
    return null;
  }
}
export function restaura(o) {
  let ok = true;
  trancado = true;
  /* backup da versão antiga: apaga os ajustes novos para que sejam lidos de novo a partir dele */
  if (!F30 && !('azp_aj' in o.dados) && 'azp_cfg' in o.dados) cru.tira('azp_aj');
  for (const k in o.dados) if (k.startsWith(PRE)) ok = cru.poe(k, o.dados[k]) && ok;
  return ok;
}

/* ---------- gravações longas: banco do navegador, que aceita muito mais que os 5 MB do armazenamento comum ---------- */
let banco = null;
const mem = new Map();
function abre() {
  if (!banco)
    banco = new Promise((ok, nao) => {
      if (!('indexedDB' in window)) {
        nao(new Error('sem banco'));
        return;
      }
      const r = indexedDB.open(MODELO.banco, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('gravacoes', { keyPath: 'id' });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => nao(r.error);
    });
  return banco;
}
async function faz(modo, f) {
  const b = await abre();
  return new Promise((ok, nao) => {
    const t = b.transaction('gravacoes', modo),
      q = f(t.objectStore('gravacoes'));
    t.oncomplete = () => ok(q && q.result);
    t.onerror = () => nao(t.error);
    t.onabort = () => nao(t.error);
  });
}
const resumoG = s => ({
  id: s.id,
  d: s.d,
  s: s.rows.length ? s.rows[s.rows.length - 1][0] : 0,
  km: s.km ?? null,
  fonte: s.fonte || null,
  auto: s.auto || null,
});
export const gravacoes = {
  async lista() {
    let l = [];
    try {
      l = await faz('readonly', o => o.getAll());
    } catch (e) {
      l = [];
    }
    const antigas = (ler('sess', []) || []).map((s, i) => ({ id: 'antiga' + i, d: s.d, k: s.k, rows: s.rows }));
    return [...mem.values(), ...l, ...antigas].map(resumoG).sort((a, b) => new Date(b.d) - new Date(a.d));
  },
  async le(id) {
    if (mem.has(id)) return mem.get(id);
    if (String(id).startsWith('antiga')) {
      const s = (ler('sess', []) || [])[+id.slice(6)];
      return s ? { id, ...s } : null;
    }
    try {
      return (await faz('readonly', o => o.get(id))) || null;
    } catch (e) {
      return null;
    }
  },
  /** Devolve false quando só coube na memória (some ao fechar o app). */
  async poe(s) {
    try {
      await faz('readwrite', o => o.put(s));
      return true;
    } catch (e) {
      mem.set(s.id, s);
      return false;
    }
  },
  async apaga(id) {
    if (mem.delete(id)) return;
    if (String(id).startsWith('antiga')) {
      const l = ler('sess', []);
      l.splice(+id.slice(6), 1);
      guardar('sess', l);
      return;
    }
    try {
      await faz('readwrite', o => o.delete(id));
    } catch (e) {
      /* já não existe */
    }
  },
};
