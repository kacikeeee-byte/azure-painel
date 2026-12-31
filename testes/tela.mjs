/* Testes no navegador com aparelhos simulados. Uso: node monta.mjs --teste && node testes/tela.mjs [filtro] */
import assert from 'node:assert/strict';
import { chromium, servidor, aba, TELAS } from './base.mjs';
import { vgate, cabo } from './aparelhos.mjs';
const filtro = process.argv[2] || '',
  S = await servidor('site'),
  nav = await chromium.launch({ args: ['--no-sandbox'] }),
  T = [];
/* os testes que imitam uma volta de carro inteira só rodam com: node testes/tela.mjs lento */
const teste = (nome, f) => {
  if (nome.startsWith('lento') && !filtro.startsWith('lento')) return;
  if (nome.includes(filtro)) T.push([nome, f]);
};
/* um tanque cheio de dois dias atrás e uma viagem: com isso existe autonomia */
/* medição já em andamento: 42,3 km com 4,31 litros, ou seja, 9,8 km/l */
const MEDIA = `;sessionStorage.m || (sessionStorage.m = 1, localStorage.setItem('azp_medCons', JSON.stringify({ ini: Date.now() - 1.5 * 864e5, km: 42.3, l: 4.31, t: 3300, tp: 640, lp: 0.29 })));`;
const TANQUE = `;localStorage.setItem('azp_abast', JSON.stringify([{ d: Date.now() - 1728e5, l: 44, p: 6.2, km: 1000, cheio: true }])); localStorage.setItem('azp_viagens', JSON.stringify([{ d: Date.now() - 864e5, dur: 9000, tmov: 8000, dist: 170, kmc: 170, litros: 17, kml: 10, vmax: 110, rmax: 4000, lpar: 1, uso: [] }]));`;
const com = (fn, x, aj = {}) =>
  `localStorage.setItem('azp_aj') ; (${fn})(${JSON.stringify(x || {})})`.replace(
    "localStorage.setItem('azp_aj') ;",
    `if (!localStorage.getItem('azp_aj')) localStorage.setItem('azp_aj', ${JSON.stringify(JSON.stringify({ noite: 'nunca', sons: 0, voz: 0, manutPronta: 1, ...aj }))});`,
  );
const espera = (p, f, ms = 15000, arg) => p.waitForFunction(f, arg, { timeout: ms, polling: 60 });
const estado = p => p.textContent('#estado'),
  cartaz = p =>
    p.evaluate(() => {
      const e = document.querySelector('#cartaz');
      return e.hidden ? '' : e.innerText;
    });
const abre = (o = {}) => aba(nav, S.url, o);
const vai = async (p, r) => {
  await p.evaluate(x => {
    location.hash = '#/' + x;
  }, r);
  await p.waitForTimeout(250);
};
const conecta = async (x = { b: 1 }, aj) => {
  const p = await abre({ antes: com(vgate, x, aj) });
  await p.click('[data-ac=vgate]');
  return p;
};
const ligado = p => espera(p, () => __azure.con.estado === 'on');
/* todos os modos do painel. O terceiro diz se a média de consumo aparece nele */
const MODOS = [
  ['classic', '', 1],
  ['sport', '', 1],
  ['race', ''],
  ['digital', 'arcos', 1],
  ['digital', 'laminas', 1],
  /* os blocos seguem a ordem da pessoa: em tela baixa só os primeiros cabem */
  ['digital', 'blocos'],
  ['night', ''],
  ['focus', ''],
  ['custom', ''],
];
const poeModo = async (p, modo, digital) => {
  await vai(p, 'ajustes/modos');
  if (digital) await p.click(`[data-op=digital][data-v=${digital}]`);
  await p.click(`[data-ac=usaModo][data-d=${modo}]`);
  await p.waitForSelector(`.painel[data-modo=${modo}]`);
};
/** Finge que agora são `h` horas. */
const asHoras = h =>
  `{ const D = Date, d = new D(), dif = new D(d.getFullYear(), d.getMonth(), d.getDate(), ${h}).getTime() - d.getTime(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + dif); } static now() { return D.now() + dif; } }; };`;

/* ---------- conexão ---------- */
for (const [n, x] of [
  ['dois canais, só o e7810a71 responde', { b: 1 }],
  ['só o 18F0 responde', { a: 1 }],
  ['navegador só aceita o pedido simples', { b: 1, soSimples: 1 }],
  ['navegador não lista os serviços', { b: 1, semLista: 1 }],
])
  teste('conecta: ' + n, async () => {
    const p = await conecta(x);
    await ligado(p);
    await espera(p, () => __azure.le('r') === 750 && __azure.le('agua') === 88);
    assert.match(await estado(p), /Vgate/);
    assert.equal(await cartaz(p), '');
    return p;
  });
teste('sequência de conexão igual à que funcionou no carro', async () => {
  const p = await conecta();
  await ligado(p);
  const c = await p.evaluate(() => V.pedidos.slice(0, 10));
  assert.deepEqual(c, ['ATI', 'ATZ', 'ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATAT2', 'ATSP3', 'ATRV', '0100']);
  return p;
});
teste('ignição desligada, depois liga, cai, volta e desconecta', async () => {
  const p = await conecta({ b: 1, ign: false });
  await espera(p, () => __azure.con.estado === 'semcarro', 60000);
  assert.match(await cartaz(p), /Ligue a ignição[\s\S]*12,4 V/);
  await p.evaluate(() => {
    V.S.ign = true;
    V.r = 750;
  });
  await ligado(p);
  await espera(p, () => __azure.le('r') === 750);
  await p.evaluate(() => V.derruba());
  await espera(p, () => __azure.con.estado === 'voltando');
  assert.equal(await p.evaluate(() => __azure.le('r')), null, 'leitura velha não pode ficar na tela');
  await ligado(p);
  await espera(p, () => __azure.le('r') === 750);
  await p.evaluate(() => {
    V.S.ign = false;
    V.r = 0;
  });
  await espera(p, () => __azure.con.estado === 'semcarro', 40000);
  await p.evaluate(() => {
    V.S.ign = true;
    V.r = 750;
  });
  await ligado(p);
  await p.mouse.click(200, 300);
  await p.waitForTimeout(700);
  await vai(p, 'ajustes/conexao');
  await p.click('[data-ac=desliga]');
  await espera(p, () => __azure.con.estado === 'off' && !V.lig);
  return p;
});
teste('lista cancelada', async () => {
  const p = await conecta({ canc: 1 });
  await espera(p, () => __azure.con.erro === 'lista');
  assert.match(await cartaz(p), /Nenhum adaptador escolhido[\s\S]*Tentar de novo/);
  return p;
});
teste('Bluetooth não conecta', async () => {
  const p = await conecta({ bt: 1 });
  await espera(p, () => __azure.con.erro === 'bt');
  assert.match(await cartaz(p), /não conectou/);
  await p.evaluate(() => {
    V.S.bt = 0;
    V.S.b = 1;
  });
  return p;
});
teste('aparelho que não é adaptador', async () => {
  const p = await conecta({ nada: 1 });
  await espera(p, () => __azure.con.erro === 'aparelho');
  return p;
});
teste('adaptador mudo e cancelar no meio', async () => {
  const p = await conecta({});
  await espera(p, () => __azure.con.erro === 'canal', 40000);
  await p.click('[data-ac=deNovo]');
  await espera(p, () => __azure.con.estado === 'conectando');
  await p.click('[data-ac=desliga]');
  await espera(p, () => __azure.con.estado === 'off' && !__azure.con.erro);
  await p.waitForTimeout(3500);
  assert.equal(await p.evaluate(() => __azure.con.estado), 'off');
  return p;
});
teste('navegador sem Bluetooth', async () => {
  const p = await abre({
    antes: `Object.defineProperty(navigator, 'bluetooth', { value: undefined }); Object.defineProperty(navigator, 'userAgent', { value: 'iPhone Safari' });`,
  });
  await p.click('[data-ac=vgate]');
  assert.match(await cartaz(p), /não acessa o Bluetooth[\s\S]*Bluefy/);
  assert.match(await p.getAttribute('#cartaz a', 'href'), /^bluefy:\/\/open\?url=http/);
  return p;
});
teste('reconecta sozinho ao abrir quando o navegador lembra', async () => {
  const p = await abre({ antes: com(vgate, { b: 1, lembra: 1 }, { ultDev: 'IOS-Vlink' }) });
  await ligado(p);
  return p;
});

/* ---------- falhas ---------- */
teste('códigos: central muda não vira "nenhum código"', async () => {
  const p = await conecta({ b: 1, muda: 1 });
  await ligado(p);
  await vai(p, 'diagnostico/codigos');
  await p.click('[data-ac=leCod]');
  await espera(p, () => document.querySelector('.msg.al'), 30000);
  const t = await p.innerText('#cod');
  assert.match(t, /não respondeu/);
  assert.doesNotMatch(t, /Nenhum código/);
  return p;
});
teste('códigos: lê, explica, apaga e confirma', async () => {
  const p = await conecta();
  await ligado(p);
  await vai(p, 'diagnostico/codigos');
  await p.click('[data-ac=leCod]');
  await espera(p, () => /P0174/.test(document.querySelector('#cod').innerText), 20000);
  assert.match(await p.innerText('#cod'), /Mistura pobre, banco 2/);
  assert.match(await p.innerText('#cod'), /Luz de injeção acesa/);
  await p.click('[data-ac=apagaCod]');
  await p.waitForTimeout(300);
  await p.click('#folha [data-ac=confirmaSim]');
  await espera(p, () => /Nenhum código gravado/.test(document.querySelector('#cod').innerText), 30000);
  return p;
});

teste('tanque: central que não informa diz que o Vgate não lê', async () => {
  const p = await conecta();
  await ligado(p);
  await vai(p, 'diagnostico/tanque');
  await p.click('[data-ac=testaTanque]');
  await espera(p, () => /não lê o tanque/.test(document.querySelector('#tela, main, body').innerText), 20000);
  assert.match(await p.innerText('body'), /nem aparece na lista/);
  assert.ok(await p.evaluate(() => V.pedidos.includes('012F')));
  return p;
});
teste('tanque: central que informa mostra a porcentagem', async () => {
  const p = await conecta({ b: 1, tanque: 1 });
  await ligado(p);
  await vai(p, 'diagnostico/tanque');
  await p.click('[data-ac=testaTanque]');
  await espera(p, () => /50\s*% no tanque/.test(document.body.innerText), 20000);
  return p;
});

/* ---------- testes guiados ---------- */
teste('teste de bateria aguenta o adaptador reiniciar na partida', async () => {
  const p = await conecta();
  await ligado(p);
  await p.evaluate(() => {
    V.r = 0;
  });
  await vai(p, 'diagnostico/teste/pt');
  await espera(p, () => __azure.le('r') === 0);
  await p.click('[data-ac=comecaTeste]');
  await espera(p, () => /partida/.test(document.querySelector('#chT')?.textContent || ''), 15000);
  await p.evaluate(() => {
    V.bat = 8.4;
    V.derruba();
    setTimeout(() => {
      V.r = 900;
      V.bat = 14.2;
    }, 1500);
  });
  await espera(p, () => document.querySelector('#cheia').hidden, 60000);
  const t = await p.innerText('.pagina');
  assert.match(t, /reiniciou na partida/);
  assert.match(t, /Alternador: 14,2 V/);
  return p;
});
teste('teste guiado termina quando a pessoa para', async () => {
  const p = await conecta();
  await ligado(p);
  await vai(p, 'diagnostico/teste/ck');
  await p.click('[data-ac=comecaTeste]');
  await espera(p, () => !document.querySelector('#cheia').hidden);
  await p.click('[data-ac=paraTeste]');
  await espera(p, () => document.querySelector('#cheia').hidden, 3000);
  assert.equal(await p.evaluate(() => document.querySelector('#folha').classList.contains('v')), false);
  return p;
});
teste('teste guiado avisa quando a conexão some de vez', async () => {
  const p = await conecta();
  await ligado(p);
  await vai(p, 'diagnostico/teste/ck');
  await p.click('[data-ac=comecaTeste]');
  await espera(p, () => !document.querySelector('#cheia').hidden);
  await p.evaluate(() => {
    V.S.bt = 1;
    V.derruba();
  });
  await espera(p, () => /conexão caiu/.test(document.querySelector('#folhaC')?.innerText || ''), 8000);
  return p;
});

