import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = {
  d: {},
  getItem(k) {
    return this.d[k] ?? null;
  },
  setItem(k, v) {
    this.d[k] = String(v);
  },
  removeItem(k) {
    delete this.d[k];
  },
  key() {
    return null;
  },
  length: 0,
};
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.__VERSAO__ = 'teste';
globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
const { bytes, linhas, Elm, Rodizio, prepara } = await import('../src/carro/elm.js');
const { valorDe, MAPA } = await import('../src/carro/ds2.js');
const { grupos, encaixa, litrosPorGrama } = await import('../src/carro/motor.js');
const { fx, sinal, volta } = await import('../src/nucleo/util.js');

test('números com vírgula, sem zero negativo', () => {
  assert.equal(fx(-0.04, 1), '0,0');
  assert.equal(fx(-3.7, 1), '−3,7');
  assert.equal(fx(null), '—');
  assert.equal(sinal(4.61, 1), '+4,6');
  assert.equal(volta(83.456), '1:23,46');
});
test('resposta do OBD2', () => {
  assert.deepEqual(bytes('41 0C 0B 90', '41', '0C'), [0x0b, 0x90]);
  assert.equal(bytes('NO DATA', '41', '0C'), null);
  assert.deepEqual(bytes('BUS INIT: ...OK\r\n41 00 BE 3E B8 11', '41', '00'), [0xbe, 0x3e, 0xb8, 0x11]);
  assert.deepEqual(linhas('43 01 71 01 74 00 00', '43'), [[1, 0x71, 1, 0x74, 0, 0]]);
});
test('bloco da MS42 bate com a coleta real', () => {
  const r = [
    0x12, 0x26, 0xa0, 0x02, 0xf2, 0, 0, 0, 0, 59, 144, 157, 130, 107, 176, 2, 53, 0xed, 0x0e, 91, 100, 0, 0, 137, 0x76,
    0x88, 0x82, 0x0c,
  ];
  const v = k => valorDe(r, MAPA[k]);
  assert.equal(v('r'), 754);
  assert.ok(Math.abs(v('maf') - 4.1) < 0.05);
  assert.equal(v('adm'), 60);
  assert.ok(Math.abs(v('agua') - 69.75) < 0.1);
  assert.equal(v('avanco'), 6);
  assert.ok(v('lli') < 0);
  assert.ok(Math.abs(v('bat') - 13.97) < 0.01);
});
test('marcha certa sem ter usado a primeira', () => {
  const am = [];
  for (const k of [23.1, 31.4, 38.4]) for (let i = 0; i < 30; i++) am.push(k * (1 + ((i % 5) - 2) * 0.002));
  const g = grupos(am);
  assert.equal(g.length, 3);
  const m = encaixa(g);
  assert.equal(m.nome, 'manual');
  assert.ok(Math.abs(m.t[2] - 23.1) < 0.5);
  assert.ok(Math.abs(m.t[4] - 38.4) < 0.5);
});
test('marcha certa no automático', () => {
  const e = 36.2,
    m = encaixa([(1 / 2.22) * e, (1 / 1.6) * e, e, e / 0.75]);
  assert.equal(m.nome, 'autoGM');
});
test('consumo: gasolina com 32% de etanol gasta cerca de 12% mais litros que a pura', () => {
  const q = litrosPorGrama(0.32) / litrosPorGrama(0);
  assert.ok(q > 1.1 && q < 1.15, String(q));
});

