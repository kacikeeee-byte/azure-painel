/* Aba Ajustes. */
import { $, fx, esc, milhar, quando, enviaArquivo, copiaTexto } from '../nucleo/util.js';
import { ouve } from '../nucleo/eventos.js';
import {
  aj,
  salvaAj,
  ler,
  guardar,
  PERFIL,
  EH_E46,
  DE_FABRICA,
  F30,
  MODELO,
  carros,
  trocaCarro,
  criaCarro,
  apagaCarro,
  backup,
  leBackup,
  restaura,
} from '../nucleo/armazem.js';
import { con, ligado, zeraPicos } from '../nucleo/estado.js';
import { CANAIS } from '../carro/canais.js';
import { textoRegistro, elmAtual, ligaDemo } from '../carro/conexao.js';
import { LINK_BLUEFY, EH_IOS, temBluetooth } from '../carro/vgate.js';
import { temCabo } from '../carro/ds2.js';
import { NOME_CAIXA, tabela, esqueceMarchas, refazMarchas, odometro, COMBUSTIVEL } from '../carro/motor.js';
import { fala, bip } from '../nucleo/voz.js';
import { tela, abre, ir } from './rotas.js';
import {
  acao,
  botao,
  linha,
  lista,
  secao,
  chave,
  opcoes,
  passo,
  campo,
  numero,
  diz,
  folha,
  fechaFolha,
  confirma,
  mudaAj,
} from './ui.js';
import { icone } from './icones.js';
import { TEMAS, CORES, FUNDOS, NOITE, tema, imagem, fundo } from './temas.js';
import { MODOS } from './painel/index.js';
import { itensCustom } from './painel/custom.js';
import { lista as opcoesCanal } from './detalhe.js';
import { procuraVersao, versaoPronta } from './atualiza.js';

const ESTADO = {
  off: 'desconectado',
  escolha: 'escolhendo',
  conectando: 'conectando',
  on: 'conectado',
  voltando: 'reconectando',
  semcarro: 'ignição desligada',
};
const est = () =>
  con.fonte === 'demo' && con.estado === 'on'
    ? 'demonstração'
    : con.fonte === 'replay'
      ? 'gravação'
      : ESTADO[con.estado];
tela('ajustes', {
  titulo: 'Ajustes',
  html: () =>
    lista([
      linha({ t: 'Conexão', v: `<span id="ajCon">${est()}</span>`, ir: 'ajustes/conexao' }),
      linha({ t: 'Modos do painel', v: (MODOS.find(m => m[0] === aj.modo) || MODOS[0])[1], ir: 'ajustes/modos' }),
      linha({ t: 'Aparência', v: TEMAS[tema().id].n, ir: 'ajustes/aparencia' }),
      linha({ t: 'Avisos, voz e troca de marcha', ir: 'ajustes/avisos' }),
      linha({ t: 'Carro e combustível', v: EH_E46 ? 'BMW E46' : F30 ? MODELO.motores[aj.motor].n.split(',')[0] : esc(PERFIL), ir: 'ajustes/carro' }),
      linha({ t: 'Dados e cópia de segurança', ir: 'ajustes/dados' }),
      EH_IOS ? linha({ t: 'Ícone na tela de início', ir: 'ajustes/icone' }) : '',
      linha({ t: 'Sobre', v: versaoPronta() ? 'atualização pronta' : __VERSAO__, ir: 'ajustes/sobre' }),
    ]),
  depois: () =>
    ouve('conexao', () => {
      const e = $('#ajCon');
      if (e) e.textContent = est();
    }),
});

