"""Fundos dos relógios (fibra de carbono, metais, laca), desenhados por conta: relevo, direção dos riscos e luz de estúdio.
Uso: python3 ferramentas/acabamentos/gera.py [nome ...]   grava skins/fundo-<nome>.webp (precisa de numpy, scipy e Pillow)."""
from base import *
import sys
quais = sys.argv[1:]
def faz(n): return not quais or n in quais
RA = (x / np.maximum(r, 1e-3), y / np.maximum(r, 1e-3))   # para fora
TA = (-RA[1], RA[0])                                       # em volta

if faz('perolado'):
    d, R0 = .172, .1015; cx = np.zeros_like(x); cy = np.zeros_like(x); idc = np.zeros((S, S), np.int32); k = 0
    lin = int(2.2 / (d * .866)); L = []
    for j in range(lin + 1):
        for i in range(int(2.3 / d) + 2): L.append((-1.15 + i * d + (j % 2) * d / 2, 1.1 - j * d * .866))
    for a, b in L:
        k += 1; i0, i1 = [int(np.clip((a + q * R0 + 1) / 2 * S, 0, S)) for q in (-1, 1)]; j0, j1 = [int(np.clip((1 - (b + q * R0)) / 2 * S, 0, S)) for q in (1, -1)]
        if i1 <= i0 or j1 <= j0: continue
        sl = np.s_[j0:j1, i0:i1]; m = np.hypot(x[sl] - a, y[sl] - b) < R0
        cx[sl][m] = a; cy[sl][m] = b; idc[sl][m] = k
    dx, dy = x - cx, y - cy; p = np.maximum(np.hypot(dx, dy), 1e-3); T = tab1(3, 4096, 1.0)
    z = le1(T, p * 9 + idc * .137) ; g = np.random.default_rng(5).uniform(-.05, .05, k + 1).astype(F)
    e = escova((g[idc], g[::-1][idc], np.ones_like(x)), dx / p, dy / p, .26, K=21, extra=z * .05, luz=fina)
    e = e * (1 + .10 * z) * (1 - .30 * ss(R0 * .86, R0, p)) ; e = e * (1 - .5 * np.exp(-(p / .010) ** 2))
    salva('perolado', tinge(e, (.62, .66, .72)), 1.0)

if faz('damasco'):
    q = fbm(11, 420, 4, .45); w = fbm(12, 260, 4, .5); w2 = fbm(13, 260, 4, .5)
    X, Y = xx + 46 * w, yy + 46 * w2; L = amostra(q, X, Y) * 2.6 + (y * 1.0 + x * .25) * 3.1 + .05 * fbm(14, 40, 3)
    f = L * 2.05; p = .5 + .5 * np.sin(2 * np.pi * f); am = .5 + .5 * np.sin(2 * np.pi * f * .37 + 1.3); p = ss(.22, .78, p * .8 + am * .2)
    N = normal(ni.gaussian_filter(p, 1.6), 1.5); T = fbm(15, 5, 2); e = escova(N, np.full_like(x, .35), np.full_like(x, .94), .30, extra=T * .03)
    a = .13 + .50 * p; c = tinge(e * a * (1 + .05 * T), (.86, .90, .97)); salva('damasco', c, 1.25)

if faz('guilhoche'):
    n = 84; f = n * th + 1.15 * np.sin(2 * np.pi * 6.2 * r); amp = ss(.10, .30, r)
    h = np.cos(f) * amp; h = np.sign(h) * np.abs(h) ** .8
    N = normal(h * r * 3.6, 1.0); e = escova(N, TA[0], TA[1], .10, K=9)
    e2 = liso(normal(h * 0, 1), .3); v = 1 - .72 * ss(.25, 1.0, r)
    c = tinge(e * 1.15 * v, (.03, .50, .27)) + tinge(np.clip(e - .55, 0, 9) ** 2 * .35 * v, (.55, 1, .8)); salva('guilhoche', c, 1.05)

if faz('fume'):
    T = tab1(21, 8192, 1.1); T2 = tab1(22, 8192, 14); u = th / (2 * np.pi); z = le1(T, u) * .6 + le1(T2, u) * .7
    e = .10 + escova(PLANO, TA[0], TA[1], .27, K=31, s=.42, extra=z * .025) * (1 + .035 * z); v = (1 - ss(.05, 1.06, r)) ** 1.25
    c = tinge(e * v, (1.0, .020, .050)) * 1.5 + tinge(e * v ** 2, (.35, .10, .02)); salva('fume', c, .42)