/* porta de teste: responde o que mandarem, quando mandarem */
class Porta {
  constructor(f) {
    this.f = f;
    this.b = '';
  }
  async escreve(t) {
    this.b += t;
    if (!t.endsWith('\r')) return;
    const c = this.b.trim();
    this.b = '';
    for (const [ms, r] of this.f(c) || []) setTimeout(() => this.aoReceber(r), ms);
  }
}
test('resposta atrasada não vai para o pedido seguinte', async () => {
  let n = 0;
  const e = new Elm(
    new Porta(c =>
      c === '010C'
        ? ++n === 1
          ? [[80, '41 0C 0B 90\r\r>']]
          : [[5, '41 0C 10 00\r\r>']]
        : c === '010D'
          ? [[60, '41 0D 32\r\r>']]
          : [[5, '?\r\r>']],
    ),
  );
  await assert.rejects(e.cmd('010C', { prazo: 40, espera: '410C' }), { tipo: 'prazo' });
  assert.deepEqual(await e.pid('0D', 400), [0x32]);
});
test('queda durante um pedido vira erro na hora', async () => {
  const p = new Porta(() => []),
    e = new Elm(p);
  const t = performance.now();
  setTimeout(() => p.aoCair(), 20);
  await assert.rejects(e.cmd('010C', { prazo: 5000 }), { tipo: 'caiu' });
  assert.ok(performance.now() - t < 200);
  await assert.rejects(e.cmd('010D'), { tipo: 'caiu' });
});
test('central muda: prepara devolve que não achou o carro', async () => {
  const e = new Elm(
    new Porta(c => [[2, (c.startsWith('AT') ? (c === 'ATRV' ? '12.1V' : 'OK') : 'UNABLE TO CONNECT') + '\r\r>']]),
  );
  const p = await prepara(e, {});
  assert.equal(p.ok, false);
  assert.equal(p.volt, 12.1);
  assert.match(p.resp, /UNABLE/);
});
test('rodízio dá prioridade a rotação e velocidade', () => {
  const sup = new Set(['0C', '0D', '05', '0F', '04', '11', '0E', '10', '06', '07', '08', '09']),
    z = new Rodizio(),
    c = {};
  let t = 0;
  for (let i = 0; i < 400; i++) {
    const p = z.proxima(sup, t);
    c[p] = (c[p] || 0) + 1;
    t += 125;
  }
  assert.ok(c['0C'] >= 150, 'rotação ' + c['0C']);
  assert.ok(c['0D'] >= 75, 'velocidade ' + c['0D']);
  for (const p of sup) assert.ok(c[p] >= 3, p + ' ' + c[p]);
});
const { codigo, separa, descreve } = await import('../src/carro/falhas.js');
const { consumoReal } = await import('../src/carro/viagem.js');
test('códigos de falha', () => {
  assert.equal(codigo(0x01, 0x71), 'P0171');
  assert.equal(codigo(0x43, 0x00), 'C0300');
  assert.equal(codigo(0xc1, 0x55), 'U0155');
  assert.equal(codigo(0x10, 0x83), 'P1083');
  assert.deepEqual(
    separa([
      [1, 0x71, 1, 0x74, 0, 0],
      [3, 1, 0, 0, 0, 0],
    ]),
    ['P0171', 'P0174', 'P0301'],
  );
  assert.deepEqual(separa([[0, 0, 0, 0, 0, 0]]), []);
  assert.match(descreve('P0154'), /banco 2: sem atividade/);
  assert.match(descreve('P0304'), /cilindro 4/);
});
test('consumo real entre tanques cheios', () => {
  const r = consumoReal([
    { km: 1000, l: 50, cheio: true },
    { km: 1200, l: 10 },
    { km: 1500, l: 40, cheio: true },
  ]);
  assert.equal(r.length, 1);
  assert.equal(r[0].kml, 10);
});
const { Medida, curvaDino } = await import('../src/carro/medidas.js');
test('0 a 100 exato mesmo com poucas leituras por segundo', () => {
  /* aceleração constante: 100 km/h em 9,3 s; leituras a cada 0,37 s, velocidade inteira como a do carro */
  const m = new Medida('0100');
  let R = null;
  for (let t = 0; t < 14 && !R; t += 0.37) R = m.recebe({ t, v: Math.floor((Math.max(0, t - 1.05) * 100) / 9.3) });
  assert.ok(R && Math.abs(R.t - 9.3) < 0.25, String(R && R.t));
});
test('402 metros e frenagem', () => {
  const a = 3,
    m = new Medida('402');
  let R = null;
  for (let t = 0; t < 30 && !R; t += 0.25) R = m.recebe({ t, v: Math.max(0, t - 0.6) * a * 3.6 });
  assert.ok(R && Math.abs(R.t - Math.sqrt((2 * 402.336) / a)) < 0.12, String(R && R.t));
  const f = new Medida('1000');
  let F = null;
  for (let t = 0; t < 12 && !F; t += 0.25) F = f.recebe({ t, v: Math.max(0, 110 - t * 8 * 3.6) });
  assert.ok(F && Math.abs(F.dist - (100 / 3.6) ** 2 / 16) < 1.5, String(F && F.dist));
});
test('dinamômetro devolve a potência simulada', () => {
  const m = 1530,
    k = 23.1 / 1000,
    a = [];
  let r = 1800,
    t = 0;
  while (r < 6400) {
    a.push([t, r, r * k]);
    const v = (r * k) / 3.6,
      kw = 100 * 0.85,
      F = (kw * 1000) / v - 0.5 * 1.2 * 0.62 * v * v - 0.015 * m * 9.81;
    r += ((F / (m * 1.05)) * 0.12 * 3.6) / k;
    t += 0.12;
  }
  const R = curvaDino(a, m);
  assert.ok(R && Math.abs(R.pc - 136) < 9, String(R && R.pc));
});
test('rodízio intercala as sondas sem abandonar rotação e velocidade', () => {
  const r = new Rodizio(),
    sup = new Set(['0C', '0D', '05', '10', '11', '14', '15']);
  r.intercala(['14', '15'], () => {});
  const L = Array.from({ length: 40 }, (_, i) => r.proxima(sup, i * 90));
  const n = p => L.filter(x => x === p).length;
  assert.equal(n('14') + n('15'), 20);
  assert.equal(n('14'), n('15'));
  assert.ok(n('0C') >= 7);
  assert.ok(n('0D') >= 3);
  r.intercala(null, null);
  assert.ok(!Array.from({ length: 20 }, () => r.proxima(sup)).includes('14'));
});
test('água: aparece logo ao conectar e nunca fica mais de 5 s sem leitura, nem com medição armada', () => {
  const r = new Rodizio(),
    sup = new Set(['0C', '0D', '05', '10', '11', '14', '15']);
  const roda = (n, t0) => Array.from({ length: n }, (_, i) => [t0 + i * 105, r.proxima(sup, t0 + i * 105)]);
  assert.ok(
    roda(12, 0).some(x => x[1] === '05'),
    'primeira leitura em pouco mais de 1 s',
  );
  r.so = ['v', 'v', 'v', 'r'];
  r.intercala(['14', '15'], () => {});
  const L = roda(400, 1300).filter(x => x[1] === '05');
  let ant = 1300;
  for (const [t] of L) {
    assert.ok(t - ant <= 5300, `${t - ant} ms sem ler a água`);
    ant = t;
  }
  assert.ok(L.length >= 7);
});
test('consumo: litros por hora na lenta e km/l na estrada batem com a conta feita à mão', () => {
  /* gasolina com 32% de etanol: 12,8 g de ar por grama e 756 g por litro */
  const l = litrosPorGrama(0.32);
  assert.ok(Math.abs(l * 3.8 * 3600 - 1.41) < 0.02, 'lenta com 3,8 g/s: ' + l * 3.8 * 3600);
  assert.ok(Math.abs(100 / (l * 18 * 3600) - 14.92) < 0.1, '100 km/h com 18 g/s: ' + 100 / (l * 18 * 3600));
});
test('acerto pela bomba compara só o que o app acompanhou', async () => {
  const { acertoBomba } = await import('../src/carro/consumo.js');
  const ab = [
    { d: 0, km: 1000, l: 40, cheio: true },
    { d: 50, km: 1200, l: 10, cheio: false },
    { d: 100, km: 1400, l: 34, cheio: true },
  ];
  /* 400 km, 44 litros na bomba; o app viu tudo e mediu 40 */
  assert.ok(Math.abs(acertoBomba(ab, [{ d: 10, dist: 400, kmc: 400, litros: 40 }]).f - 1.1) < 1e-9);
  /* viu só 300 km e mediu 30 litros: a parte dele na bomba é 33 */
  assert.ok(Math.abs(acertoBomba(ab, [{ d: 10, dist: 300, kmc: 300, litros: 30 }]).f - 1.1) < 1e-9);
  /* viagens já corrigidas não são corrigidas de novo */
  assert.ok(Math.abs(acertoBomba(ab, [{ d: 10, dist: 400, kmc: 400, litros: 44, ac: 1.1 }]).f - 1.1) < 1e-9);
  assert.equal(acertoBomba(ab, [{ d: 10, dist: 100, kmc: 100, litros: 10 }]), null, 'viu pouco demais');
  assert.equal(acertoBomba(ab.slice(0, 2), [{ d: 10, dist: 400, litros: 40 }]), null, 'só um tanque cheio');
  assert.equal(acertoBomba([], []), null);
  const r = acertoBomba(ab, [{ d: 10, dist: 400, kmc: 400, litros: 15 }]);
  assert.ok(r.ruim && r.f === 1, 'litros digitados errado não mudam a conta');
});
test('primeira média: junta as viagens da 2.0.1 e ignora as anteriores', async () => {
  const { semente } = await import('../src/carro/consumo.js');
  const v = (d, dist, litros, o = {}) => ({ d, dist, litros, dur: 100, tmov: 80, ...o });
  const s = semente([v(200, 10, 1), v(300, 20, 2.5, { kmc: 18 }), v(50, 99, 1), v(400, 0.1, 0.5)], 100);
  assert.deepEqual(s, { ini: 200, km: 28, l: 3.5, t: 160, tp: 40, lp: null });
  assert.equal(semente([v(50, 99, 1)], 100), null);
});
test('velocidade firme: 5 s sem variar mais que 5 km/h', async () => {
  const { firme } = await import('../src/carro/consumo.js');
  const roda = f => {
    const L = [];
    let r;
    for (let t = 0; t <= 8000; t += 250) r = firme(L, t, f(t));
    return r;
  };
  assert.equal(
    roda(() => 90),
    true,
  );
  assert.equal(
    roda(t => 88 + (t % 1000 ? 2 : 0)),
    true,
  );
  assert.equal(
    roda(t => 40 + t / 250),
    false,
    'acelerando',
  );
  const L = [];
  assert.equal(firme(L, 0, 90), false, 'acabou de começar');
});
test('caixa-preta: linhas de meio em meio segundo, sem inventar leitura vencida', async () => {
  const { linhasDe } = await import('../src/carro/caixa.js');
  const h = {
    agua: [
      [0, 90],
      [4000, 95],
    ],
    r: Array.from({ length: 40 }, (_, i) => [i * 500, 2000 + i]),
  };
  const R = linhasDe(h, 0, 20000, ['r', 'agua', 'bat']);
  assert.equal(R.length, 41);
  assert.deepEqual(R[0], [0, 2000, 90, null]);
  assert.deepEqual(R[7], [3.5, 2007, 90, null]);
  assert.deepEqual(R[8], [4, 2008, 95, null]);
  assert.equal(R[32][2], 95, '12 s depois ainda vale');
  assert.equal(R[33][2], null, 'passou disso, fica vazio');
});
test('pé parado ao reconectar não é corte de combustível; pé solto é', async () => {
  const E = await import('../src/nucleo/estado.js'),
    { emCorte } = await import('../src/carro/motor.js');
  localStorage.removeItem('azp_pedalMin');
  E.poe('acel', 30);
  E.poe('r', 2400);
  E.poe('v', 90);
  E.poe('maf', 12.6);
  assert.equal(emCorte(), false);
  E.poe('acel', 13);
  E.poe('maf', 7);
  assert.equal(emCorte(), true);
  E.poe('acel', 22);
  E.poe('maf', 9);
  assert.equal(emCorte(), false);
  E.esquece();
});
