/* Quem está mandando os dados: Vgate, cabo, demonstração ou uma gravação. Um de cada vez. */
import { espera } from '../nucleo/util.js';
import { emite, ouve } from '../nucleo/eventos.js';
import { aj, guardar, salvaAj, PERFIL, MODELO } from '../nucleo/armazem.js';
import { con, mudaCon, poe, esquece, contaLeitura, releFator } from '../nucleo/estado.js';
import { fala } from '../nucleo/voz.js';
import { Elm, prepara, PIDS, Rodizio, vidaDe, bytes } from './elm.js';
import { temBluetooth, escolhe, conhecido, abre } from './vgate.js';
import { Ds2, temCabo, hexa } from './ds2.js';
import { PortaSim } from './simulador.js';

let elm = null,
  dev = null,
  cabo = null,
  sim = null,
  rep = null,
  ger = 0,
  ocupado = 0;
export const rodizio = new Rodizio();
export const elmAtual = () => elm;
export const caboAtual = () => cabo;
export const simulador = () => (sim ? sim.carro : null);
export const gravacaoAtual = () => rep;

/* ---------- registro da conexão ---------- */
const registro = [];
export function reg(t) {
  registro.push(new Date().toISOString().slice(11, 23) + ' ' + t);
  if (registro.length > 3000) registro.splice(0, 500);
}
export const textoRegistro = () =>
  [
    MODELO.nome.toUpperCase() + ', REGISTRO DA CONEXÃO',
    'Versão: ' + __VERSAO__,
    'Carro: ' + PERFIL,
    new Date().toISOString(),
    navigator.userAgent,
    `Estado: ${con.estado}, fonte ${con.fonte || 'nenhuma'}, etapa ${con.etapa || 'nenhuma'}, erro ${con.erro || 'nenhum'}`,
    'Adaptador: ' + (con.nome || 'nenhum') + ', tensão ' + (con.volt || '?'),
    'Itens que a central informa: ' + (elm ? [...elm.sup].join(' ') : 'desconectado'),
    'Conexão rápida: ' + (aj.rapida ? 'sim' : 'não'),
    '',
    ...registro,
  ].join('\n');

/** Usa o adaptador sem disputar com as leituras do painel. */
export async function exclusivo(fn) {
  ocupado++;
  try {
    return await fn(elm || cabo);
  } finally {
    ocupado--;
  }
}

/* ---------- soltar o que estiver ligado ---------- */
function solta() {
  if (elm) {
    elm.aoMorrer = null;
    const p = elm.porta;
    elm.mata();
    if (p.fecha) Promise.resolve(p.fecha()).catch(() => {});
    elm = null;
  }
  if (dev && dev.gatt) {
    try {
      dev.gatt.disconnect();
    } catch (e) {
      /* já estava solto */
    }
  }
  if (cabo) {
    cabo.aoMorrer = null;
    cabo.fecha();
    cabo = null;
  }
  if (rep) {
    clearInterval(rep.iv);
    rep = null;
  }
  sim = null;
}
export function desliga() {
  ger++;
  solta();
  esquece();
  rodizio.so = null;
  rodizio.intercala(null, null);
  mudaCon({ estado: 'off', fonte: null, etapa: '', erro: null, hz: null, volt: '', resp: '' });
}

/* ---------- Vgate ---------- */
function prende(d) {
  if (d.presoAzure) return;
  d.presoAzure = true;
  d.addEventListener('gattserverdisconnected', () => {
    reg('Bluetooth desconectou');
    /* com a demonstração aberta, `elm` já é o dela */
    if (d === dev && elm && !sim) elm.porta.aoCair();
  });
}
/** Precisa ser chamada direto do toque: o navegador só abre a lista assim. */
export async function ligaVgate() {
  if (!temBluetooth()) {
    reg('Navegador sem Bluetooth');
    mudaCon({ estado: 'off', erro: 'nav' });
    return;
  }
  const g = ++ger;
  solta();
  esquece();
  mudaCon({ estado: 'escolha', fonte: 'vgate', erro: null, etapa: 'bt', nome: '', volt: '', resp: '' });
  let d;
  try {
    d = await escolhe(reg);
  } catch (e) {
    if (g === ger) mudaCon({ estado: 'off', fonte: null, erro: 'lista', resp: String((e && e.message) || e) });
    return;
  }
  if (g !== ger) return;
  dev = d;
  prende(d);
  reg('Escolhido: ' + (d.name || 'sem nome'));
  await conecta(g);
}
export async function tentaDeNovo() {
  if (!dev) return ligaVgate();
  const g = ++ger;
  solta();
  esquece();
  await conecta(g);
}