/* ---------- viagem e gravação ---------- */
teste('painel continua vivo enquanto o app confere as sondas na estrada', async () => {
  const p = await conecta();
  await ligado(p);
  await p.evaluate(() => {
    V.v = 90;
    V.r = 2400;
    V.acel = 30;
    window.furos = 0;
    setInterval(() => {
      if (
        performance.now() > 6000 &&
        (__azure.le('r') == null || __azure.le('v') == null || __azure.le('agua') == null || __azure.le('maf') == null)
      )
        window.furos++;
    }, 100);
  });
  await espera(p, () => JSON.parse(localStorage.getItem('azp_vigiaCat') || '[]').length === 1, 60000);
  assert.equal(await p.evaluate(() => window.furos), 0, 'alguma leitura sumiu do painel');
  const b = await p.evaluate(() => JSON.parse(localStorage.getItem('azp_vigiaCat'))[0].b);
  assert.equal(b.length, 2, 'bancos: ' + JSON.stringify(b));
  assert.ok(b[0].tp > 5, 'trocas ' + b[0].tp);
  assert.ok(b[0].idx < 0.35, 'índice ' + b[0].idx);
  return p;
});
teste('viagem é guardada quando o motor desliga', async () => {
  const p = await conecta();
  await ligado(p);
  await p.evaluate(() => {
    V.v = 90;
    V.r = 2400;
    V.acel = 30;
  });
  await p.waitForTimeout(36000);
  await p.evaluate(() => {
    V.v = 0;
    V.r = 0;
  });
  await espera(p, () => JSON.parse(localStorage.getItem('azp_viagens') || '[]').length === 1, 20000);
  const v = await p.evaluate(() => JSON.parse(localStorage.getItem('azp_viagens'))[0]);
  assert.ok(v.dist > 0.7 && v.dist < 1.1, 'distância ' + v.dist);
  assert.ok(v.kml > 5 && v.kml < 30, 'consumo ' + v.kml);
  return p;
});
teste('grava, lista, abre o gráfico e revê', async () => {
  const p = await conecta();
  await ligado(p);
  await p.evaluate(() => {
    setInterval(() => {
      V.r = 1500 + 900 * Math.sin(performance.now() / 700);
    }, 50);
  });
  await vai(p, 'diagnostico/gravacoes');
  await p.click('#gvB [data-ac=grava]');
  await p.waitForTimeout(5000);
  await p.click('#gvB [data-ac=grava]');
  await p.waitForSelector('#gvL .ln');
  await p.click('#gvL .ln');
  await p.waitForSelector('.fxl canvas');
  const c = await p.$('.fxl canvas'),
    b = await c.boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + 20);
  await p.waitForTimeout(150);
  assert.notEqual(await p.textContent('#gvT'), '0:00');
  await p.click('[data-ac=reveG]');
  await espera(p, () => __azure.con.fonte === 'replay' && __azure.le('r') > 0);
  return p;
});

/* ---------- cabo ---------- */
teste('cabo: lê óleo, códigos e desconecta', async () => {
  const p = await abre({ antes: com(cabo) });
  await p.click('[data-ac=cabo]');
  await ligado(p);
  await espera(p, () => __azure.le('oleo') > 90 && __azure.le('r') === 750);
  await vai(p, 'diagnostico/codigos');
  await p.click('[data-ac=leCod]');
  await espera(p, () => /Código BMW 1B/.test(document.querySelector('#cod').innerText));
  await vai(p, 'diagnostico/cabo');
  assert.match(await p.innerText('.pagina'), /7519308/);
  await vai(p, 'ajustes/conexao');
  await p.click('[data-ac=desliga]');
  await espera(p, () => K.fechado);
  return p;
});

/* ---------- avisos ---------- */
teste('avisa água quente uma vez e mostra a luz', async () => {
  const p = await conecta();
  await ligado(p);
  await p.evaluate(() => {
    V.agua = 112;
  });
  await espera(p, () => __azure.avisos.length === 1, 20000);
  assert.match(await p.evaluate(() => __azure.avisos[0].titulo), /Água a 112/);
  await espera(p, () => document.querySelector('#luzes .lu.al'));
  await p.waitForTimeout(4000);
  assert.equal(await p.evaluate(() => __azure.avisos.length), 1);
  return p;
});

/* ---------- achados da segunda revisão ---------- */
teste('medição armada não cala o aviso de água quente e some ao sair da tela', async () => {
  const p = await conecta();
  await ligado(p);
  await vai(p, 'desempenho/medir/0100');
  await p.click('[data-ac=armaMed]');
  await p.evaluate(() => {
    V.agua = 118;
  });
  await espera(p, () => __azure.avisos.some(a => /118/.test(a.titulo)), 15000);
  await vai(p, 'painel');
  await espera(p, () => __azure.le('carga') != null && __azure.le('adm') != null, 9000);
  return p;
});
teste('viagem sobrevive ao app fechado e continua ao voltar', async () => {
  const p = await conecta();
  const L = () => p.evaluate(() => JSON.parse(localStorage.getItem('azp_viagens') || '[]'));
  await ligado(p);
  await p.evaluate(() => {
    V.v = 90;
    V.r = 2400;
    V.acel = 30;
  });
  await p.waitForTimeout(34000);
  await p.reload();
  await p.waitForSelector('#abas button');
  let v = await L();
  assert.equal(v.length, 1);
  const d1 = v[0].dist,
    ini = v[0].d;
  assert.ok(d1 > 0.6, 'distância ' + d1);
  await p.click('[data-ac=vgate]');
  await ligado(p);
  await p.evaluate(() => {
    V.v = 90;
    V.r = 2400;
    V.acel = 30;
  });
  await p.waitForTimeout(12000);
  await p.evaluate(() => {
    V.v = 0;
    V.r = 0;
  });
  await p.waitForTimeout(11000);
  v = await L();
  assert.equal(v.length, 1, 'não pode virar duas viagens');
  assert.equal(v[0].d, ini);
  assert.ok(v[0].dist > d1 + 0.15, `${d1} e depois ${v[0].dist}`);
  return p;
});
teste('aquecimento é medido mesmo conectando com o motor já ligado', async () => {
  const p = await conecta();
  await p.evaluate(() => {
    V.agua = 20;
  });
  await ligado(p);
  await p.evaluate(() => {
    V.v = 60;
    V.r = 2000;
    V.acel = 25;
    let a = 20;
    setInterval(() => {
      a = Math.min(90, a + 0.6);
      V.agua = a;
    }, 200);
  });
  await p.waitForTimeout(36000);
  await p.evaluate(() => {
    V.v = 0;
    V.r = 0;
  });
  await espera(p, () => JSON.parse(localStorage.getItem('azp_viagens') || '[]').length === 1);
  const v = await p.evaluate(() => JSON.parse(localStorage.getItem('azp_viagens'))[0]);
  assert.equal(v.frio, true);
  assert.ok(v.aqu > 0.2 && v.aqu < 0.7, 'minutos ' + v.aqu);
  return p;
});
teste('demonstração não deixa rastro nas leituras do carro', async () => {
  const p = await conecta({ b: 1 });
  await ligado(p);
  await vai(p, 'ajustes/sobre');
  await p.click('[data-ac=vaiDemo]');
  await espera(p, () => __azure.con.fonte === 'demo' && __azure.le('r') > 3000, 30000);
  await vai(p, 'ajustes/conexao');
  await p.click('[data-ac=desliga]');
  await p.click('#cxB [data-ac=vaiConectar]');
  await ligado(p);
  await p.waitForTimeout(1500);
  await vai(p, 'diagnostico/leituras');
  await p.click('.lei[data-k=r]');
  await p.waitForTimeout(300);
  assert.equal(await p.textContent('#dtMax'), '750 rpm');
  return p;
});
teste('ignição desligada: a tela pede a ignição e não derruba o Vgate', async () => {
  const p = await conecta({ b: 1, ign: false });
  await espera(p, () => __azure.con.estado === 'semcarro', 60000);
  for (const r of ['diagnostico/codigos', 'diagnostico/teste/ck', 'desempenho/medir/0100', 'desempenho/dino']) {
    await vai(p, r);
    assert.match(await p.innerText('.pagina'), /Ligue a ignição/, r);
    assert.equal(await p.$('.pagina [data-ac=vaiConectar]'), null, r);
  }
  await vai(p, 'diagnostico/codigos');
  await p.evaluate(() => {
    V.S.ign = true;
    V.r = 750;
  });
  await p.waitForSelector('[data-ac=leCod]', { timeout: 20000 });
  return p;
});
teste('adaptador reinicia sem o Bluetooth cair e as leituras voltam certas', async () => {
  const p = await conecta();
  await ligado(p);
  await espera(p, () => __azure.le('r') === 750);
  await p.evaluate(() => {
    V.reinicia();
    V.r = 1800;
    V.v = 40;
  });
  await espera(p, () => __azure.le('r') === 1800 && __azure.le('v') === 40 && __azure.le('agua') === 88, 30000);
  assert.equal(await p.evaluate(() => __azure.con.estado), 'on');
  return p;
});
teste('na velocidade real do Vgate nenhuma leitura some do painel', async () => {
  const p = await conecta({ b: 1 }, { modo: 'digital', digital: 'blocos' });
  await p.evaluate(() => {
    V.lento = 95;
  });
  await ligado(p);
  await p.evaluate(() => {
    V.v = 90;
    V.r = 2400;
    V.acel = 30;
    window.F = {};
    setInterval(() => {
      if (performance.now() < 16000) return;
      for (const k of [
        'r',
        'v',
        'agua',
        'bat',
        'adm',
        'carga',
        'acel',
        'avanco',
        'maf',
        'cons',
        'stft1',
        'ltft1',
        'stft2',
        'ltft2',
      ])
        if (__azure.le(k) == null) window.F[k] = (window.F[k] || 0) + 1;
    }, 100);
  });
  await p.waitForTimeout(48000);
  assert.deepEqual(await p.evaluate(() => window.F), {});
  return p;
});

teste('demonstração: viagem não vai para o histórico e os avisos do carro voltam', async () => {
  const p = await conecta({ b: 1 });
  await ligado(p);
  await p.evaluate(() => {
    V.agua = 118;
  });
  await espera(p, () => __azure.avisos.length === 1, 15000);
  await vai(p, 'ajustes/sobre');
  await p.click('[data-ac=vaiDemo]');
  await espera(p, () => __azure.con.fonte === 'demo' && __azure.con.estado === 'on');
  assert.equal(await p.evaluate(() => __azure.avisos.length), 0, 'a demonstração começa sem os avisos do carro');
  await p.waitForTimeout(45000);
  await vai(p, 'ajustes/conexao');
  await p.click('[data-ac=desliga]');
  await p.waitForTimeout(23000);
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('azp_viagens') || '[]')), []);
  assert.deepEqual(await p.evaluate(() => __azure.avisos.map(a => a.titulo)), ['Água a 118 °C']);
  return p;
});
teste('cópia restaurada não é sobrescrita pelo que está rodando', async () => {
  const p = await conecta({ b: 1 });
  await ligado(p);
  await p.evaluate(() => {
    V.v = 90;
    V.r = 2400;
    V.acel = 30;
  });
  await p.waitForTimeout(3000);
  await vai(p, 'ajustes/dados');
  const antes = await p.evaluate(() => JSON.parse(localStorage.getItem('azp_aj')));
  const copia = {
    app: 'Azure Painel OBD2',
    v: 2,
    d: new Date().toISOString(),
    dados: { azp_aj: JSON.stringify({ ...antes, tanque: 51, odo: 123456, kmApp: 0 }), azp_viagens: '[]' },
  };
  await p.setInputFiles('#bkA', {
    name: 'copia.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(copia)),
  });
  const nav1 = p.waitForNavigation();
  await p.click('[data-ac=confirmaSim]');
  await nav1;
  await p.waitForSelector('#abas button');
  const depois = await p.evaluate(() => JSON.parse(localStorage.getItem('azp_aj')));
  assert.equal(depois.tanque, 51);
  assert.equal(depois.odo, 123456);
  assert.equal(depois.kmApp, 0);
  return p;
});
teste('coleta pelo cabo não cala o aviso de água quente', async () => {
  const p = await abre({ antes: com(cabo) });
  await p.click('[data-ac=cabo]');
  await ligado(p);
  await vai(p, 'diagnostico/cabo');
  await p.click('[data-ac=coleta]');
  await p.waitForTimeout(6000);
  await p.evaluate(() => {
    K.agua = 222;
  });
  await espera(p, () => __azure.avisos.some(a => /118|119/.test(a.titulo)), 9000);
  return p;
});