/* ---------- conexão ---------- */
function blocoCon() {
  const on = con.estado !== 'off';
  return `${lista([linha({ t: est()[0].toUpperCase() + est().slice(1), d: on ? [con.nome && esc(con.nome), con.hz ? fx(con.hz, 1) + ' leituras por segundo' : '', con.volt ? fx(+con.volt, 1) + ' V' : '', elmAtual() && elmAtual().sup.size ? elmAtual().sup.size + ' itens informados pela central' : ''].filter(Boolean).join(', ') : aj.ultDev ? 'Último adaptador: ' + esc(aj.ultDev) : '', st: con.estado === 'on' ? 'ok' : on ? 'av' : '' })])}<div class="bts">${on ? botao('Desconectar', 'desliga') : temBluetooth() ? botao('Conectar ao Vgate', 'vaiConectar', { tipo: 'pri', i: 'bt' }) : ''}${!on && temCabo() ? botao('Cabo USB', 'vaiCabo', { i: 'cabo' }) : ''}</div>`;
}
tela('ajustes/conexao', {
  titulo: 'Conexão',
  html: () =>
    `<div id="cxB">${blocoCon()}</div>${secao('Vgate', lista([chave('autoCon', 'Conectar sozinho ao abrir', 'Só funciona em navegadores que lembram o aparelho. No Bluefy é preciso tocar.'), chave('rapida', 'Leitura rápida', 'Desligue se as leituras falharem ou o carro não responder')]))}${secao('Se der problema', lista([linha({ t: 'Copiar registro da conexão', d: 'Cole no chat para eu ver o que aconteceu', ac: 'copiaReg' }), linha({ t: 'Enviar registro como arquivo', ac: 'enviaReg' })]))}`,
  depois: () => {
    const f = () => {
      const e = $('#cxB');
      if (e) e.innerHTML = blocoCon();
    };
    const a = ouve('conexao', f);
    let n = 0;
    const b = ouve('segundo', () => {
      if (++n % 3 === 0 && ligado()) f();
    });
    return () => {
      a();
      b();
    };
  },
});
acao({
  async enviaReg() {
    await enviaArquivo('azure-registro.txt', textoRegistro(), 'text/plain', 'Registro da conexão');
  },
});

/* ---------- aparência ---------- */
const mini = (id, t) => {
  if (t.arte) return `<span style="--c:${t.luz};background-image:url(${imagem({ id, arte: 1 }, 'r')})"></span>`;
  const G = Math.PI / 180,
    p = (a, r) => `${(50 + r * Math.cos(a * G)).toFixed(1)} ${(50 + r * Math.sin(a * G)).toFixed(1)}`;
  let s = '';
  for (let i = 0; i < 18; i++) {
    const a = 135 + i * 15 + 2,
      b = a + 11;
    s += `<path d="M${p(a, 40)}A40 40 0 0 1 ${p(b, 40)}" stroke="${i < 11 ? t.luz : i > 15 ? '#7A2A26' : '#2A2F36'}"/>`;
  }
  return `<span style="--c:#2A2F36"><svg viewBox="0 0 100 100" fill="none" stroke-width="9">${s}<path d="M50 50L${p(296, 30)}" stroke="${t.ag}" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="50" r="6" fill="#2F363E"/></svg></span>`;
};
const cores = (at, ac, nada) =>
  `<div class="cores" role="radiogroup">${nada ? `<button class="pad" role="radio" aria-checked="${!at}" data-ac="${ac}" data-d="">${nada}</button>` : ''}${CORES.map(([c, n]) => `<button role="radio" aria-checked="${(at || '').toLowerCase() === c.toLowerCase()}" aria-label="${n}" style="--c:${c}" data-ac="${ac}" data-d="${c}"></button>`).join('')}<label title="Outra cor"><input type="color" value="${at || '#3D9BFF'}" data-cor="${ac}" aria-label="Outra cor"></label></div>`;
/* o que forma um painel salvo */
const PECAS = [
  'modo',
  'digital',
  'tema',
  'cor',
  'agulha',
  'fundo',
  'heroi',
  'troca',
  'blocos',
  'foco',
  'custom',
  'nightCor',
];
const nomeModo = k => (MODOS.find(m => m[0] === k) || MODOS[0])[1];
const paineis = () =>
  secao(
    'Seus painéis',
    (aj.paineis.length
      ? lista(
          aj.paineis.map(
            (x, i) =>
              `<div class="ln"><button class="pn" data-ac="usaPainel" data-d="${i}"><b>${esc(x.n)}</b><small>${nomeModo(x.v.modo)}${TEMAS[x.v.tema] ? ', ' + TEMAS[x.v.tema].n : ''}</small></button><button class="ib" data-ac="tiraPainel" data-d="${i}" aria-label="Apagar ${esc(x.n)}">${icone('fecha')}</button></div>`,
          ),
        )
      : '') + `<div class="bts">${botao('Salvar o painel atual', 'salvaPainel', { i: 'mais' })}</div>`,
    aj.paineis.length ? '' : 'Guarda modo, tema, acabamento, cores e leituras com um nome, para trocar com um toque.',
  );
