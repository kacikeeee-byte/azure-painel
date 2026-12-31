/* Azure F30: contas e protocolo. Roda num processo à parte, porque o carro é escolhido ao carregar. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.__CARRO__ = 'f30';
globalThis.localStorage = {
  d: { azp_aj: '{"agua":101,"cambio":"manual"}', azp_perfil: 'Prisma' },
  getItem(k) {
    return this.d[k] ?? null;
  },
  setItem(k, v) {
    this.d[k] = String(v);
  },
  removeItem(k) {
    delete this.d[k];
  },
  key(i) {
    return Object.keys(this.d)[i];
  },
  get length() {
    return Object.keys(this.d).length;
  },
};
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.__VERSAO__ = 'teste';
globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
const { mensagens, varios, Elm, prepara, Rodizio, pidDe, PIDS } = await import('../src/carro/elm.js');
const { separaCan, descreve } = await import('../src/carro/falhas.js');
const { aj, PERFIL, guardar, backup, leBackup } = await import('../src/nucleo/armazem.js');
const { encaixa, vermelho, litrosPorGrama, giroTroca, vazao, marcha } = await import('../src/carro/motor.js');
const { poe, nivel, con } = await import('../src/nucleo/estado.js');
const { CANAIS, ORDEM } = await import('../src/carro/canais.js');
const { puxadaTurbo, TESTES } = await import('../src/carro/testes.js');
const { METRICAS } = await import('../src/carro/guardian.js');

test('os dados da E46 não entram na F30, nem os da F30 nos da E46', () => {
  assert.equal(PERFIL, 'BMW F30');
  assert.equal(aj.agua, 117);
  assert.equal(aj.cambio, 'autoZF8');
  guardar('viagens', [1]);
  assert.equal(localStorage.d.azf30_viagens, '[1]');
  assert.equal(localStorage.d.azp_viagens, undefined);
  const b = JSON.parse(backup());
  assert.ok(Object.keys(b.dados).every(k => k.startsWith('azf30_')));
  assert.equal(leBackup('{"dados":{"azp_aj":"{}"}}'), null, 'cópia da E46 recusada');
  assert.ok(leBackup(backup()));
});
test('resposta em pedaços da rede CAN', () => {
  assert.deepEqual(mensagens('00B\r0:410C0BB80D32\r1:0584110F46AAAA'), [
    [0x41, 0x0c, 0x0b, 0xb8, 0x0d, 0x32, 0x05, 0x84, 0x11, 0x0f, 0x46],
  ]);
  assert.deepEqual(mensagens('00 B \r0: 41 0C 0B B8 0D 32'), [], 'faltou pedaço: não inventa');
  assert.deepEqual(mensagens('4100BE3FA813\r410098180001').length, 2);
  assert.deepEqual(mensagens('NO DATA'), []);
});
test('vários itens num pedido só', () => {
  const o = varios('00A\r0:410C0BB80D32\r1:05840F46AAAAAA', ['0C', '0D', '05', '0F']);
  assert.equal(PIDS['0C'][1](o['0C']), 750);
  assert.deepEqual([o['0D'], o['05'], o['0F']], [[0x32], [0x84], [0x46]]);
  assert.deepEqual(varios('410D32', ['0D', '0C']), { '0D': [0x32] });
  assert.deepEqual(varios('410C0B', ['0C']), {}, 'item cortado não vale');
});
test('códigos em CAN: a quantidade não vira código', () => {
  assert.deepEqual(separaCan('43010299', 0x43), { ok: true, c: ['P0299'] });
  assert.deepEqual(separaCan('4300', 0x43), { ok: true, c: [] });
  assert.deepEqual(separaCan('008\r0:430302990171\r1:0016AAAAAAAAAA', 0x43).c, ['P0299', 'P0171', 'P0016']);
  assert.equal(separaCan('NO DATA', 0x43).ok, false);
  assert.match(descreve('P0299'), /Turbo/);
});

class Porta {
  constructor(f) {
    this.f = f;
    this.p = [];
  }
  async escreve(t) {
    const c = t.trim();
    this.p.push(c);
    setTimeout(() => this.aoReceber(this.f(c) + '\r\r>'), 1);
  }
}
/* motor e câmbio na mesma rede; `fala`: o câmbio responde antes */
const rede =
  ({ fisico = true, lote = true } = {}) =>
  c => {
    rede.para ??= '7DF';
    if (c === 'ATZ') rede.para = '7DF';
    if (c.startsWith('ATSH')) rede.para = c.slice(4);
    if (c === 'ATRV') return '12.6V';
    if (c === 'ATDPN') return 'A6';
    if (c.startsWith('AT')) return 'OK';
    const so = rede.para === '7E0';
    if (so && !fisico) return 'NO DATA';
    const cambio = c === '0100' ? '410098180001\r' : c === '0120' ? '412000000000\r' : '';
    const m = {
      '0100': '4100BE3FA813',
      '0120': '4120A005B015',
      '0140': '414044CC0011',
      '0160': '416060000000',
      '010C0D050F04': lote ? '00C\r0:410C0BB80D00\r1:05840F460440AA' : '7F0112',
    }[c];
    return m ? (so ? '' : cambio) + m : 'NO DATA';
  };
