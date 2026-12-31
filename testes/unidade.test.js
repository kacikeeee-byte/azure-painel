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
test('tanque: o número do painel do carro vira litros', async () => {
  const { litrosDoPainel } = await import('../src/carro/viagem.js');
  for (const [t, l] of [
    ['0439', 43.9],
    ['0652+', 65.2],
    ['237415', 65.2],
    ['43,9', 43.9],
    ['055', 5.5],
    ['43', 43],
    ['', null],
    ['abc', null],
  ])
    assert.equal(litrosDoPainel(t), l, t);
});
test('tanque: vale o que for mais novo, sem descontar o que a viagem gastou antes', async () => {
  const { bordo } = await import('../src/carro/viagem.js');
  const d = 1.7e12,
    H = 36e5,
    poe = (k, v) => localStorage.setItem('azp_' + k, JSON.stringify(v));
  poe('abast', [{ d, l: 50, km: 1000, cheio: true }]);
  poe('viagens', [
    { d: d + 5 * H, dist: 30, litros: 4 },
    { d: d + 2 * H, dist: 80, litros: 8 },
  ]);
  assert.equal(Math.round(bordo().resta), 51);
  /* leu 40 litros no meio da segunda viagem, quando ela já tinha gasto 1 */
  poe('tanqueReal', { d: d + 5.5 * H, l: 40, v: d + 5 * H, la: 1 });
  assert.equal(Math.round(bordo().resta * 10) / 10, 37);
  /* pôs 10 litros sem encher */
  poe('abast', [
    { d, l: 50, km: 1000, cheio: true },
    { d: d + 6 * H, l: 10, km: 1110, cheio: false },
  ]);
  assert.equal(Math.round(bordo().resta * 10) / 10, 47);
  /* encheu depois: a leitura antiga não vale mais */
  poe('abast', [{ d: d + 9 * H, l: 50, km: 1200, cheio: true }]);
  assert.equal(bordo().resta, 63);
  for (const k of ['abast', 'viagens', 'tanqueReal']) localStorage.removeItem('azp_' + k);
});
test('revisões: vencem pelo que chegar antes, quilômetros, gasolina ou tempo', async () => {
  const { aj } = await import('../src/nucleo/armazem.js'),
    { revisoes, textoRevisao, vencidas, acertaLitros } = await import('../src/carro/viagem.js'),
    guarda = { ...aj },
    MES = 30.44 * 864e5,
    agora = Date.now();
  for (const k of ['abast', 'viagens']) localStorage.removeItem('azp_' + k);
  Object.assign(aj, { odo: { km: 100000, base: 4000 }, kmApp: 4000, lApp: 700 });
  const uma = m => {
    aj.manut = [{ n: 'Óleo', i: 10000, u: 96000, ...m }];
    return revisoes(agora)[0];
  };
  /* só quilômetros */
  let r = uma({});
  assert.equal(r.por, 'km');
  assert.equal(textoRevisao(r), 'faltam 6.000 km');
  /* 4.000 km com 700 litros: cidade. O limite de 1.000 litros chega antes */
  r = uma({ gas: 1, uk: 0, ul: 0 });
  assert.equal(r.por, 'gas');
  assert.ok(Math.abs(r.f - 0.3) < 0.001);
  /* metade da distância foi com o app desligado: os litros dobram, e venceu */
  aj.odo = { km: 104000, base: 4000 };
  r = uma({ gas: 1, uk: 0, ul: 0 });
  assert.ok(Math.abs(r.l - 1400) < 1 && r.f < 0 && r.st === 'al');
  assert.equal(vencidas().length, 1);
  /* sem saber os litros, usa o consumo médio do carro */
  aj.odo = { km: 100000, base: 4000 };
  r = uma({ gas: 1 });
  const gas = x => x.contas.find(c => c.por === 'gas').l;
  assert.ok(Math.abs(gas(r) - 400) < 1);
  /* litros lidos no painel do carro */
  aj.manut = [{ n: 'Óleo', i: 10000, u: 96000, gas: 1 }];
  acertaLitros(aj.manut[0], 520);
  assert.ok(Math.abs(gas(revisoes(agora)[0]) - 520) < 1);
  /* tempo */
  r = uma({ m: 12, ud: agora - 11.6 * MES });
  assert.equal(r.por, 'tempo');
  assert.equal(r.st, 'av');
  assert.equal(textoRevisao(r), 'faltam 12 dias');
  assert.equal(textoRevisao(uma({ m: 12, ud: agora - 15 * MES })), 'venceu há 3 meses');
  assert.equal(textoRevisao(uma({ u: null })), 'sem data');
  Object.assign(aj, guarda);
});
test('nota de economia: viagem firme quase não perde; freada, parada e velocidade contam', async () => {
  const { Medidor, novaEco, economia } = await import('../src/carro/economia.js');
  /* roda uma lista de [segundos, km/h no fim, litros por segundo, rpm, pedal] */
  const roda = L => {
    const ec = novaEco(),
      M = new Medidor(ec);
    let t = 0,
      v = L[0][1],
      dist = 0,
      litros = 0;
    for (const [s, fim, q, r = 2200, acel = 20] of L) {
      const v0 = v;
      for (let i = 1; i <= s * 4; i++) {
        t += 0.25;
        v = v0 + ((fim - v0) * i) / (s * 4);
        M.passo({ t, dt: 0.25, v, r, acel, q, agua: 90, massa: 1530 });
        dist += (v * 0.25) / 3600;
        litros += q * 0.25;
      }
    }
    return { ec, dist, litros, e: economia({ ec, dist, litros }) };
  };
  const firme = roda([[600, 80, 0.0022]]);
  assert.ok(firme.e.nota >= 97, 'firme: ' + firme.e.nota);
  /* freadas de 60 a 0 em 6 s: cada uma joga fora perto de 0,026 litro */
  const cidade = roda(
    Array.from({ length: 10 }, () => [
      [12, 60, 0.004],
      [20, 60, 0.0016],
      [6, 0, 0],
      [15, 0, 0.0003, 740, 0],
    ]).flat(),
  );
  assert.equal(cidade.ec.nf, 10);
  assert.ok(Math.abs(cidade.ec.fre / 10 - 0.026) < 0.004, 'por freada: ' + cidade.ec.fre / 10);
  assert.equal(cidade.ec.par, 0, 'semáforo curto não conta');
  assert.ok(cidade.e.nota < 60 && cidade.e.L[0].k === 'fre', 'cidade: ' + cidade.e.nota);
  /* tirando o pé antes, a mesma parada não custa nada */
  const leve = roda([
    [60, 60, 0.0016],
    [22, 0, 0],
  ]);
  assert.equal(leve.ec.nf, 0);
  assert.equal(leve.ec.fre, 0);
  /* 5 minutos parado: só o que passa de meio minuto */
  const parado = roda([
    [300, 0, 0.0004, 740, 0],
    [200, 60, 0.0016],
  ]);
  assert.ok(Math.abs(parado.ec.par - 270 * 0.0004) < 0.015);
  /* a 140, um terço do gasto é por passar de 110 */
  const corre = roda([[600, 140, 0.0042]]);
  assert.ok(corre.ec.vel / corre.litros > 0.2 && corre.ec.vel / corre.litros < 0.4);
  assert.equal(economia({ dist: 0.5, litros: 0.1, ec: novaEco() }), null);
  assert.equal(economia({ dist: 20, litros: 2 }), null, 'viagem antiga, sem a conta');
});
test('trajeto: cabe em pouco espaço, volta igual e esconde as pontas', async () => {
  const { codifica, decodifica, enxuga, comprimento, semPontas } = await import('../src/carro/trajeto.js'),
    { distancia } = await import('../src/nucleo/util.js');
  /* 20 km com curvas, um ponto a cada 10 m, com 2 m de tremor do GPS */
  const P = [];
  for (let i = 0; i <= 2000; i++) {
    const x = i * 10;
    P.push([
      -23.55 + (900 * Math.sin(x / 1400) + 2 * Math.sin(i * 2.3)) / 111320,
      -46.63 + x / (111320 * Math.cos((23.55 * Math.PI) / 180)),
      40 + 30 * Math.sin(x / 900),
    ]);
  }
  const E = enxuga(P),
    c = codifica(E),
    D = decodifica(c);
  assert.ok(JSON.stringify(c).length < 2500, 'tamanho: ' + JSON.stringify(c).length);
  assert.equal(D.length, E.length);
  D.forEach((q, i) => {
    assert.ok(distancia(q, E[i]) < 1.2);
    assert.ok(Math.abs(q[2] - E[i][2]) <= 1.6);
  });
  assert.ok(Math.abs(comprimento(D) / comprimento(P) - 1) < 0.05);
  /* nenhum ponto original fica longe da linha guardada */
  const longe = Math.max(...P.filter((_, i) => i % 7 === 0).map(q => Math.min(...D.map(d => distancia(q, d)))));
  assert.ok(longe < 400, 'mais longe: ' + longe);
  const S = semPontas(D);
  assert.ok(distancia(S[0], P[0]) >= 330 && distancia(S[S.length - 1], P[P.length - 1]) >= 330);
  assert.equal(semPontas(P.slice(0, 80)), null, 'viagem de 800 m não mostra o caminho');
});
test('VANOS: motor bom enche desde baixo; vedação gasta falta abaixo de 3.000 e salta', async () => {
  const { enchimento } = await import('../src/carro/testes.js');
  const puxa = f => {
    const A = [];
    for (let t = 0, i = 0; t < 9; t += 0.11, i++) {
      const r = 1500 + 400 * t;
      A.push(i % 2 ? [t, 'maf', (r / 1000) * 22 * f(r)] : [t, 'r', r]);
    }
    return enchimento(A);
  };
  const bom = puxa(r => 1 - 0.1 * Math.max(0, (3300 - r) / 1800));
  assert.ok(bom.q > 90 && bom.salto < 6, `bom: ${bom.q}, ${bom.salto}`);
  const ruim = puxa(r => (r < 2850 ? 0.75 : r > 3150 ? 1 : 0.75 + (0.25 * (r - 2850)) / 300));
  assert.ok(ruim.q < 78 && ruim.salto > 12, `ruim: ${ruim.q}, ${ruim.salto}`);
  /* altitude e sensor descalibrado mudam tudo por igual: o resultado é o mesmo */
  const serra = puxa(r => 0.7 * (1 - 0.1 * Math.max(0, (3300 - r) / 1800)));
  assert.ok(Math.abs(serra.q - bom.q) < 0.5);
  assert.equal(enchimento([[0, 'r', 1500]]), null);
});
test('código novo: só o que a última leitura não tinha', async () => {
  const { codigosNovos } = await import('../src/carro/falhas.js');
  const a = { c: ['P0174'], pend: ['P0171'] };
  assert.deepEqual(codigosNovos(a, { c: ['P0174'], pend: ['P0171'] }), { c: [], pend: [] });
  assert.deepEqual(codigosNovos(a, { c: ['P0174', 'P0302'], pend: [] }), { c: ['P0302'], pend: [] });
  assert.deepEqual(codigosNovos(a, { c: ['P0174', 'P0171'], pend: [] }).c, ['P0171'], 'pendente que virou gravado');
  assert.deepEqual(codigosNovos(null, { c: ['P0174'], pend: [] }).c, ['P0174']);
});

