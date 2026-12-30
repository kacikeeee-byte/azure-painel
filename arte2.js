/* ================= ARTE DAS SKINS EM ALTA QUALIDADE (ilustração própria) ================= */
const A2=(()=>{
const SV=(defs,body)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="800" height="800"><defs>${defs}
<filter id="b1" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1"/></filter>
<filter id="b2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
<filter id="b4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4.5"/></filter>
<filter id="b8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="brilho" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="grao" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="4"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .9 -.32"/></filter>
<filter id="pelo" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.03 0.55" numOctaves="2" seed="9"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .9 -.38"/></filter>
<filter id="peloE" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.03 0.55" numOctaves="2" seed="17"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .9 -.4"/></filter>
</defs>${body}</svg>`;
const R=s=>()=>{s=(s*9301+49297)%233280;return s/233280};
const est=(n,seed,c='#fff',max=1.2)=>{const r=R(seed);let h='';for(let i=0;i<n;i++){const x=r()*200,y=r()*200,s=.25+r()*max;h+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s.toFixed(2)}" fill="${c}" opacity="${(.35+r()*.65).toFixed(2)}"/>`}return h};
const cruz=(x,y,s,c)=>`<g transform="translate(${x} ${y})" opacity=".95"><path d="M0 ${-s} L${s*.14} ${-s*.14} L${s} 0 L${s*.14} ${s*.14} L0 ${s} L${-s*.14} ${s*.14} L${-s} 0 L${-s*.14} ${-s*.14} Z" fill="${c}"/><circle r="${s*.35}" fill="${c}" filter="url(#b1)"/></g>`;
const bokeh=(n,seed,cs,op=.22)=>{const r=R(seed);let h='';for(let i=0;i<n;i++)h+=`<circle cx="${(r()*200).toFixed(1)}" cy="${(r()*200).toFixed(1)}" r="${(3+r()*12).toFixed(1)}" fill="${cs[i%cs.length]}" opacity="${(op*(.5+r())).toFixed(2)}" filter="url(#b2)"/>`;return h};
/* ---------------- GATINHO ---------------- */
const patas=(x,y,s,r,sh=1)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${sh?`<g transform="translate(1.5 2.5)" fill="#000" opacity=".45" filter="url(#b2)"><ellipse cx="0" cy="6" rx="9.5" ry="8"/><circle cx="-9.5" cy="-4.5" r="3.9"/><circle cx="-3.6" cy="-10.5" r="4.2"/><circle cx="3.6" cy="-10.5" r="4.2"/><circle cx="9.5" cy="-4.5" r="3.9"/></g>`:''}
  <path d="M-9 8 C-10 1 -5 -1 0 -1 C5 -1 10 1 9 8 C8 13 3 14 0 12 C-3 14 -8 13 -9 8 Z" fill="url(#pp)"/>${[[-9.5,-4.5,3.6],[-3.6,-10.3,3.9],[3.6,-10.3,3.9],[9.5,-4.5,3.6]].map(([a,b,c])=>`<ellipse cx="${a}" cy="${b}" rx="${c}" ry="${c*1.1}" fill="url(#pp)"/><ellipse cx="${a-1}" cy="${b-1.4}" rx="${c*.4}" ry="${c*.28}" fill="#fff" opacity=".7"/>`).join('')}
  <ellipse cx="-3" cy="2.5" rx="3.4" ry="1.6" fill="#fff" opacity=".55"/></g>`;
const gatoDefs=`<radialGradient id="gH" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#ffe0f6"/><stop offset=".35" stop-color="#ff96df"/><stop offset=".8" stop-color="#e2489f"/><stop offset="1" stop-color="#9c2272"/></radialGradient>
<linearGradient id="gHs" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#5a0b3f" stop-opacity="0"/><stop offset="1" stop-color="#5a0b3f" stop-opacity=".55"/></linearGradient>
<linearGradient id="gEo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9fe3"/><stop offset="1" stop-color="#c8398f"/></linearGradient>
<linearGradient id="gEi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3f5"/><stop offset="1" stop-color="#ff6cc6"/></linearGradient>
<radialGradient id="gOl" cx="50%" cy="38%" r="65%"><stop offset="0" stop-color="#ffb3f4"/><stop offset=".45" stop-color="#c54ee6"/><stop offset=".85" stop-color="#4a1170"/><stop offset="1" stop-color="#1b0428"/></radialGradient>
<radialGradient id="gG" cx="50%" cy="55%" r="55%"><stop offset="0" stop-color="#ff5fd0" stop-opacity=".45"/><stop offset="1" stop-color="#ff5fd0" stop-opacity="0"/></radialGradient>
<radialGradient id="pp" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#ffe0f6"/><stop offset=".5" stop-color="#ff7fd6"/><stop offset="1" stop-color="#b52d84"/></radialGradient>
<clipPath id="cH"><path d="M48 110 C48 84 70 68 100 68 C130 68 152 84 152 110 C152 121 158 128 154 134 C148 130 146 138 137 140 C128 151 114 155 100 155 C86 155 72 151 63 140 C54 138 52 130 46 134 C42 128 48 121 48 110 Z"/></clipPath>`;
const olho=(x,m)=>`<g transform="translate(${x} 108) scale(${m} 1)"><ellipse cx="0" cy="1" rx="12.5" ry="14.5" fill="#2a0636"/><ellipse cx="0" cy="1" rx="11" ry="13" fill="url(#gOl)"/><ellipse cx="0" cy="3" rx="5" ry="8" fill="#14021c"/>
  <ellipse cx="-4" cy="-4.5" rx="4" ry="4.6" fill="#fff"/><circle cx="4.2" cy="7" r="1.9" fill="#fff" opacity=".85"/><path d="M-6 9 Q0 13 6 9" stroke="#ff9ff0" stroke-width="1" fill="none" opacity=".7"/></g>`;
const gatinhoHero=()=>SV(gatoDefs,`<rect width="200" height="200" fill="#0d0710"/><circle cx="100" cy="112" r="95" fill="url(#gG)"/>${bokeh(14,3,['#ff6fd8','#b14dff','#ff9fe3'])}
  ${cruz(38,58,5,'#fff')}${cruz(160,64,3.6,'#ffd6f4')}${cruz(156,152,4.2,'#fff')}${cruz(44,160,3,'#ffd6f4')}
  <ellipse cx="100" cy="158" rx="50" ry="9" fill="#000" opacity=".6" filter="url(#b4)"/>
  <path d="M52 96 C45 72 47 52 54 38 C67 48 80 60 89 74 Z" fill="url(#gEo)"/><path d="M57 88 C53 70 55 56 59 48 C68 56 76 64 82 74 Z" fill="url(#gEi)"/>
  <path d="M148 96 C155 72 153 52 146 38 C133 48 120 60 111 74 Z" fill="url(#gEo)"/><path d="M143 88 C147 70 145 56 141 48 C132 56 124 64 118 74 Z" fill="url(#gEi)"/>
  <g stroke="#fff" stroke-width=".7" opacity=".7" stroke-linecap="round"><path d="M62 80 L58 70 M66 79 L64 66 M70 78 L70 68"/><path d="M138 80 L142 70 M134 79 L136 66 M130 78 L130 68"/></g>
  <path d="M48 110 C48 84 70 68 100 68 C130 68 152 84 152 110 C152 121 158 128 154 134 C148 130 146 138 137 140 C128 151 114 155 100 155 C86 155 72 151 63 140 C54 138 52 130 46 134 C42 128 48 121 48 110 Z" fill="url(#gH)"/>
  <g clip-path="url(#cH)"><rect width="200" height="200" filter="url(#pelo)" opacity=".35"/><rect width="200" height="200" fill="url(#gHs)"/>
    <path d="M88 70 Q92 80 90 88 M100 68 Q100 80 100 90 M112 70 Q108 80 110 88" stroke="#c83a92" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".7"/></g>
  <path d="M48 110 C48 84 70 68 100 68 C130 68 152 84 152 110" fill="none" stroke="#fff" stroke-width="1.4" opacity=".55" filter="url(#b1)"/>
  ${olho(78,1)}${olho(122,-1)}
  <ellipse cx="66" cy="128" rx="9" ry="5" fill="#ff3fae" opacity=".6" filter="url(#b2)"/><ellipse cx="134" cy="128" rx="9" ry="5" fill="#ff3fae" opacity=".6" filter="url(#b2)"/>
  <path d="M95 125 Q100 121 105 125 Q100 131 95 125 Z" fill="#8a1660"/><ellipse cx="98.5" cy="124.3" rx="1.6" ry=".9" fill="#fff" opacity=".7"/>
  <path d="M100 129 Q96 136 89 133 M100 129 Q104 136 111 133" stroke="#5a0e3e" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  <g stroke="#fff" stroke-width=".9" opacity=".75" stroke-linecap="round"><path d="M60 126 Q44 121 28 120"/><path d="M60 130 Q44 131 30 135"/><path d="M140 126 Q156 121 172 120"/><path d="M140 130 Q156 131 170 135"/></g>`);
const gatinhoSec=()=>SV(gatoDefs,`<rect width="200" height="200" fill="#0d0710"/><circle cx="100" cy="110" r="95" fill="url(#gG)"/>${bokeh(16,8,['#ff6fd8','#b14dff'])}
  <g opacity=".18" transform="translate(100 108) scale(5.2)" fill="#ff7fd6"><ellipse cx="0" cy="6" rx="9" ry="7.5"/><circle cx="-9.5" cy="-4.5" r="3.6"/><circle cx="-3.6" cy="-10" r="3.9"/><circle cx="3.6" cy="-10" r="3.9"/><circle cx="9.5" cy="-4.5" r="3.6"/></g>
  ${patas(62,150,1.15,-30)}${patas(84,126,1.2,-20)}${patas(112,140,1.25,-10)}${patas(134,114,1.3,0)}${patas(150,84,1.2,10)}
  ${cruz(52,70,4,'#fff')}${cruz(148,154,3.5,'#ffd6f4')}`);
const gatinhoMini=()=>SV(gatoDefs,`<rect width="200" height="200" fill="#0d0710"/><circle cx="100" cy="104" r="80" fill="url(#gG)"/>${patas(100,100,2.6,-8)}${cruz(150,60,6,'#fff')}`);
/* ---------------- DRAGÃO ---------------- */
const dragDefs=`<linearGradient id="dS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2321c"/><stop offset=".45" stop-color="#8a0e08"/><stop offset="1" stop-color="#2a0302"/></linearGradient>
<linearGradient id="dB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf7a"/><stop offset="1" stop-color="#c66a1c"/></linearGradient>
<linearGradient id="dH" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4d6"/><stop offset=".5" stop-color="#c9ad7a"/><stop offset="1" stop-color="#4f3e22"/></linearGradient>
<radialGradient id="dE" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffd23f"/><stop offset="1" stop-color="#ff6a00"/></radialGradient>
<radialGradient id="dF" cx="10%" cy="50%" r="95%"><stop offset="0" stop-color="#ffffff"/><stop offset=".18" stop-color="#fff0a0"/><stop offset=".45" stop-color="#ffa21f"/><stop offset=".8" stop-color="#e2380c"/><stop offset="1" stop-color="#7a0a02" stop-opacity="0"/></radialGradient>
<radialGradient id="dG" cx="50%" cy="65%" r="60%"><stop offset="0" stop-color="#ff4a1a" stop-opacity=".45"/><stop offset="1" stop-color="#ff4a1a" stop-opacity="0"/></radialGradient>
<pattern id="esc" width="7" height="6" patternUnits="userSpaceOnUse"><path d="M0 6 Q3.5 0 7 6" fill="none" stroke="#000" stroke-width=".7" opacity=".45"/><path d="M-3.5 3 Q0 -3 3.5 3 M3.5 3 Q7 -3 10.5 3" fill="none" stroke="#ff8a5a" stroke-width=".4" opacity=".35"/></pattern>
<filter id="fumo" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.018 0.035" numOctaves="4" seed="5"/><feColorMatrix type="matrix" values="0 0 0 0 .35  0 0 0 0 .05  0 0 0 0 .02  0 0 0 1.1 -.35"/></filter>
<filter id="fogo" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.08" numOctaves="2" seed="2" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="12" xChannelSelector="R" yChannelSelector="G"/></filter>
<clipPath id="cD"><path d="M56 116 C58 96 72 84 92 82 C108 80 124 84 138 90 L164 98 C171 100 172 107 165 109 L148 111 C152 115 152 120 146 121 L122 125 C114 135 100 141 84 139 C69 137 58 129 56 116 Z"/></clipPath>`;
const brasas=(n,seed,area)=>{const r=R(seed);let h='';for(let i=0;i<n;i++){const x=area[0]+r()*area[2],y=area[1]+r()*area[3];h+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(.5+r()*1.3).toFixed(2)}" fill="${r()>.5?'#ffd23f':'#ff7a1a'}" filter="url(#brilho)"/>`}return h};
const dragaoHero=()=>SV(dragDefs,`<rect width="200" height="200" fill="#120202"/><rect width="200" height="200" filter="url(#fumo)" opacity=".9"/><circle cx="100" cy="120" r="95" fill="url(#dG)"/>
  <path d="M26 200 C30 166 42 140 64 122 L86 134 C72 150 66 172 68 200 Z" fill="url(#dS)"/><path d="M26 200 C30 166 42 140 64 122 L86 134 C72 150 66 172 68 200 Z" fill="url(#esc)"/>
  <path d="M68 200 C66 176 70 156 82 140 L90 146 C80 160 78 178 80 200 Z" fill="url(#dB)" opacity=".85"/>
  ${[0,1,2,3,4,5].map(i=>`<path d="M${30+i*6.5} ${188-i*12} l-10 -6 l9 -4 Z" fill="#ffcf7a" opacity=".9"/>`).join('')}
  <path d="M66 104 C54 96 44 98 34 108 C44 104 52 106 58 114 Z" fill="#5a0806"/><path d="M70 122 C58 124 50 132 46 144 C54 136 62 132 72 132 Z" fill="#5a0806"/>
  <path d="M82 86 C72 66 58 54 38 48 C54 58 64 70 70 90 Z" fill="url(#dH)"/><path d="M80 82 C72 66 60 56 44 50" stroke="#4f3e22" stroke-width=".8" fill="none" opacity=".6"/>
  <path d="M96 82 C96 62 88 48 74 36 C86 52 90 66 90 84 Z" fill="url(#dH)"/>
  <path d="M56 116 C58 96 72 84 92 82 C108 80 124 84 138 90 L164 98 C171 100 172 107 165 109 L148 111 C152 115 152 120 146 121 L122 125 C114 135 100 141 84 139 C69 137 58 129 56 116 Z" fill="url(#dS)"/>
  <g clip-path="url(#cD)"><rect width="200" height="200" fill="url(#esc)"/><rect width="200" height="200" filter="url(#grao)" opacity=".6"/><path d="M60 124 C80 134 108 132 124 124 L124 145 L60 145 Z" fill="#000" opacity=".35"/></g>
  <path d="M60 104 C70 90 88 84 110 86 C126 88 140 92 160 99" fill="none" stroke="#ff9a5a" stroke-width="1.2" opacity=".6" filter="url(#b1)"/>
  <path d="M94 96 C104 90 116 90 124 95 C116 94 106 96 98 101 Z" fill="#3a0503"/>
  <circle cx="113" cy="101" r="9" fill="#ff8a1a" opacity=".55" filter="url(#b4)"/><ellipse cx="113" cy="101" rx="6.5" ry="3.8" fill="url(#dE)"/><ellipse cx="113" cy="101" rx="1.1" ry="3.4" fill="#1a0200"/><circle cx="110.5" cy="99.6" r="1" fill="#fff"/>
  <ellipse cx="158" cy="103" rx="2.4" ry="1.4" fill="#1a0200"/>
  <path d="M84 139 C100 147 118 147 134 140 L152 131 C148 141 134 152 113 156 C98 158 88 151 84 139 Z" fill="#4a0704"/><path d="M90 142 C102 148 118 148 132 142 L148 134 C140 144 128 150 112 152 C100 153 92 148 90 142 Z" fill="#b8320f" opacity=".7"/>
  ${[124,130,136,142,148].map(x=>`<path d="M${x} ${125-(x-120)*.2} l2.2 6.5 l2.2 -6.5 Z" fill="#fff6e0"/>`).join('')}${[118,126,134].map(x=>`<path d="M${x} ${148-(x-118)*.4} l2 -6 l2 6 Z" fill="#fff6e0"/>`).join('')}
  <g filter="url(#fogo)"><path d="M140 136 C160 126 186 128 206 140 C190 146 186 156 204 168 C182 168 162 158 146 146 Z" fill="url(#dF)" opacity=".95"/><path d="M142 138 C158 132 174 134 190 142 C176 146 172 152 184 160 C168 158 154 150 146 143 Z" fill="#fff4b0" opacity=".85"/></g>
  <circle cx="160" cy="146" r="22" fill="#ff8a1a" opacity=".35" filter="url(#b8)"/>${brasas(16,4,[130,110,70,70])}
  <path d="M158 100 C168 92 166 82 176 76 C170 86 176 92 168 100" stroke="#9a8c84" stroke-width="2.2" fill="none" opacity=".35" filter="url(#b2)"/>`);