teste('a conexão cai com a tela de medição aberta: o botão de medir some', async () => {
  const p = await conecta({ b: 1 });
  await ligado(p);
  for (const [r, b] of [
    ['desempenho/medir/0100', 'armaMed'],
    ['desempenho/dino', 'armaDino'],
  ]) {
    await vai(p, r);
    await p.waitForSelector(`.pagina [data-ac=${b}]`);
    await p.evaluate(() => __azure.acoes.desliga());
    await p.waitForSelector('.pagina [data-ac=vaiConectar]');
    assert.equal(await p.$(`.pagina [data-ac=${b}]`), null);
    await p.click('.pagina [data-ac=vaiConectar]');
    await ligado(p);
  }
  return p;
});
teste('teclado do iPhone não cobre o botão de salvar', async () => {
  const p = await abre({
    antes: `{ const v = new EventTarget(); Object.assign(v, { height: 643, offsetTop: 0, scale: 1 }); Object.defineProperty(window, 'visualViewport', { value: v }); }`,
  });
  await vai(p, 'carro/abastecimentos');
  await p.click('.pagina [data-ac=abasteci]');
  await p.waitForSelector('#folha.v input');
  const fundo = () =>
    p.evaluate(() => Math.round(document.querySelector('#folhaC .bts .bt').getBoundingClientRect().bottom));
  await p.waitForTimeout(300);
  assert.ok((await fundo()) > 343, 'sem teclado o botão fica embaixo');
  await p.evaluate(() => {
    visualViewport.height = 343;
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await p.evaluate(() => document.querySelector('#folhaC').scrollTo(0, 9999));
  assert.ok((await fundo()) <= 343, 'botão em ' + (await fundo()));
  return p;
});

/* ---------- consumo ---------- */
const anda = (p, v = 92, r = 2420) =>
  p.evaluate(
    ([v, r]) => {
      V.v = v;
      V.r = r;
      V.acel = 28;
    },
    [v, r],
  );
/* todo texto visível do painel: nenhum pode ficar em cima de outro, fora da tela ou cortado */
const atropelos = p =>
  p.evaluate(() => {
    const T = [],
      R = [],
      w = document.createTreeWalker(document.querySelector('.painel'), NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const t = w.currentNode,
        e = t.parentElement;
      if (!t.data.trim() || e.closest('[hidden], .modos, #cartaz')) continue;
      let op = 1;
      for (let x = e; x; x = x.parentElement) op *= +getComputedStyle(x).opacity;
      if (op < 0.1) continue;
      const r = document.createRange();
      r.selectNodeContents(t);
      const b = r.getBoundingClientRect(),
        /* a caixa da letra tem folga em cima e embaixo: conta só a altura das maiúsculas */
        f = Math.max(0, (b.height - parseFloat(getComputedStyle(e).fontSize) * 0.74) / 2);
      if (b.width < 1) continue;
      T.push({ t: t.data.trim(), l: b.left, r: b.right, c: b.top + f, d: b.bottom - f });
    }
    for (const [i, a] of T.entries()) {
      if (a.l < -1 || a.r > innerWidth + 1 || a.c < -1 || a.d > innerHeight + 1) R.push(a.t + ' fora da tela');
      for (const b of T.slice(i + 1))
        if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1.5 && Math.min(a.d, b.d) - Math.max(a.c, b.c) > 1.5)
          R.push(a.t + ' sobre ' + b.t);
    }
    return R;
  });
for (const tela of Object.keys(TELAS))
  teste('consumo médio em todos os relógios, sem atropelar nada: ' + tela, async () => {
    const p = await abre({
      tela,
      /* embaixo, os nomes e valores mais compridos */
      antes:
        com(
          vgate,
          { b: 1 },
          { marchas: [9.1, 15.2, 23.1, 31.4, 38.4], preco: 99, troca: { c1: 'aut', c2: 'media', c3: 'gasto' } },
        ) +
        TANQUE +
        MEDIA,
    });
    await p.click('[data-ac=vgate]');
    await ligado(p);
    await anda(p);
    await espera(p, () => __azure.le('cons') > 15 && document.body.classList.contains('imerso'), 20000);
    /* três algarismos de velocidade: o caso mais largo */
    await anda(p, 188, 5580);
    for (const [modo, dig, tem] of MODOS) {
      await poeModo(p, modo, dig);
      await p.waitForTimeout(400);
      assert.deepEqual(await atropelos(p), [], `${modo} ${dig} com a barra na tela`);
      /* adianta o relógio em vez de esperar os 6 segundos em que a barra some */
      await p.evaluate(() => {
        const d = Date.now;
        Date.now = () => d() + 7000;
      });
      await espera(p, () => document.body.classList.contains('imerso'));
      /* no Night o conta-giros volta com o giro alto: espera a troca de lugar terminar */
      await p.waitForTimeout(modo === 'night' ? 1400 : 500);
      const [tx, imediato] = await p.evaluate(() => [
          document.querySelector('.painel').innerText.replace(/\s+/g, ' '),
          __azure.le('cons').toFixed(1).replace('.', ','),
        ]),
        onde = modo + ' ' + dig;
      if (tem) assert.ok(/9,[89]|10,\d/.test(tx) && /km\/l/.test(tx), `${onde}: falta a média em ${tx}`);
      assert.ok(!tx.includes(imediato), `${onde}: o imediato (${imediato}) não devia aparecer em ${tx}`);
      assert.deepEqual(await atropelos(p), [], onde);
    }
    return p;
  });
for (const [modo, onde] of [
  ['classic', '.ct.p0 b'],
  ['digital', '[data-d=med] b'],
  ['sport', '.s3 b span'],
])
  teste('consumo na tela não pula quando pisa e solta: ' + modo, async () => {
    const p = await abre({ antes: com(vgate, { b: 1 }, { modo, digital: 'blocos' }) + MEDIA });
    await p.click('[data-ac=vgate]');
    await ligado(p);
    await anda(p);
    await p.evaluate(() => {
      window.I = [];
      setInterval(() => {
        V.maf = V.maf === 95 ? 5 : 95;
      }, 1500);
      setInterval(() => {
        const c = __azure.le('cons');
        if (c != null) window.I.push(c);
      }, 200);
    });
    await espera(p, () => window.I.length > 5);
    const M = [];
    for (let i = 0; i < 40; i++) {
      await p.waitForTimeout(250);
      M.push(parseFloat((await p.textContent(onde)).replace(',', '.')));
    }
    const I = await p.evaluate(() => window.I),
      vai = L => Math.max(...L) - Math.min(...L);
    assert.ok(vai(I) > 12, 'o imediato pula mesmo: ' + Math.min(...I) + ' a ' + Math.max(...I));
    assert.ok(vai(M) <= 0.3, `na tela: ${Math.min(...M)} a ${Math.max(...M)}`);
    assert.ok(M.every(x => x > 9.3 && x < 10.1));
    return p;
  });
teste('quem tinha o consumo imediato na tela passa a ver a média, uma vez só', async () => {
  const velho = {
    noite: 'nunca',
    sons: 0,
    voz: 0,
    manutPronta: 1,
    pagina: 'digital',
    blocos: ['agua', 'cons', 'bat'],
    troca: { avanco: 'cons' },
    foco: { a: 'v', b: 'cons', c: 'g' },
    paineis: [{ n: 'Viagem', v: { estilo: 'arcos', blocos: ['cons', 'maf'], troca: {} } }],
  };
  const p = await abre({
    antes: `(${vgate})({ b: 1 });sessionStorage.x || (sessionStorage.x = 1, localStorage.setItem('azp_aj', ${JSON.stringify(JSON.stringify(velho))}));`,
  });
  const L = () => p.evaluate(() => JSON.parse(JSON.stringify(__azure.aj)));
  const a = await L();
  assert.deepEqual(a.blocos, ['agua', 'med', 'bat']);
  assert.deepEqual(a.troca, { avanco: 'med' });
  assert.equal(a.foco.b, 'med');
  assert.deepEqual(a.paineis[0].v.blocos, ['med', 'maf']);
  /* escolheu o imediato de propósito: fica */
  await vai(p, 'ajustes/blocos');
  await p.selectOption('[data-bl="1"]', 'cons');
  await p.waitForTimeout(200);
  await p.reload();
  await p.waitForSelector('#abas button');
  assert.deepEqual((await L()).blocos, ['agua', 'cons', 'bat']);
  return p;
});
teste('primeira abertura: a média já vem das viagens feitas antes', async () => {
  const d = Date.UTC(2026, 11, 30, 15);
  const V = [
    { d, dur: 1500, tmov: 1300, dist: 18, litros: 2.1, vmax: 90, rmax: 3000 },
    { d: d + 36e5, dur: 900, tmov: 800, dist: 9, litros: 1.05, vmax: 80, rmax: 3000 },
    { d: Date.UTC(2026, 11, 30, 5), dur: 60, tmov: 60, dist: 1.3, litros: 0.05, vmax: 128, rmax: 5000 },
  ];
  const p = await abre({
    antes: com(() => {}, {}) + `;localStorage.setItem('azp_viagens', ${JSON.stringify(JSON.stringify(V))});`,
  });
  await vai(p, 'carro/consumo');
  assert.match(await p.innerText('#csM'), /8,6\s*km\/l de média[\s\S]*27,0 km[\s\S]*3,15 litros/);
  return p;
});
teste('média de consumo: soma certo, sobrevive ao app fechado, zera e guarda a anterior', async () => {
  const p = await abre({ antes: com(vgate, { b: 1 }) + MEDIA });
  await p.click('[data-ac=vgate]');
  await ligado(p);
  await anda(p);
  await espera(p, () => __azure.le('v') === 92 && __azure.le('cons') != null);
  await p.waitForTimeout(16000);
  const lh = await p.evaluate(() => __azure.le('lh'));
  await p.reload();
  await p.waitForSelector('#abas button');
  const G = k => p.evaluate(k => JSON.parse(localStorage.getItem('azp_' + k)), k);
  const m = await G('medCons'),
    km = m.km - 42.3,
    l = m.l - 4.31;
  assert.ok(km > 0.38 && km < 0.52, 'quilômetros: ' + km);
  assert.ok(Math.abs(km / l / (92 / lh) - 1) < 0.08, `trecho a ${km / l} km/l, devia ser perto de ${92 / lh}`);
  await p.click('[data-ac=vgate]');
  await ligado(p);
  await vai(p, 'carro/consumo');
  assert.match(await p.innerText('#csM'), /9,9\s*km\/l de média|9,8\s*km\/l de média/);
  await p.click('[data-ac=zeraMed]');
  await p.waitForTimeout(400);
  assert.match(await p.innerText('#csM'), /—\s*km\/l de média/);
  assert.ok((await G('medCons')).km < 0.02, 'zerou');
  const H = await G('consHist');
  assert.equal(H.length, 1);
  assert.ok(Math.abs(H[0].km - m.km) < 0.05);
  await p.click('[data-ac=verMed]');
  await p.click('[data-ac=confirmaSim]');
  await p.waitForTimeout(300);
  assert.deepEqual(await G('consHist'), []);
  return p;
});
teste('medição da demonstração não mexe na do carro', async () => {
  const antes = { ini: 1, km: 42, l: 4.2, t: 3000, tp: 300, lp: 0.2 };
  const p = await abre({
    antes: com(() => {}, {}) + `;localStorage.setItem('azp_medCons', ${JSON.stringify(JSON.stringify(antes))});`,
  });
  await p.click('[data-ac=demo]');
  await ligado(p);
  await p.waitForTimeout(12000);
  await vai(p, 'carro/consumo');
  assert.doesNotMatch(await p.innerText('#csM'), /42,0/);
  await p.click('[data-ac=zeraMed]');
  await vai(p, 'ajustes/conexao');
  await p.click('[data-ac=desliga]');
  await vai(p, 'carro/consumo');
  assert.match(await p.innerText('#csM'), /10,0\s*km\/l de média[\s\S]*42,0 km/);
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('azp_medCons'))), antes);
  return p;
});
teste('viagem aberta pela versão anterior continua com média certa', async () => {
  const p = await abre({
    antes:
      com(vgate, { b: 1 }) +
      `;sessionStorage.x || (sessionStorage.x = 1, localStorage.setItem('azp_viagemAberta', JSON.stringify({ ini: Date.now() - 6e5, dist: 10, tmov: 500, tpar: 60, vmax: 100, rmax: 3000, litros: 1, comLitros: true, aqu: null, frio: null, uso: Array(32).fill(0), lt1: [0, 0], lt2: [0, 0], avisos: 0, salvo: Date.now() - 6e4 })));`,
  });
  await p.click('[data-ac=vgate]');
  await ligado(p);
  await vai(p, 'carro/consumo');
  await p.waitForTimeout(1500);
  assert.match(await p.innerText('.pagina'), /Viagem de agora\s*(9,9|10,0|10,1) km\/l/);
  return p;
});
teste('canto do painel: trocar a leitura e abrir o consumo', async () => {
  const p = await abre({ tela: 'baixa', antes: com(vgate, { b: 1 }, { modo: 'digital', digital: 'arcos' }) });
  await p.click('[data-ac=vgate]');
  await ligado(p);
  await p.waitForTimeout(800);
  assert.match(await p.innerText('.ct.c2'), /Admissão °C/, 'sem tanque registrado não existe autonomia');
  await p.click('.ct.c3');
  await p.selectOption('#dtS', 'adm');
  await p.waitForTimeout(300);
  assert.match(await p.innerText('#folhaC h2'), /Ar de admissão/);
  await p.selectOption('#dtS', 'gasto');
  await p.click('[data-ac=fechaFolha]');
  await p.waitForTimeout(400);
  assert.match(await p.innerText('.ct.c3'), /Gasto/);
  await p.click('.ct.c0');
  await p.click('#folhaC [data-ir="carro/consumo"]');
  await p.waitForSelector('#csM');
  return p;
});

