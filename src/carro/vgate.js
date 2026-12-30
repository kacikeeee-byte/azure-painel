/* Bluetooth do Vgate. O iPhone só acessa pelo Bluefy; no Android e no computador, Chrome ou Edge. */
import { prazo } from '../nucleo/util.js';
import { Elm } from './elm.js';

/* sempre em texto completo: o Bluefy recusa números ("Request payload could not be parsed") */
const CANAIS_BT = [
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '000018f0-0000-1000-8000-00805f9b34fb',
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
];
const ORDEM = ['e7810a71', 'fff0', '18f0', 'ffe0'];
export const temBluetooth = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
export const EH_IOS =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const LINK_BLUEFY = () => 'bluefy://open?url=' + encodeURIComponent(location.href.split('#')[0]);

/** Abre a lista de aparelhos. Recusa imediata é formato não aceito: tenta outro. Recusa demorada é a pessoa que fechou a lista. */
export async function escolhe(reg) {
  let er;
  for (const o of [
    { acceptAllDevices: true, optionalServices: CANAIS_BT },
    { acceptAllDevices: true },
    {
      filters: [{ namePrefix: 'IOS' }, { namePrefix: 'V' }, { namePrefix: 'v' }, { namePrefix: 'OBD' }],
      optionalServices: CANAIS_BT,
    },
  ]) {
    const t = performance.now();
    try {
      return await navigator.bluetooth.requestDevice(o);
    } catch (e) {
      er = e;
      reg('Pedido recusado: ' + ((e && e.name) || '') + ' ' + ((e && e.message) || e));
      if (performance.now() - t > 700) break;
    }
  }
  throw er;
}
/** Aparelho já autorizado antes, se o navegador lembrar. */
export async function conhecido(nome) {
  if (!temBluetooth() || !navigator.bluetooth.getDevices) return null;
  try {
    return (await navigator.bluetooth.getDevices()).find(d => nome && d.name === nome) || null;
  } catch (e) {
    return null;
  }
}

class PortaBt {
  constructor(rx, tx) {
    this.rx = rx;
    this.tx = tx;
    this.aoReceber = null;
    this.aoCair = null;
    const dec = new TextDecoder();
    this.ouvinte = e => {
      if (this.aoReceber) this.aoReceber(dec.decode(e.target.value));
    };
  }
  async abre() {
    await prazo(this.rx.startNotifications(), 5000, 'Avisos');
    this.rx.addEventListener('characteristicvaluechanged', this.ouvinte);
  }
  async fecha() {
    try {
      if (this.rx.removeEventListener) this.rx.removeEventListener('characteristicvaluechanged', this.ouvinte);
      if (this.rx.stopNotifications) await prazo(this.rx.stopNotifications(), 2000, 'Parar');
    } catch (e) {
      /* já fechou */
    }
  }
  async escreve(txt) {
    const d = new TextEncoder().encode(txt),
      p = this.tx.properties || {};
    for (let i = 0; i < d.length; i += 20) {
      const c = d.slice(i, i + 20);
      if (p.writeWithoutResponse && this.tx.writeValueWithoutResponse) await this.tx.writeValueWithoutResponse(c);
      else if (p.write && this.tx.writeValueWithResponse) await this.tx.writeValueWithResponse(c);
      else await this.tx.writeValue(c);
    }
  }
}

/** Liga no aparelho e acha o canal que responde (o Vgate anuncia mais de um). Devolve um Elm, ou null se nenhum respondeu. */
export async function abre(dev, { reg, aoPassar, vivo }) {
  const srv = await prazo(dev.gatt.connect(), 15000, 'Bluetooth');
  if (!vivo()) return null;
  aoPassar('canal');
  let sv = [];
  try {
    sv = [...(await prazo(srv.getPrimaryServices(), 8000, 'Lista de serviços'))];
  } catch (e) {
    reg('Lista de serviços: ' + ((e && e.message) || e));
  }
  if (!sv.length)
    for (const u of CANAIS_BT)
      try {
        sv.push(await prazo(srv.getPrimaryService(u), 4000, 'Serviço'));
      } catch (e) {
        /* este não tem */
      }
  reg('Serviços: ' + (sv.map(x => x.uuid).join(', ') || 'nenhum'));
  const pos = x => {
    const i = ORDEM.findIndex(o => String(x.uuid).toLowerCase().includes(o));
    return i < 0 ? 9 : i;
  };
  sv.sort((a, b) => pos(a) - pos(b));
  const pares = [];
  for (const x of sv) {
    let cs = [];
    try {
      cs = [...(await prazo(x.getCharacteristics(), 5000, 'Canais'))];
    } catch (e) {
      reg('Canais de ' + x.uuid + ': ' + ((e && e.message) || e));
    }
    const le = cs.filter(c => c.properties.notify || c.properties.indicate),
      es = cs.filter(c => c.properties.write || c.properties.writeWithoutResponse);
    for (const r of le) {
      const t = es.includes(r) ? r : es[0];
      if (t) pares.push([x, r, t]);
    }
  }
  dev.semCanal = !pares.length;
  for (const [x, r, t] of pares) {
    if (!vivo()) return null;
    const porta = new PortaBt(r, t);
    try {
      await porta.abre();
      const elm = new Elm(porta, reg);
      for (let k = 0; k < 2; k++) {
        const z = await elm.tenta('ATI', { prazo: 2500 });
        reg('Canal ' + x.uuid + ' ATI → ' + (z || 'nada'));
        if (z) return elm;
      }
      await porta.fecha();
    } catch (e) {
      reg('Canal ' + x.uuid + ': ' + ((e && e.message) || e));
      if (e.tipo === 'caiu') throw e;
    }
  }
  return null;
}