const chamaG=(x,s,o)=>`<path transform="translate(${x} 200) scale(${s})" d="M0 0 C-16 -10 -14 -34 0 -56 C-2 -40 10 -34 10 -22 C16 -30 16 -40 13 -48 C28 -32 28 -8 14 0 Z" fill="url(#dF2)" opacity="${o}"/>`;
const dragaoSec=()=>SV(dragDefs+`<linearGradient id="dF2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#7a0a02"/><stop offset=".3" stop-color="#e2380c"/><stop offset=".65" stop-color="#ffa21f"/><stop offset="1" stop-color="#fff2a8"/></linearGradient><linearGradient id="dTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050000"/><stop offset=".55" stop-color="#2a0402"/><stop offset="1" stop-color="#6a0c04"/></linearGradient>`,
  `<rect width="200" height="200" fill="url(#dTop)"/><rect width="200" height="200" filter="url(#fumo)" opacity=".7"/>
  <g filter="url(#b4)" opacity=".8">${chamaG(40,2.4,.9)}${chamaG(100,3.2,.9)}${chamaG(160,2.4,.9)}</g>
  <g filter="url(#fogo)">${chamaG(24,1.6,.9)}${chamaG(60,2.1,.95)}${chamaG(100,2.6,1)}${chamaG(140,2.1,.95)}${chamaG(176,1.6,.9)}${chamaG(80,1.3,.85)}${chamaG(122,1.4,.85)}</g>
  <ellipse cx="100" cy="196" rx="90" ry="20" fill="#fff0a0" opacity=".5" filter="url(#b8)"/>${brasas(28,9,[20,30,160,120])}`);