/* ---------- alerta grande e caixa-preta ---------- */
teste('alerta grande: em qualquer aba, sem cobrir nada, some ao esfriar e não vai para a gravação', async () => {
  const p = await conecta({ b: 1 });
  await ligado(p);
  await p.evaluate(() => {
    V.agua = 112;
  });
  await espera(p, () => !document.querySelector('#faixa').hidden);
  assert.match(await p.innerText('#faixa'), /Água a 112 °C[\s\S]*Pare em local seguro/);
  const cobre = () =>
    p.evaluate(() => {
      const f = document.querySelector('#faixa').getBoundingClientRect(),
        t = document.querySelector('#tela').getBoundingClientRect();
      return f.top < t.bottom - 1 || f.bottom > innerHeight;
    });
  assert.equal(await cobre(), false);
  await vai(p, 'ajustes');
  assert.equal(await p.isVisible('#faixa'), true);
  assert.equal(await cobre(), false);
  await p.evaluate(() => {
    V.agua = 115;
  });
  await espera(p, () => /115/.test(document.querySelector('#faixa').innerText));
  await p.evaluate(() => {
    V.agua = 95;
  });
  await espera(p, () => document.querySelector('#faixa').hidden, 15000);
  await p.evaluate(() => {
    V.agua = 113;
  });
  await espera(p, () => !document.querySelector('#faixa').hidden, 15000);
  await vai(p, 'ajustes/sobre');
  await p.click('[data-ac=vaiDemo]');
  await p.waitForTimeout(1200);
  assert.equal(await p.isVisible('#faixa'), false, 'o aviso era do carro, não da demonstração');
  return p;
});
teste(
  'alerta grande durante um teste guiado: aceita toque, não cobre o botão de parar e volta para o lugar',
  async () => {
    const p = await conecta({ b: 1 });
    await ligado(p);
    await vai(p, 'diagnostico/teste/ck');
    await p.click('[data-ac=comecaTeste]');
    await p.waitForSelector('#cheia [data-ac=paraTeste]');
    await p.evaluate(() => {
      V.agua = 112;
    });
    await espera(p, () => !document.querySelector('#faixa').hidden, 30000);
    const livre = await p.evaluate(() => {
      const b = document.querySelector('#cheia [data-ac=paraTeste]').getBoundingClientRect(),
        f = document.querySelector('#faixa').getBoundingClientRect();
      return [b.bottom <= f.top, f.bottom <= innerHeight];
    });
    assert.deepEqual(livre, [true, true]);
    await p.click('#faixa .bt');
    assert.equal(await p.isVisible('#faixa'), false);
    await p.click('#cheia [data-ac=paraTeste]');
    await espera(p, () => document.querySelector('#cheia').hidden);
    assert.equal(await p.evaluate(() => document.querySelector('#faixa').parentElement.id), 'meio');
    return p;
  },
);
teste('alerta de atenção some sozinho; o de perigo só com toque', async () => {
  const p = await conecta({ b: 1 }, { avisos: [{ k: 'carga', op: '>', lim: 10, s: 1 }] });
  await ligado(p);
  await espera(p, () => document.querySelector('#faixa').className === 'av');
  await espera(p, () => document.querySelector('#faixa').hidden, 17000);
  await p.evaluate(() => {
    V.agua = 112;
  });
  await espera(
    p,
    () => document.querySelector('#faixa').className === 'al' && !document.querySelector('#faixa').hidden,
  );
  await p.waitForTimeout(17000);
  assert.equal(await p.isVisible('#faixa'), true);
  await p.click('#faixa');
  assert.equal(await p.isVisible('#faixa'), false);
  return p;
});
teste('caixa-preta: guarda antes e depois, junta avisos do mesmo minuto e poupa as gravações da pessoa', async () => {
  const p = await conecta({ b: 1 }, { avisos: [{ k: 'v', op: '>', lim: 100, s: 1 }] });
  const G = () =>
    p.evaluate(
      () =>
        new Promise(r => {
          const q = indexedDB.open('azure', 1);
          q.onupgradeneeded = () => q.result.createObjectStore('gravacoes', { keyPath: 'id' });
          q.onsuccess = () => {
            const t = q.result.transaction('gravacoes').objectStore('gravacoes').getAll();
            t.onsuccess = () => r(t.result);
          };
        }),
    );
  await G();
  await p.evaluate(
    () =>
      new Promise(r => {
        const q = indexedDB.open('azure', 1);
        q.onsuccess = () => {
          const t = q.result.transaction('gravacoes', 'readwrite'),
            o = t.objectStore('gravacoes');
          for (let i = 0; i < 16; i++)
            o.put({
              id: 'x' + i,
              d: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
              k: ['r'],
              rows: [[0, 800]],
              ...(i < 14 ? { auto: { t: 0, titulo: 'antigo', nv: 'av' } } : {}),
            });
          t.oncomplete = r;
        };
      }),
  );
  await ligado(p);
  await anda(p, 60, 1600);
  await p.waitForTimeout(9000);
  await p.evaluate(() => {
    V.agua = 112;
  });
  await espera(p, () => !document.querySelector('#faixa').hidden);
  await p.waitForTimeout(1000);
  const a = (await G()).find(g => g.id[0] === 'c');
  assert.ok(a && a.auto.titulo === 'Água a 112 °C', 'o antes já fica guardado na hora');
  await anda(p, 110, 2900);
  await p.waitForTimeout(61500);
  const L = await G(),
    g = L.filter(x => x.id[0] === 'c');
  assert.equal(g.length, 1, 'um só registro para o mesmo minuto');
  const fim = g[0].rows.at(-1)[0],
    v = g[0].k.indexOf('v') + 1;
  assert.ok(fim - g[0].auto.t > 58 && fim - g[0].auto.t < 62, 'depois: ' + (fim - g[0].auto.t));
  assert.ok(g[0].auto.t > 8, 'antes: ' + g[0].auto.t);
  assert.ok(g[0].rows.some(r => r[v] === 60) && g[0].rows.at(-1)[v] === 110);
  assert.ok(g[0].auto.outros.includes('Velocidade acima de 100 km/h'));
  assert.equal(L.filter(x => x.auto).length, 12, 'só as 12 automáticas mais novas');
  assert.equal(L.filter(x => !x.auto).length, 2, 'as gravadas pela pessoa ficam');
  await vai(p, 'diagnostico');
  await p.click('.mini');
  await espera(p, () => /Água a 112/.test(document.querySelector('.topo h1').textContent));
  await p.click('[data-ac=reveG]');
  await espera(p, () => __azure.con.fonte === 'replay' && __azure.le('v') === 60);
  return p;
});

