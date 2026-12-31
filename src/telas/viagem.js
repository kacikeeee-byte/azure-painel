/* Viagens: a lista e a página de cada uma, com o trajeto, a nota de economia e a imagem para compartilhar. */
import { $, fx, milhar, real, quando, dura, enviaArquivo } from '../nucleo/util.js';
import { ouve, emite } from '../nucleo/eventos.js';
import { aj, ler } from '../nucleo/armazem.js';
import { custo, apagaViagem } from '../carro/viagem.js';
import { economia, corEconomia } from '../carro/economia.js';
import { trajeto, apagaTrajeto } from '../carro/trajeto.js';
import { quer, larga, temGps } from '../carro/gps.js';
import { METRICAS, serie, costume, doCarro, com } from '../carro/guardian.js';
import { tela, volta as sobe } from './rotas.js';
import { acao, botao, linha, lista, secao, chave, segs, vazio, diz, confirma } from './ui.js';
import { nums } from './carro.js';
import { mapaDaViagem, teto } from './caminho.js';
import { tema } from './temas.js';
import { abreCartao } from './cartao.js';

const acha = d => ler('viagens', []).find(v => String(v.d) === String(d));
const guardaTrajeto = () =>
  chave('trajeto', 'Guardar o trajeto', 'Usa o GPS durante a viagem para mostrar o mapa. Fica só neste aparelho.');

/* ---------- lista ---------- */
tela('carro/viagens', {
  titulo: 'Viagens',
  html: () => {
    const v = ler('viagens', []);
    if (!v.length)
      return `${vazio(
        'Nenhuma viagem ainda',
        'Cada viagem é guardada sozinha: começa quando o motor liga e termina quando ele desliga.',
      )}${lista([guardaTrajeto()])}`;
    const km = v.reduce((s, x) => s + x.dist, 0),
      L = v.reduce((s, x) => s + (x.litros || 0), 0),
      N = v
        .map(economia)
        .filter(Boolean)
        .slice(0, 10)
        .map(e => e.nota);
    return `${nums([
      ['Total', milhar(km), 'km'],
      L > 1 && ['Média', fx(km / L, 1), 'km/l'],
      N.length > 2
        ? ['Nota de economia', fx(N.reduce((a, b) => a + b, 0) / N.length)]
        : ['Maior', fx(Math.max(...v.map(x => x.dist)), 1), 'km'],
    ])}${aj.trajeto ? '' : lista([guardaTrajeto()])}${lista(
      v.map(x => {
        const e = economia(x);
        return linha({
          t: quando(x.d),
          d: `${fx(x.dist, 1)} km em ${dura(x.dur)}${e ? `, nota ${e.nota}` : ''}`,
          v: x.kml ? fx(x.kml, 1) + ' km/l' : '',
          ir: 'carro/viagem/' + x.d,
        });
      }),
    )}<div class="bts">${botao('Exportar planilha', 'csvViagens', { i: 'envia' })}</div>${aj.trajeto ? lista([guardaTrajeto()]) : ''}`;
  },
});
/* ligou: pede a permissão do GPS agora, com o carro parado, e não no meio da próxima viagem */
let pedindo = false;
ouve('ajustes', k => {
  if (k !== 'trajeto' || !aj.trajeto || pedindo) return;
  if (!temGps()) {
    diz('Este navegador não tem GPS.');
    return;
  }
  pedindo = true;
  const t0 = Date.now(),
    fim = (t, ms) => {
      if (!pedindo) return;
      pedindo = false;
      solta();
      larga('permissao');
      if (t) diz(t, ms);
    };
  const solta = ouve('gps', g => {
    if (g.erro) fim(g.erro, 9000);
    else if (g.pos && g.t >= t0) fim('Pronto. As próximas viagens vão ter mapa.');
  });
  quer('permissao');
  setTimeout(() => fim(''), 60000);
});

