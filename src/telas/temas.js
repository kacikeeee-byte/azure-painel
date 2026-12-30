/* Temas do painel. `luz` acende os segmentos, `ag` é o ponteiro. Os ilustrados têm imagens em skins/.
   `mini`: tem desenho para cada relógio pequeno. `solta`: figura em fundo preto, que pode aparecer fora do relógio. */
import { aj } from '../nucleo/armazem.js';
export const TEMAS = {
  azure: { n: 'Azure', luz: '#3D9BFF', ag: '#FF6A1A', nu: '#F2F5F7' },
  noturno: { n: 'E46 à noite', luz: '#FF7A1F', ag: '#FF4B1F', nu: '#FF9A45' },
  oni: { n: 'Samurai Oni', luz: '#FF2E3B', ag: '#FFD0D0', arte: 1, mini: 1, solta: 1 },
  koi: { n: 'Koi e onda', luz: '#FFC83D', ag: '#3DB6FF', arte: 1, mini: 1, solta: 1 },
  lobo: { n: 'Lobo', luz: '#7CC4FF', ag: '#E6F1FF', arte: 1, mini: 1, solta: 1 },
  sakura: { n: 'Sakura', luz: '#FF6FAE', ag: '#FFE1EE', arte: 1, mini: 1, solta: 1 },
  dragao: { n: 'Dragão', luz: '#FF5A1F', ag: '#FFCF5A', arte: 1 },
  caveira: { n: 'Caveira', luz: '#FF3B46', ag: '#FFFFFF', arte: 1 },
  raposa: { n: 'Raposa', luz: '#FF8A1F', ag: '#FFE3C2', arte: 1 },
  tigre: { n: 'Tigre', luz: '#FF9A2E', ag: '#FFFFFF', arte: 1 },
  gatinho: { n: 'Gatinho', luz: '#FF5FC8', ag: '#FFFFFF', arte: 1 },
  galaxia: { n: 'Galáxia', luz: '#A45CFF', ag: '#7DF9FF', arte: 1 },
  toquio: { n: 'Tóquio neon', luz: '#FF3DF0', ag: '#19E6FF', arte: 1 },
  under: { n: 'Underground', luz: '#3DFF7A', ag: '#D6FFE3', arte: 1 },
  nitro: { n: 'Nitro', luz: '#3E9BFF', ag: '#CFF3FF', arte: 1 },
  policia: { n: 'Perseguição', luz: '#FF3346', ag: '#5B97FF', arte: 1 },
};
export const CORES = [
  ['#3D9BFF', 'Azul'],
  ['#19D3E6', 'Ciano'],
  ['#3DDC84', 'Verde'],
  ['#FFD23F', 'Amarelo'],
  ['#FF8A1F', 'Laranja'],
  ['#FF3B46', 'Vermelho'],
  ['#FF5FC8', 'Rosa'],
  ['#A45CFF', 'Roxo'],
  ['#F2F5F7', 'Branco'],
];
const hsl = h => {
  const r = parseInt(h.slice(1, 3), 16) / 255,
    g = parseInt(h.slice(3, 5), 16) / 255,
    b = parseInt(h.slice(5, 7), 16) / 255,
    M = Math.max(r, g, b),
    m = Math.min(r, g, b),
    d = M - m;
  let H = 0;
  if (d) H = M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [H * 60, M ? d / M : 0];
};
/** Tema em uso, já com a cor e o ponteiro escolhidos. `filtro` recolore a ilustração. */
export function tema(id = aj.tema) {
  const b = TEMAS[id] || TEMAS.azure,
    k = TEMAS[id] ? id : 'azure',
    c = (aj.cor || {})[k],
    o = { id: k, ...b, nu: b.nu || '#F2F5F7', filtro: '' };
  if (c && c !== b.luz) {
    o.luz = c;
    if (b.arte) {
      const [h1, s1] = hsl(c);
      o.filtro = s1 < 0.12 ? 'grayscale(1)' : `hue-rotate(${Math.round(h1 - hsl(b.luz)[0])}deg)`;
    } else if (k === 'noturno') o.nu = c;
  }
  if (aj.agulha) o.ag = aj.agulha;
  return o;
}
const ORD = ['agua', 'bat', 'adm', 'carga', 'acel', 'avanco'];
export const imagem = (t, qual) => (t.arte ? `skins/${t.id}-${qual}.webp` : null);
/** Desenho próprio de cada relógio pequeno; tema sem esses desenhos usa o símbolo da leitura. */
export function imagemMini(t, lugar) {
  if (!t.mini) return null;
  const i = ORD.indexOf(lugar);
  return i < 0 ? null : `skins/${t.id}-m${i + 1}.webp`;
}