/* ---------- interface ---------- */
teste('barra some no painel e o primeiro toque só a traz de volta', async () => {
  const p = await conecta();
  await ligado(p);
  await espera(p, () => document.body.classList.contains('imerso'), 12000);
  await p.mouse.click(195, 200);
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => document.body.classList.contains('imerso')), false);
  assert.equal(
    await p.evaluate(() => document.querySelector('#folha').classList.contains('v')),
    false,
    'não pode abrir a folha no mesmo toque',
  );
  await p.waitForTimeout(500);
  await p.mouse.click(195, 200);
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => document.querySelector('#folha').classList.contains('v')), true);
  return p;
});
teste('deslizar troca de modo, a faixa acompanha e o último modo fica na tela', async () => {
  const p = await abre(),
    desliza = async (a, b) => {
      await p.mouse.move(a, 250);
      await p.mouse.down();
      await p.mouse.move(b, 255, { steps: 5 });
      await p.mouse.up();
      await p.waitForTimeout(700);
    },
    modo = () => p.getAttribute('.painel', 'data-modo'),
    naFaixa = () =>
      p.evaluate(() => {
        const b = document.querySelector('.modos [aria-current=true]'),
          x = b.getBoundingClientRect();
        return [b.textContent, x.left >= -1 && x.right <= innerWidth + 1];
      });
  await desliza(300, 120);
  assert.equal(await modo(), 'sport');
  assert.equal(await p.evaluate(() => document.querySelector('#folha').classList.contains('v')), false);
  await desliza(300, 120);
  await desliza(120, 300);
  assert.equal(await modo(), 'sport');
  for (let i = 0; i < 9; i++) await desliza(300, 120);
  assert.equal(await modo(), 'mapa');
  assert.deepEqual(await naFaixa(), ['Mapa', true]);
  await p.click('.modos [data-d=race]');
  assert.equal(await modo(), 'race');
  await p.reload();
  await p.waitForSelector('.painel[data-modo=race]');
  assert.deepEqual(await naFaixa(), ['Race', true]);
  return p;
});
teste('trocar a leitura de um relógio pequeno', async () => {
  const p = await abre();
  await p.click('.pq[data-lugar=carga]');
  await p.selectOption('#dtS', 'maf');
  await p.click('[data-ac=fechaFolha]');
  assert.match(await p.innerText('.pq[data-lugar=carga]'), /Fluxo de ar/);
  await p.reload();
  await p.waitForSelector('.pq');
  assert.match(await p.innerText('.pq[data-lugar=carga]'), /Fluxo de ar/);
  return p;
});
teste('ajustes da versão antiga são aproveitados', async () => {
  const p = await abre({
    antes: `if (!localStorage.getItem('azp_aj')) localStorage.setItem('azp_cfg', JSON.stringify({ skin: 'oni', shift: 5800, agua: 106, agCor: '#3DDC84', layout: 'id8', tanque: 60, odo: { km: 200000, base: 10 }, kmApp: 35, alertasP: [{ k: 'oleo', op: '>', lim: 120, s: 3 }] }))`,
  });
  const a = await p.evaluate(() => __azure.aj);
  assert.equal(a.tema, 'oni');
  assert.equal(a.giro, 5800);
  assert.equal(a.agua, 106);
  assert.equal(a.agulha, '#3DDC84');
  assert.deepEqual([a.modo, a.digital], ['digital', 'laminas']);
  assert.equal(a.avisos.length, 1);
  await vai(p, 'carro/manutencao');
  assert.match(await p.innerText('.pagina'), /200\.025 km/);
  return p;
});
teste('salva um painel com nome e volta a ele com um toque', async () => {
  const p = await abre();
  await vai(p, 'ajustes/aparencia');
  await p.click('[data-ac=escolheTema][data-d=oni]');
  await poeModo(p, 'digital', 'arcos');
  await vai(p, 'ajustes/aparencia');
  await p.click('[data-ac=salvaPainel]');
  await p.fill('#pnN', 'Noite na <b>pista</b>');
  await p.click('[data-ac=gravaPainel]');
  await p.click('[data-ac=escolheTema][data-d=azure]');
  await p.click('[data-ac=escolheFundo][data-d=titanio]');
  await poeModo(p, 'classic');
  await vai(p, 'ajustes/aparencia');
  await p.reload();
  await p.waitForSelector('[data-ac=usaPainel]');
  assert.match(await p.innerText('[data-ac=usaPainel]'), /Noite na <b>pista<\/b>/);
  await p.click('[data-ac=usaPainel]');
  assert.deepEqual(await p.evaluate(() => [__azure.aj.tema, __azure.aj.modo, __azure.aj.digital, __azure.aj.fundo]), [
    'oni',
    'digital',
    'arcos',
    'tema',
  ]);
  await vai(p, 'painel');
  await p.waitForSelector('.lg.arcos');
  return p;
});
teste('HUD espelha só com leituras ao vivo', async () => {
  const p = await conecta({ b: 1 }, { modo: 'hud' });
  await ligado(p);
  const tem = () => p.evaluate(() => document.body.classList.contains('hud'));
  assert.equal(await tem(), true);
  await vai(p, 'ajustes/conexao');
  assert.equal(await tem(), false);
  await p.click('[data-ac=desliga]');
  await vai(p, 'painel');
  assert.equal(await tem(), false);
  return p;
});
teste('procura atualização mesmo sem modo offline', async () => {
  const p = await abre({
    antes: `Object.defineProperty(navigator, 'serviceWorker', { value: undefined }); delete Navigator.prototype.serviceWorker;`,
  });
  await vai(p, 'ajustes/sobre');
  await p.click('[data-ac=procura]');
  await espera(p, () => /já está na versão mais nova/.test(document.querySelector('#diz').textContent));
  await p.route('**/index.html', r =>
    r.fulfill({ contentType: 'text/html', body: '<script src="app.js?v=ffff0000"></script>' }),
  );
  await p.click('[data-ac=procura]');
  await p.waitForSelector('[data-ac=atualiza]');
  return p;
});
/* motorista de mentira: lê o passo na tela e obedece */
const obedece = `;setInterval(() => { const X = window.V || window.K, t = document.querySelector('#chT')?.textContent || ''; if (!X) return; const a = { 'Motor desligado': [0, 0], 'Ligue o motor': [750, 0], 'Marcha lenta': [750, 0], '2.000 rpm': [2010, 0], '3.000 rpm': [3020, 0], 'Solte o acelerador': [760, 0], 'Dirija normalmente': [2400, 60], 'Segure em 2.500 rpm': [2500, 0], 'Dê a partida': [900, 0] }[t]; if (a) { X.r += (a[0] - X.r) * 0.4; X.v += (a[1] - X.v) * 0.3; } }, 200); navigator.geolocation.watchPosition = ok => { setInterval(() => ok({ coords: { latitude: -23.4, longitude: -51.9, accuracy: 5, speed: ((window.V || window.K).v * 0.96) / 3.6, heading: 90 } }), 500); return 1; };`;
const arquivoDe = async (p, botao) => {
  const d = p.waitForEvent('download');
  await p.click(botao);
  const f = await (await d).path();
  return JSON.parse((await import('node:fs')).readFileSync(f, 'utf8'));
};
for (const [n, f, b, modo] of [
  ['Vgate', vgate, 'vgate', 'vgate'],
  ['cabo', cabo, 'cabo', 'cabo'],
])
  teste('lento: teste no carro completo pelo ' + n, async () => {
    const p = await abre({ antes: com(f, { b: 1 }) + obedece });
    await p.click(`[data-ac=${b}]`);
    await ligado(p);
    await vai(p, 'diagnostico/teste/tc');
    await p.click('[data-ac=comecaTeste]');
    await espera(p, () => document.querySelector('#cheia').hidden, 420000);
    const t = await p.innerText('.pagina');
    assert.match(t, /Marcha lenta: 7\d\d rpm/);
    assert.match(t, /Velocímetro contra GPS: \+4/);
    const j = await arquivoDe(p, '[data-ac=enviaTeste]');
    assert.equal(j.modo, modo);
    assert.ok(j.amostras.length > 300, 'amostras ' + j.amostras.length);
    assert.ok(Math.abs(j.resumo.M.r2.r - 2010) < 60);
    assert.ok(Math.abs(j.resumo.M.r3.r - 3020) < 60);
    if (modo === 'cabo') assert.ok(j.amostras.some(a => a.h && a.h.startsWith('12 ')));
    return p;
  });
teste('lento: check-up acha ar falso', async () => {
  const p = await conecta({ b: 1 });
  await p.evaluate(obedece);
  await ligado(p);
  await p.evaluate(() => {
    setInterval(() => {
      V.lt = V.r > 1500 ? 4 : 15;
    }, 100);
  });
  await vai(p, 'diagnostico/teste/ck');
  await p.click('[data-ac=comecaTeste]');
  await espera(p, () => document.querySelector('#cheia').hidden, 120000);
  assert.match(await p.innerText('.pagina'), /costuma ser ar falso/);
  return p;
});
teste('lento: coleta pelo cabo gera o arquivo', async () => {
  const p = await abre({ antes: com(cabo) + obedece });
  await p.click('[data-ac=cabo]');
  await ligado(p);
  await vai(p, 'diagnostico/cabo');
  await p.click('[data-ac=coleta]');
  await espera(p, () => document.querySelector('#cheia').hidden, 150000);
  const j = await arquivoDe(p, '[data-ac=enviaCo]');
  assert.ok(j.amostras.length > 100);
  assert.ok(Object.keys(j.tel).includes('0B 03'));
  return p;
});
teste('lento: 0 a 100, frenagem e 402 m com erro pequeno', async () => {
  const p = await conecta();
  await ligado(p);
  await p.evaluate(() => {
    window.corre = (a0, dur, f) => {
      const t0 = performance.now();
      const i = setInterval(() => {
        const t = (performance.now() - t0) / 1000;
        V.v = f(t);
        V.r = 1500 + V.v * 30;
        if (t > dur) clearInterval(i);
      }, 20);
    };
  });
  await vai(p, 'desempenho/medir/0100');
  await p.click('[data-ac=armaMed]');
  await p.waitForTimeout(1500);
  await p.evaluate(() => corre(0, 11, t => Math.min(112, t * 12.5)));
  await espera(p, () => (JSON.parse(localStorage.getItem('azp_recordes') || '{}')['0100'] || []).length, 20000);
  const t = await p.evaluate(() => JSON.parse(localStorage.getItem('azp_recordes'))['0100'][0].t);
  assert.ok(Math.abs(t - 8) < 0.35, '0 a 100 em ' + t);
  /* tempo com a margem e a curva da medição */
  await espera(p, () => /± 0,\d s/.test(document.querySelector('#mdV').textContent));
  assert.ok(await p.isVisible('#mdG'));
  await p.waitForTimeout(3500);
  await vai(p, 'desempenho/medir/1000');
  await p.click('[data-ac=armaMed]');
  await p.waitForTimeout(1500);
  await p.evaluate(() => corre(112, 6, t => Math.max(0, 112 - t * 32)));
  await espera(p, () => (JSON.parse(localStorage.getItem('azp_recordes') || '{}')['1000'] || []).length, 20000);
  const f = await p.evaluate(() => JSON.parse(localStorage.getItem('azp_recordes'))['1000'][0]);
  assert.ok(Math.abs(f.t - 3.125) < 0.3, '100 a 0 em ' + f.t);
  assert.ok(Math.abs(f.dist - 43.4) < 4, 'distância ' + f.dist);
  await p.waitForTimeout(4000); // a rampa anterior ainda está mandando zero
  await vai(p, 'desempenho/medir/402');
  await p.click('[data-ac=armaMed]');
  await p.waitForTimeout(1500);
  await p.evaluate(() => corre(0, 18, t => Math.min(200, t * 12.5)));
  await espera(p, () => (JSON.parse(localStorage.getItem('azp_recordes') || '{}')['402'] || []).length, 30000);
  const q = await p.evaluate(() => JSON.parse(localStorage.getItem('azp_recordes'))['402'][0]);
  assert.ok(Math.abs(q.t - Math.sqrt((2 * 402.336) / (12.5 / 3.6))) < 0.4, '402 m em ' + q.t);
  return p;
});
/* do motor até a roda o manual perde uns 15%, o automático uns 20% */
for (const [cambio, chega] of [
  ['manual', 0.85],
  ['automatico', 0.8],
])
  teste('lento: dinamômetro acha a potência de uma aceleração conhecida: ' + cambio, async () => {
    const p = await conecta({ b: 1 }, { cambio });
    await ligado(p);
    await vai(p, 'desempenho/dino');
    await p.click('[data-ac=armaDino]');
    await p.evaluate(() => {
      const k = 23.1,
        t0 = performance.now();
      V.acel = 95;
      const i = setInterval(() => {
        const t = (performance.now() - t0) / 1000,
          r = 1700 + 560 * t;
        V.r = r;
        V.v = (r * k) / 1000;
        if (r > 6500) clearInterval(i);
      }, 20);
    });
    await espera(p, () => JSON.parse(localStorage.getItem('azp_dino') || '[]').length, 25000);
    const d = await p.evaluate(() => JSON.parse(localStorage.getItem('azp_dino'))[0]);
    /* conta exata a 5.500 rpm: massa 1530, 0,56 mil rpm/s, 23,1 km/h por mil */ const v = (5500 * 23.1) / 3600,
      ac = (560 * 23.1) / 3600,
      cv = (((1530 * 1.05 * ac + 0.5 * 1.2 * 0.62 * v * v + 0.015 * 1530 * 9.81) * v) / 1000 / chega) * 1.36,
      m = d.c.find(x => x.r === 5500);
    assert.ok(Math.abs(m.cv / cv - 1) < 0.08, `${m.cv} contra ${cv}`);
    return p;
  });
teste('lento: voltas pelo GPS na demonstração', async () => {
  const p = await abre({
    antes: `localStorage.setItem('azp_aj', JSON.stringify({ noite: 'nunca', sons: 0, voz: 0, manutPronta: 1 }))`,
  });
  await p.click('[data-ac=demo]');
  await ligado(p);
  await vai(p, 'desempenho/voltas');
  await espera(p, () => !/Procurando/.test(document.querySelector('#vtD').textContent), 10000);
  await p.waitForTimeout(1500);
  await p.click('[data-ac=marcaLinha]');
  await espera(p, () => /Volta 1/.test(document.querySelector('.pagina').innerText), 200000);
  await p.waitForTimeout(3000);
  await p.screenshot({ path: '/tmp/voltas.png' });
  return p;
});