async function conecta(g, calado) {
  const vivo = () => g === ger,
    st = calado ? 'voltando' : 'conectando';
  let etapa = 'bt';
  const passa = (x, volt) => {
    etapa = x;
    if (vivo()) mudaCon({ estado: st, etapa: x, volt: volt != null ? volt : con.volt });
  };
  const falhou = k => {
    if (elm) {
      elm.aoMorrer = null;
      elm.mata();
      elm = null;
    }
    try {
      dev.gatt.disconnect();
    } catch (e) {
      /* solto */
    }
    if (!calado) mudaCon({ estado: 'off', erro: k });
    return false;
  };
  mudaCon({ estado: st, fonte: 'vgate', etapa: 'bt', erro: null, nome: dev.name || 'Adaptador' });
  try {
    const e = await abre(dev, { reg, vivo, aoPassar: passa });
    if (!vivo()) {
      if (e) e.mata();
      return false;
    }
    if (!e) return falhou(dev.semCanal ? 'aparelho' : 'canal');
    elm = e;
    const p = await prepara(e, { rapida: !!aj.rapida, aoPassar: passa });
    if (!vivo()) return false;
    if (!e.viva) return falhou('bt');
    e.aoMorrer = () => caiu(g); // só daqui para a frente uma queda vira reconexão
    if (aj.ultDev !== dev.name && dev.name) {
      aj.ultDev = dev.name;
      salvaAj();
    }
    if (p.ok) entrou(calado);
    else {
      mudaCon({ estado: 'semcarro', etapa: 'carro', volt: p.volt, resp: p.resp });
      if (!calado) fala('Ligue a ignição');
    }
    laco(g, e, p.ok);
    return true;
  } catch (x) {
    reg('Falha: ' + ((x && x.message) || x));
    return vivo() ? falhou(etapa) : false;
  }
}
function entrou(calado) {
  releFator();
  con.coletor = null;
  mudaCon({ estado: 'on', erro: null, etapa: '' });
  emite('entrou', calado);
  if (!calado) fala(con.fonte === 'cabo' ? 'Central do motor conectada pelo cabo' : 'Painel conectado');
}

async function caiu(g) {
  if (g !== ger || con.estado === 'conectando') return;
  elm = null;
  esquece();
  emite('queda');
  if (con.fonte === 'demo') {
    desliga();
    return;
  }
  for (const s of [1, 2, 3, 5, 8, 13, 20, 30, 30]) {
    mudaCon({ estado: 'voltando', etapa: 'bt' });
    await espera(s * 1000);
    if (g !== ger) return;
    if (await conecta(g, true)) {
      reg('Reconectado');
      return;
    }
    if (g !== ger) return;
  }
  mudaCon({ estado: 'off', erro: 'perdeu' });
  fala('Conexão com o adaptador perdida');
}
document.addEventListener('visibilitychange', () => {
  if (
    document.visibilityState === 'visible' &&
    con.fonte === 'vgate' &&
    elm &&
    dev &&
    dev.gatt &&
    dev.gatt.connected === false
  )
    elm.porta.aoCair();
});