if faz('cubos'):
    a = np.radians(0); X = (x * np.cos(a) - y * np.sin(a)) / .056; Y = (x * np.sin(a) + y * np.cos(a)) / .056
    u = (X - np.floor(X)) * 2 - 1; w = (Y - np.floor(Y)) * 2 - 1; g = np.random.default_rng(31).uniform(-1, 1, (3, 64, 64)).astype(F); i = np.mod(np.floor(X).astype(int), 64); j = np.mod(np.floor(Y).astype(int), 64)
    m = (1 - ss(.72, .98, np.abs(u))) * (1 - ss(.72, .98, np.abs(w))); h = m * (1 - .10 * (u * u + w * w))
    N = normal(ni.gaussian_filter(h, 1.1), 7.5); N = nz(N[0] + .035 * g[0][j, i], N[1] + .035 * g[1][j, i], N[2])
    T = tab1(33, 4096, .8); z = le1(T, Y * .11 + g[2][j, i]); e = escova(N, np.zeros_like(x), np.ones_like(x), .20, extra=z * .03, luz=lambda R, s=0: .55 * fina(R, .16) + .6 * amb(R, .3))
    c = tinge(e * (.10 + .90 * m) * (1 + .04 * z), (.60, .64, .70)); salva('cubos', c, .74)

if faz('forjado'):
    def camada(seed, n, esc):
        g = np.random.default_rng(seed); im = Image.new('I', (S, S), 0); d = ImageDraw.Draw(im); an = g.uniform(0, np.pi, n + 1).astype(F); sh = g.uniform(0, 1000, n + 1).astype(F); br = g.uniform(.62, 1.15, n + 1).astype(F); tl = g.normal(0, .09, (2, n + 1)).astype(F)
        for k in range(1, n + 1):
            cx, cy = g.uniform(-30, S + 30, 2); L = g.uniform(60, 190) * esc; W = g.uniform(20, 60) * esc; a = -an[k]; m = int(g.integers(4, 8))
            lado = [(-L / 2 + g.uniform(-9, 9), W * (i / m - .5)) for i in range(m + 1)] + [(L / 2 + g.uniform(-9, 9), W * (.5 - i / m)) for i in range(m + 1)]
            d.polygon([(cx + p * np.cos(a) - q * np.sin(a), cy + p * np.sin(a) + q * np.cos(a)) for p, q in lado], fill=k)
        I0 = np.asarray(im); w, w2 = 7 * fbm(seed + 5, 80, 3), 7 * fbm(seed + 6, 80, 3); X, Y = xx + w, yy + w2; I = I0[np.clip(Y.astype(int), 0, S - 1), np.clip(X.astype(int), 0, S - 1)]; A = an[I]; tx, ty = np.cos(A), np.sin(A); u = (X * ty + Y * tx)
        z = le1(tab1(seed + 1, 8192, 1.0), u / 900 + sh[I]) * .6 + .8 * le1(tab1(seed + 2, 8192, 6), u / 900 + sh[I]); e = escova((tl[0][I], tl[1][I], np.ones_like(x)), -ty, tx, .34, K=21, extra=z * .05, luz=lambda R, s=0: fina(R, .25) * .75 + amb(R, .25) * .3)
        return ni.gaussian_filter(np.clip(e * br[I] * (1 + .13 * z) - .02, 0, None), .7)
    e = .62 * camada(41, 2600, 1.0) + .38 * camada(141, 1500, 1.25); e = e ** 1.25
    salva('forjado', tinge(e, (.34, .365, .40)), .86)