/* ---------- tanque, códigos, revisões, silêncio, trajeto, economia e VANOS (2.2) ---------- */
teste('tanque pelo painel do carro: litros digitados viram autonomia, e a viagem desconta', async () => {
  const p = await abre({
    antes:
      com(vgate, { b: 1 }) +
      `;localStorage.setItem('azp_viagens', JSON.stringify([{ d: Date.now() - 864e5, dur: 9000, tmov: 8000, dist: 100, kmc: 100, litros: 10, kml: 10, vmax: 110, rmax: 4000, lpar: 1, uso: [] }]));`,
  });
  await vai(p, 'carro');
  assert.match(await p.innerText('#cTopo'), /Leia os litros no painel do carro/);
  await p.click('[data-ir="carro/tanque"]');
  await p.fill('#tqL', '0999');
  assert.match(await p.textContent('#tqO'), /Não cabe/);
  await p.click('[data-ac=salvaTanque]');
  assert.equal(await p.evaluate(() => localStorage.getItem('azp_tanqueReal')), null);
  await p.fill('#tqL', '0439');
  assert.equal(await p.textContent('#tqO'), '43,9 litros');
  await p.click('[data-ac=salvaTanque]');
  await espera(p, () => /439/.test(document.querySelector('#cTopo').innerText));
  assert.match(await p.innerText('#cTopo'), /44 de 63 litros/);
  /* o painel ganha o arco do tanque, e o gasto da viagem sai dele */
  await vai(p, 'painel');
  await p.click('[data-ac=vgate]');
  await ligado(p);
  await p.evaluate(() => {
    V.r = 3000;
    V.v = 90;
    V.acel = 60;
    V.maf = 400;
  });
  await espera(p, () => +document.querySelector('.ct.p1 span').textContent < 437, 40000);
  return p;
});
teste('código de falha novo é avisado sozinho, uma vez, e o conhecido não', async () => {
  const p = await conecta({ b: 1, codigos: ['01 74'] });
  await ligado(p);
  /* primeira leitura, 20 s depois de conectar: aqui, já */
  await p.evaluate(() => {
    __azure.cd.t = 0;
  });
  await espera(p, () => __azure.avisos.some(a => a.titulo === 'Código novo: P0174'));
  await espera(p, () => !document.querySelector('#faixa').hidden);
  assert.match(await p.innerText('#faixa'), /Código novo: P0174[\s\S]*banco 2/i);
  /* mesma lista de novo: calado */
  await p.evaluate(() => {
    __azure.cd.t = 0;
    __azure.cd.on = false;
  });
  await espera(p, () => __azure.cd.t > 0 && !__azure.cd.on);
  assert.equal(await p.evaluate(() => __azure.avisos.length), 1);
  /* a contagem mudou: lê os códigos e avisa só o novo. Falha de ignição é urgente */
  await p.evaluate(() => {
    V.codigos = ['01 74', '03 02'];
    __azure.cd.t1 = 0;
  });
  await espera(p, () => __azure.avisos.length === 2);
  const a = await p.evaluate(() => __azure.avisos[0]);
  assert.equal(a.titulo, 'Código novo: P0302');
  assert.equal(a.nv, 'al');
  assert.match(a.curto, /Alivie o pé/);
  /* a contagem é uma pergunta só: nada de ler tudo a cada minuto */
  const n = await p.evaluate(() => V.pedidos.filter(c => c === '03').length);
  await p.evaluate(() => {
    __azure.cd.t1 = 0;
  });
  await espera(p, () => __azure.cd.t1 > 0 && !__azure.cd.on);
  assert.equal(await p.evaluate(() => V.pedidos.filter(c => c === '03').length), n);
  return p;
});
teste('código novo: central que não responde não trava os relógios, e desligado não pergunta', async () => {
  const p = await conecta({ b: 1, muda: 1 });
  await ligado(p);
  await p.evaluate(() => {
    __azure.cd.t = 0;
  });
  await espera(p, () => __azure.cd.desiste);
  await p.evaluate(() => {
    __azure.cd.t = __azure.cd.t1 = 0;
    V.pedidos.length = 0;
  });
  await p.waitForTimeout(2500);
  assert.ok(!(await p.evaluate(() => V.pedidos.includes('03') || V.pedidos.includes('0101'))));
  await p.evaluate(() => {
    __azure.cd.desiste = false;
    __azure.aj.avCod = 0;
  });
  await p.waitForTimeout(2500);
  assert.ok(!(await p.evaluate(() => V.pedidos.includes('0101'))));
  assert.ok(await p.evaluate(() => V.pedidos.filter(c => c.startsWith('010C')).length > 20));
  return p;
});
teste('revisão: feita agora zera as três contas, e os litros do painel do carro entram na conta', async () => {
  const p = await abre({
    antes: `if (!localStorage.getItem('azp_aj')) localStorage.setItem('azp_aj', JSON.stringify({ noite: 'nunca', sons: 0, voz: 0, odo: { km: 100000, base: 0 } }))`,
  });
  await vai(p, 'carro/manutencao');
  const oleo = () => p.locator('.rv', { hasText: 'Óleo e filtro' });
  assert.match(await oleo().innerText(), /10\.000 km ou 12 meses[\s\S]*sem data/);
  await oleo().click();
  await p.click('[data-ac=fizRev]');
  assert.match(await oleo().innerText(), /última em 100\.000[\s\S]*faltam/);
  await oleo().click();
  assert.match(await p.innerText('#folhaC'), /Quilômetros[\s\S]*Gasolina[\s\S]*0 de 1\.?000 litros[\s\S]*Tempo/);
  /* a última foi há 4.000 km, com 700 litros no painel do carro */
  await p.fill('#rvU', '96000');
  await p.fill('#rvL', '700');
  await p.click('[data-ac=salvaRev]');
  await espera(p, () => /faltam 3\.000 km[\s\S]*pela gasolina/.test(document.querySelector('.pagina').innerText));
  return p;
});
const opaco = (p, s) => p.evaluate(x => +getComputedStyle(document.querySelector(x)).opacity, s);
for (const [nome, tela, ajx] of [
  ['em pé', 'bluefy', {}],
  ['deitado', 'media', {}],
  ['velocímetro no centro', 'bluefy', { heroi: 'v' }],
  ['com desenho e acabamento', 'media', { tema: 'oni', fundo: 'carbono' }],
])
  teste('Night: só a velocidade; o que sai do normal volta: ' + nome, async () => {
    const p = await abre({ tela, antes: com(vgate, { b: 1, codigos: [] }, { modo: 'night', ...ajx }) });
    await p.click('[data-ac=vgate]');
    await ligado(p);
    await anda(p);
    await espera(
      p,
      () => document.body.classList.contains('imerso') && document.querySelector('.painel.quieto'),
      20000,
    );
    await p.waitForTimeout(1200);
    const vel = '.qv .n1',
      agua = '.pq[data-d=agua]',
      agua1 = agua + ' .nm',
      giro = tela === 'bluefy' ? '.qv > canvas' : '.gr:not(.qv) > canvas';
    assert.equal(await p.textContent(vel), '92');
    assert.match(await p.textContent('.qv .n2'), /km\/h/);
    assert.equal(await opaco(p, agua1), 0);
    assert.equal(await opaco(p, giro), 0);
    assert.equal(await opaco(p, '#estado'), 0);
    const b = await p.locator(vel).boundingBox(),
      T = TELAS[tela];
    assert.ok(b.x >= 0 && b.x + b.width <= T.width && b.y >= 0 && b.y + b.height <= T.height, JSON.stringify(b));
    assert.ok(b.height > (tela === 'bluefy' ? 90 : 60), 'número grande: ' + b.height);
    assert.ok(Math.abs(b.x + b.width / 2 - T.width / 2) < 12, 'número no meio: ' + JSON.stringify(b));
    /* água sobe: o relógio dela acende, o resto continua apagado */
    await p.evaluate(() => {
      V.agua = 107;
    });
    await espera(p, x => document.querySelector(x).matches('.av, .al'), 15000, agua);
    await p.waitForTimeout(1100);
    assert.equal(await opaco(p, agua1), 1);
    assert.equal(await opaco(p, giro), 0);
    /* giro alto: o conta-giros volta, e some de novo */
    await p.evaluate(() => {
      V.r = 5200;
    });
    await espera(p, x => +getComputedStyle(document.querySelector(x)).opacity === 1, 8000, giro);
    await p.evaluate(() => {
      V.r = 2400;
    });
    await espera(p, x => +getComputedStyle(document.querySelector(x)).opacity === 0, 9000, giro);
    /* um toque mostra tudo, com a faixa de modos */
    await p.touchscreen.tap(T.width / 2, T.height / 2);
    await espera(p, x => +getComputedStyle(document.querySelector(x)).opacity === 1, 4000, giro);
    await p.click('.modos [data-d=classic]');
    assert.equal(await p.evaluate(() => __azure.aj.modo), 'classic');
    await p.waitForTimeout(7500);
    assert.equal(await opaco(p, giro), 1);
    return p;
  });
teste('Night entra sozinho à noite; escolher outro modo dispensa, e de dia ele não entra', async () => {
  const noite = await abre({
    antes: asHoras(22) + com(vgate, { b: 1, codigos: [] }, { modo: 'sport', nightSozinho: 1 }),
  });
  assert.equal(await noite.getAttribute('.painel', 'data-modo'), 'sport', 'sem o carro, fica o modo escolhido');
  await noite.click('[data-ac=vgate]');
  await ligado(noite);
  await noite.waitForSelector('.painel[data-modo=night]');
  assert.equal(await noite.evaluate(() => __azure.aj.modo), 'sport', 'a escolha não muda');
  await noite.click('.modos [data-d=race]');
  await noite.waitForTimeout(2500);
  assert.equal(await noite.getAttribute('.painel', 'data-modo'), 'race');
  assert.deepEqual(noite.erros, []);
  await noite.context().close();
  const p = await abre({ antes: asHoras(12) + com(vgate, { b: 1 }, { modo: 'sport', nightSozinho: 1 }) });
  await p.click('[data-ac=vgate]');
  await ligado(p);
  await p.waitForTimeout(1500);
  assert.equal(await p.getAttribute('.painel', 'data-modo'), 'sport');
  return p;
});
for (const tela of ['bluefy', 'baixa', 'media', 'pequeno'])
  teste('em qualquer modo o botão de conectar fica livre: ' + tela, async () => {
    const p = await abre({ tela, antes: com(vgate, { b: 1 }) });
    for (const [modo, dig] of [...MODOS, ['hud', ''], ['mapa', '']]) {
      await poeModo(p, modo, dig);
      const R = await p.evaluate(() =>
        [...document.querySelectorAll('#cartaz button')].map(b => {
          const q = b.getBoundingClientRect(),
            e = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2);
          return b.contains(e) ? '' : b.textContent + ' coberto por ' + (e && (e.className || e.tagName));
        }),
      );
      assert.ok(R.length >= 2, modo);
      assert.deepEqual(R.filter(Boolean), [], modo + ' ' + dig);
    }
    await p.click('[data-ac=vgate]');
    await ligado(p);
    return p;
  });
teste('trocar de modo não derruba a conexão nem muda o que o app pergunta ao carro', async () => {
  const p = await conecta({ b: 1 });
  await ligado(p);
  await p.waitForTimeout(1500);
  const n0 = await p.evaluate(() => V.pedidos.length);
  for (const [modo, dig] of [...MODOS, ['hud', ''], ['mapa', '']]) await poeModo(p, modo, dig);
  await p.waitForTimeout(800);
  const novos = await p.evaluate(n => V.pedidos.slice(n), n0);
  assert.equal(await p.evaluate(() => __azure.con.estado), 'on');
  assert.ok(novos.length > 20);
  /* só leituras: serviço 01 do OBD2, tensão do adaptador e a contagem de códigos */
  assert.deepEqual([...new Set(novos.filter(x => !/^(01[0-9A-F]{2}1?|ATRV|03|07)$/.test(x)))], []);
  return p;
});

