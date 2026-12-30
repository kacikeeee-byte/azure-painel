/* Litros do tanque lidos no menu escondido do painel da E46. O Vgate não alcança o painel de instrumentos, mas a pessoa sim. */
import { $, fx } from '../nucleo/util.js';
import { aj, EH_E46 } from '../nucleo/armazem.js';
import { bordo, litrosDoPainel, acertaTanque } from '../carro/viagem.js';
import { tela, volta } from './rotas.js';
import { acao, botao, campo, diz } from './ui.js';

const lcd = t => `<b class="lcd">${t}</b>`;
const cabe = l => l != null && l >= 0 && l <= (aj.tanque || 63) + 5;
tela('carro/tanque', {
  titulo: 'Tanque pelo painel',
  html: () =>
    `<p class="ds">O painel da E46 mede o tanque em litros e mostra o número num menu escondido. Faça com o carro parado e num lugar plano.</p>
    ${
      EH_E46
        ? `<ol class="pts lc">
      <li>Com a chave desligada, segure o botão esquerdo do painel, o que zera o hodômetro parcial.</li>
      <li>Sem soltar, vire a chave até o painel acender. Solte quando aparecer ${lcd('TEST')}.</li>
      <li>Aperte várias vezes até o ${lcd('19')} e espere. ${lcd('L-ON')} e ${lcd('L-OFF')} vão se alternar no visor.</li>
      <li>Aperte assim que aparecer ${lcd('L-OFF')}. Isso destrava o menu.</li>
      <li>Sem esperar, aperte até o ${lcd('6')} e pare. Depois aperte uma vez para chegar no ${lcd('6.1')}.</li>
    </ol>`
        : ''
    }
    <div class="tqc">${campo('tqL', 'Número que aparece no 6.1', { tipo: 'num', dica: '0439' })}<output id="tqO" for="tqL"></output></div>
    <div class="bts">${botao('Salvar', 'salvaTanque', { tipo: 'pri' })}</div>
    <p class="ds" style="margin-top:22px">Se o visor pedir um código em vez de mostrar ${lcd('L-OFF')}, some os cinco últimos números do chassi e aperte até chegar nesse total. Para sair, desligue a chave.</p>`,
  depois: () => {
    const e = $('#tqL'),
      o = $('#tqO');
    const f = () => {
      const l = litrosDoPainel(e.value);
      o.textContent = l == null ? '' : cabe(l) ? `${fx(l, 1)} litros` : 'Não cabe no tanque. Confira o número.';
      o.className = l == null || cabe(l) ? '' : 'av-t';
    };
    e.addEventListener('input', f);
    f();
  },
});
acao({
  salvaTanque() {
    const l = litrosDoPainel($('#tqL').value);
    if (!cabe(l)) {
      diz(
        l == null ? 'Escreva o número que apareceu.' : `O tanque tem ${fx(aj.tanque || 63)} litros. Confira o número.`,
      );
      $('#tqL').focus();
      return;
    }
    const era = bordo().resta;
    acertaTanque(l);
    volta();
    diz(
      `Tanque acertado em ${fx(l, 1)} litros.` +
        (era != null && Math.abs(era - l) >= 1 ? ` Pela conta do app eram ${fx(era, 1)}.` : ''),
      6000,
    );
  },
});
