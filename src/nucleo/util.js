/* Utilidades sem dependência de tela nem de carro. */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const limita = (x, a, b) => (x < a ? a : x > b ? b : x);
export const espera = ms => new Promise(r => setTimeout(r, ms));

/** Promessa com prazo; estourou, rejeita com o nome do que demorou. */
export function prazo(p, ms, nome) {
  let t;
  return Promise.race([
    p,
    new Promise((_, n) => {
      t = setTimeout(() => n(new Error(nome + ' demorou demais')), ms);
    }),
  ]).finally(() => clearTimeout(t));
}

/** Número com vírgula e casas fixas. Sem valor, devolve um travessão. */
export function fx(x, d = 0) {
  if (x == null || !isFinite(x)) return '—';
  const t = (+x).toFixed(d);
  return (Number(t) === 0 ? t.replace('-', '') : t.replace('-', '−')).replace('.', ',');
}
export const sinal = (x, d = 0) => (x == null || !isFinite(x) ? '—' : (Number(x.toFixed(d)) > 0 ? '+' : '') + fx(x, d));
export const milhar = x => (x == null || !isFinite(x) ? '—' : Math.round(x).toLocaleString('pt-BR'));
export const real = x =>
  x == null || !isFinite(x)
    ? '—'
    : 'R$\u00a0' + x.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const d2 = n => String(n).padStart(2, '0');
export const hora = d => {
  d = new Date(d);
  return d2(d.getHours()) + ':' + d2(d.getMinutes());
};
export const dia = d => {
  d = new Date(d);
  return d2(d.getDate()) + '/' + d2(d.getMonth() + 1);
};
export const quando = d => {
  const h = new Date(),
    x = new Date(d),
    ini = t => new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  const dif = Math.round((ini(h) - ini(x)) / 864e5);
  return (
    (dif === 0
      ? 'hoje'
      : dif === 1
        ? 'ontem'
        : dia(x) + (x.getFullYear() !== h.getFullYear() ? '/' + x.getFullYear() : '')) +
    ', ' +
    hora(x)
  );
};
/** Das 19h às 6h. */
export const deNoite = (h = new Date().getHours()) => h >= 19 || h < 6;
export const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
export const dura = s => {
  s = Math.round(s);
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${d2(m)} min` : m ? `${m} min` : `${s} s`;
};
export const cronometro = s => {
  const m = Math.floor(s / 60);
  return m + ':' + d2(Math.floor(s % 60));
};
export const volta = t =>
  t == null ? '—' : Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0').replace('.', ',');

export const esc = t =>
  String(t ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

export const media = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
export const mediana = a => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : null);
export const desvio = a => {
  const m = media(a);
  return a.length ? Math.sqrt(media(a.map(x => (x - m) ** 2))) : null;
};

/** Número falado: 9,4 vira "9 vírgula 4". */
export const falado = (x, d = 1) => fx(x, d).replace('−', 'menos ').replace(',0', '').replace(',', ' vírgula ');

export const distancia = (a, b) => {
  const R = 6371000,
    r = Math.PI / 180,
    dl = (b[0] - a[0]) * r,
    dn = (b[1] - a[1]) * r;
  const x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
};

function baixaArquivo(nome, conteudo, tipo = 'text/plain') {
  const a = document.createElement('a'),
    u = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.href = u;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}
/** Compartilha um arquivo pelo menu do celular; sem isso, baixa. Devolve 'enviado', 'baixado' ou 'cancelado'. */
export async function enviaArquivo(nome, conteudo, tipo, titulo) {
  try {
    const f = new File([conteudo], nome, { type: tipo });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      await navigator.share({ files: [f], title: titulo });
      return 'enviado';
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return 'cancelado';
  }
  baixaArquivo(nome, conteudo, tipo);
  return 'baixado';
}
export async function copiaTexto(t) {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch (e) {
    /* tenta o jeito antigo */
  }
  const x = document.createElement('textarea');
  x.value = t;
  x.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(x);
  x.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch (e) {
    ok = false;
  }
  x.remove();
  return ok;
}