/* anda por uma rua com curvas, com o GPS do aparelho junto */
const passeia = async (p, passos = 60) => {
  const cx = p.context();
  for (let i = 0; i < passos; i++) {
    const t = i / passos;
    await cx.setGeolocation({
      latitude: -23.55 + 0.02 * t + 0.002 * Math.sin(t * 9),
      longitude: -46.63 + 0.012 * Math.sin(t * 4),
      accuracy: 6,
    });
    await p.waitForTimeout(110);
  }
};
teste('trajeto: pede o GPS ao ligar, guarda o caminho, mostra no mapa e a imagem esconde as pontas', async () => {
  const p = await abre({ antes: com(vgate, { b: 1, codigos: [] }) });
  await p.context().grantPermissions(['geolocation']);
  await p.context().setGeolocation({ latitude: -23.55, longitude: -46.63, accuracy: 6 });
  await vai(p, 'carro/viagens');
  await p.click('[data-sw=trajeto]');
  await espera(p, () => /vão ter mapa/.test(document.querySelector('#diz').textContent));
  await vai(p, 'painel');
  await p.click('[data-ac=vgate]');
  await ligado(p);
  await anda(p, 60, 2200);
  await espera(p, () => __azure.le('v') === 60);
  await passeia(p, 30);
  /* freada forte no meio */
  await p.evaluate(() => {
    V.v = 0;
    V.r = 740;
  });
  await passeia(p, 10);
  await anda(p, 70, 2500);
  await passeia(p, 60);
  /* fechar o app no meio não perde o caminho */
  await p.waitForTimeout(26000);
  await p.reload();
  await p.waitForSelector('#abas button');
  await vai(p, 'carro/viagens');
  await p.click('[data-ir^="carro/viagem/"]');
  await p.waitForSelector('.mv canvas');
  const d = await p.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('azp_viagens'))[0],
      t = JSON.parse(localStorage.getItem('azp_tj' + v.d));
    return { n: t.v.length, m: t.m.length, ec: v.ec };
  });
  assert.ok(d.n >= 8, 'pontos: ' + d.n);
  assert.ok(d.m > 0 && d.ec.nf >= 1, 'freada marcada: ' + JSON.stringify(d));
  /* a linha foi pintada */
  assert.ok(
    await p.evaluate(() => {
      const c = document.querySelector('.mv .so'),
        q = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < q.length; i += 4) if (q[i] > 200) n++;
      return n > 800;
    }),
  );
  await p.click('[data-ac=cartao]');
  await espera(p, () => (document.querySelector('#ctI').src || '').length > 20000);
  assert.deepEqual(
    await p.evaluate(() => [document.querySelector('#ctI').naturalWidth, document.querySelector('#ctI').naturalHeight]),
    [1080, 1350],
  );
  assert.match(await p.innerText('#folhaC'), /onde você mora/);
  /* apagar a viagem leva o trajeto junto */
  await p.click('#folhaC [data-ac=fechaFolha]');
  await p.click('[data-ac=apagaViagem]');
  await p.click('[data-ac=confirmaSim]');
  await espera(p, () => !Object.keys(localStorage).some(k => /^azp_tj\d/.test(k)));
  return p;
});
teste('imagem da viagem: funciona sem trajeto, com foto e com título', async () => {
  const p = await abre({ antes: com(vgate, { b: 1 }, { tema: 'oni' }) + TANQUE });
  await vai(p, 'carro/viagens');
  await p.click('[data-ir^="carro/viagem/"]');
  await p.click('[data-ac=cartao]');
  await espera(p, () => (document.querySelector('#ctI').src || '').length > 20000);
  const a = await p.getAttribute('#ctI', 'src');
  await p.setInputFiles('#ctF', 'site/icone-512.png');
  await espera(p, x => document.querySelector('#ctI').src !== x, 8000, a);
  const b = await p.getAttribute('#ctI', 'src');
  await p.fill('#ctT', 'Serra com os amigos');
  await espera(p, x => document.querySelector('#ctI').src !== x, 8000, b);
  return p;
});
/* acelerada de 1.500 a 5.000 rpm. `gasto`: a vedação do VANOS não segura abaixo de 3.000 */
const acelera = (p, gasto) =>
  p.evaluate(g => {
    V.acel = 92;
    const t0 = performance.now();
    const iv = setInterval(() => {
      const r = 1500 + ((performance.now() - t0) / 1000) * 520,
        e = g ? (r < 2850 ? 0.75 : r > 3150 ? 1 : 0.75 + (0.25 * (r - 2850)) / 300) : 1 - Math.max(0, 3300 - r) / 18000;
      V.r = r;
      V.v = (r / 1000) * 15.2;
      V.maf = (r / 1000) * 22 * e;
      if (r > 5000) clearInterval(iv);
    }, 30);
  }, gasto);
for (const [nome, gasto, nv] of [
  ['motor bom', false, 'ok'],
  ['vedação gasta', true, 'al'],
])
  teste('teste do VANOS pelo Vgate: ' + nome, async () => {
    const p = await conecta({ b: 1, codigos: [] });
    await ligado(p);
    await vai(p, 'diagnostico/teste/va');
    await p.evaluate(() => {
      V.r = 1500;
      V.v = 24;
      V.acel = 16;
      V.maf = 9;
    });
    await p.click('[data-ac=comecaTeste]');
    await espera(p, () => /Pise fundo/.test(document.querySelector('#chT').textContent));
    await acelera(p, gasto);
    await espera(p, () => document.querySelector('#cheia').hidden, 25000);
    const R = await p.evaluate(() => JSON.parse(localStorage.getItem('azp_guiados'))[0]);
    assert.equal(R.tipo, 'va');
    assert.equal(R.itens[0].nv, nv, JSON.stringify(R));
    if (gasto) assert.ok(R.itens.some(i => /Salto/.test(i.t)));
    assert.ok(await p.isVisible('#vaG'));
    /* depois do teste o painel volta a ler tudo */
    await espera(p, () => __azure.le('avanco') != null && __azure.le('bat') != null);
    return p;
  });
teste('teste do VANOS: motor frio não começa, e soltar o pé cedo pede de novo', async () => {
  const p = await conecta({ b: 1, codigos: [] });
  await ligado(p);
  await vai(p, 'diagnostico/teste/va');
  await p.evaluate(() => {
    V.agua = 50;
  });
  await espera(p, () => __azure.le('agua') === 50);
  await p.click('[data-ac=comecaTeste]');
  await espera(p, () => /motor ainda está frio/.test(document.querySelector('#folhaC').innerText));
  await p.click('#folhaC [data-ac=fechaFolha]');
  await p.evaluate(() => {
    V.agua = 90;
    V.r = 1500;
    V.v = 24;
    V.acel = 16;
    V.maf = 9;
  });
  await espera(p, () => __azure.le('agua') === 90);
  await p.click('[data-ac=comecaTeste]');
  await espera(p, () => /Pise fundo/.test(document.querySelector('#chT').textContent));
  await p.evaluate(() => {
    V.acel = 92;
    V.r = 2600;
  });
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    V.acel = 14;
    V.r = 1500;
  });
  await espera(p, () => /Vamos de novo/.test(document.querySelector('#chT').textContent), 12000);
  await p.click('[data-ac=paraTeste]');
  await espera(p, () => document.querySelector('#cheia').hidden);
  return p;
});
teste('teste do VANOS na demonstração', async () => {
  const p = await abre({ antes: com(vgate, { b: 1 }) });
  await p.click('[data-ac=demo]');
  await ligado(p);
  await vai(p, 'diagnostico/teste/va');
  await p.click('[data-ac=comecaTeste]');
  await espera(p, () => /Abaixo de 3\.000 rpm entra 9\d%/.test(document.querySelector('.pagina').innerText), 40000);
  return p;
});

/* ---------- 3.0: Azure Guardian ---------- */
const DIA = 864e5;
/* dez viagens com a tensão caindo e o resto parado */
const VIAGENS = `localStorage.setItem('azp_viagens', JSON.stringify(Array.from({ length: 10 }, (_, i) => ({ d: Date.now() - (i + 1) * 2 * ${DIA}, dur: 1500, tmov: 1300, dist: 14, kmc: 14, litros: 1.5, kml: 9.3, vmax: 88, rmax: 3900, uso: Array(32).fill(5), frio: true, a0: 25, aqu: 7 + (i % 3) * 0.3, wq: 93 + (i % 3), wm: 99, bt: +(13.55 + i * 0.06).toFixed(2), lr: 740, ld: 11 + (i % 2), lt1: 3 + (i % 2) * 0.4, lt2: 2.4 + (i % 3) * 0.3, avisos: 0 }))));`;
teste('Guardian: percebe a tendência no fim da viagem, guarda o aviso e não repete', async () => {
  const p = await abre({
    antes: `sessionStorage.v || (sessionStorage.v = 1, ${VIAGENS.slice(0, -1)});` + com(vgate, { b: 1, codigos: [] }),
  });
  await vai(p, 'diagnostico/guardian');
  assert.match(await p.innerText('.pagina'), /Tensão com o motor ligado\s*Caiu 0,\d\u00a0V nas últimas 10 viagens/);
  assert.equal(await p.locator('.tdl').count(), 5, 'as que mudaram e mais algumas');
  assert.match(await p.locator('.tdl').first().innerText(), /Tensão com o motor ligado/, 'a que mudou vem primeiro');
  await p.click('[data-ac=verTend]');
  assert.ok((await p.locator('.tdl').count()) > 5);
  await vai(p, 'painel');
  await p.click('[data-ac=vgate]');
  await ligado(p);
  await anda(p, 70, 2000);
  await p.waitForTimeout(34000);
  await p.evaluate(() => {
    V.v = 0;
    V.r = 0;
  });
  await espera(p, () => /Tensão com o motor ligado: caindo/.test(document.querySelector('#faixa').innerText), 25000);
  const H = () => p.evaluate(() => JSON.parse(localStorage.getItem('azp_histAvisos') || '[]').map(a => a.id));
  assert.deepEqual(await H(), ['tend_bt']);
  await vai(p, 'diagnostico/avisos');
  assert.match(await p.innerText('.pagina'), /Hoje[\s\S]*Tensão com o motor ligado: caindo[\s\S]*Pode ser alternador/);
  /* outra viagem logo depois não avisa de novo */
  await p.reload();
  await p.waitForSelector('#abas button');
  assert.deepEqual(await H(), ['tend_bt']);
  assert.ok(await p.evaluate(() => JSON.parse(localStorage.getItem('azp_guardianDito')).bt > 0));
  await p.click('[data-ac=limpaHist]');
  await p.click('[data-ac=confirmaSim]');
  await p.waitForTimeout(300);
  assert.deepEqual(await H(), []);
  return p;
});
teste('Guardian: a viagem mostra o motor ao lado do costume deste carro', async () => {
  const p = await abre({ antes: VIAGENS + com(vgate, { b: 1 }) });
  const d = await p.evaluate(() => JSON.parse(localStorage.getItem('azp_viagens'))[0].d);
  await vai(p, 'carro/viagem/' + d);
  const tx = (await p.innerText('.pagina')).replace(/\s+/g, ' ');
  assert.match(tx, /Motor nesta viagem/);
  assert.match(tx, /Água em movimento Costume: 94 °C 93 °C/);
  assert.match(tx, /Mistura, banco 1 Costume: \+3,4% \+3,0%/);
  await p.click('[data-ir="diagnostico/tendencia/wq"]');
  await p.waitForSelector('#tdG');
  assert.match(await p.innerText('.pagina'), /Estável, perto de 9[34]\u00a0°C/);
  return p;
});
teste('Guardian na demonstração: histórico inventado, avisado e separado do carro', async () => {
  const p = await abre({ antes: VIAGENS + com(vgate, { b: 1 }) });
  await p.click('[data-ac=demo]');
  await ligado(p);
  await vai(p, 'diagnostico/guardian');
  const tx = await p.innerText('.pagina');
  assert.match(tx, /Demonstração: as viagens daqui para baixo são inventadas/);
  assert.match(tx, /Mistura, banco 2\s*Subiu/);
  assert.doesNotMatch(tx, /Caiu 0,\d\u00a0V/, 'a tensão do carro de verdade não entra');
  await vai(p, 'ajustes/conexao');
  await p.click('[data-ac=desliga]');
  await vai(p, 'diagnostico/guardian');
  const dp = await p.innerText('.pagina');
  assert.doesNotMatch(dp, /Demonstração/);
  assert.match(dp, /Caiu 0,\d\u00a0V/);
  return p;
});
teste('lento: água acima do costume avisa antes do limite', async () => {
  const p = await abre({ antes: VIAGENS + com(vgate, { b: 1, codigos: [] }) });
  await p.click('[data-ac=vgate]');
  await ligado(p);
  await anda(p, 70, 2000);
  await p.evaluate(() => {
    V.agua = 102.4;
  });
  await espera(p, () => __azure.avisos.some(a => a.titulo === 'Água acima do costume'), 125000);
  const a = await p.evaluate(() => __azure.avisos.find(x => x.titulo === 'Água acima do costume'));
  assert.match(a.texto, /Nas últimas 10 viagens ficou perto de 9[34] °C/);
  return p;
});

