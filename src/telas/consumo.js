/* Página Consumo: a média desde que você zerou, as comparações e onde o combustível vai. */
import { $, fx, real, quando, dura } from '../nucleo/util.js';
import { ouve } from '../nucleo/eventos.js';
import { aj, ler } from '../nucleo/armazem.js';
import { ligado, ehDemo } from '../nucleo/estado.js';
import { media, mediaViagem, medida, zeraMedida, apagaMedida, porVelocidade, acerto } from '../carro/consumo.js';
import { bordo, consumoReal } from '../carro/viagem.js';
import { tela, abre } from './rotas.js';
import {
  acao,
  botao,
  segs,
  linha,
  lista,
  secao,
  chave,
  campo,
  numero,
  folha,
  fechaFolha,
  confirma,
  diz,
  mudaAj,
  pedeCarro,
} from './ui.js';
import { CANAIS } from '../carro/canais.js';
import { nums } from './carro.js';

const litros = l => fx(l, l < 10 ? 2 : 1);
/** A média em destaque e do que ela é feita. */
function medicao() {
  const m = medida(),
    md = media(),
    p = m.l > 0.05 && m.lp != null ? m.lp / m.l : 0,
    nada = m.l < 0.005;
  return `<div class="heroi"><div class="gd">${fx(md, 1)}<small>km/l de média</small></div>${segs(md == null ? 0 : md / CANAIS.med.max, '', 24)}<p>${
    md != null
      ? `Desde ${quando(m.ini)}.`
      : nada
        ? 'Começa sozinha quando o motor liga e continua de uma viagem para outra, até você zerar.'
        : 'A média aparece depois de 1 km rodado.'
  }</p></div>${
    nada
      ? ligado()
        ? ''
        : `<div class="bts">${pedeCarro()}</div>`
      : `${nums([
          ['Distância', fx(m.km, 1), 'km'],
          ['Combustível', litros(m.l), 'litros'],
          aj.preco && ['Gasto', real(m.l * aj.preco)],
        ])}${p >= 0.05 ? `<p class="ds">Parado com o motor ligado foi ${fx(p * 100)}% do combustível.</p>` : ''}<div class="bts">${botao('Zerar', 'zeraMed')}${aj.preco ? '' : botao('Informar o preço', 'mudaPreco', { tipo: 'txt' })}</div>`
  }`;
}
function comparar(b) {
  const cr = consumoReal(),
    u = cr[cr.length - 1],
    v = mediaViagem(),
    L = [
      v != null && linha({ t: 'Viagem de agora', v: fx(v, 1) + ' km/l', vivo: 'viagem' }),
      b.mes.kml && linha({ t: 'Este mês', v: fx(b.mes.kml, 1) + ' km/l', ir: 'carro/viagens' }),
      u &&
        linha({
          t: 'Último tanque',
          d: 'Medido na bomba',
          v: fx(u.kml, 1) + ' km/l',
          ir: 'carro/abastecimentos',
        }),
    ].filter(Boolean);
  return L.length ? secao('Para comparar', lista(L)) : '';
}
function velocidades() {
  const V = porVelocidade();
  if (!V.length)
    return secao(
      'Em cada velocidade',
      '<p class="ds">Quando você roda com a velocidade firme, o app aprende quanto o carro faz em cada faixa.</p>',
    );
  const mx = Math.max(...V.map(x => x.kml)),
    B = V.filter(x => x.km >= 1),
    m = B.length > 1 ? B.reduce((a, x) => (x.kml > a.kml ? x : a)) : null;
  return secao(
    'Em cada velocidade',
    `<div class="bars vel">${V.map(x => `<div><span>${x.n}</span><i style="width:${((x.kml / mx) * 100).toFixed(1)}%"></i><b>${fx(x.kml, 1)}</b></div>`).join('')}</div>${m ? `<p class="ds abaixo">A faixa mais econômica foi ${/^acima/.test(m.n) ? '' : 'de '}${m.n} km/h.</p>` : ''}`,
    'Quilômetros por litro com a velocidade firme.',
  );
}
const parado = b =>
  b.mes.Lpar > 0.05
    ? secao(
        'Parado com o motor ligado',
        nums([['Combustível', litros(b.mes.Lpar), 'litros'], aj.preco && ['Gasto', real(b.mes.Lpar * aj.preco)]]),
        `Este mês foram ${dura(b.mes.tpar)}.`,
      )
    : '';