/* ---------- uma viagem ---------- */
function mapa(t) {
  return `<div class="mv"><canvas class="ba"></canvas><canvas class="so"></canvas><small>© OpenStreetMap</small></div><div class="mvl"><span class="fv"><i style="--c:${tema().luz}"></i>devagar até ${fx(teto(t.P))} km/h</span>${t.m.length ? `<span class="fr"><i></i>${t.m.length > 1 ? 'freadas fortes' : 'freada forte'}</span>` : ''}</div>`;
}
function eco(v) {
  const e = economia(v);
  if (!e) return '';
  const p = v.preco || aj.preco;
  return secao(
    'Nota de economia',
    `<div class="heroi"><div class="gd">${e.nota}<small>de 100</small></div>${segs(e.nota / 100, corEconomia(e.nota))}<p>${
      e.l >= 0.05
        ? `Dava para gastar uns <b>${fx(e.l, 1)} ${e.l >= 1.95 ? 'litros' : 'litro'} a menos</b>${p ? `, ${real(e.l * p)}` : ''}.`
        : 'Quase nada foi gasto à toa.'
    }</p></div>${e.L.length ? lista(e.L.map(x => linha({ t: x.n, d: x.d, v: fx(x.l, 2) + '\u00a0L' }))) : ''}<p class="ds" style="margin-top:12px">Estimativa pela física do carro. No trânsito nem tudo depende de você: compare com viagens parecidas.</p>`,
  );
}
/** Como o motor foi nesta viagem, ao lado do costume deste carro. */
function motor(v) {
  const um = (k, x) => {
    if (x == null) return '';
    const M = METRICAS[k],
      mais = n => (k.startsWith('lt') && n > 0 ? '+' : ''),
      c = costume(
        serie(k, doCarro).filter(p => p[0] !== v.d),
        M.min,
      ),
      dif = c ? x - c.m : 0,
      fora = c && Math.abs(dif) >= Math.max(M.min, 3.5 * c.s) && (!M.ruim || Math.sign(dif) === M.ruim),
      f = M.faixa,
      longe = f && (x < f[0] || x > f[1]) && k !== 'wq';
    return linha({
      t: M.n,
      d: c ? `Costume: ${mais(c.m)}${com(c.m, M)}` : M.como,
      v: mais(x) + com(x, M),
      st: fora || longe ? 'av' : 'ok',
      ir: 'diagnostico/tendencia/' + k,
    });
  };
  return secao(
    'Motor nesta viagem',
    lista([
      um('aqu', v.frio ? v.aqu : null),
      um('wq', v.wq),
      v.wm != null
        ? linha({
            t: 'Água, máxima',
            d: 'O ponto mais quente da viagem',
            v: fx(v.wm) + '\u00a0°C',
            st: v.wm >= aj.agua ? 'al' : 'ok',
          })
        : '',
      um('bt', v.bt),
      um('ld', v.ld),
      um('lt1', v.lt1),
      um('lt2', v.lt2),
      linha({
        t: 'Avisos na viagem',
        v: String(v.avisos || 0),
        st: v.avisos ? 'av' : 'ok',
        ...(v.avisos ? { ir: 'diagnostico/avisos' } : {}),
      }),
    ]),
  );
}
tela('carro/viagem', {
  titulo: d => (acha(d) ? quando(+d) : 'Viagem'),
  html: d => {
    const v = acha(d);
    if (!v) return vazio('Viagem apagada', 'Ela não está mais neste aparelho.');
    const c = custo(v),
      t = trajeto(v.d),
      pq = v.dist > 0.1 && v.tmov > 5 ? v.dist / (v.tmov / 3600) : null,
      u = v.uso || [],
      porGiro = Array.from({ length: 7 }, (_, i) => u.slice(i * 4, i * 4 + 4).reduce((a, b) => a + b, 0)),
      tot = porGiro.reduce((a, b) => a + b, 0),
      mx = Math.max(...porGiro);
    return `${t ? mapa(t) : ''}${nums([['Distância', fx(v.dist, 1), 'km'], ['Tempo', dura(v.dur)], v.kml && ['Consumo', fx(v.kml, 1), 'km/l'], c != null && ['Gasto', real(c)], pq && ['Média andando', fx(pq), 'km/h'], ['Velocidade máxima', fx(v.vmax), 'km/h'], ['Rotação máxima', milhar(v.rmax), 'rpm'], v.litros > 0.05 && ['Combustível', fx(v.litros, 1), 'litros']])}
      <div class="bts">${botao('Criar imagem', 'cartao', { i: 'envia', dado: d })}</div>
      ${t || aj.trajeto ? '' : lista([guardaTrajeto()])}
      ${eco(v)}
      ${tot > 60 ? secao('Tempo em cada rotação', `<div class="bars">${porGiro.map((s, i) => `<div><span>${i ? i + ' mil' : 'até mil'}</span><i style="width:${((s / mx) * 100).toFixed(1)}%"></i><b>${s / tot >= 0.005 ? fx((s / tot) * 100) + '%' : ''}</b></div>`).join('')}</div>`) : ''}
      ${motor(v)}
      <div class="bts">${botao('Apagar viagem', 'apagaViagem', { tipo: 'txt', dado: d })}</div>`;
  },
  depois: (e, d) => {
    const m = $('.mv'),
      t = m && trajeto(d);
    return t ? mapaDaViagem(m, t, tema().luz) : null;
  },
});
acao({
  cartao(e, d) {
    const v = acha(d);
    if (v) abreCartao(v, trajeto(v.d));
  },
  async apagaViagem(e, d) {
    if (await confirma('Apagar esta viagem?', 'Ela sai do histórico e da média do mês, com o trajeto.', 'Apagar')) {
      apagaViagem(+d);
      apagaTrajeto(+d);
      emite('ajustes', 'viagens');
      sobe();
      diz('Viagem apagada.');
    }
  },
  async csvViagens() {
    const n = x => (x == null ? '' : String(x).replace('.', ',')),
      L = ler('viagens', []).map(v => {
        const e = economia(v);
        return [
          new Date(v.d).toLocaleString('pt-BR'),
          n(v.dist.toFixed(2)),
          n((v.dur / 60).toFixed(1)),
          n(Math.round(v.vmax)),
          n(Math.round(v.rmax)),
          n(v.litros ? v.litros.toFixed(2) : ''),
          n(v.kml ? v.kml.toFixed(1) : ''),
          n(custo(v) != null ? custo(v).toFixed(2) : ''),
          e ? e.nota : '',
        ].join(';');
      });
    await enviaArquivo(
      'azure-viagens.csv',
      '\ufeffData;Distância (km);Tempo (min);Velocidade máxima (km/h);Rotação máxima (rpm);Litros;km/l;Custo (R$);Nota de economia\n' +
        L.join('\n'),
      'text/csv',
      'Viagens',
    );
  },
});

/* ---------- fim da viagem ---------- */
ouve('viagem', v => {
  if (!v || v.demo) return;
  const e = economia(v);
  diz(
    `Viagem de ${fx(v.dist, 1)} km em ${dura(v.dur)}${e ? `, nota ${e.nota}` : ''}.`,
    9000,
    botao('Ver', null, { ir: 'carro/viagem/' + v.d, tipo: 'txt' }),
  );
});