/* ---------- 3.0: medições e comparação ---------- */
teste('compara duas gravações, pelo tempo e pela distância', async () => {
  const p = await abre();
  await vai(p, 'diagnostico/gravacoes');
  await p.evaluate(async () => {
    const faz = (id, dias, k) => ({
      id,
      d: new Date(Date.now() - dias * 864e5).toISOString(),
      fonte: 'vgate',
      km: 1,
      s: 60,
      k: ['v', 'r'],
      rows: Array.from({ length: 121 }, (_, i) => [i / 2, 60 * k, 2000 * k]),
    });
    const b = await new Promise(r => {
      const q = indexedDB.open('azure', 1);
      q.onsuccess = () => r(q.result);
    });
    const t = b.transaction('gravacoes', 'readwrite');
    t.objectStore('gravacoes').put(faz('a', 0.1, 1));
    t.objectStore('gravacoes').put(faz('b', 2, 1.5));
    await new Promise(r => {
      t.oncomplete = r;
    });
  });
  await vai(p, 'diagnostico/gravacao/a');
  await p.click('[data-ac=escolhePar]');
  await p.click('[data-ac=comPar]');
  await espera(p, () => document.querySelector('.fxl b i'));
  assert.match(await p.innerText('.fxl >> nth=0'), /60\s*90\s*km\/h/);
  assert.equal(await p.innerText('#gvT'), '0:00');
  await p.click('[data-ac=eixoG][data-d="1"]');
  await espera(p, () => /0,00 km/.test(document.querySelector('#gvT').textContent));
  /* a mais rápida andou 1,5 km: a outra acaba em 1 km e mantém o último valor */
  const c = await p.locator('canvas[data-k=v]').boundingBox();
  await p.mouse.move(c.x + c.width - 9, c.y + 20);
  await espera(p, () => /1,[45]\d km/.test(document.querySelector('#gvT').textContent));
  await p.click('[data-ac=semPar]');
  assert.equal(await p.locator('.fxl b i').count(), 0);
  return p;
});
teste('medições antigas, sem margem nem curva, continuam aparecendo', async () => {
  const p = await abre({
    antes: `localStorage.setItem('azp_recordes', JSON.stringify({ '0100': [{ t: 9.62, d: Date.now() - 864e5, vf: 100 }, { t: 9.31, d: Date.now() - 3 * 864e5 }] }))`,
  });
  await vai(p, 'desempenho/medir/0100');
  const tx = (await p.innerText('.pagina')).replace(/\s+/g, ' ');
  assert.match(tx, /9,6 ?segundos/);
  assert.match(tx, /0,3 s acima da melhor/);
  assert.match(tx, /9,31 s/);
  assert.doesNotMatch(tx, /±|NaN|undefined/);
  assert.equal(await p.locator('#mdG').count(), 0);
  return p;
});

/* ---------- 3.0: de onde vem cada número ---------- */
teste('leituras: separa o que é do carro, o que é conta e o que não existe', async () => {
  const p = await conecta({ b: 1 });
  await ligado(p);
  await anda(p);
  await p.waitForTimeout(3000);
  await vai(p, 'diagnostico/leituras');
  await p.waitForTimeout(1200);
  const G = await p.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('#leiL .bloco')].map(b => [
        b.querySelector('h2').textContent,
        [...b.querySelectorAll('.lt b')].map(x => x.textContent),
      ]),
    ),
  );
  assert.ok(G['Lidas do carro'].includes('Rotação') && G['Lidas do carro'].includes('Bateria'));
  assert.ok(G['Contas do app'].includes('Consumo médio') && G['Contas do app'].includes('Potência estimada'));
  assert.ok(G['Contas do app'].includes('Pressão do coletor'), 'a MS42 não informa: o app estima e diz');
  assert.ok(G['Indisponíveis agora'].includes('Óleo do motor'));
  const todos = Object.values(G).flat();
  assert.equal(new Set(todos).size, todos.length, 'cada leitura num grupo só');
  await p.click('[data-ac=detalhe][data-d=map]');
  await p.waitForTimeout(450);
  assert.match(await p.innerText('#folhaC'), /Estimado[\s\S]*A MS42 não informa esta pressão/);
  return p;
});
teste('demonstração: todo número é dito simulado', async () => {
  const p = await abre();
  await p.click('[data-ac=demo]');
  await ligado(p);
  await vai(p, 'diagnostico/leituras');
  await p.waitForTimeout(1200);
  assert.match(await p.innerText('.pagina'), /Simuladas/);
  assert.doesNotMatch(await p.innerText('.pagina'), /Lidas do carro/);
  await p.click('[data-ac=detalhe][data-d=agua]');
  await p.waitForTimeout(450);
  assert.match(await p.innerText('#folhaC'), /Simulado[\s\S]*não é o seu carro/);
  return p;
});
teste('Race sem o sensor do celular não inventa força de curva', async () => {
  const p = await conecta({ b: 1 }, { modo: 'race' });
  await ligado(p);
  await anda(p);
  await espera(p, () => /Ligar sensor de curva/.test(document.querySelector('.rcl').innerText));
  assert.equal(await p.getAttribute('.rcl', 'data-ir'), 'desempenho/forcag');
  await vai(p, 'desempenho/forcag');
  assert.match((await p.innerText('#fgN')).replace(/\s+/g, ' '), /Curva à esquerda — g Curva à direita — g/);
  return p;
});

/* ---------- 3.0: Custom, acabamentos, câmbio ---------- */
teste('Custom: monta, troca tipo e leitura, usa modelo, fica guardado e abre o detalhe', async () => {
  const p = await conecta({ b: 1 }, { modo: 'custom' });
  await ligado(p);
  await vai(p, 'ajustes/custom');
  const n = () => p.locator('.mt').count(),
    n0 = await n();
  await p.click('[data-ac=maisPeca]');
  assert.equal(await n(), n0 + 1);
  await p.selectOption(`.mt:last-child [data-q=t]`, 'anel');
  await p.selectOption(`.mt:last-child [data-q=k]`, 'maf');
  await p.click('[data-ac=tiraPeca][data-d="0"]');
  assert.equal(await n(), n0);
  await p.reload();
  await p.waitForSelector('.mt');
  assert.equal(await n(), n0);
  assert.deepEqual(await p.evaluate(() => __azure.aj.custom.at(-1)), { k: 'maf', t: 'anel', s: 1 });
  for (const m of ['viagem', 'motor', 'pista']) {
    await p.click(`[data-ac=usaModelo][data-d=${m}]`);
    await p.click('[data-ac=viraAmostra]');
  }
  await p.click('[data-ac=usaModo]');
  await p.waitForSelector('.painel[data-modo=custom]');
  await p.click('.cu [data-d=agua]');
  await p.waitForTimeout(450);
  assert.match(await p.innerText('#folhaC h2'), /Água do motor/);
  return p;
});
teste('acabamentos: cada um aparece nos relógios, e o painel continua legível', async () => {
  const p = await conecta({ b: 1 }, { claro: 'escuro' });
  await ligado(p);
  await anda(p);
  await vai(p, 'ajustes/aparencia');
  const F = await p.evaluate(() => [...document.querySelectorAll('[data-ac=escolheFundo]')].map(b => b.dataset.d));
  assert.ok(F.length >= 10, F.join());
  for (const f of F.filter(x => !['tema', 'nenhum', 'liso'].includes(x))) {
    await vai(p, 'ajustes/aparencia');
    await p.click(`[data-ac=escolheFundo][data-d=${f}]`);
    await vai(p, 'painel');
    const u = await p.evaluate(
      () =>
        getComputedStyle(document.querySelector('.gr .fd')).backgroundImage +
        getComputedStyle(document.querySelector('.gr .fd')).webkitMaskImage,
    );
    assert.match(u, new RegExp(`fundo-${f}\\.webp`), f);
    assert.deepEqual(await atropelos(p), [], f);
  }
  return p;
});
teste('câmbio automático: parado não diz marcha, andando diz mesmo com o conversor solto', async () => {
  const p = await conecta({ b: 1 }, { modo: 'sport', cambio: 'automatico' });
  await ligado(p);
  await espera(p, () => __azure.le('r') === 750);
  await p.waitForTimeout(400);
  assert.equal(await p.innerText('.spm .mar'), '–');
  const k = await p.evaluate(() => __azure.tabela().t);
  await p.evaluate(k => {
    V.v = 60;
    V.r = Math.round((60 / k[2]) * 1000 * 1.08);
  }, k);
  await espera(p, () => document.querySelector('.spm .mar').textContent === '3');
  return p;
});
teste('poupar bateria e calor: menos quadros e nenhum número a menos', async () => {
  const p = await conecta({ b: 1 }, { economia: 1 });
  await ligado(p);
  await anda(p);
  assert.equal(await p.evaluate(() => document.body.classList.contains('leve')), true);
  await espera(p, () => document.querySelector('.qv .n1').textContent === '92');
  await vai(p, 'ajustes/aparencia');
  await p.click('[data-sw=economia]');
  assert.equal(await p.evaluate(() => document.body.classList.contains('leve')), false);
  return p;
});

const ROTAS = [
  'painel',
  'carro',
  'carro/consumo',
  'carro/viagens',
  'carro/abastecimentos',
  'carro/manutencao',
  'carro/tanque',
  'carro/bateria',
  'diagnostico',
  'diagnostico/nota',
  'diagnostico/guardian',
  'diagnostico/avisos',
  'diagnostico/tendencia/wq',
  'diagnostico/tendencia/lt2',
  'diagnostico/codigos',
  'diagnostico/leituras',
  'diagnostico/testes',
  'diagnostico/teste/tc',
  'diagnostico/teste/ck',
  'diagnostico/teste/pt',
  'diagnostico/teste/so',
  'diagnostico/teste/va',
  'diagnostico/tanque',
  'diagnostico/termostato',
  'diagnostico/velocimetro',
  'diagnostico/gravacoes',
  'diagnostico/cabo',
  'diagnostico/relatorio',
  'desempenho',
  'desempenho/medir/0100',
  'desempenho/medir/100200',
  'desempenho/medir/402',
  'desempenho/dino',
  'desempenho/voltas',
  'desempenho/forcag',
  'ajustes',
  'ajustes/conexao',
  'ajustes/aparencia',
  'ajustes/modos',
  'ajustes/custom',
  'ajustes/blocos',
  'ajustes/avisos',
  'ajustes/carro',
  'ajustes/dados',
  'ajustes/icone',
  'ajustes/sobre',
];
for (const t of Object.keys(TELAS))
  teste('nada estoura nem fica pequeno demais: ' + t, async () => {
    const p = await abre({ tela: t, escuro: t !== 'pe' }),
      ruim = [];
    for (const r of ROTAS) {
      await vai(p, r);
      ruim.push(
        ...(await p.evaluate(rota => {
          const L = [],
            W = innerWidth,
            pg = document.querySelector('.pagina');
          if (pg && pg.scrollWidth > pg.clientWidth + 1) L.push(rota + ': página mais larga que a tela');
          for (const e of document.querySelectorAll(
            '[data-ac],[data-ir],[data-sw],[data-op],[data-ps] button,[data-volta],a[href]',
          )) {
            const b = e.getBoundingClientRect();
            if (!b.width || e.closest('[hidden]') || e.closest('[inert]')) continue;
            /* a faixa de modos rola de lado */
            if ((b.right > W + 1 || b.left < -1) && !e.closest('.modos'))
              L.push(`${rota}: "${(e.innerText || e.ariaLabel || '').slice(0, 24)}" fora da tela`);
            if (b.height < 36 && !e.closest('.es'))
              L.push(
                `${rota}: "${(e.innerText || e.ariaLabel || '').slice(0, 24)}" com ${Math.round(b.height)} px de altura`,
              );
            if (e.dataset.ac && !__azure.acoes[e.dataset.ac] && !['confirmaSim'].includes(e.dataset.ac))
              L.push(`${rota}: ação "${e.dataset.ac}" não existe`);
            if (!(e.innerText || '').trim() && !e.getAttribute('aria-label'))
              L.push(`${rota}: botão sem nome ${e.className}`);
          }
          return L;
        }, r)),
      );
    }
    assert.deepEqual([...new Set(ruim)], []);
    return p;
  });

let ruins = 0;
const fila = [...T],
  ini = Date.now();
await Promise.all(
  Array.from({ length: filtro.startsWith('lento') ? 3 : 6 }, async () => {
    for (let x; (x = fila.shift());) {
      const [n, f] = x;
      let p = null;
      try {
        p = await f();
        assert.deepEqual(p.erros, [], 'erro no console');
        console.log('ok   ' + n);
      } catch (e) {
        ruins++;
        console.log(
          'RUIM ' +
            n +
            '\n     ' +
            String(e.message || e)
              .split('\n')
              .slice(0, 14)
              .join('\n     '),
        );
      }
      if (p)
        await p
          .context()
          .close()
          .catch(() => {});
    }
  }),
);
console.log(`${T.length - ruins} de ${T.length} passaram em ${Math.round((Date.now() - ini) / 1000)} s`);
await nav.close();
S.fecha();
process.exit(ruins ? 1 : 0);