const dragaoMini=()=>SV(dragDefs+`<linearGradient id="dF2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#7a0a02"/><stop offset=".3" stop-color="#e2380c"/><stop offset=".65" stop-color="#ffa21f"/><stop offset="1" stop-color="#fff2a8"/></linearGradient>`,
  `<rect width="200" height="200" fill="#160202"/><rect width="200" height="200" filter="url(#fumo)" opacity=".6"/><g filter="url(#fogo)" transform="translate(0 -36)">${chamaG(100,2.7,1)}</g><circle cx="100" cy="128" r="40" fill="#ff7a1a" opacity=".3" filter="url(#b8)"/>${brasas(10,2,[50,40,100,90])}`);
/* ---------------- LOBO ---------------- */
const loboDefs=`<linearGradient id="lC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26408c"/><stop offset=".55" stop-color="#0d1840"/><stop offset="1" stop-color="#03050f"/></linearGradient>
<radialGradient id="lL" cx="42%" cy="38%" r="62%"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e6edf8"/><stop offset="1" stop-color="#aab7cf"/></radialGradient>
<radialGradient id="lH" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#d6e8ff" stop-opacity=".6"/><stop offset=".4" stop-color="#8fb6ff" stop-opacity=".22"/><stop offset="1" stop-color="#8fb6ff" stop-opacity="0"/></radialGradient>
<linearGradient id="lR" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d4ecff"/><stop offset=".55" stop-color="#7fb2ff" stop-opacity=".5"/><stop offset="1" stop-color="#7fb2ff" stop-opacity="0"/></linearGradient>
<filter id="cr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="11"/><feColorMatrix type="matrix" values="0 0 0 0 .45  0 0 0 0 .5  0 0 0 0 .6  0 0 0 1.4 -.55"/></filter>
<filter id="nev" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.05" numOctaves="3" seed="3"/><feColorMatrix type="matrix" values="0 0 0 0 .8  0 0 0 0 .87  0 0 0 0 1  0 0 0 1.3 -.55"/></filter>
<clipPath id="cL"><circle cx="128" cy="64" r="22"/></clipPath>`;
const lobo=`<path d="M44 152 L47 134 C45 125 47 117 53 111 C55 105 57 99 61 95 L58 79 L66 87 L69 74 L76 86 C80 82 86 76 92 68 L100 58 C102 55.5 106 56.5 104.5 60 L98.5 73 C101.5 75 103.5 79 101.5 83.5 L94.5 89.5 C96.5 96 98.5 104 100.5 112 C104.5 122 110 134 112 152 Z"/><path d="M50 148 C36 148 26 140 22 126 C30 136 40 140 52 140 Z"/>`;
const loboHero=()=>SV(loboDefs,`<rect width="200" height="200" fill="url(#lC)"/>${est(70,7,'#fff',.9)}${cruz(52,40,3.5,'#e6f0ff')}${cruz(170,110,2.6,'#e6f0ff')}${cruz(84,30,2.4,'#fff')}
  <circle cx="128" cy="64" r="56" fill="url(#lH)"/><circle cx="128" cy="64" r="22" fill="url(#lL)"/><g clip-path="url(#cL)"><rect width="200" height="200" filter="url(#cr)" opacity=".55"/><circle cx="136" cy="70" r="22" fill="#8f9cb8" opacity=".25" filter="url(#b2)"/></g>
  <path d="M0 150 C30 132 52 136 78 124 C104 112 130 118 160 108 C176 103 190 106 200 110 L200 200 L0 200 Z" fill="#121f4a" opacity=".85"/>
  <path d="M0 166 C26 156 48 160 72 152 C100 142 128 150 152 140 C172 132 188 138 200 142 L200 200 L0 200 Z" fill="#0a1230"/>
  <g fill="#03060f">${lobo}</g><g fill="none" stroke="url(#lR)" stroke-width="2.6" stroke-linejoin="round" filter="url(#b1)">${lobo}</g><g fill="none" stroke="#e8f4ff" stroke-width=".8" stroke-linejoin="round" opacity=".8">${lobo}</g>
  <path d="M10 162 C24 150 46 146 70 148 C92 150 112 154 130 164 L142 200 L0 200 L0 172 Z" fill="#05080f"/><path d="M14 160 C30 150 52 146 72 148 C92 150 110 154 128 162" fill="none" stroke="#9cc6ff" stroke-width=".9" opacity=".55"/>
  <rect y="150" width="200" height="50" filter="url(#nev)" opacity=".3"/>`);