/* ---------- leituras em rodízio ---------- */
async function laco(g, e, comCarro) {
  let nulas = 0,
    ultV = 0,
    desde = performance.now();
  const viva = () => g === ger && e === elm && e.viva;
  /** A central parou de responder: ignição desligada. */
  const dorme = n => {
    if (n < 8 || performance.now() - desde <= 4000) return false;
    const v = con.volt;
    esquece();
    mudaCon({ estado: 'semcarro', volt: v });
    emite('ignicao', false);
    return true;
  };
  try {
    while (viva()) {
      if (ocupado) {
        await espera(40);
        continue;
      }
      const agora = performance.now();
      if (agora - ultV > 3000) {
        ultV = agora;
        const x = await e.tensao();
        if (x != null && viva()) {
          poe('bat', x, 9000);
          con.volt = x;
        }
        if (ocupado) continue;
      }
      if (!comCarro) {
        // ignição desligada: pergunta de vez em quando até a central responder
        const r = await e.tenta('0100', { prazo: 9000, espera: '4100' }),
          b = bytes(r, '41', '00');
        if (!viva()) break;
        if (b && b.length >= 4) {
          if (!e.sup.has('0C')) {
            const p = await prepara(e, { rapida: !!aj.rapida });
            if (!viva()) break;
            if (!p.ok) continue;
          }
          comCarro = true;
          nulas = 0;
          entrou();
        } else await espera(1500);
        continue;
      }
      if (e.porVez > 1 && !(rodizio.extra && rodizio.extra.length)) {
        const L = rodizio.lote(e.sup, e.porVez);
        let o = {};
        try {
          if (L.length) o = await e.pids(L);
        } catch (x) {
          if (x.tipo === 'caiu') break;
        }
        if (!viva()) break;
        const ks = Object.keys(o);
        if (ks.length) {
          if (o['0B']) con.coletor = 'real';
          for (const q of ks) poe(PIDS[q][0], PIDS[q][1](o[q]), vidaDe(PIDS[q][0]));
          contaLeitura(ks.length);
          nulas = 0;
          desde = performance.now();
        } else if (dorme(++nulas)) comCarro = false;
        continue;
      }
      const p = rodizio.proxima(e.sup);
      if (!p) {
        await espera(250);
        continue;
      }
      let b = null;
      try {
        b = await e.pid(p);
      } catch (x) {
        if (x.tipo === 'caiu') break;
      }
      if (!viva()) break;
      if (b) {
        const q = PIDS[p];
        if (p === '0B') con.coletor = 'real';
        if (q) poe(q[0], q[1](b), vidaDe(q[0]));
        else if (rodizio.aoExtra) rodizio.aoExtra(p, b);
        contaLeitura();
        nulas = 0;
        desde = performance.now();
      } else if (dorme(++nulas)) comCarro = false;
    }
  } catch (x) {
    if (x.tipo !== 'caiu') {
      reg('Leituras pararam: ' + ((x && x.message) || x));
      console.error(x);
      if (viva()) e.mata();
    }
  }
}

/* ---------- demonstração ---------- */
export async function ligaDemo() {
  const g = ++ger;
  solta();
  esquece();
  sim = new PortaSim();
  mudaCon({ estado: 'conectando', fonte: 'demo', erro: null, etapa: 'carro', nome: 'Demonstração', volt: '' });
  const e = new Elm(sim, () => {});
  elm = e;
  const p = await prepara(e, { rapida: true }).catch(() => null);
  if (g !== ger) return;
  if (!p || !p.ok) {
    desliga();
    return;
  }
  e.aoMorrer = () => caiu(g);
  entrou(true);
  laco(g, e, true);
}
/** Diz ao carro simulado o que o teste pediu ao motorista. No carro de verdade não faz nada. */
export function motorista(o) {
  if (sim) sim.carro.pede(o);
}

