import numpy as np
from scipy import ndimage as ni
from scipy.spatial import cKDTree
from pathlib import Path
from PIL import Image, ImageDraw
S = 1200
F = np.float32
yy, xx = np.mgrid[0:S, 0:S].astype(F)
x = (xx + .5) / S * 2 - 1
y = 1 - (yy + .5) / S * 2
r = np.hypot(x, y); th = np.arctan2(y, x)
def nz(a, b, c):
    n = np.sqrt(a * a + b * b + c * c); return a / n, b / n, c / n
V = nz(-x, -y, np.full_like(x, 3.6))
def ss(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def caixa(u, v, cx, cy, hx, hy, s):
    return ss(-s, s, hx - np.abs(u - cx)) * ss(-s, s, hy - np.abs(v - cy))
def amb(R, s=.12):
    """Estúdio: janela grande no alto à esquerda, tira de luz à direita, chão escuro."""
    z = np.maximum(R[2], .05); u = R[0] / z; v = R[1] / z
    e = .035 + .20 * np.clip(.5 + .5 * R[1], 0, 1) ** 2
    e = e + 1.9 * caixa(u, v, -.42, .74, .62, .26, s) + .75 * caixa(u, v, .86, .12, .12, .8, s) + .35 * caixa(u, v, -1.1, -.3, .14, .6, s) + .22 * caixa(u, v, .1, -1.0, .7, .12, s)
    return e
def reflete(N):
    d = N[0] * V[0] + N[1] * V[1] + N[2] * V[2]
    return 2 * d * N[0] - V[0], 2 * d * N[1] - V[1], 2 * d * N[2] - V[2]
def normal(h, k):
    gy, gx = np.gradient(h); return nz(-k * gx, k * gy, np.ones_like(h))
def liso(N, s=.12): return amb(reflete(N), s)
def fina(R, s=.10):
    """Luz menor e mais dura, para metal com desenho miúdo."""
    z = np.maximum(R[2], .05); u = R[0] / z; v = R[1] / z
    return .05 + .10 * np.clip(.5 + .5 * R[1], 0, 1) ** 2 + 3.2 * caixa(u, v, -.36, .66, .24, .16, s) + 1.1 * caixa(u, v, .70, .22, .10, .34, s)
def escova(N, bx, by, sig, K=17, s=.14, extra=None, luz=None):
    luz = luz or amb
    """Metal escovado: o brilho se espalha na direção (bx, by), de través com os riscos."""
    t = 0; W = 0
    for q in np.linspace(-2.3, 2.3, K):
        w = np.exp(-q * q / 2); a = q * sig + (0 if extra is None else extra)
        t = t + w * luz(reflete(nz(N[0] + bx * a, N[1] + by * a, N[2])), s); W += w
    return t / W
PLANO = (np.zeros_like(x), np.zeros_like(x), np.ones_like(x))
def ruido(n, seed, sig=None, forma=None):
    g = np.random.default_rng(seed); a = g.standard_normal(forma or (S, S)).astype(F)
    if sig is not None: a = ni.gaussian_filter(a, sig, mode='wrap')
    return a / a.std() * n
def fbm(seed, base=300, oit=6, ganho=.5):
    o = np.zeros((S, S), F); a = 1.
    for i in range(oit):
        s = base / 2 ** i
        if s > 6:
            m = max(4, int(np.ceil(S / s)) + 4); g = np.random.default_rng(seed * 101 + i).standard_normal((m, m)).astype(F)
            z = ni.zoom(g, s, order=3)[:S, :S]
        else: z = ruido(1, seed * 101 + i, s / 2.2)
        o += a * z / z.std(); a *= ganho
    return o / o.std()
def amostra(a, X, Y): return ni.map_coordinates(a, [Y, X], order=1, mode='reflect')
def tab1(seed, n, sig):
    g = np.random.default_rng(seed).standard_normal(n).astype(F); g = ni.gaussian_filter1d(g, sig, mode='wrap'); return g / g.std()
def le1(t, u): return np.interp(np.mod(u, 1) * len(t), np.arange(len(t) + 1), np.r_[t, t[0]]).astype(F)
def rebaixo(c, forca=.75):
    """O mostrador fica abaixo do anel: sombra na borda de cima e leve queda de luz na beirada."""
    q = np.hypot(x - .018, y + .03); s = 1 - forca * ss(.90, 1.0, q) ; s = s * (1 - .35 * ss(.80, 1.0, r)); return c * s[..., None]
def cor(*c): return np.array(c, F)
def tinge(e, c): return e[..., None] * cor(*c)
def salva(nome, c, exp=1.0, gama=2.2, reb=.75, lado=640):
    """O fumê sai só como transparência: o app pinta com a cor do tema."""
    c = rebaixo(np.clip(c, 0, None), reb) * exp; c = np.clip(1 - np.exp(-c), 0, 1) ** (1 / gama)
    im = Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype(np.uint8)).resize((lado, lado), Image.LANCZOS)
    if nome == 'fume':
        a = im.convert('RGB').split()[0]; im = Image.merge('RGBA', (Image.new('L', a.size, 255),) * 3 + (a,))
    d = Path(__file__).resolve().parents[2] / 'skins' / f'fundo-{nome}.webp'
    im.save(d, quality=80, method=6, alpha_quality=80); print(d.name, d.stat().st_size // 1024, 'KB')