const aurora=(c1,c2,y,a,s)=>`<path d="M-10 ${y} C30 ${y-a} 70 ${y+a} 110 ${y-a*.6} C150 ${y-a*1.6} 180 ${y+a*.4} 210 ${y-a*.8}" fill="none" stroke="${c1}" stroke-width="${s}" opacity=".55" filter="url(#b8)"/><path d="M-10 ${y} C30 ${y-a} 70 ${y+a} 110 ${y-a*.6} C150 ${y-a*1.6} 180 ${y+a*.4} 210 ${y-a*.8}" fill="none" stroke="${c2}" stroke-width="${s*.25}" opacity=".7" filter="url(#b2)"/>`;
const pinho=(x,y,h,c)=>`<path d="M${x} ${y-h} L${x+h*.18} ${y-h*.7} L${x+h*.1} ${y-h*.7} L${x+h*.28} ${y-h*.42} L${x+h*.16} ${y-h*.42} L${x+h*.36} ${y-h*.1} L${x+h*.05} ${y-h*.1} L${x+h*.05} ${y} L${x-h*.05} ${y} L${x-h*.05} ${y-h*.1} L${x-h*.36} ${y-h*.1} L${x-h*.16} ${y-h*.42} L${x-h*.28} ${y-h*.42} L${x-h*.1} ${y-h*.7} L${x-h*.18} ${y-h*.7} Z" fill="${c}"/>`;
const loboSec=()=>SV(loboDefs,`<rect width="200" height="200" fill="url(#lC)"/>${est(80,21,'#fff',.9)}${aurora('#38ffb0','#b6ffe0',70,16,26)}${aurora('#2bd4ff','#c8f4ff',92,12,18)}${aurora('#9a6bff','#e0d0ff',54,10,14)}
  <path d="M0 140 L30 112 L48 126 L74 98 L100 124 L124 102 L150 128 L172 110 L200 130 L200 200 L0 200 Z" fill="#14234f"/><path d="M74 98 L84 108 L78 108 L90 118 L100 124 L74 98 Z M124 102 L132 110 L128 110 L136 118 Z" fill="#dfe8ff" opacity=".5"/>
  <path d="M0 160 L26 142 L52 156 L80 136 L108 154 L136 140 L164 158 L200 146 L200 200 L0 200 Z" fill="#0a1330"/>
  ${[[18,196,40],[40,200,52],[64,198,38],[150,200,46],[172,196,56],[192,200,40],[90,200,30],[118,200,34]].map(([x,y,h])=>pinho(x,y,h,'#03060f')).join('')}<rect y="140" width="200" height="60" filter="url(#nev)" opacity=".35"/>`);
