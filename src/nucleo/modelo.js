/* O carro para o qual este aplicativo foi montado. O mesmo código gera dois: o Azure (BMW E46) e o Azure F30.
   Aqui ficam só dados de fábrica e limites, com a origem de cada um. Quem escolhe é o monta.mjs. */
export const F30 = typeof __CARRO__ !== 'undefined' && __CARRO__ === 'f30';

/* Manual de treinamento da BMW, motor N20 (ST1111, 2010): a central segura a água em 109 °C na economia, 106 no normal,
   95 com carga alta e 80 no máximo desempenho. Protege o motor a partir de 117 °C de água e 143 °C de óleo; corta a
   potência a partir de 122 e 151. Rotação de corte: 7.000 (manual do N26, irmão do N20). */
const DA_F30 = {
  nome: 'Azure F30',
  padrao: 'BMW F30',
  titulo: 'BMW F30 2.0 turbo',
  resumo: 'BMW F30 com motor N20 2.0 turbo',
  tag: 'bmw-f30',
  pre: 'azf30_',
  banco: 'azure-f30',
  cilindrada: 0.001997,
  tetoPot: 320,
  tetoMaf: 250,
  /* a potência cai depois de 6.500; o corte é em 7.000 */
  vermelho: 6500,
  /* 8HP45: relações da ficha da BMW; 1000 rpm em 1:1 com diferencial 3,154 e pneu 225/50 R17 dão uns 38 km/h */
  caixas: { autoZF8: [4.714, 3.143, 2.106, 1.667, 1.285, 1.0, 0.839, 0.667] },
  nomes: { autoZF8: 'Automático de 8 (ZF 8HP45)', auto: 'Descobrir sozinho' },
  base: 38,
  escala: [35, 41],
  /* a central mantém o alternador fraco ou forte de propósito, para poupar gasolina: de 12,2 a 15,5 V é normal */
  tensao: { lo: 12.2, hi: 15.6, alta: 15.9, texto: '12,2 a 15,5 V' },
  oleo: { av: 135, al: 143, volta: 130 },
  agua: { sobe: 112, andando: 113, oscila: 26 },
  /* o Start/Stop desliga o motor no semáforo: isso não é fim de viagem */
  parado: 180,
  motores: {
    '320i': { n: '320i, 184 cv', nm: 270, ate: 4500, cv: 184, fim: 6250 },
    '328i': { n: '328i, 245 cv', nm: 350, ate: 4800, cv: 245, fim: 6500 },
  },
  manut: [
    ['Óleo e filtro de óleo', 10000, 12, 1],
    ['Ruído da corrente de comando', 10000, 12],
    ['Filtro de ar', 30000],
    ['Filtro de cabine', 15000, 12],
    ['Velas de ignição', 40000],
    ['Fluido de freio', 40000, 24],
    ['Fluido de arrefecimento', 60000, 48],
    ['Óleo do câmbio automático', 80000],
    ['Óleo do diferencial', 80000],
    ['Bomba d’água elétrica e termostato', 100000],
    ['Mangueiras do turbo e do intercooler', 60000],
  ],
  ajustes: {
    modo: 'sport',
    blocos: ['turbo', 'oleo', 'agua', 'adm', 'bat', 'pot', 'maf', 'acel', 'avanco', 'med', 'stft1', 'ltft1'],
    agua: 117,
    bat: 12.2,
    giro: 6200,
    cambio: 'autoZF8',
    marchas: Array(8).fill(null),
    tanque: 60,
    massa: 1500,
    motor: '320i',
  },
};
const DA_E46 = {
  nome: 'Azure',
  padrao: 'BMW E46',
  titulo: 'BMW E46 323i',
  tag: 'bmw-e46',
  pre: 'azp_',
  banco: 'azure',
  cilindrada: 0.002494,
  tetoPot: 220,
  tetoMaf: 200,
  vermelho: 6500,
  tensao: { lo: 13, hi: 15.2, alta: 15.2, texto: '13,5 a 14,7 V' },
  oleo: { av: 125, al: 135, volta: 120 },
  agua: { sobe: 98, andando: 100, oscila: 9 },
  parado: 8,
  ajustes: {},
};
export const MODELO = F30 ? DA_F30 : DA_E46;
