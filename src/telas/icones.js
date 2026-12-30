/* Ícones de traço, grade de 24, todos com a mesma espessura. */
const P = {
  painel: '<path d="M4.2 17.5a9 9 0 1 1 15.6 0"/><path d="M12 14l4-5"/><circle cx="12" cy="14" r="1.4"/>',
  carro:
    '<path d="M4 16.5v-3.2l1.8-4.6A2 2 0 0 1 7.7 7.4h8.6a2 2 0 0 1 1.9 1.3l1.8 4.6v3.2"/><path d="M3.5 13.3h17"/><path d="M5 16.5v2M19 16.5v2M4 16.5h16"/>',
  diagnostico: '<path d="M3 12.5h4l2.2-6.5 4.2 12 2.3-5.5H21"/>',
  desempenho: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.2M9.5 3h5M18.2 6.8l1.4 1.4"/>',
  ajustes:
    '<path d="M4 7.5h9M18.5 7.5H20M4 16.5h1.5M11 16.5h9"/><circle cx="15.8" cy="7.5" r="2.4"/><circle cx="8.2" cy="16.5" r="2.4"/>',
  giro: '<path d="M4.2 17.5a9 9 0 1 1 15.6 0"/><path d="M12 14l4-5"/>',
  velocimetro: '<path d="M4.2 17.5a9 9 0 1 1 15.6 0"/><path d="M12 14L8 9"/>',
  termometro:
    '<path d="M10 13.2V5a2 2 0 0 1 4 0v8.2a4 4 0 1 1-4 0z"/><path d="M12 9.5v7"/><path d="M17.5 6h2.5M17.5 9.5h2.5"/>',
  bateria:
    '<rect x="3" y="7.5" width="18" height="11.5" rx="1.6"/><path d="M6.8 7.5V5M17.2 7.5V5M6 13.2h3.6M14.4 13.2H18M16.2 11.4v3.6"/>',
  ar: '<path d="M3 9h10.5a2.6 2.6 0 1 0-2.5-3.4M3 13h14.8a2.7 2.7 0 1 1-2.6 3.6M3 17h7"/>',
  carga: '<path d="M6.5 3.5h11V11h-11zM6.5 6.300h11M12 11v3.800"/><circle cx="12" cy="17.600" r="2.800"/>',
  pedal:
    '<g transform="rotate(-16 12 11)"><rect x="7.800" y="3" width="8.400" height="13.500" rx="2.200"/><path d="M10.200 6.600h3.600M10.200 9.700h3.600M10.200 12.800h3.600"/></g><path d="M4.500 20.500h15"/>',
  faisca: '<path d="M13 2.8L5.5 13.4h5.2L9.6 21.2 18 10.2h-5.6z"/>',
  bomba:
    '<path d="M5 20.5V5.3a1.8 1.8 0 0 1 1.8-1.8h5.4A1.8 1.8 0 0 1 14 5.3v15.2M3.5 20.5h12M7.5 9.5h4M14 12.5h1.8a1.5 1.5 0 0 1 1.5 1.5v2.7a1.6 1.6 0 0 0 3.2 0V9.2l-3-3"/>',
  mistura:
    '<path d="M8.5 4.5s4 4.3 4 7.2a4 4 0 1 1-8 0c0-2.900 4-7.200 4-7.200z"/><path d="M16.5 11.500s3 3.200 3 5.400a3 3 0 1 1-6 0"/>',
  bico: '<path d="M9 3h6v5l-1.500 2v5h-3v-5L9 8z"/><path d="M12 17.500v1M9.500 18.500l-1 2M14.500 18.500l1 2"/>',
  oleo: '<path d="M3 11.500l3.500-2 1.500 1h6l5.500-2.800-4.200 8.300H6.500z"/><path d="M10 10.500V8M8.300 8h3.400M20.500 13.500s1.300 1.500 1.300 2.500a1.300 1.300 0 0 1-2.600 0c0-1 1.300-2.500 1.300-2.500z"/>',
  motor:
    '<path d="M4 10v6M4 13h2.500M6.500 9.500H9L10.500 7.500h5V9.500h2l1.500 2H21v5h-2l-1.500 2H10L8 16.500H6.500zM11 7.500V5M9.500 5h5"/>',
  chave:
    '<path d="M14.800 6.200a4.300 4.300 0 0 0-5.700 5.300L3.500 17.100 6.900 20.500l5.600-5.600a4.300 4.300 0 0 0 5.300-5.700l-2.600 2.600-2.400-.600-.600-2.400z"/>',
  mapa: '<path d="M9 4.500L3.500 6.500v13L9 17.500l6 2 5.500-2v-13L15 6.500z"/><path d="M9 4.500v13M15 6.500v13"/>',
  lua: '<path d="M19.800 14.200A8.300 8.300 0 0 1 9.800 4.200a8.300 8.300 0 1 0 10 10z"/>',
  gravar: '<circle cx="12" cy="12" r="5.500" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="9"/>',
  parar:
    '<rect x="7.500" y="7.500" width="9" height="9" rx="1.200" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="9"/>',
  volta: '<path d="M14.500 5l-7 7 7 7"/>',
  segue: '<path d="M9.500 5.500l6.500 6.500-6.500 6.500"/>',
  fecha: '<path d="M6 6l12 12M18 6L6 18"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  certo: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  alerta: '<path d="M12 4L2.800 20h18.400z"/><path d="M12 10v4.500M12 17.300v.200"/>',
  bt: '<path d="M7 7.500l10 9-5 4.500V3l5 4.500-10 9"/>',
  cabo: '<path d="M9 3v4.500M15 3v4.500M6.500 7.500h11V11a5.500 5.500 0 0 1-11 0zM12 16.500V21"/>',
  toca: '<path d="M8 5l11 7-11 7z"/>',
  pausa: '<path d="M8.500 5.500v13M15.500 5.500v13"/>',
  envia:
    '<path d="M12 15V3.500M7.500 8L12 3.500 16.500 8"/><path d="M5 12.500v6.500a1.500 1.500 0 0 0 1.500 1.500h11a1.500 1.500 0 0 0 1.500-1.500v-6.500"/>',
  busca: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.300 15.300L20.500 20.500"/>',
  lixo: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13"/>',
  seta: '<path d="M12 20V5M6 11l6-6 6 6"/>',
};
export const icone = (n, c = '') =>
  `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.painel}</svg>`;
/** Só os traços, para usar dentro de outro desenho. */
export const tracos = n => P[n] || '';