/* ---------- 3.0 ---------- */
test('modos: o que existia até a 2.2 vira o modo certo', async () => {
  const { modoDe } = await import('../src/nucleo/armazem.js');
  for (const [antes, depois] of [
    [{}, { modo: 'classic' }],
    [{ pagina: 'relogios', estilo: 'classico' }, { modo: 'classic' }],
    [{ silencio: 1 }, { modo: 'night' }],
    [{ silencio: 'noite' }, { modo: 'classic' }],
    [
      { estilo: 'laminas', silencio: 1 },
      { modo: 'digital', digital: 'laminas' },
    ],
    [
      { pagina: 'digital', estilo: 'arcos' },
      { modo: 'digital', digital: 'blocos' },
    ],
    [{ pagina: 'foco' }, { modo: 'focus' }],
    [{ pagina: 'foco', hud: 1 }, { modo: 'hud' }],
    [{ pagina: 'mapa' }, { modo: 'mapa' }],
  ])
    assert.deepEqual(modoDe(antes), depois, JSON.stringify(antes));
});
test('câmbio automático: conversor escorregando não troca a marcha, e parado não inventa', async () => {
  const { aj } = await import('../src/nucleo/armazem.js'),
    M = await import('../src/carro/motor.js');
  assert.equal(aj.cambio, 'automatico', 'o dono informou');
  M.refazMarchas();
  const t = M.tabela().t;
  assert.equal(t.length, 5);
  assert.equal(M.ehAutomatico(), true);
  /* 323i com a ZF: perto de 38 km/h a cada 1.000 rpm em 4ª, mais em 5ª */
  assert.ok(t[3] > 33 && t[3] < 40 && t[4] > t[3], t.join());
  t.forEach((k, i) => {
    const v = [22, 48, 70, 95, 120][i],
      r = (v / k) * 1000;
    assert.equal(M.marcha(r, v), i + 1, `${i + 1}ª travada`);
    assert.equal(M.marcha(r * 1.07, v), i + 1, `${i + 1}ª com o conversor 7% solto`);
  });
  assert.equal(M.marcha(2600, 9), 1, 'saindo do lugar');
  assert.equal(M.marcha(750, 0), null, 'parado: P, N ou D, não dá para saber');
  aj.cambio = 'manual';
  M.refazMarchas();
  assert.equal(M.ehAutomatico(), false);
  assert.equal(M.marcha(750, 0), 'N');
  aj.cambio = 'automatico';
  M.refazMarchas();
});
test('pressão do coletor estimada: lenta, cruzeiro e pé no fundo', async () => {
  const { coletor } = await import('../src/carro/motor.js');
  /* lenta quente: 4 g/s a 740 rpm. Num seis cilindros aspirado fica perto de 30 a 40 kPa */
  const l = coletor(4, 740, 35),
    c = coletor(18, 2400, 30),
    f = coletor(118, 5500, 25);
  assert.ok(l > 25 && l < 42, 'lenta ' + l);
  assert.ok(c > l && c < 62, 'cruzeiro ' + c);
  assert.ok(f > 88 && f <= 102, 'fundo ' + f);
});
test('100 a 200: tempo certo e margem que cresce quando a aceleração é fraca', () => {
  const mede = (tipo, ac, dt, ini) => {
    const m = new Medida(tipo);
    let R = null;
    for (let t = 0; t < 90 && !R; t += dt) R = m.recebe({ t, v: Math.floor(ini + ac * t) });
    return R;
  };
  const a = mede('100200', 5.5, 0.21, 88);
  assert.ok(Math.abs(a.t - 100 / 5.5) < 0.3, 'tempo ' + a.t);
  assert.ok(a.m > 0.08 && a.m < 0.35, 'margem ' + a.m);
  const b = mede('60120', 14, 0.12, 48),
    c = mede('60120', 3, 0.12, 48);
  assert.ok(Math.abs(b.t - 60 / 14) < 0.2 && Math.abs(c.t - 20) < 0.5);
  assert.ok(c.m > b.m * 1.8, `fraca ${c.m}, forte ${b.m}`);
  /* a curva vai do começo ao fim e cabe no aparelho */
  assert.deepEqual(a.c[0], [0, 100]);
  assert.ok(a.c.length <= 92 && Math.abs(a.c.at(-1)[0] - a.t) < 0.25 && a.c.at(-1)[1] >= 200);
});
test('margem da medição cobre o erro de verdade', () => {
  /* 300 arrancadas com aceleração e intervalo variados: o tempo certo cai dentro da margem quase sempre */
  let s = 7,
    dentro = 0;
  const x = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let n = 0; n < 300; n++) {
    const T = 6 + x() * 8,
      dt = 0.12 + x() * 0.2,
      f0 = x() * dt,
      m = new Medida('0100');
    let R = null;
    for (let t = f0; t < 40 && !R; t += dt)
      R = m.recebe({ t, v: Math.floor(100 * Math.min(1.3, Math.max(0, (t - 2) / T)) ** 0.8) });
    if (R && Math.abs(R.t - T) <= R.m + 0.02) dentro++;
  }
  assert.ok(dentro >= 270, dentro + ' de 300');
});
test('Guardian: vê mudança de verdade, não se assusta com uma viagem estranha nem com o acaso', async () => {
  const { inclina, julga, METRICAS } = await import('../src/carro/guardian.js'),
    P = y => y.map((v, i) => [i * 864e5, v]);
  assert.ok(Math.abs(inclina([1, 2, 3, 4, 5, 6, 7]).muda - 6) < 1e-9);
  /* um ponto fora da curva não move a inclinação */
  assert.ok(Math.abs(inclina([90, 90, 91, 90, 130, 90, 91, 90]).muda) < 1);
  const agua = METRICAS.wq;
  let r = julga(P([90, 91, 91, 92, 93, 93, 95, 96, 97, 98]), agua);
  assert.equal(r.st, 'av');
  assert.match(r.tx, /^Subiu \d+\u00a0°C nas últimas 10 viagens\.$/);
  assert.match(r.porque, /^Pode ser/);
  assert.equal(julga(P([98, 97, 97, 96, 95, 95, 93, 92, 91, 90]), agua).st, 'muda', 'água caindo não preocupa');
  r = julga(P([92, 91, 93, 92, 91, 92, 93, 92, 92, 104]), agua);
  assert.ok(
    r.st === 'av' && r.fora && /A última viagem deu 104/.test(r.tx) && /Uma vez só pode ser acaso/.test(r.porque),
  );
  assert.equal(julga(P([92, 93, 91, 92, 93, 91, 92, 93]), agua).st, 'ok');
  r = julga(P([92, 93, 91]), agua);
  assert.equal(r.st, 'poucos');
  assert.equal(r.tx, 'Faltam 3 viagens para comparar.');
  /* mudança certa mas pequena demais para importar */
  assert.equal(julga(P([14, 14.01, 14.02, 14.03, 14.04, 14.05, 14.06, 14.07]), METRICAS.bt).st, 'ok');
  assert.equal(julga(P([14.1, 14.1, 14, 13.9, 13.9, 13.8, 13.7, 13.6]), METRICAS.bt).st, 'av');
});
test('Guardian: nenhum texto afirma um defeito', async () => {
  const { METRICAS } = await import('../src/carro/guardian.js');
  for (const [k, m] of Object.entries(METRICAS))
    for (const t of [m.sobe, m.desce]) {
      assert.ok(t && t.endsWith('.'), k);
      if (/termostato|radiador|bobina|catalisador|regulador|bico/.test(t))
        assert.match(t, /[Pp]ode ser|dão o mesmo sinal|confira/, `${k}: ${t}`);
    }
});
test('revisão: data prevista só com uma semana de uso', async () => {
  const { ritmo, vence } = await import('../src/carro/viagem.js'),
    D = 864e5,
    t = Date.now(),
    poe = L => localStorage.setItem('azp_viagens', JSON.stringify(L.map(([d, dist]) => ({ d: t - d * D, dist }))));
  poe([
    [3, 30],
    [2, 30],
    [1, 30],
    [0.5, 30],
  ]);
  assert.equal(ritmo(t), null);
  poe([
    [20, 200],
    [12, 200],
    [6, 200],
    [1, 200],
    [60, 9999],
  ]);
  assert.ok(Math.abs(ritmo(t) - 40) < 0.01);
  assert.ok(Math.abs(vence({ f: 0.2, por: 'km', falta: 1200 }, t) - (t + 30 * D)) < 1000);
  assert.equal(vence({ f: -0.1, por: 'km', falta: -100 }, t), null);
  localStorage.removeItem('azp_viagens');
});
test('painel montado: nenhuma combinação de peças se sobrepõe nem sai da tela', async () => {
  const { encaixa: arruma, MODELOS, TAMANHOS } = await import('../src/telas/painel/custom.js');
  const casos = [
    ...Object.values(MODELOS).map(m => m.itens),
    ...Object.keys(TAMANHOS).map(s => Array.from({ length: 8 }, () => ({ k: 'v', t: 'numero', s: +s }))),
    [{ k: 'r', t: 'relogio', s: 9 }],
  ];
  for (const [w, h] of [
    [390, 560],
    [844, 300],
    [844, 390],
    [320, 500],
    [1440, 840],
  ])
    for (const L of casos) {
      const R = arruma(L, w, h);
      assert.ok(R.length >= 1);
      for (const [i, a] of R.entries()) {
        assert.ok(
          a.x >= -0.5 && a.y >= -0.5 && a.x + a.w <= w + 0.5 && a.y + a.h <= h + 0.5,
          JSON.stringify([w, h, a]),
        );
        for (const b of R.slice(i + 1))
          assert.ok(
            a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5,
            JSON.stringify([w, h, a, b]),
          );
      }
    }
});
test('volta pelo GPS: uma posição por segundo, com ruído, e o tempo erra menos de 0,3 s', async () => {
  const { daLinha, cruzou } = await import('../src/carro/pista.js');
  /* pista redonda de 1.200 m, a 100 km/h: 43,2 s por volta. O erro do GPS anda devagar, como o de verdade */
  let sem = 11;
  const x = () => ((sem = (sem * 16807) % 2147483647) - 1) / 2147483646 - 0.5,
    R = 1200 / (2 * Math.PI),
    c = [-23.55, -46.63],
    T = 43.2,
    em = (t, dx, dy) => {
      const a = (t / T) * 2 * Math.PI;
      return [
        c[0] + (R * Math.cos(a) + dx) / 111320,
        c[1] + (R * Math.sin(a) + dy) / (111320 * Math.cos((c[0] * Math.PI) / 180)),
      ];
    },
    linha = { p: em(0, 0, 0), h: 90 };
  let ant = null,
    dx = 0,
    dy = 0,
    longe = false;
  const P = [];
  for (let t = 2.37; t < T * 12; t += 1) {
    dx = dx * 0.97 + x() * 1.6;
    dy = dy * 0.97 + x() * 1.6;
    const q = { ...daLinha(em(t, dx, dy), linha), t: t * 1000 };
    if (Math.hypot(q.f, q.l) > 45) longe = true;
    const k = longe ? cruzou(ant, q) : null;
    if (k != null) {
      P.push(k / 1000);
      longe = false;
    }
    ant = q;
  }
  assert.equal(P.length, 11);
  for (let i = 1; i < P.length; i++) assert.ok(Math.abs(P[i] - P[i - 1] - T) < 0.3, 'volta de ' + (P[i] - P[i - 1]));
  /* no sentido contrário, ou longe para o lado, não conta */
  assert.equal(cruzou({ f: 5, l: 0, t: 0 }, { f: -20, l: 0, t: 1000 }), null);
  assert.equal(cruzou({ f: -10, l: 60, t: 0 }, { f: 12, l: 60, t: 1000 }), null);
  assert.equal(cruzou({ f: -10, l: 3, t: 0 }, { f: 10, l: 3, t: 1000 }), 500);
});