/* ---------- cabo K+DCAN ---------- */
export async function ligaCabo() {
  if (!temCabo()) {
    mudaCon({ estado: 'off', erro: 'semcabo' });
    return;
  }
  const g = ++ger;
  solta();
  esquece();
  mudaCon({ estado: 'escolha', fonte: 'cabo', erro: null, etapa: 'cabo', nome: 'Cabo K+DCAN', volt: '' });
  let porta;
  try {
    porta = await navigator.serial
      .requestPort({ filters: [{ usbVendorId: 0x0403 }] })
      .catch(() => navigator.serial.requestPort());
  } catch (e) {
    if (g === ger) mudaCon({ estado: 'off', fonte: null, erro: null });
    return;
  }
  if (g !== ger) return;
  mudaCon({ estado: 'conectando', etapa: 'cabo' });
  const c = new Ds2(porta, reg);
  cabo = c;
  let ok = false;
  try {
    ok = await c.abre();
  } catch (e) {
    reg('Cabo: ' + ((e && e.message) || e));
    if (g === ger) {
      solta();
      mudaCon({ estado: 'off', erro: 'cabo', resp: String((e && e.message) || e) });
    }
    return;
  }
  if (g !== ger) return;
  if (!ok) {
    solta();
    mudaCon({ estado: 'off', erro: 'ms42' });
    return;
  }
  guardar('ds2Id', { d: Date.now(), ...c.id });
  reg('MS42: ' + c.id.txt + ' | ' + c.id.raw);
  c.aoMorrer = () => {
    if (g === ger) {
      solta();
      esquece();
      emite('queda');
      mudaCon({ estado: 'off', erro: 'cabosolto' });
    }
  };
  entrou();
  lacoCabo(g, c);
}
async function lacoCabo(g, c) {
  let nulas = 0,
    n = 0;
  try {
    while (g === ger && c.viva) {
      if (ocupado) {
        await espera(40);
        continue;
      }
      const o = await c.aoVivo();
      if (g !== ger) return;
      if (!o) {
        if (++nulas > 5 && con.estado === 'on') {
          esquece();
          mudaCon({ estado: 'semcarro' });
        }
        await espera(400);
        continue;
      }
      if (con.estado === 'semcarro') mudaCon({ estado: 'on' });
      nulas = 0;
      contaLeitura();
      for (const k in o) poe(k, o[k], 2500);
      if (o.inj != null && o.r) poe('dc', Math.min(100, (o.inj * o.r) / 1200), 2500);
      if (++n % 5 === 0)
        for (const k of [
          [0x0b, 0x04],
          [0x0b, 0x02],
        ]) {
          const q = await c.pede(k, 800);
          if (q && q[2] === 0xa0) c.est[hexa(k)] = q;
        }
    }
  } catch (e) {
    if (e.tipo !== 'caiu') reg('Cabo: ' + ((e && e.message) || e));
  }
}

/* ---------- rever uma gravação ---------- */
export function ligaReplay(s) {
  ger++;
  solta();
  esquece();
  const R = { s, t: 0, vel: 1, anda: true, fim: s.rows[s.rows.length - 1][0] };
  R.iv = setInterval(() => {
    if (R.anda) {
      R.t = Math.min(R.fim, R.t + 0.1 * R.vel);
      if (R.t >= R.fim) R.anda = false;
    }
    let a = 0,
      b = s.rows.length - 1;
    while (a < b) {
      const m = (a + b) >> 1;
      if (s.rows[m][0] < R.t) a = m + 1;
      else b = m;
    }
    s.k.forEach((k, j) => {
      if (k !== 'g' && s.rows[a][j + 1] != null) poe(k, s.rows[a][j + 1], 1500);
    });
    emite('replay', R);
  }, 100);
  rep = R;
  mudaCon({ estado: 'on', fonte: 'replay', nome: 'Gravação', erro: null, etapa: '' });
  return R;
}

/* ---------- ao abrir o app ---------- */
export async function tentaSozinho() {
  if (!aj.autoCon || !aj.ultDev) return;
  const d = await conhecido(aj.ultDev);
  if (!d || con.estado !== 'off' || con.erro) return;
  const g = ++ger;
  dev = d;
  prende(d);
  for (let i = 0; i < 3 && g === ger; i++) {
    if (await conecta(g, true)) return;
    if (g === ger) await espera(2500);
  }
  if (g === ger) mudaCon({ estado: 'off', fonte: null, erro: null, etapa: '' });
}
ouve('ajustes', releFator);
