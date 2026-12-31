/* Relatório para o mecânico: uma página só, que abre em qualquer navegador, e a versão em texto. */
import { aj, ler, EH_E46, F30, CARRO, MODELO } from '../nucleo/armazem.js';
import { le, situacao, normalAgora, foraDoNormal, ligado } from '../nucleo/estado.js';
import { esc, fx, sinal, milhar, quando, dura, real } from '../nucleo/util.js';
import { CANAIS, CANAIS_REF, SITUACAO } from './canais.js';
import { saude, corNota } from './saude.js';
import { descreve, dica } from './falhas.js';
import { notaBat } from './vigias.js';
import { odometro, ehAutomatico } from './motor.js';
import { revisoes, textoRevisao, custo } from './viagem.js';
import { olhaTudo, historico } from './guardian.js';
import { TESTES, ultimoTeste } from './testes.js';
import { TIPOS, melhorDe } from './medidas.js';

function partes() {
  const S = [],
    sec = (t, L) => {
      const l = L.filter(Boolean);
      if (l.length) S.push({ t, l });
    },
    o = odometro(),
    sd = saude(),
    dt = ler('ultDtc'),
    fz = ler('ultFreeze'),
    pr = ler('ultPront'),
    vs = ler('viagens', []),
    len = ler('lenta', []),
    vc = ler('vigiaCat', []),
    br = ler('batRep', []),
    tm = ler('ultTermo'),
    co = ler('coletas', [])[0],
    dn = ler('dino', [])[0],
    af = ler('ultAfer'),
    id = ler('ds2Id');
  const topo = [
    EH_E46 ? `Motor M52TU 2.5, central Siemens MS42, câmbio ${ehAutomatico() ? 'automático' : 'manual'}` : '',
    F30 ? `Motor N20 2.0 turbo (${MODELO.motores[aj.motor].n}), câmbio automático ZF 8HP45` : '',
    o != null ? `Hodômetro estimado: ${milhar(o)} km` : '',
    id && id.txt ? 'Central: ' + id.txt : '',
  ].filter(Boolean);
  if (sd.nota != null)
    sec(
      `Saúde do motor: ${sd.nota} de 100`,
      sd.it.map(x => ({
        n: x.n,
        v: `${Math.round(x.p)}/${x.max}`,
        st: x.p / x.max >= 0.8 ? 'ok' : x.p / x.max >= 0.5 ? 'av' : 'al',
        d: x.tx,
      })),
    );
  if (dt && dt.c)
    sec(
      'Códigos de falha, lidos ' + quando(dt.d),
      dt.c.length || (dt.pend || []).length
        ? [
            ...dt.c.map(c => ({ n: c, v: descreve(c), st: 'al', d: dica(c) })),
            ...(dt.pend || []).map(c => ({ n: c + ' (pendente)', v: descreve(c), st: 'av', d: dica(c) })),
          ]
        : [{ n: 'Nenhum código gravado', st: 'ok' }],
    );
  else sec('Códigos de falha', [{ n: 'Ainda não foram lidos' }]);
  if (fz)
    sec(
      `Foto da falha ${fz.cod}, lida ${quando(fz.d)}`,
      fz.vals.map(v => ({ n: v[0], v: v[2] + ' ' + v[1] })),
    );
  if (pr)
    sec('Autotestes de emissão, lidos ' + quando(pr.d), [
      { n: 'Luz de injeção', v: pr.mil ? 'acesa' : 'apagada', st: pr.mil ? 'al' : 'ok' },
      ...pr.lin.map(([n, k]) => ({ n, v: k ? 'concluído' : 'incompleto', st: k ? 'ok' : 'av' })),
    ]);
  if (ligado()) {
    const s = situacao();
    sec(
      `Leituras agora, ${SITUACAO[s]}`,
      CANAIS_REF.map(k => {
        const f = normalAgora(k),
          x = le(k),
          c = CANAIS[k];
        return f && x != null
          ? {
              n: c.n,
              v: fx(x, c.d) + ' ' + c.u,
              st: foraDoNormal(k) ? 'av' : 'ok',
              d: `Normal: ${fx(f.lo, f.lo % 1 ? 1 : 0)} a ${fx(f.hi, f.hi % 1 ? 1 : 0)} ${c.u}`,
            }
          : null;
      }),
    );
  }
  for (const k of ['ck', 'pt', 'so', 'va', 'tu', 'tc']) {
    const t = ultimoTeste(k);
    if (t && TESTES[k])
      sec(
        `${TESTES[k].n}, ${quando(t.d)}`,
        t.itens.map(x => ({ n: x.t, st: x.nv, d: x.d })),
      );
  }
  if (vs.length) {
    const L = vs.filter(v => v.kml).slice(0, 10),
      lt = vs
        .slice(0, 5)
        .flatMap(v => [v.lt1, v.lt2])
        .filter(x => x != null);
    sec('Mistura e consumo', [
      lt.length && {
        n: 'Correção longa nas últimas viagens',
        v: lt.map(x => sinal(x, 1) + '%').join(', '),
        d: 'Normal: de −10 a +10%',
      },
      L.length && { n: 'Consumo médio', v: fx(L.reduce((s, v) => s + v.kml, 0) / L.length, 1) + ' km/l' },
    ]);
  }
  const td = olhaTudo().filter(x => x.st !== 'poucos');
  if (td.length)
    sec(
      'O que mudou entre as viagens',
      td.map(x => ({
        n: x.n,
        v: `${fx(x.ult, x.d)} ${x.u}`,
        st: x.st === 'av' ? 'av' : x.st === 'ok' ? 'ok' : null,
        d: x.tx + (x.st === 'av' ? ' ' + x.porque : ''),
      })),
    );
  if (len.length)
    sec('Marcha lenta', [
      {
        n: `Nota ${len[0].nota} de 100, ${quando(len[0].d)}`,
        st: corNota(len[0].nota + 5),
        d: `Lenta a ${fx(len[0].med)} rpm, varia ${fx(len[0].dp)} rpm. Anteriores: ${
          len
            .slice(1, 8)
            .map(x => x.nota)
            .join(', ') || 'nenhuma'
        }.`,
      },
    ]);
  if (vc.length)
    sec(
      'Sondas e catalisador, medidos em estrada',
      vc.slice(0, 4).flatMap(m =>
        m.b.map(b => ({
          n: `Banco ${b.n}, ${quando(m.d)}`,
          v: `${fx(b.tp, 1)} trocas em 10 s`,
          st: b.tp >= 5 ? 'ok' : b.tp >= 2 ? 'av' : 'al',
          d:
            b.idx == null
              ? ''
              : 'Catalisador ' + (b.idx <= 0.35 ? 'com sinal bom' : b.idx <= 0.6 ? 'em atenção' : 'com sinal ruim'),
        })),
      ),
    );
  if (br.length)
    sec(
      'Bateria parada, antes da partida',
      br.slice(0, 5).map(x => ({ n: quando(x.d), v: fx(x.v, 2) + ' V', st: notaBat(x.v).st })),
    );
  if (tm) sec('Termostato, ' + quando(tm.d), [{ n: tm.tx, st: tm.st }]);
  if (co)
    sec('Coleta pelo cabo, ' + quando(co.d), [
      { n: 'Lenta', v: `${fx(co.lenta)} rpm, varia ${fx(co.osc)}` },
      { n: 'Fluxo de ar na lenta', v: fx(co.maf, 1) + ' g/s' },
      { n: 'Injeção na lenta', v: fx(co.inj, 2) + ' ms' },
      { n: 'Bateria', v: fx(co.bat, 1) + ' V' },
    ]);
  if (dn)
    sec('Dinamômetro virtual (estimativa)', [
      {
        n: quando(dn.d),
        v: `${fx(dn.pc)} cv a ${milhar(dn.pr)} rpm`,
        d: `Torque ${fx(dn.tn)} Nm a ${milhar(dn.tr)} rpm. Serve para comparar, não é número de bancada.`,
      },
    ]);
  if (af)
    sec('Velocímetro', [
      {
        n: 'Comparado ao GPS',
        v: `${fx(Math.abs(af.e), 1)}% ${af.e >= 0 ? 'a mais' : 'a menos'}`,
        st: Math.abs(af.e) < 5 ? 'ok' : 'av',
      },
    ]);
  const rv = revisoes().filter(m => m.f != null);
  if (rv.length)
    sec(
      'Manutenção',
      rv.map(m => ({
        n: m.n,
        v: textoRevisao(m),
        st: m.st,
      })),
    );
  const av = historico();
  if (av.length)
    sec(
      'Últimos avisos',
      av.slice(0, 12).map(a => ({ n: a.titulo, v: quando(a.d), st: a.nv, d: a.texto })),
    );
  return { topo, S };
}
export function relatorioTexto() {
  const { topo, S } = partes();
  return [
    'RELATÓRIO DO CARRO, ' + CARRO,
    'Gerado ' + quando(Date.now()),
    ...topo,
    '',
    ...S.flatMap(s => [
      s.t.toUpperCase(),
      ...s.l.map(x => '- ' + [x.n, x.v].filter(Boolean).join(': ') + (x.d ? (x.n ? '. ' : '') + x.d : '')),
      '',
    ]),
  ].join('\n');
}
export function relatorioHtml() {
  const { topo, S } = partes();
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Relatório ${esc(CARRO)}</title><style>
body{font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#111418;background:#fff;margin:0;padding:24px 20px 40px}main{max-width:760px;margin:auto}h1{font-size:26px;line-height:1.15;margin:0 0 6px}header{border-bottom:2px solid #111418;padding-bottom:14px}header p{margin:2px 0;color:#4d5661}
h2{font-size:17px;margin:28px 0 4px}table{width:100%;border-collapse:collapse}td{padding:8px 0;border-top:1px solid #dfe3e8;vertical-align:top}td:last-child{text-align:right;padding-left:16px;white-space:nowrap;font-variant-numeric:tabular-nums}small{display:block;color:#4d5661;font-size:14px;white-space:normal}
i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:8px;background:#b9c0c8}i.ok{background:#1a8f4c}i.av{background:#d98200}i.al{background:#cf2a22}footer{margin-top:32px;color:#4d5661;font-size:14px}@media print{body{padding:0}h2{break-after:avoid}tr{break-inside:avoid}}</style></head><body><main>
<header><h1>Relatório do carro: ${esc(CARRO)}</h1><p>Gerado ${esc(quando(Date.now()))}</p>${topo.map(t => `<p>${esc(t)}</p>`).join('')}</header>
${S.map(s => `<h2>${esc(s.t)}</h2><table>${s.l.map(x => `<tr><td>${x.st != null && x.st !== '' ? `<i class="${x.st}"></i>` : ''}${esc(x.n)}${x.d ? `<small>${esc(x.d)}</small>` : ''}</td><td>${esc(x.v || '')}</td></tr>`).join('')}</table>`).join('')}
<footer>Gerado pelo Azure. As notas são estimativas e as causas são hipóteses, a partir do OBD2${F30 ? '' : ' e do cabo'}: confirme no scanner da oficina antes de trocar peças.</footer></main></body></html>`;
}
/** Resumo em Markdown para o segundo cérebro (Obsidian / Maple). */
export function resumoMaple() {
  const hoje = new Date().toISOString().slice(0, 10),
    vs = ler('viagens', []);
  let m = `---\ntipo: fonte\nfonte: ${F30 ? MODELO.nome : 'Azure Painel OBD2'}\ndata: ${hoje}\ntags: [carro, ${MODELO.tag}, obd2]\n---\n# ${CARRO}, resumo do Azure (${hoje})\n\nVer também [[${MODELO.padrao}]].\n\n`;
  if (vs.length)
    m +=
      '## Últimas viagens\n| Data | Distância | Tempo | Vel. máx. | Consumo | Custo |\n|---|---|---|---|---|---|\n' +
      vs
        .slice(0, 12)
        .map(
          v =>
            `| ${quando(v.d)} | ${fx(v.dist, 1)} km | ${dura(v.dur)} | ${fx(v.vmax)} km/h | ${v.kml ? fx(v.kml, 1) + ' km/l' : '—'} | ${real(custo(v))} |`,
        )
        .join('\n') +
      '\n\n';
  const r = Object.keys(TIPOS)
    .map(k => [k, melhorDe(k)])
    .filter(x => x[1]);
  if (r.length) m += '## Melhores tempos\n' + r.map(([k, b]) => `- ${TIPOS[k].n}: ${fx(b.t, 2)} s`).join('\n') + '\n\n';
  return m + '## Diagnóstico\n' + relatorioTexto().split('\n').slice(2).join('\n') + '\n';
}
export { aj };
