/* Vgate e cabo de mentira, injetados na página. Rodam dentro do navegador: nada de fora destas funções pode ser usado. */

/** Vgate com dois canais, como o de verdade: o 18F0 costuma ser mudo e o e7810a71 responde.
    S: { a, b: qual canal responde; ign: ignição; soSimples, semLista, canc, bt, nada: defeitos; muda: a central não responde aos códigos } */
export function vgate(S) {
  const te = new TextEncoder(),
    h = (x, n) =>
      Math.max(0, Math.round(x))
        .toString(16)
        .toUpperCase()
        .padStart(n * 2, '0')
        .replace(/(..)(?=.)/g, '$1 ');
  const V = (window.V = {
    S,
    con: 0,
    dis: 0,
    lig: false,
    pedidos: [],
    r: S.ign === false ? 0 : 750,
    v: 0,
    agua: 88,
    bat: null,
    codigos: S.codigos || ['01 74'],
    acel: 13,
  });
  /* F30: rede CAN. No endereço geral o câmbio responde antes do motor; no 7E0, só o motor */
  const f30 = c => {
    if (c === 'ATDPN') return 'A6';
    if (c === 'ATZ') V.para = '7DF';
    if (c.startsWith('ATSH')) V.para = c.slice(4);
    if (c === 'ATI' || c === 'ATZ') return 'ELM327 v2.2';
    if (c === 'ATRV') return (V.bat ?? 13.4).toFixed(1) + 'V';
    if (c.startsWith('AT')) return 'OK';
    if (V.S.ign === false) return 'CAN ERROR';
    const x = (n, k) => h(n, k).replace(/ /g, ''),
      corta = t => {
        const n = t.length / 2;
        if (n <= 7) return t;
        const L = [n.toString(16).toUpperCase().padStart(3, '0'), '0:' + t.slice(0, 12)];
        for (let i = 12, j = 1; i < t.length; i += 14, j++) L.push((j % 16).toString(16).toUpperCase() + ':' + t.slice(i, i + 14).padEnd(14, 'A'));
        return L.join('\r');
      };
    if (V.para === '7E1') return c === '03' ? (V.cambio ? '4301' + V.cambio : '4300') : c === '04' ? ((V.cambio = ''), '44') : 'NO DATA';
    const cods = V.codigos.map(q => q.replace(/ /g, ''));
    if (c === '03') return corta('43' + x(cods.length, 1) + cods.join(''));
    if (c === '07') return '4700';
    if (c === '04') {
      V.codigos = [];
      return '44';
    }
    const I = {
      '00': 'BE3FA813',
      20: V.S.pobre ? '00000000' : '2002A001',
      40: '40800015',
      60: '60000000',
      '01': x((V.codigos.length ? 128 : 0) + V.codigos.length, 1) + '076504',
      '0C': x(V.r * 4, 2),
      '0D': x(V.v, 1),
      '05': x(V.agua + 40, 1),
      '0F': '50',
      '04': '40',
      '0B': x(V.map ?? 92, 1),
      '0E': '94',
      11: 'D8',
      '06': '80',
      '07': '83',
      10: x((V.maf || 4) * 100, 2),
      23: '0320',
      '2F': x(127.5, 1),
      33: '5C',
      42: '3458',
      49: x((V.acel ?? 0) * 2.55, 1),
      '5C': x((V.oleo ?? 95) + 40, 1),
      '5E': x((V.lh ?? 1) * 20, 2),
      62: x(125 + (V.tq ?? 10), 1),
      63: '010E',
    };
    if (!c.startsWith('01')) return 'NO DATA';
    const P = c.slice(2).match(/../g) || [];
    if (V.para !== '7E0' && c === '0100') return '410098180001\r4100' + I['00'];
    if (P.length > 1 && V.S.semLote) return 'NO DATA';
    const t = P.filter(p => I[p]).map(p => p + I[p]).join('');
    return t ? corta('41' + t) : 'NO DATA';
  };
  const resp = c => {
    if (V.S.f30) return f30(c);
    if (c === 'ATI' || c === 'ATZ') return 'ELM327 v2.2';
    if (c === 'ATRV') return (V.bat ?? (V.r > 300 ? 14.1 : 12.4)).toFixed(1) + 'V';
    if (c.startsWith('AT')) return 'OK';
    if (V.S.ign === false) return 'UNABLE TO CONNECT';
    const q = {
        '0100': '41 00 BF 9F B9 90',
        '010C': '41 0C ' + h(V.r * 4, 2),
        '010D': '41 0D ' + h(V.v, 1),
        '0105': '41 05 ' + h(V.agua + 40, 1),
        '010F': '41 0F 46',
        '0104': '41 04 40',
        '0111': '41 11 ' + h(V.acel * 2.55, 1),
        '010E': '41 0E 94',
        '0110': '41 10 ' + h((V.maf || (V.r / 740) * 3.9) * 100, 2),
        '0106': '41 06 ' + h(128 + (V.st || 0) * 1.28, 1),
        '0107': '41 07 ' + h(128 + (V.lt || 2) * 1.28, 1),
        '0108': '41 08 7E',
        '0109': '41 09 80',
      },
      o = (c, a, w) => `41 ${c} ${h((0.45 + a * Math.sin((performance.now() / 1000) * w)) * 200, 1)} FF`;
    Object.assign(q, {
      '0114': o(14, 0.38, 7),
      '0118': o(18, 0.36, 6),
      '0115': o(15, 0.03, 2),
      '0119': o(19, 0.03, 2),
    });
    if (c === '0101')
      return V.S.muda ? 'NO DATA' : `41 01 ${h((V.codigos.length ? 128 : 0) + V.codigos.length, 1)} 07 65 04`;
    if (c === '03')
      return V.S.muda ? 'NO DATA' : '43 ' + V.codigos.concat(['00 00', '00 00', '00 00']).slice(0, 3).join(' ');
    if (c === '012F' && V.S.tanque) return '41 2F 80';
    if (c === '07') return V.S.muda ? 'NO DATA' : '47 00 00 00 00 00 00';
    if (c === '04') {
      V.codigos = [];
      return '44';
    }
    return q[c.slice(0, 4)] || 'NO DATA';
  };
  const canal = (uuid, vivo, junto) => {
    let L = [],
      b = '',
      nt = false;
    const diz = t => {
      const u = te.encode(t);
      for (let i = 0; i < u.length; i += 20) {
        const c = u.slice(i, i + 20);
        setTimeout(() => nt && V.lig && L.forEach(f => f({ target: { value: new DataView(c.buffer) } })), 0);
      }
    };
    const w = async d => {
      if (!V.lig) throw new Error('GATT desconectado');
      b += new TextDecoder().decode(d);
      if (!b.includes('\r')) return;
      const c = b.trim().toUpperCase();
      b = '';
      if (!vivo) return;
      V.pedidos.push(c);
      if (V.zerado) {
        /* depois de reiniciar: eco ligado e a primeira conversa com a central demora */
        if (c === 'ATE0') V.zerado = 0;
        const t = V.zerado === 1 && !c.startsWith('AT') ? 3200 : 60;
        if (!c.startsWith('AT') && V.zerado) V.zerado = 2;
        setTimeout(() => diz(c + '\r' + (t > 1000 ? 'BUS INIT: ...OK\r' : '') + resp(c) + '\r\r>'), t);
        return;
      }
      setTimeout(() => diz(resp(c) + '\r\r>'), V.lento || 25);
    };
    if (vivo)
      V.reinicia = () => {
        V.zerado = 1;
        diz('\r\rELM327 v2.2\r\r>');
      };
    const rx = {
      properties: { notify: true },
      startNotifications: async () => {
        nt = true;
      },
      stopNotifications: async () => {
        nt = false;
      },
      addEventListener: (e, f) => L.push(f),
      removeEventListener: (e, f) => {
        L = L.filter(x => x !== f);
      },
    };
    const tx = junto
      ? Object.assign(rx, {
          properties: { notify: true, write: true, writeWithoutResponse: true },
          writeValueWithoutResponse: w,
          writeValue: w,
        })
      : { properties: { write: true, read: true }, writeValue: w };
    return { uuid, getCharacteristics: async () => (junto ? [rx] : [rx, tx]) };
  };
  const sv = S.nada
    ? []
    : [
        canal('000018f0-0000-1000-8000-00805f9b34fb', !!S.a),
        canal('e7810a71-73ae-499d-8c15-faa9aef0c3f2', !!S.b, true),
      ];
  let caiu = [];
  const dev = {
    name: 'IOS-Vlink',
    addEventListener: (e, f) => caiu.push(f),
    gatt: {
      get connected() {
        return V.lig;
      },
      connect: async () => {
        V.con++;
        if (V.S.bt) throw new Error('GATT falhou');
        V.lig = true;
        return {
          getPrimaryServices: async () => {
            if (S.semLista) throw new Error('não suportado');
            return sv;
          },
          getPrimaryService: async u => {
            const x = sv.find(s => s.uuid === u);
            if (!x) throw new Error('não tem');
            return x;
          },
        };
      },
      disconnect() {
        V.dis++;
        if (V.lig) {
          V.lig = false;
          setTimeout(() => caiu.forEach(f => f()), 5);
        }
      },
    },
  };
  V.derruba = () => {
    V.lig = false;
    caiu.forEach(f => f());
  };
  Object.defineProperty(navigator, 'bluetooth', {
    value: {
      requestDevice: async o => {
        if ((o.optionalServices || []).some(x => typeof x !== 'string') || (S.soSimples && o.optionalServices))
          throw new Error('Request payload could not be parsed.');
        if (S.canc) {
          await new Promise(r => setTimeout(r, 900));
          const e = new Error('cancelado');
          e.name = 'NotFoundError';
          throw e;
        }
        return dev;
      },
      getDevices: async () => (S.lembra ? [dev] : []),
    },
  });
}
/** Cabo K+DCAN: devolve o eco do pedido e a resposta DS2 da MS42. */
export function cabo() {
  const q = [];
  let wk = null;
  const K = (window.K = { r: 750, v: 0, fechado: false, falhas: 1 });
  const poe = a => {
      q.push(new Uint8Array(a));
      if (wk) {
        wk();
        wk = null;
      }
    },
    xor = a => a.reduce((x, y) => x ^ y, 0),
    quadro = d => {
      const m = [0x12, d.length + 4, 0xa0, ...d];
      m.push(xor(m));
      return m;
    };
  const vivo = () => {
    const d = Array(25).fill(0),
      p = (o, v, n) => {
        for (let i = 0; i < n; i++) d[o - 3 + n - 1 - i] = (Math.round(v) >> (8 * i)) & 255;
      };
    p(3, K.r, 2);
    p(5, K.v, 1);
    p(8, (K.r / 740) * 56, 2);
    p(10, 120, 1);
    p(11, K.agua || 185, 1);
    p(12, 180, 1);
    p(13, 160, 1);
    p(14, (72 - (6 + K.r / 200)) / 0.375, 1);
    p(15, 560, 2);
    p(19, 23000, 2);
    p(23, K.r > 300 ? 138 : 121, 1);
    p(24, 32700, 2);
    p(26, 33000, 2);
    return quadro(d);
  };
  const porta = {
    open: async () => {},
    close: async () => {
      K.fechado = true;
    },
    setSignals: async () => {},
    readable: {
      getReader: () => ({
        read: async () => {
          while (!q.length)
            await new Promise(r => {
              wk = r;
            });
          return { value: q.shift(), done: false };
        },
        cancel: async () => {},
        releaseLock() {},
      }),
    },
    writable: {
      getWriter: () => ({
        write: async a => {
          const x = [...a];
          poe(x);
          setTimeout(() => {
            if (x[2] === 0x0b && x[3] === 3) poe(vivo());
            else if (x[2] === 0) poe(quadro([...'7519308'].map(c => c.charCodeAt(0))));
            else if (x[2] === 4) poe(quadro(K.falhas ? [1, 0x1b, 0x20, 0x05, 0x01] : [0]));
            else if (x[2] === 5) {
              K.falhas = 0;
              poe(quadro([]));
            } else poe(quadro([0, 0, K.freio ? 4 : 0]));
          }, 30);
        },
        releaseLock() {},
      }),
    },
  };
  Object.defineProperty(navigator, 'serial', { value: { requestPort: async () => porta, getPorts: async () => [] } });
}