/* amostra de um fundo: a mesma imagem do relógio */
const amostra = id => {
  const f = fundo(tema(), id);
  if (!f) return '<span style="--c:#2A2F36;background:radial-gradient(circle at 50% 38%,#20252b,#050607 75%)"></span>';
  const u = `url(skins/fundo-${f.id}.webp)`;
  return `<span style="--c:#59626B;${f.id === 'fume' ? `background:linear-gradient(#000a,#000a),${tema().luz}` : `background:${u} center/100%`}"></span>`;
};
tela('ajustes/aparencia', {
  titulo: 'Aparência',
  html: () => {
    const t = tema(),
      cheio = t.arte && !t.solta;
    return `${aj.paineis.length ? paineis() : ''}${secao(
      'Tema',
      `<div class="gal" role="radiogroup">${Object.entries(TEMAS)
        .map(
          ([id, x]) =>
            `<button role="radio" aria-checked="${id === t.id}" data-ac="escolheTema" data-d="${id}">${mini(id, id === t.id ? { ...x, luz: t.luz, ag: t.ag } : x)}${x.n}</button>`,
        )
        .join('')}</div>`,
    )}
      ${secao(
        'Acabamento dos relógios',
        cheio
          ? '<p class="ds">O desenho deste tema ocupa o relógio inteiro, então ele não usa acabamento.</p>'
          : `<div class="gal" role="radiogroup"><button role="radio" aria-checked="${aj.fundo === 'tema'}" data-ac="escolheFundo" data-d="tema">${amostra('tema')}Do tema</button>${Object.entries(
              FUNDOS,
            )
              .map(
                ([id, x]) =>
                  `<button role="radio" aria-checked="${id === aj.fundo}" data-ac="escolheFundo" data-d="${id}">${amostra(id)}${x.n}</button>`,
              )
              .join('')}</div>`,
      )}
      ${secao('Cor do tema', cores((aj.cor || {})[t.id], 'corTema', 'Original'))}${secao('Cor do ponteiro', cores(aj.agulha, 'corAgulha', 'Do tema'))}${aj.paineis.length ? '' : paineis()}
      ${secao(
        'Tela',
        opcoes('claro', [
          ['auto', 'Como o celular'],
          ['escuro', 'Escura'],
          ['claro', 'Clara'],
        ]) +
          lista([
            chave(
              'economia',
              'Poupar bateria e calor',
              'Ponteiros a 30 quadros por segundo e sem sombras. O app já faz isso sozinho quando o celular não dá conta.',
            ),
          ]),
        'Com acabamento escuro ou desenho, o painel fica sempre escuro.',
      )}
      ${secao(
        'Escurecer a tela à noite',
        opcoes('noite', [
          ['auto', 'Das 19h às 6h'],
          ['sempre', 'Sempre'],
          ['nunca', 'Nunca'],
        ]),
      )}`;
  },
  depois: t => {
    t.addEventListener('change', e => {
      const s = e.target;
      if (s.dataset.cor === 'corTema') corTema(s.value);
      if (s.dataset.cor === 'corAgulha') mudaAj('agulha', s.value);
      if (s.dataset.cor) refazT();
    });
  },
});
acao({
  salvaPainel() {
    folha(
      'Salvar o painel atual',
      `${campo('pnN', 'Nome', { v: TEMAS[tema().id].n, max: 24 })}<div class="bts">${botao('Salvar', 'gravaPainel', { tipo: 'pri' })}</div>`,
    );
  },
  gravaPainel() {
    const n = $('#pnN').value.trim();
    if (!n) {
      diz('Escreva um nome.');
      return;
    }
    const v = JSON.parse(JSON.stringify(Object.fromEntries(PECAS.map(k => [k, aj[k]]))));
    aj.paineis = [{ n, v }, ...aj.paineis.filter(x => x.n !== n)].slice(0, 12);
    salvaAj();
    fechaFolha();
    refazT();
    diz('Painel salvo.');
  },
  usaPainel(e, i) {
    const x = aj.paineis[+i];
    if (!x) return;
    for (const k of PECAS) if (x.v[k] !== undefined) aj[k] = JSON.parse(JSON.stringify(x.v[k]));
    mudaAj('tema', aj.tema);
    refazT();
    diz(`Painel ${x.n} em uso.`);
  },
  async tiraPainel(e, i) {
    if (await confirma('Apagar este painel?', 'O painel em uso não muda.', 'Apagar')) {
      aj.paineis.splice(+i, 1);
      salvaAj();
      refazT();
    }
  },
});
const refazT = () => {
  const p = $('.pagina'),
    y = p.scrollTop;
  abre();
  $('.pagina').scrollTop = y;
};
const corTema = c => {
  aj.cor = { ...aj.cor };
  if (c) aj.cor[tema().id] = c;
  else delete aj.cor[tema().id];
  mudaAj('cor', aj.cor);
};
acao({
  escolheFundo(e, id) {
    mudaAj('fundo', id);
    refazT();
  },
  escolheTema(e, id) {
    mudaAj('tema', id);
    refazT();
  },
  corTema(e, c) {
    corTema(c);
    refazT();
  },
  corAgulha(e, c) {
    mudaAj('agulha', c || null);
    refazT();
  },
});
/* ---------- modos ---------- */
tela('ajustes/modos', {
  titulo: 'Modos do painel',
  html: () => {
    const f = aj.foco;
    return `<p class="ds">Toque num modo para usar. No painel, a faixa de baixo troca de modo, e deslizar a tela também. Os modos mudam só o que aparece: nenhum mexe no carro.</p>${lista(
      MODOS.map(([k, n, d]) =>
        linha({ t: n, d, v: k === aj.modo ? 'em uso' : '', st: k === aj.modo ? 'ok' : '', ac: 'usaModo', dado: k }),
      ),
    )}
      ${secao(
        'Digital',
        opcoes('digital', [
          ['arcos', 'Arcos'],
          ['laminas', 'Lâminas'],
          ['blocos', 'Blocos'],
        ]) +
          lista([
            linha({ t: 'Leituras dos blocos', v: aj.blocos.length + ' na tela', ir: 'ajustes/blocos' }),
            chave(
              'refs',
              'Marcar o que sai do normal',
              'O bloco fica âmbar quando a leitura sai da faixa normal do motor',
            ),
          ]),
        'Arcos e Lâminas foram feitos para o celular deitado.',
      )}
      ${secao(
        'Night',
        opcoes('nightCor', [...Object.entries(NOITE).map(([k, c]) => [k, c.n]), ['tema', 'Do tema']]) +
          lista([
            chave(
              'nightSozinho',
              'Entrar sozinho à noite',
              'Das 19h às 6h. Escolher outro modo dispensa até o dia seguinte.',
            ),
          ]),
        'Cada relógio volta sozinho quando algo sai do normal, e um toque na tela mostra tudo.',
      )}
      ${secao('Focus e HUD', ['a', 'b', 'c'].map((q, i) => `<label class="cp"><span>${['Principal', 'Segunda', 'Terceira'][i]}</span><select data-foco="${q}"><option value="g"${f[q] === 'g' ? ' selected' : ''}>Marcha</option>${opcoesCanal(f[q], Object.keys(CANAIS))}</select></label>`).join(''), 'No HUD, deite o celular no painel do carro à noite: os números aparecem refletidos no vidro.')}
      ${secao('Custom', lista([linha({ t: 'Montar o painel', v: itensCustom().length + ' peças', ir: 'ajustes/custom' })]))}`;
  },
  depois: t => {
    t.addEventListener('change', e => {
      const s = e.target;
      if (s.dataset.foco) mudaAj('foco', { ...aj.foco, [s.dataset.foco]: s.value });
    });
  },
});
acao({
  usaModo(e, k) {
    mudaAj('modo', k);
    ir('painel');
  },
});
tela('ajustes/blocos', {
  titulo: 'Leituras do digital',
  html: () =>
    `<p class="ds">Aparecem nesta ordem. Em pé cabem até 12; deitado, até 9.</p>${lista(
      aj.blocos.map(
        (k, i) =>
          `<div class="ln"><span class="lt"><select data-bl="${i}" aria-label="Leitura ${i + 1}">${opcoesCanal(
            k,
            Object.keys(CANAIS).filter(x => x !== 'r' && x !== 'v'),
          )}</select></span><button class="ib" data-ac="sobeBl" data-d="${i}" aria-label="Mover para cima"${i ? '' : ' disabled'}>${icone('seta')}</button><button class="ib" data-ac="tiraBl" data-d="${i}" aria-label="Tirar">${icone('fecha')}</button></div>`,
      ),
    )}<div class="bts">${botao('Adicionar leitura', 'maisBl', { i: 'mais', off: aj.blocos.length >= 16 })}</div>`,
  depois: t => {
    t.addEventListener('change', e => {
      const i = e.target.dataset.bl;
      if (i != null) {
        const b = [...aj.blocos];
        b[+i] = e.target.value;
        mudaAj('blocos', b);
      }
    });
  },
});
const blocos = b => {
  mudaAj('blocos', b);
  refazT();
};
acao({
  sobeBl(e, i) {
    const b = [...aj.blocos];
    i = +i;
    [b[i - 1], b[i]] = [b[i], b[i - 1]];
    blocos(b);
  },
  tiraBl(e, i) {
    blocos(aj.blocos.filter((x, j) => j !== +i));
  },
  maisBl() {
    const l = Object.keys(CANAIS).find(k => !['r', 'v'].includes(k) && !aj.blocos.includes(k));
    blocos([...aj.blocos, l || 'agua']);
  },
});

/* ---------- avisos ---------- */
const MODO = [
  ['fixo', 'Fixa'],
  ['eco', 'Economia'],
  ['pot', 'Potência'],
  ['auto', 'Pelo pedal'],
];
const MODO_D = {
  fixo: 'Acende sempre na mesma rotação.',
  eco: 'Acende cedo, entre 2.200 e 3.600 rpm, conforme o pedal.',
  pot: 'Acende onde a próxima marcha passa a empurrar mais.',
  auto: 'Pé leve usa Economia; pé fundo usa Potência.',
};
tela('ajustes/avisos', {
  titulo: 'Avisos',
  html: () => `${lista([chave('voz', 'Voz', 'Fala os avisos e guia os testes'), chave('sons', 'Bipes', 'Na troca de marcha e nos avisos'), chave('avCod', 'Código de falha novo', 'Pergunta à central a cada minuto e avisa'), chave('viaLim', 'Limite da via e radares', 'Pelo mapa aberto do OpenStreetMap, com a página Mapa aberta ou rota ativa. Nem toda rua tem a informação.')])}<div class="bts">${botao('Testar som', 'testaSom', { tipo: 'txt' })}</div>
    ${secao('Luz de troca de marcha', `${opcoes('trocaModo', MODO)}<p class="ds" id="mdD">${MODO_D[aj.trocaModo]}</p>${lista([passo('giro', 'Rotação da luz', { min: 2000, max: 6500, de: 100, u: 'rpm', dica: 'Com o motor frio ela acende antes, para proteger' })])}`)}
    ${secao('Limites', lista([passo('agua', 'Água quente', { min: 95, max: 125, de: 1, u: '°C' }), passo('bat', 'Bateria baixa com motor ligado', { min: F30 ? 11.8 : 12, max: 13.6, de: 0.1, u: 'V', d: 1 })]), 'Mistura, alternador, termostato, óleo e marcha lenta são vigiados sozinhos, com os limites do motor.')}
    ${secao('Seus avisos', `${aj.avisos.length ? lista(aj.avisos.map((a, i) => linha({ t: `${CANAIS[a.k] ? CANAIS[a.k].n : a.k} ${a.op === '>' ? 'acima de' : 'abaixo de'} ${fx(a.lim, CANAIS[a.k] ? CANAIS[a.k].d : 0)} ${CANAIS[a.k] ? CANAIS[a.k].u : ''}`, d: `Por ${a.s} ${a.s > 1 ? 'segundos' : 'segundo'}`, ac: 'tiraAviso', dado: String(i) }))) : '<p class="ds">Nenhum ainda.</p>'}<div class="bts">${botao('Novo aviso', 'novoAviso', { i: 'mais' })}</div>`)}`,
  depois: () =>
    ouve('ajustes', k => {
      if (k === 'trocaModo') $('#mdD').textContent = MODO_D[aj.trocaModo];
    }),
});
acao({
  testaSom() {
    bip(880, 0.2, 0.3);
    fala('Som funcionando', true);
  },
  async tiraAviso(e, i) {
    if (await confirma('Apagar este aviso?', 'Ele deixa de tocar.', 'Apagar')) {
      aj.avisos.splice(+i, 1);
      salvaAj();
      abre();
    }
  },
  novoAviso() {
    folha(
      'Novo aviso',
      `<label class="cp"><span>Leitura</span><select id="avK">${opcoesCanal('oleo', Object.keys(CANAIS))}</select></label><label class="cp"><span>Quando ficar</span><select id="avO"><option value=">">acima de</option><option value="<">abaixo de</option></select></label><div class="dois">${campo('avL', 'Valor', { tipo: 'num' })}${campo('avS', 'Por quantos segundos', { tipo: 'num', v: 3 })}</div><div class="bts">${botao('Salvar', 'salvaAviso', { tipo: 'pri' })}</div>`,
    );
  },
  salvaAviso() {
    const l = numero('avL'),
      s = numero('avS');
    if (l == null) {
      diz('Escreva o valor.');
      return;
    }
    aj.avisos.push({ k: $('#avK').value, op: $('#avO').value, lim: l, s: Math.max(1, Math.round(s || 1)) });
    salvaAj();
    fechaFolha();
    abre();
    diz('Aviso criado.');
  },
});

/* ---------- carro ---------- */
const ORIGEM = {
  demo: 'Câmbio da demonstração.',
  manual: 'Relações acertadas por você.',
  aprendida: 'Descoberto rodando com você',
  catalogo: 'Pelas medidas de fábrica. Fica mais preciso rodando.',
  nada: 'Ainda aprendendo. Rode alguns minutos em velocidade constante em marchas diferentes.',
};
tela('ajustes/carro', {
  titulo: 'Carro e combustível',
  html: () => {
    const T = tabela(),
      L = carros();
    return `${lista([linha({ t: 'Hodômetro', v: odometro() == null ? 'informar' : milhar(odometro()) + ' km', ac: 'mudaOdo' })])}
      ${secao(
        F30 ? 'O que você põe no tanque' : 'Gasolina que você usa',
        opcoes(
          'comb',
          Object.entries(COMBUSTIVEL).map(([k, c]) => [k, c.n]),
        ),
        F30
          ? 'Só vale se a central não informar os litros nem o etanol: nesse caso o app usa os números dela. A gasolina comum tem 32% de etanol; confira no manual ou na tampa do tanque se o seu carro é flex.'
          : 'O etanol muda a conta do consumo. A comum tem 32% desde agosto de 2026; a premium, 25%.',
      )}
      ${secao('Medidas', lista([passo('tanque', 'Tanque', { min: 20, max: 120, u: 'litros' }), passo('massa', 'Peso com motorista', { min: 800, max: 2600, de: 10, u: 'kg', dica: 'Usado no dinamômetro' })]))}
      ${
        F30
          ? secao(
              'Motor',
              opcoes(
                'motor',
                Object.entries(MODELO.motores).map(([k, m]) => [k, m.n]),
              ),
              'Muda o ponto da luz de troca. Se o carro tem remap, faça o dinamômetro: a luz passa a usar a curva dele.',
            )
          : ''
      }
      ${
        DE_FABRICA
          ? secao(
              'Câmbio',
              `<label class="cp"><span>Tipo</span><select id="cbT">${Object.entries(NOME_CAIXA)
                .map(([k, n]) => `<option value="${k}"${aj.cambio === k ? ' selected' : ''}>${n}</option>`)
                .join('')}</select></label>`,
            )
          : secao('Câmbio', '')
      }<p class="ds">${ORIGEM[T.origem]}${T.origem === 'aprendida' ? (T.caixa ? `: ${NOME_CAIXA[T.caixa].toLowerCase()}, ${T.vistas} marchas vistas.` : '.') : ''}</p>${T.t.length ? lista(T.t.map((k, i) => (k ? linha({ t: `${i + 1}ª marcha`, v: fx(k, 1) + ' km/h por mil rpm' }) : ''))) : ''}<div class="bts">${T.origem === 'aprendida' ? botao('Aprender de novo', 'esqueceMarchas', { tipo: 'txt' }) : ''}</div>
      ${F30 ? '' : secao('Carros', `${lista(L.map(n => linha({ t: esc(n === 'BMW E46' ? 'BMW E46 323i' : n), st: n === PERFIL ? 'ok' : '', v: n === PERFIL ? 'em uso' : '', ac: 'verCarro', dado: n })))}<div class="bts">${botao('Adicionar carro', 'novoCarro', { i: 'mais' })}</div>`, 'Cada carro guarda viagens, testes e ajustes separados.')}`;
  },
  depois: () => {
    const s = $('#cbT');
    if (s)
      s.onchange = () => {
        mudaAj('cambio', s.value);
        refazMarchas();
        abre();
      };
  },
});
acao({
  esqueceMarchas() {
    esqueceMarchas();
    abre();
    diz('Marchas esquecidas.');
  },
  novoCarro() {
    folha(
      'Adicionar carro',
      `${campo('caN', 'Nome', { dica: 'Prisma 1.4', max: 30 })}<div class="bts">${botao('Adicionar', 'criaCarro', { tipo: 'pri' })}</div>`,
    );
  },
  criaCarro() {
    const n = $('#caN').value.trim();
    if (!n) {
      diz('Escreva o nome do carro.');
      return;
    }
    if (!criaCarro(n)) {
      diz('Já existe um carro com esse nome.');
      return;
    }
    trocaCarro(n);
  },
  verCarro(e, n) {
    if (n === PERFIL) return;
    folha(
      esc(n),
      `<div class="bts" style="margin-top:0">${botao('Usar este carro', 'usaCarro', { tipo: 'pri', dado: n })}${n === 'BMW E46' ? '' : botao('Apagar', 'apagaCarro', { tipo: 'txt', dado: n })}</div>`,
    );
  },
  usaCarro(e, n) {
    trocaCarro(n);
  },
  async apagaCarro(e, n) {
    if (
      await confirma(
        'Apagar este carro?',
        'Viagens, testes e ajustes dele serão apagados. Não dá para desfazer.',
        'Apagar',
      )
    ) {
      apagaCarro(n);
      abre();
      diz('Carro apagado.');
    }
  },
});

/* ---------- dados ---------- */
let lido = null;
tela('ajustes/dados', {
  titulo: 'Dados',
  html: () =>
    `<p class="ds">Tudo fica só neste aparelho. Se o navegador for apagado, os dados vão junto: guarde uma cópia de vez em quando. As gravações não entram na cópia; envie cada uma em planilha.</p><div class="bts" style="margin-top:0">${botao('Salvar cópia', 'fazBackup', { tipo: 'pri', i: 'envia' })}${botao('Restaurar cópia', 'abreBackup')}</div><input type="file" id="bkA" accept=".json,application/json,text/plain" hidden>${ler('ultBackup') ? `<p class="ds" style="margin-top:14px">Última cópia: ${quando(ler('ultBackup'))}.</p>` : ''}${secao('', lista([linha({ t: 'Colar uma cópia', d: 'Quando o arquivo não abre no celular', ac: 'colaBackup' }), linha({ t: 'Exportar viagens em planilha', ac: 'csvViagens' }), linha({ t: 'Zerar menor e maior das leituras', ac: 'zeraPicosAj' })]))}`,
  depois: () => {
    const i = $('#bkA');
    i.onchange = async () => {
      const f = i.files[0];
      if (f) confereBackup(await f.text());
      i.value = '';
    };
  },
});
async function confereBackup(txt) {
  lido = leBackup(txt);
  if (!lido) {
    diz(`Isto não é uma cópia do ${MODELO.nome}.`, 5000);
    return;
  }
  const n = Object.keys(lido.dados).length;
  if (
    await confirma(
      'Restaurar esta cópia?',
      `Feita ${quando(lido.d)}, com ${n} itens. Ela substitui o que está neste aparelho.`,
      'Restaurar',
    )
  ) {
    const ok = restaura(lido);
    diz(ok ? 'Cópia restaurada.' : 'Faltou espaço para parte dos dados.');
    setTimeout(() => location.reload(), 900);
  }
}
acao({
  async fazBackup() {
    const r = await enviaArquivo(
      `${F30 ? 'azure-f30' : 'azure'}-copia-${new Date().toISOString().slice(0, 10)}.json`,
      backup(),
      'application/json',
      'Cópia do Azure',
    );
    if (r !== 'cancelado') {
      guardar('ultBackup', Date.now());
      abre();
    }
  },
  abreBackup() {
    $('#bkA').click();
  },
  colaBackup() {
    folha(
      'Colar uma cópia',
      `<label class="cp"><span>Conteúdo do arquivo</span><textarea id="bkT" rows="6"></textarea></label><div class="bts">${botao('Continuar', 'leColado', { tipo: 'pri' })}</div>`,
    );
  },
  leColado() {
    const t = $('#bkT').value;
    fechaFolha();
    confereBackup(t);
  },
  zeraPicosAj() {
    zeraPicos();
    diz('Zerado.');
  },
});

/* ---------- ícone no iPhone ---------- */
tela('ajustes/icone', {
  titulo: 'Ícone na tela de início',
  html: () =>
    `<p class="ds">O iPhone não deixa um site do Bluefy virar aplicativo, mas um atalho abre o painel com um toque e com ícone próprio.</p><img src="icone-512.png" alt="Ícone do Azure" class="icn"><ol class="pts"><li>Segure o ícone acima e salve em Fotos.</li><li>Copie o link com o botão abaixo.</li><li>No app Atalhos, crie um atalho com a ação <b>Abrir URLs</b> e cole o link.</li><li>Toque no nome do atalho, depois em <b>Adicionar à Tela de Início</b>, e troque o ícone pela foto salva.</li></ol><div class="bts">${botao('Copiar link', 'copiaLinkB', { tipo: 'pri' })}</div>`,
});
acao({
  async copiaLinkB() {
    diz((await copiaTexto(LINK_BLUEFY())) ? 'Link copiado.' : 'Não consegui copiar.');
  },
});

/* ---------- sobre ---------- */
tela('ajustes/sobre', {
  titulo: 'Sobre',
  html: () =>
    `<div class="heroi"><h2>${MODELO.nome} ${__VERSAO__}</h2><p>Painel e diagnóstico para a ${F30 ? MODELO.resumo : 'BMW E46 323i com central MS42'}.${F30 ? ' Só leitura: nada é gravado no carro, a não ser apagar códigos quando você pede.' : ''} Montagem ${__MONTAGEM__}.</p></div><div class="bts">${versaoPronta() ? botao('Atualizar agora', 'atualiza', { tipo: 'pri' }) : botao('Procurar atualização', 'procura')}</div>${secao('', lista([F30 ? '' : `<a class="ln" href="classico/"><span class="lt"><b>Abrir a versão anterior</b><small>A de 29/12, com os mesmos dados. Para voltar, use o botão de voltar do navegador.</small></span>${icone('segue', 'sg')}</a>`, linha({ t: 'Ver a demonstração', d: 'Carro simulado, para conhecer as telas', ac: 'vaiDemo' })]))}${secao('Créditos', '<p class="ds">Letra B612, da Airbus, licença OFL. Mapas e ruas © colaboradores do OpenStreetMap; rotas pelo OSRM, buscas pelo Nominatim e limites pela Overpass API.</p>')}<p class="ds">As leituras ajudam a entender o carro, mas não substituem o scanner da oficina. Use o celular no suporte e olhe a rua.</p>`,
});
acao({
  async procura(e) {
    e.disabled = true;
    const r = await procuraVersao();
    e.disabled = false;
    if (r === 'pronta') abre();
    else diz(r === 'igual' ? 'Você já está na versão mais nova.' : 'Não consegui verificar. Confira a internet.');
  },
  vaiDemo() {
    location.hash = '#/painel';
    ligaDemo();
  },
});