test('conecta em CAN falando só com o motor', async () => {
  const P = new Porta(rede()),
    e = new Elm(P),
    r = await prepara(e, {});
  assert.ok(r.ok);
  assert.deepEqual(P.p.slice(0, 9), ['ATZ', 'ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATAT2', 'ATSP6', 'ATRV', '0100']);
  assert.equal(e.alvo, '7E0');
  assert.equal(e.porVez, 6);
  for (const p of ['0B', '10', '11', '23', '62', '63']) assert.ok(e.sup.has(p), p);
  assert.equal(e.unica, false);
});
test('central que não aceita endereço nem pedido em grupo: junta as listas e pergunta um por um', async () => {
  const a = new Elm(new Porta(rede({ fisico: false })));
  await prepara(a, {});
  assert.equal(a.alvo, '');
  assert.equal(a.porVez, 1);
  assert.ok(a.sup.has('0B') && a.sup.has('10'), 'a lista do câmbio não esconde a do motor');
  const b = new Elm(new Porta(rede({ lote: false })));
  await prepara(b, {});
  assert.equal(b.alvo, '7E0');
  assert.equal(b.porVez, 1);
});
test('grupo: rotação, velocidade e pressão em todos; ninguém fica esquecido', () => {
  const sup = new Set(['0C', '0D', '0B', '05', '0F', '04', '49', '11', '10', '06', '07', '0E', '5C', '33', '2F']),
    z = new Rodizio(),
    n = {};
  for (let i = 0; i < 300; i++) {
    const L = z.lote(sup, 6, i * 120);
    assert.ok(L.length <= 6 && new Set(L).size === L.length);
    for (const p of ['0C', '0D', '0B']) assert.ok(L.includes(p) || L.length === 6, p);
    for (const p of L) n[p] = (n[p] || 0) + 1;
  }
  assert.ok(n['0C'] >= 290);
  for (const p of sup) if (p !== '11' && p !== '33') assert.ok(n[p] >= 2, p + ' ' + n[p]);
  assert.equal(n['11'], undefined, 'com pedal na lista, a borboleta não é o pedal');
  assert.equal(pidDe('acel', new Set(['11'])), '11');
});
test('ZF de 8 marchas', () => {
  const k = [4.714, 3.143, 2.106, 1.667, 1.285, 1, 0.839, 0.667].map(r => 38.6 / r),
    m = encaixa([k[2], k[4], k[7]]);
  assert.equal(m.nome, 'autoZF8');
  assert.ok(Math.abs(m.t[7] - k[7]) < 1);
  for (const [i, kmh] of [
    [3, 40],
    [6, 70],
    [8, 110],
  ])
    assert.equal(marcha((kmh / (38 / [4.714, 3.143, 2.106, 1.667, 1.285, 1, 0.839, 0.667][i - 1])) * 1000, kmh), i);
});
test('limites do N20: nada de alarme falso', () => {
  con.estado = 'on';
  poe('r', 2000);
  for (const v of [12.4, 13, 14.8, 15.5]) assert.equal(nivel('bat', v), '', v + ' V');
  assert.equal(nivel('agua', 109), '');
  assert.equal(nivel('agua', 113), 'av');
  assert.equal(nivel('agua', 118), 'al');
  assert.equal(nivel('oleo', 120), '');
  assert.equal(nivel('oleo', 144), 'al');
});
test('com o óleo frio a faixa vermelha desce', () => {
  poe('agua', 95);
  poe('oleo', 40);
  assert.ok(vermelho() < 5000);
  poe('oleo', 95);
  assert.equal(vermelho(), 6500);
  assert.ok(giroTroca() <= 6200);
});
test('combustível: etanol gasta mais; o número da central vale mais que a conta', () => {
  const q = litrosPorGrama(1) / litrosPorGrama(0.32);
  assert.ok(q > 1.3 && q < 1.5, String(q));
  poe('r', 2000);
  poe('maf', 30);
  const conta = vazao();
  poe('vaz', 7.2);
  assert.ok(Math.abs(vazao() - 0.002) < 1e-9);
  assert.ok(conta > 0.002 && conta < 0.004);
});
test('leituras: um banco, turbo sempre, nada que só o cabo da E46 lê', () => {
  for (const k of ['stft2', 'ltft2', 'inj', 'isa']) assert.equal(CANAIS[k], undefined);
  assert.ok(ORDEM.includes('turbo') && !CANAIS.turbo.raro && !CANAIS.oleo.cabo);
  assert.ok(!TESTES.va && !TESTES.so && TESTES.tu);
  assert.ok(METRICAS.pb && !METRICAS.lt2 && !METRICAS.ca1);
});
test('teste do turbo', () => {
  const am = Array.from({ length: 50 }, (_, i) => [i * 0.12, 1800 + i * 65, Math.min(0.8, i * 0.06), 40 + i * 0.3]),
    D = puxadaTurbo(am);
  assert.ok(Math.abs(D.pico - 0.8) < 0.001);
  assert.ok(D.t80 > 1.1 && D.t80 < 1.5, String(D.t80));
  assert.ok(D.sobe > 13 && D.c.length > 8);
  assert.equal(puxadaTurbo(am.map(x => [x[0], x[1], 0, 40])), null);
});
