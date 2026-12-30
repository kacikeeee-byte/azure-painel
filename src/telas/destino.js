/* Escolha do destino no mapa: busca, últimos lugares e o que falta da rota. */
import { $, esc, fx, dura } from '../nucleo/util.js';
import { ler, guardar } from '../nucleo/armazem.js';
import { nav, procura, traca, encerra } from '../carro/navega.js';
import { acao, botao, folha, fechaFolha, diz, lista, linha } from './ui.js';

let R = [];
const recentes = () => ler('destinos', []) || [];
const linhas = (L, de) =>
  lista(
    L.map((x, i) =>
      linha({
        t: esc(x.n),
        d: esc((x.e || '').split(',').slice(1, 4).join(',')),
        ac: 'vaiDestino',
        dado: de + i,
        segue: false,
        i: 'mapa',
      }),
    ),
  );
acao({
  mapaDestino() {
    const L = recentes();
    R = [];
    folha(
      nav.rota ? 'Rota' : 'Destino',
      `${nav.rota ? `<p><b>${esc(nav.destino.n)}</b><br>${fx(nav.dist / 1000, 1)} km, cerca de ${dura(nav.tempo)} sem trânsito.</p><div class="bts" style="margin:12px 0 20px">${botao('Encerrar rota', 'encerraRota')}</div>` : ''}<form id="dsF" class="busca"><input id="dsQ" type="search" enterkeyhint="search" placeholder="Rua, número e cidade" aria-label="Destino" autocomplete="off">${botao('Buscar', 'buscaDestino', { tipo: 'pri' })}</form><div id="dsR">${L.length ? `<h3 class="sub">Últimos</h3>${linhas(L, 'r')}` : ''}</div>`,
    );
    $('#dsF').onsubmit = e => {
      e.preventDefault();
      busca();
    };
  },
  buscaDestino: () => busca(),
  encerraRota() {
    encerra();
    fechaFolha();
    diz('Rota encerrada.');
  },
  async vaiDestino(e, d) {
    const x = (d[0] === 'r' ? recentes() : R)[+d.slice(1)];
    if (!x) return;
    diz('Traçando a rota.', 8000);
    const er = await traca(x);
    if (er) {
      diz(er, 5000);
      return;
    }
    guardar('destinos', [x, ...recentes().filter(y => y.e !== x.e)].slice(0, 8));
    fechaFolha();
    diz(`${fx(nav.dist / 1000, 1)} km, cerca de ${dura(nav.tempo)}.`);
  },
});
async function busca() {
  const q = $('#dsQ').value.trim(),
    r = $('#dsR');
  if (q.length < 3) {
    diz('Escreva o endereço.');
    return;
  }
  r.innerHTML = '<p>Buscando.</p>';
  try {
    R = await procura(q);
    if (!$('#dsR')) return;
    r.innerHTML = R.length ? linhas(R, 'n') : '<p>Nada encontrado. Tente com o nome da cidade.</p>';
  } catch (e) {
    r.innerHTML = '<p>Sem resposta da busca. Confira a internet.</p>';
  }
}