if faz('laca'):
    g = np.random.default_rng(81); P0 = np.array([.34, .30]); pts = []
    for q in range(5):
        n = [1, 5, 7, 8, 9][q]; ra = [0, .20, .50, .92, 1.45][q]
        for k in range(n): a = 2 * np.pi * (k + g.uniform(-.28, .28)) / n + q * .7; pts.append(P0 + ra * g.uniform(.85, 1.15) * np.array([np.cos(a), np.sin(a)]))
    w, w2 = .022 * fbm(82, 200, 5, .55), .022 * fbm(83, 200, 5, .55); D, I = cKDTree(np.array(pts)).query(np.stack([(x + w).ravel(), (y + w2).ravel()], 1), k=2, workers=2); D = D.reshape(S, S, 2).astype(F); b = D[..., 1] - D[..., 0]
    lg = .0125 * (1 + .45 * fbm(84, 110, 3)); lg = np.clip(lg, .005, .03); q = np.clip(1 - b / lg, 0, 1); m = ss(.0, .16, q); h = np.sqrt(np.clip(1 - (1 - q) ** 2, 0, 1)) * 9 + .5 * fbm(85, 12, 3) * m
    N = normal(ni.gaussian_filter(h, 1.3), .55); ouro = tinge(amb(reflete(N), .25) * .9 + .16, (1.0, .62, .17)) * 1.25 * (1 + .10 * fbm(86, 6, 2))[..., None]
    po = ruido(1, 87, .75); per = np.exp(-(b / .11) ** 1.0); pz = (po > 3.25 - 1.15 * per).astype(F); pz = ni.gaussian_filter(pz, .55) * g.uniform(.4, 1); lat = amb(reflete(normal(1.2 * fbm(88, 600, 2), 1)), .10)
    fundo = tinge(.0028 + np.clip(lat - .05, 0, None) * .022 + .0035 * np.clip(1 - r, 0, 1), (1, .90, .88)); som = np.roll(ni.gaussian_filter(m, 5), (6, 4), (0, 1)); fundo = fundo * (1 - .6 * som)[..., None] + tinge(np.clip(pz, 0, 1), (.95, .58, .18)) * .75
    c = fundo * (1 - m)[..., None] + ouro * m[..., None]; salva('laca', c, 1.15)

if faz('carbono'):
    # sarja 2x2: cada feixe passa por cima de dois e por baixo de dois; o brilho depende da direção da fibra
    p = .042; X, Y = x / p, y / p; i, j = np.floor(X).astype(int), np.floor(Y).astype(int); u, w = X - i, Y - j
    deit = np.mod(i + j, 4) < 2
    s = np.where(deit, np.mod(i + j, 4) + u, np.mod(i + j, 4) - 2 + w)       # posição ao longo do trecho visível, 0 a 2
    ao = np.where(deit, w, u); alt = np.sqrt(np.clip(1 - (np.abs(s - 1) / 1.06) ** 2.6, 0, 1)); lat = np.sqrt(np.clip(1 - (np.abs(ao * 2 - 1) / 1.03) ** 3, 0, 1))
    incl = -(s - 1) * .30; N = (np.where(deit, incl * -1, 0), np.where(deit, 0, incl * -1), np.ones_like(x)); N = nz(N[0] + np.where(deit, 0, (ao - .5) * .22), N[1] + np.where(deit, (ao - .5) * .22, 0), N[2])
    T = tab1(201, 8192, .8); T2 = tab1(202, 8192, 4); f = np.where(deit, Y, X); z = le1(T, f / 34) * .7 + le1(T2, f / 34) * .5
    bx, by = np.where(deit, 0., 1.).astype(F), np.where(deit, 1., 0.).astype(F)
    e = escova(N, bx, by, .30, K=21, extra=z * .05, luz=lambda R, s=0: .60 * fina(R, .24) + .55 * amb(R, .28)); e = e * (1 + .10 * z) * (.22 + .78 * alt * lat)
    ver = amb(reflete(normal(1.0 * fbm(203, 600, 2), 1)), .16)
    salva('carbono', tinge(np.clip(e - .015, 0, None), (.40, .425, .46)) + tinge(np.clip(ver - .05, 0, None) * .05, (1, 1, 1)), .50)

if faz('titanio'):
    # escovado em volta do centro, como tampa torneada: riscos finos em anel, que nascem e morrem, e o brilho em leque
    T = tab1(211, 8192, 2.2); T2 = tab1(212, 8192, 9); T3 = tab1(213, 8192, 26); an = np.arctan2(y, x) / (2 * np.pi) + .5
    vai = .65 + .35 * np.clip(le1(tab1(214, 2048, 14), an * 1.0 + r * .35), -1, 1)
    z = (le1(T, r * 1.4) * .75 + le1(T2, r * 1.4) * .55) * vai + le1(T3, r * 1.4) * .4
    e = .018 + escova(PLANO, RA[0], RA[1], .21, K=31, s=.22, extra=z * .05) * (1 + .15 * z)
    deg = 1 - .34 * np.exp(-((r - .545) / .005) ** 2) + .20 * np.exp(-((r - .556) / .004) ** 2)
    salva('titanio', tinge(np.clip(e, 0, None) * deg, (.50, .525, .58)), .62)