function textoAcerto() {
  if (!acerto) return 'Com dois tanques cheios registrados, o app compara os litros e corrige a conta sozinho.';
  if (acerto.ruim) return 'Os últimos abastecimentos não batem com o que o app mediu. Confira os litros e o hodômetro.';
  const x = Math.round((acerto.f - 1) * 100),
    q = acerto.n > 1 ? `Nos últimos ${acerto.n} tanques` : 'No último tanque';
  if (!x) return `${q}, a conta do app bateu com a bomba.`;
  return `${q}, o app mediu ${Math.abs(x)}% a ${x > 0 ? 'menos' : 'mais'} do que entrou.${aj.ajBomba ? ' Já está corrigido.' : ''}`;
}
tela('carro/consumo', {
  titulo: 'Consumo',
  html: () => {
    const b = bordo(),
      H = ler('consHist', []);
    return `<div id="csM">${medicao()}</div><div id="csC">${comparar(b)}</div>${velocidades()}${parado(b)}
      ${secao('Precisão', lista([chave('ajBomba', 'Corrigir pela bomba', textoAcerto()), linha({ t: 'Preço do litro', v: aj.preco ? real(aj.preco) : 'informar', ac: 'mudaPreco' }), linha({ t: 'Gasolina que você usa', ir: 'ajustes/carro' })]), 'O consumo é calculado pelo ar que entra no motor.')}
      ${H.length ? secao('Medições anteriores', lista(H.map(m => linha({ t: `${fx(m.km, 1)} km`, d: `${quando(m.d)} até ${quando(m.f)}`, v: fx(m.km / m.l, 1) + ' km/l', ac: 'verMed', dado: String(m.d) })))) : ''}`;
  },
  depois: () => {
    const f = () => {
        const h = medicao(),
          q = $('#csM');
        if (q && q.dataset.h !== h) {
          q.dataset.h = h;
          q.innerHTML = h;
        }
        /* só o número muda sozinho: trocar a lista toda podia engolir um toque */
        const v = mediaViagem(),
          e = $('#csC [data-vivo=viagem]');
        if (v != null && !e && $('#csC')) $('#csC').innerHTML = comparar(bordo());
        else if (e) e.textContent = fx(v, 1) + ' km/l';
      },
      L = [ouve('segundo', f), ouve('conexao', f)];
    return () => L.forEach(x => x());
  },
});
acao({
  zeraMed() {
    const guardou = !ehDemo() && media() != null;
    zeraMedida();
    diz(guardou ? 'Média zerada. A anterior ficou na lista.' : 'Média zerada.');
    abre();
  },
  async verMed(e, d) {
    const m = ler('consHist', []).find(x => String(x.d) === d);
    if (
      m &&
      (await confirma(
        'Apagar esta medição?',
        `${fx(m.km, 1)} km com ${litros(m.l)} litros${m.preco ? ', ' + real(m.l * m.preco) : ''}.`,
        'Apagar',
      ))
    ) {
      apagaMedida(m.d);
      abre();
      diz('Medição apagada.');
    }
  },
  mudaPreco() {
    folha(
      'Preço do litro',
      `${campo('pcL', 'Quanto você paga por litro', { tipo: 'num', v: aj.preco ? fx(aj.preco, 2) : '', dica: '6,19' })}<div class="bts">${botao('Salvar', 'salvaPreco', { tipo: 'pri' })}</div>`,
    );
  },
  salvaPreco() {
    const p = numero('pcL');
    if (!p || p <= 0 || p > 30) {
      diz('Escreva o preço de um litro.');
      return;
    }
    mudaAj('preco', p);
    fechaFolha();
    diz('Preço salvo.');
    abre();
  },
});