const loboMini=()=>SV(loboDefs,`<rect width="200" height="200" fill="url(#lC)"/>${est(40,5,'#fff',.9)}<circle cx="100" cy="96" r="60" fill="url(#lH)"/><path d="M90 62 A36 36 0 1 0 128 122 A28 28 0 1 1 90 62 Z" fill="url(#lL)"/>`);
/* ---------------- RAPOSA ---------------- */
const rapDefs=`<radialGradient id="rO" cx="50%" cy="25%" r="85%"><stop offset="0" stop-color="#ffc277"/><stop offset=".4" stop-color="#f6801f"/><stop offset=".8" stop-color="#c24a10"/><stop offset="1" stop-color="#7a2606"/></radialGradient>
<linearGradient id="rW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e9d6bf"/></linearGradient>
<linearGradient id="rI" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1208"/><stop offset="1" stop-color="#5a2a12"/></linearGradient>
<radialGradient id="rE" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#fff1b0"/><stop offset=".45" stop-color="#f2a21a"/><stop offset="1" stop-color="#7a3a00"/></radialGradient>
<radialGradient id="rG" cx="50%" cy="55%" r="60%"><stop offset="0" stop-color="#ff8a2a" stop-opacity=".35"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient>
<clipPath id="cR"><path d="M58 96 C60 80 76 72 100 72 C124 72 140 80 142 96 C146 104 152 112 158 116 C147 120 139 123 133 129 C125 141 112 150 100 155 C88 150 75 141 67 129 C61 123 53 120 42 116 C48 112 54 104 58 96 Z"/></clipPath>`;
const olhoR=(x,m)=>`<g transform="translate(${x} 104) scale(${m} 1)"><path d="M-11 1 Q-1 -9 11 -1 Q1 6 -11 1 Z" fill="#1a0a02"/><path d="M-9 1 Q-1 -7 9 -1 Q1 4.5 -9 1 Z" fill="url(#rE)"/><ellipse cx="0" cy="-1" rx="1.3" ry="3.9" fill="#120600"/><circle cx="-3" cy="-2.5" r="1.4" fill="#fff"/><path d="M11 -1 L15 -3" stroke="#1a0a02" stroke-width="1.6" stroke-linecap="round"/></g>`;
const raposaHero=()=>SV(rapDefs,`<rect width="200" height="200" fill="#160a04"/><circle cx="100" cy="112" r="95" fill="url(#rG)"/>${bokeh(18,4,['#ff7a1a','#ffb347','#d23a0a'],.25)}
  <ellipse cx="100" cy="160" rx="52" ry="9" fill="#000" opacity=".6" filter="url(#b4)"/>
  <path d="M60 94 L48 40 C62 46 78 60 88 76 Z" fill="url(#rO)"/><path d="M62 86 L55 52 C64 58 73 66 80 76 Z" fill="url(#rI)"/><path d="M140 94 L152 40 C138 46 122 60 112 76 Z" fill="url(#rO)"/><path d="M138 86 L145 52 C136 58 127 66 120 76 Z" fill="url(#rI)"/>
  <g stroke="#fff" stroke-width=".8" opacity=".85" stroke-linecap="round"><path d="M64 84 L58 72 M68 82 L64 68 M72 80 L70 70"/><path d="M136 84 L142 72 M132 82 L136 68 M128 80 L130 70"/></g>
  <path d="M58 96 C60 80 76 72 100 72 C124 72 140 80 142 96 C146 104 152 112 158 116 C147 120 139 123 133 129 C125 141 112 150 100 155 C88 150 75 141 67 129 C61 123 53 120 42 116 C48 112 54 104 58 96 Z" fill="url(#rO)"/>
  <g clip-path="url(#cR)"><path d="M42 116 C53 120 61 123 67 129 C75 141 88 150 100 155 C96 140 90 128 82 120 C72 115 58 113 42 116 Z" fill="url(#rW)"/><path d="M158 116 C147 120 139 123 133 129 C125 141 112 150 100 155 C104 140 110 128 118 120 C128 115 142 113 158 116 Z" fill="url(#rW)"/>
    <path d="M100 74 C95 90 94 104 96 120 L100 128 L104 120 C106 104 105 90 100 74 Z" fill="#a8380a" opacity=".55"/><rect width="200" height="200" filter="url(#pelo)" opacity=".3"/><rect width="200" height="200" filter="url(#peloE)" opacity=".25"/></g>
  <path d="M58 96 C60 80 76 72 100 72 C124 72 140 80 142 96" fill="none" stroke="#ffe0b0" stroke-width="1.2" opacity=".6" filter="url(#b1)"/>
  <g stroke="#fff" stroke-width=".8" fill="none" opacity=".9"><path d="M44 116 l-4 2 l5 1 l-4 3 M156 116 l4 2 l-5 1 l4 3"/></g>
  ${olhoR(86,1)}${olhoR(114,-1)}
  <path d="M93 138 Q100 133 107 138 Q103 145 100 145 Q97 145 93 138 Z" fill="#120600"/><ellipse cx="98" cy="137" rx="2" ry="1" fill="#fff" opacity=".6"/><path d="M100 145 L100 149 M100 149 Q96 152 93 150 M100 149 Q104 152 107 150" stroke="#3a1a0a" stroke-width="1.2" fill="none" stroke-linecap="round"/>`);
const folha=(x,y,s,r,c1,c2,b=0)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"${b?' filter="url(#b2)" opacity=".7"':''}><path d="M0 -16 C4 -10 10 -12 9 -6 C14 -6 15 0 10 2 C14 6 10 10 6 8 C6 12 2 14 0 16 C-2 14 -6 12 -6 8 C-10 10 -14 6 -10 2 C-15 0 -14 -6 -9 -6 C-10 -12 -4 -10 0 -16 Z" fill="url(#lf${c1})"/>
  <path d="M0 -14 L0 18 M0 -2 L7 -6 M0 -2 L-7 -6 M0 5 L7 2 M0 5 L-7 2" stroke="${c2}" stroke-width=".7" opacity=".7" fill="none"/></g>`;
const lfDefs=['#ffd23f','#ff8a1f','#e2380c','#b3240a'].map((c,i)=>`<radialGradient id="lf${i}" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="#5a1404"/></radialGradient>`).join('');
const raposaSec=()=>SV(rapDefs+lfDefs,`<rect width="200" height="200" fill="#160a04"/><circle cx="100" cy="100" r="95" fill="url(#rG)"/>
  <path d="M10 176 C30 200 120 206 168 168 C180 158 190 140 186 120 C176 146 140 168 96 166 C62 164 32 158 10 176 Z" fill="url(#rO)"/><path d="M186 120 C190 140 180 158 168 168 C160 154 166 134 186 120 Z" fill="url(#rW)"/>
  <path d="M10 176 C30 200 120 206 168 168" fill="none" stroke="#ffe0b0" stroke-width="1" opacity=".5"/>
  ${folha(56,70,1.3,-20,1,'#7a2a06')}${folha(140,60,1.1,30,0,'#7a4a06')}${folha(96,110,1.5,10,2,'#5a1404')}${folha(40,124,1,50,3,'#3a0a02',1)}${folha(160,108,1,-40,1,'#7a2a06',1)}${folha(120,150,.9,70,0,'#7a4a06')}${folha(70,40,.8,-60,2,'#5a1404',1)}`);
const raposaMini=()=>SV(rapDefs+lfDefs,`<rect width="200" height="200" fill="#160a04"/><circle cx="100" cy="100" r="80" fill="url(#rG)"/>${folha(100,98,3,-15,1,'#7a2a06')}`);
/* ---------------- CAVEIRA ---------------- */
const cavDefs=`<radialGradient id="cB" cx="42%" cy="32%" r="80%"><stop offset="0" stop-color="#fffdf4"/><stop offset=".45" stop-color="#e2dac2"/><stop offset=".85" stop-color="#8f8670"/><stop offset="1" stop-color="#4a4436"/></radialGradient>
<radialGradient id="cO" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#000"/><stop offset=".8" stop-color="#140f0a"/><stop offset="1" stop-color="#3a3326"/></radialGradient>
<linearGradient id="cM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6fa"/><stop offset=".35" stop-color="#9ea4ae"/><stop offset=".6" stop-color="#4a4f58"/><stop offset="1" stop-color="#c9ced6"/></linearGradient>
<radialGradient id="cG" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ff2d2d"/><stop offset="1" stop-color="#ff2d2d" stop-opacity="0"/></radialGradient>
<filter id="fumoC" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.02 0.04" numOctaves="4" seed="12"/><feColorMatrix type="matrix" values="0 0 0 0 .55  0 0 0 0 .55  0 0 0 0 .6  0 0 0 1 -.4"/></filter>
<clipPath id="cC"><path d="M62 102 C60 74 78 56 100 56 C122 56 140 74 138 102 C138 113 134 120 130 124 L128 134 L72 134 L70 124 C66 120 62 113 62 102 Z"/></clipPath>`;
const pistao=r=>`<g transform="rotate(${r} 100 112)"><rect x="96" y="40" width="8" height="96" rx="3" fill="url(#cM)"/><rect x="86" y="132" width="28" height="30" rx="3" fill="url(#cM)"/><rect x="86" y="138" width="28" height="2" fill="#2a2d33"/><rect x="86" y="144" width="28" height="2" fill="#2a2d33"/><circle cx="100" cy="42" r="8" fill="none" stroke="url(#cM)" stroke-width="4"/></g>`;
const caveiraHero=()=>SV(cavDefs,`<rect width="200" height="200" fill="#0b0b0d"/><rect width="200" height="200" filter="url(#fumoC)" opacity=".35"/>
  ${pistao(38)}${pistao(-38)}<ellipse cx="100" cy="160" rx="44" ry="8" fill="#000" opacity=".7" filter="url(#b4)"/>
  <path d="M62 102 C60 74 78 56 100 56 C122 56 140 74 138 102 C138 113 134 120 130 124 L128 134 L72 134 L70 124 C66 120 62 113 62 102 Z" fill="url(#cB)"/>
  <g clip-path="url(#cC)"><rect width="200" height="200" filter="url(#grao)" opacity=".5"/><ellipse cx="66" cy="104" rx="8" ry="14" fill="#5a5242" opacity=".5" filter="url(#b4)"/><ellipse cx="134" cy="104" rx="8" ry="14" fill="#5a5242" opacity=".5" filter="url(#b4)"/></g>
  <path d="M86 60 L90 70 L86 76 L92 84" stroke="#4a4436" stroke-width=".9" fill="none"/>
  <path d="M73 101 C73 92 80 88 88 89 C96 90 99 97 97 104 C95 112 86 115 80 113 C75 111 73 106 73 101 Z" fill="url(#cO)"/><path d="M127 101 C127 92 120 88 112 89 C104 90 101 97 103 104 C105 112 114 115 120 113 C125 111 127 106 127 101 Z" fill="url(#cO)"/>
  <circle cx="86" cy="102" r="8" fill="url(#cG)" opacity=".8"/><circle cx="114" cy="102" r="8" fill="url(#cG)" opacity=".8"/><circle cx="86" cy="102" r="1.6" fill="#ffd0d0"/><circle cx="114" cy="102" r="1.6" fill="#ffd0d0"/>
  <path d="M100 110 C97 114 94 120 95 123 Q100 121 105 123 C106 120 103 114 100 110 Z" fill="#120d08"/>
  <path d="M72 134 C78 138 86 140 100 140 C114 140 122 138 128 134 L126 148 C118 154 82 154 74 148 Z" fill="url(#cB)"/>
  ${[0,1,2,3,4,5,6].map(i=>`<rect x="${78.5+i*6.3}" y="${124+(Math.abs(i-3)*.6)}" width="5.4" height="${11-Math.abs(i-3)*.5}" rx="1.6" fill="url(#cB)" stroke="#2a251c" stroke-width=".5"/>`).join('')}
  ${[0,1,2,3,4,5].map(i=>`<rect x="${81.5+i*6.3}" y="137" width="5.2" height="9" rx="1.6" fill="url(#cB)" stroke="#2a251c" stroke-width=".5"/>`).join('')}`);
const bandeira=()=>{let h='';const nx=12,ny=7,cw=11,ch=9;for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const f=(x,y)=>[40+x*cw,92+y*ch+8*Math.sin(x*.7+y*.2)];const[a,b]=f(i,j),[c,d]=f(i+1,j),[e,g]=f(i+1,j+1),[k,l]=f(i,j+1);const sh=.5+.5*Math.cos(i*.7);const bw=(i+j)%2===0;
  h+=`<path d="M${a} ${b} L${c} ${d} L${e} ${g} L${k} ${l} Z" fill="${bw?`rgb(${Math.round(200+55*sh)},${Math.round(200+55*sh)},${Math.round(205+50*sh)})`:`rgb(${Math.round(10+30*sh)},${Math.round(10+30*sh)},${Math.round(14+30*sh)})`}"/>`}return h};
const caveiraSec=()=>SV(cavDefs,`<rect width="200" height="200" fill="#0b0b0d"/><rect width="200" height="200" filter="url(#fumoC)" opacity=".4"/><rect x="36" y="70" width="4" height="130" fill="url(#cM)"/><g filter="url(#b1)" opacity=".5" transform="translate(3 4)">${bandeira().replace(/fill="[^"]*"/g,'fill="#000"')}</g>${bandeira()}${brasas(14,31,[40,40,140,140]).replace(/#ffd23f/g,'#fff3b0')}`);
const caveiraMini=()=>SV(cavDefs,`<rect width="200" height="200" fill="#0b0b0d"/><g transform="translate(100 104) scale(1.2) translate(-100 -104)"><path d="M62 102 C60 74 78 56 100 56 C122 56 140 74 138 102 C138 113 134 120 130 124 L128 134 L72 134 L70 124 C66 120 62 113 62 102 Z" fill="url(#cB)"/><ellipse cx="86" cy="101" rx="11" ry="12" fill="url(#cO)"/><ellipse cx="114" cy="101" rx="11" ry="12" fill="url(#cO)"/><path d="M100 110 L95 123 L105 123 Z" fill="#120d08"/></g>`);
/* ---------------- SAKURA ---------------- */
const sakDefs=`<linearGradient id="sF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8fb"/><stop offset="1" stop-color="#f6d2e2"/></linearGradient>
<linearGradient id="sT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6a52"/><stop offset=".5" stop-color="#5a3424"/><stop offset="1" stop-color="#2e1810"/></linearGradient>
<radialGradient id="sP" cx="50%" cy="85%" r="95%"><stop offset="0" stop-color="#ff7aa8"/><stop offset=".35" stop-color="#ffc1d8"/><stop offset="1" stop-color="#ffffff"/></radialGradient>
<radialGradient id="sS" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ff4f7f" stop-opacity=".3"/><stop offset="1" stop-color="#ff4f7f" stop-opacity="0"/></radialGradient>`;
const petala=a=>`<path transform="rotate(${a})" d="M0 0 C-6.5 -3 -8 -11 -4 -16 C-2.4 -15 -1 -14.5 0 -13.5 C1 -14.5 2.4 -15 4 -16 C8 -11 6.5 -3 0 0 Z" fill="url(#sP)" stroke="#f09ab8" stroke-width=".35"/>`;
const florS=(x,y,s,r=0,b=0)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"${b?' filter="url(#b2)" opacity=".75"':''}>${[0,72,144,216,288].map(petala).join('')}<circle r="3.2" fill="#ff5f95"/>${[0,40,80,120,160,200,240,280,320].map(a=>`<g transform="rotate(${a})"><line x1="0" y1="0" x2="0" y2="-6.5" stroke="#d81b60" stroke-width=".5"/><circle cx="0" cy="-6.8" r=".9" fill="#ffd23f"/></g>`).join('')}</g>`;
const petCai=(n,seed,blurP)=>{const r=R(seed);let h='';for(let i=0;i<n;i++){const x=r()*200,y=r()*200,s=.6+r()*.8,a=r()*360,b=r()<blurP;h+=`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)}) scale(${s.toFixed(2)})"${b?' filter="url(#b1)" opacity=".7"':''}><path d="M0 0 C-4 -2 -5 -7 -2.5 -10 L0 -8.5 L2.5 -10 C5 -7 4 -2 0 0 Z" fill="url(#sP)"/></g>`}return h};
const galho=`<path d="M4 172 C36 162 58 148 84 134 C104 122 124 110 146 96 C157 89 167 81 178 70 L181 74 C171 85 160 94 149 102 C127 116 107 128 89 142 C64 158 42 170 8 182 Z" fill="url(#sT)"/><path d="M8 172 C40 160 62 146 86 132 C108 118 128 106 148 94 C158 88 166 80 176 71" fill="none" stroke="#c49a80" stroke-width=".9" opacity=".7"/>
  <path d="M96 128 C98 114 108 102 122 94 L124 97 C112 105 104 116 100 129 Z" fill="url(#sT)"/><path d="M134 104 C144 108 156 108 168 104 L168 107 C156 112 144 112 133 108 Z" fill="url(#sT)"/><path d="M60 150 C58 138 62 128 70 120 L72 122 C66 130 63 140 64 150 Z" fill="url(#sT)"/>`;
const sakuraHero=()=>SV(sakDefs,`<rect width="200" height="200" fill="url(#sF)"/><circle cx="132" cy="68" r="34" fill="#ff7aa0" opacity=".28"/><circle cx="132" cy="68" r="56" fill="url(#sS)"/>${petCai(10,4,.6)}
  <g transform="translate(2 3)" opacity=".2" filter="url(#b2)">${galho.replace(/url\(#sT\)/g,'#000')}</g>${galho}
  ${florS(58,148,1.55,10)}${florS(96,124,1.35,-14)}${florS(124,96,1.45,22)}${florS(162,84,1.2,-6)}${florS(150,112,1.15,30)}${florS(76,136,1,-30)}${florS(70,118,.95,12)}${florS(118,92,.8,0)}
  ${[[132,104,0],[168,74,30],[88,120,-20],[46,156,10]].map(([x,y,r])=>`<ellipse cx="${x}" cy="${y}" rx="2.6" ry="4" fill="#e0457a" transform="rotate(${r} ${x} ${y})"/>`).join('')}${petCai(14,9,.4)}`);
const sakuraSec=()=>SV(sakDefs,`<rect width="200" height="200" fill="url(#sF)"/><circle cx="100" cy="100" r="40" fill="#ff7aa0" opacity=".18"/>${petCai(34,12,.5)}<g transform="rotate(180 100 100) translate(0 30)">${galho}</g>${florS(150,64,1.4,14)}${florS(122,48,1.1,-20)}${florS(172,92,1,10)}${florS(58,156,1.3,0)}${florS(80,170,.9,30)}`);
const sakuraMini=()=>SV(sakDefs,`<rect width="200" height="200" fill="url(#sF)"/>${petCai(10,3,.5)}${florS(100,100,3.2,8)}`);
/* ---------------- GALÁXIA ---------------- */
const neb=(id,seed,f,r,g,b,k)=>`<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${f}" numOctaves="5" seed="${seed}"/><feColorMatrix type="matrix" values="0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  0 0 0 ${k} ${-k*.48}"/></filter>`;
const galDefs=neb('n1',7,.011,.62,.22,.95,3)+neb('n2',21,.014,.05,.75,.95,2.6)+neb('n3',33,.02,.95,.25,.55,2.4)+`<radialGradient id="gC" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffffff"/><stop offset=".15" stop-color="#ffe6ff"/><stop offset=".45" stop-color="#b56bff" stop-opacity=".55"/><stop offset="1" stop-color="#6a1bff" stop-opacity="0"/></radialGradient>
<radialGradient id="gP" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#ffd0a8"/><stop offset=".45" stop-color="#d0644a"/><stop offset=".8" stop-color="#5a1f4a"/><stop offset="1" stop-color="#14051c"/></radialGradient>
<linearGradient id="gA" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c6a2ff" stop-opacity=".1"/><stop offset=".5" stop-color="#ffe6c8"/><stop offset="1" stop-color="#c6a2ff" stop-opacity=".1"/></linearGradient>
<clipPath id="cTop"><rect x="0" y="0" width="200" height="134"/></clipPath><clipPath id="cBot"><rect x="0" y="134" width="200" height="66"/></clipPath>`;
const estB=(x,y,s)=>`<g transform="translate(${x} ${y})"><circle r="${s*2.2}" fill="#cfe6ff" opacity=".35" filter="url(#b2)"/><path d="M${-s*5} 0 L${s*5} 0 M0 ${-s*5} L0 ${s*5}" stroke="#e8f3ff" stroke-width="${s*.35}" opacity=".7"/><circle r="${s*.8}" fill="#fff"/></g>`;
const galaxiaHero=()=>SV(galDefs,`<rect width="200" height="200" fill="#04020c"/><rect width="200" height="200" filter="url(#n1)"/><rect width="200" height="200" filter="url(#n2)" opacity=".85"/><rect width="200" height="200" filter="url(#n3)" opacity=".6"/>
  <path d="M40 150 C70 120 90 140 120 100 C140 74 170 80 190 60" stroke="#000" stroke-width="14" fill="none" opacity=".45" filter="url(#b8)"/>${est(120,17,'#fff',.8)}
  <g transform="translate(104 96) rotate(-24)"><ellipse rx="64" ry="20" fill="#b56bff" opacity=".25" filter="url(#b8)"/><path d="M0 0 C20 -6 42 -2 58 10 M0 0 C-20 6 -42 2 -58 -10" stroke="#e7d6ff" stroke-width="6" fill="none" opacity=".35" filter="url(#b4)"/><path d="M0 0 C16 -10 34 -12 50 -6 M0 0 C-16 10 -34 12 -50 6" stroke="#bfe8ff" stroke-width="4" fill="none" opacity=".3" filter="url(#b4)"/><circle r="22" fill="url(#gC)"/></g>
  ${estB(46,58,1.2)}${estB(160,138,1)}${estB(150,40,.8)}${estB(60,160,.9)}${estB(30,104,.7)}`);
const galaxiaSec=()=>SV(galDefs,`<rect width="200" height="200" fill="#04020c"/><rect width="200" height="200" filter="url(#n1)" opacity=".7"/><rect width="200" height="200" filter="url(#n3)" opacity=".5"/>${est(110,41,'#fff',.8)}
  <g transform="rotate(-18 112 120)"><g clip-path="url(#cTop)"><ellipse cx="112" cy="134" rx="62" ry="13" fill="none" stroke="url(#gA)" stroke-width="7" opacity=".85"/><ellipse cx="112" cy="134" rx="52" ry="10" fill="none" stroke="#9a7ad8" stroke-width="2" opacity=".6"/></g></g>
  <circle cx="112" cy="120" r="34" fill="#ff9a6a" opacity=".25" filter="url(#b4)"/><circle cx="112" cy="120" r="30" fill="url(#gP)"/><path d="M84 112 C100 106 124 108 140 114 M83 124 C100 120 124 122 141 128" stroke="#ffcf9a" stroke-width="2" fill="none" opacity=".35"/>
  <g transform="rotate(-18 112 120)"><g clip-path="url(#cBot)"><ellipse cx="112" cy="134" rx="62" ry="13" fill="none" stroke="url(#gA)" stroke-width="7" opacity=".9"/><ellipse cx="112" cy="134" rx="52" ry="10" fill="none" stroke="#9a7ad8" stroke-width="2" opacity=".7"/></g></g>
  <circle cx="52" cy="70" r="6" fill="#9aa8c8"/><path d="M46 70 A6 6 0 0 0 58 70 A6 3 0 0 1 46 70 Z" fill="#14051c" opacity=".6"/>${estB(160,50,1.1)}${estB(40,140,.9)}`);
const galaxiaMini=()=>SV(galDefs,`<rect width="200" height="200" fill="#04020c"/><rect width="200" height="200" filter="url(#n2)"/><rect width="200" height="200" filter="url(#n1)" opacity=".7"/>${est(60,9,'#fff',.9)}${estB(70,70,1.3)}${estB(140,130,1)}`);
/* ---------------- TIGRE ---------------- */
const tigDefs=`<radialGradient id="tF" cx="50%" cy="45%" r="65%"><stop offset="0" stop-color="#ffb04a"/><stop offset=".55" stop-color="#e0700f"/><stop offset="1" stop-color="#7a3000"/></radialGradient>
<radialGradient id="tE" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#fff3a0"/><stop offset=".4" stop-color="#f6b21a"/><stop offset=".85" stop-color="#9a4a00"/><stop offset="1" stop-color="#3a1600"/></radialGradient>
<filter id="rasgo" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="6" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="6" xChannelSelector="R" yChannelSelector="G"/></filter>`;
const listrasT=(seed,n)=>{const r=R(seed);let h='';for(let i=0;i<n;i++){const a=(i/n)*360+r()*14,rad=a*Math.PI/180,l=22+r()*34,w=3.5+r()*5,c=Math.cos(rad),s=Math.sin(rad),x=100+100*c,y=100+100*s,ix=100+(100-l)*c,iy=100+(100-l)*s,nx=-s*w,ny=c*w,cv=(r()-.5)*14;
  h+=`<path d="M${(x+nx).toFixed(1)} ${(y+ny).toFixed(1)} Q${((x+ix)/2+nx*1.3-s*cv).toFixed(1)} ${((y+iy)/2+ny*1.3+c*cv).toFixed(1)} ${ix.toFixed(1)} ${iy.toFixed(1)} Q${((x+ix)/2-nx*.3-s*cv).toFixed(1)} ${((y+iy)/2-ny*.3+c*cv).toFixed(1)} ${(x-nx).toFixed(1)} ${(y-ny).toFixed(1)} Z"/>`}return h};
const tigreBase=seed=>`<rect width="200" height="200" fill="url(#tF)"/><rect width="200" height="200" filter="url(#pelo)" opacity=".28"/><rect width="200" height="200" filter="url(#peloE)" opacity=".3"/><g fill="#120600" filter="url(#rasgo)" opacity=".92">${listrasT(seed,18)}</g>`;
const olhoT=(x,m)=>`<g transform="translate(${x} 100) scale(${m} 1)"><path d="M-20 4 Q-4 -16 20 -2 Q6 14 -20 4 Z" fill="#120600" filter="url(#b1)"/><path d="M-14 3 Q-3 -9 14 -1 Q4 9 -14 3 Z" fill="url(#tE)"/><circle cx="0" cy="1" r="3.6" fill="#0a0300"/><circle cx="-3" cy="-2" r="1.8" fill="#fff"/><circle cx="3" cy="4" r=".9" fill="#fff" opacity=".7"/>
  <path d="M-22 -10 Q-6 -20 18 -12" stroke="#fff6e8" stroke-width="5" fill="none" opacity=".75" filter="url(#b2)"/></g>`;
const tigreHero=()=>SV(tigDefs,`${tigreBase(11)}<ellipse cx="100" cy="102" rx="60" ry="26" fill="#000" opacity=".25" filter="url(#b4)"/>${olhoT(76,1)}${olhoT(124,-1)}<path d="M94 82 L100 96 L106 82" stroke="#120600" stroke-width="3" fill="none" opacity=".8"/>`);
const tigreSec=()=>SV(tigDefs,`${tigreBase(29)}<g transform="rotate(-28 100 100)">${[-18,0,18].map(dx=>`<path d="M${100+dx-5} 46 C${100+dx-2} 80 ${100+dx-3} 120 ${100+dx} 156 C${100+dx+3} 120 ${100+dx+5} 80 ${100+dx+5} 46 Z" fill="#1a0500" filter="url(#rasgo)"/><path d="M${100+dx+4} 50 C${100+dx+4} 84 ${100+dx+2} 122 ${100+dx} 152" stroke="#ff9a3a" stroke-width="1" fill="none" opacity=".6"/>`).join('')}</g>`);
const tigreMini=()=>SV(tigDefs,tigreBase(5));
return {gatinho:{hero:gatinhoHero,sec:gatinhoSec,mini:gatinhoMini},dragao:{hero:dragaoHero,sec:dragaoSec,mini:dragaoMini},lobo:{hero:loboHero,sec:loboSec,mini:loboMini},raposa:{hero:raposaHero,sec:raposaSec,mini:raposaMini},
  caveira:{hero:caveiraHero,sec:caveiraSec,mini:caveiraMini},sakura:{hero:sakuraHero,sec:sakuraSec,mini:sakuraMini},galaxia:{hero:galaxiaHero,sec:galaxiaSec,mini:galaxiaMini},tigre:{hero:tigreHero,sec:tigreSec,mini:tigreMini}}})();
const artCache={};
function artURL(sk,t){const k=sk+'|'+t;if(!artCache[k]){const f=A2[sk]&&A2[sk][t];if(!f)return null;artCache[k]='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(f())}return artCache[k]}
