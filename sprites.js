/* sprites.js — ícones e selos de serviços, desenhados em código (sem imagens externas) */
(function (root) {
  'use strict';
  /* ícones de linha (herdam a cor do texto) */
  const S = {
    coin: '<circle cx="12" cy="12" r="9"/><path d="M14.8 9.2c-.6-.9-1.6-1.3-2.8-1.3-1.600 0-2.800.8-2.800 2.050 0 2.900 5.800 1.300 5.800 4.200 0 1.200-1.300 2-3 2-1.300 0-2.400-.5-3-1.400M12 6.300v11.400"/>',
    heart: '<path d="M12 20s-7.500-4.600-7.500-10A4.300 4.300 0 0 1 12 7.300 4.300 4.300 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/>',
    shield: '<path d="M12 3l7.500 2.800v5.700c0 4.500-3.100 7.900-7.500 9.500-4.400-1.600-7.500-5-7.500-9.500V5.800z"/><path d="M9 12l2.200 2.200L15.200 10"/>',
    star: '<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>',
    flame: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.500M12 17.300v.2"/>',
    chest: '<path d="M4 17l5-5.500 3.500 3L20 7"/><path d="M15 7h5v5"/>',
    bill: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9.500 8h5M9.500 12h5"/>',
    card: '<rect x="3" y="5.500" width="18" height="13" rx="2.500"/><path d="M3 10h18M7 14.800h3"/>',
    wheel: '<circle cx="5.500" cy="16" r="3.500"/><circle cx="18.500" cy="16" r="3.500"/><path d="M5.500 16l4-6h5.500l3.500 6M9.500 10l3 6h-7M13.500 6.500H16l1 3.500"/>',
    tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8.500 20.500h7M10.500 8.800v4.400l3.700-2.200z"/>',
    wifi: '<path d="M3 9.500a13 13 0 0 1 18 0M6.200 13a8.500 8.500 0 0 1 11.600 0M9.300 16.300a4 4 0 0 1 5.400 0"/><path d="M12 19.500v.1"/>',
    drop: '<path d="M5 20V5.500A1.500 1.500 0 0 1 6.500 4h6A1.500 1.500 0 0 1 14 5.500V20M3.500 20h12M7.500 8h4M14 11h1.500a1.500 1.500 0 0 1 1.500 1.500V16a1.500 1.500 0 0 0 3 0V9l-3-3"/>',
    dice: '<path d="M4 11h13v4.500a4.500 4.500 0 0 1-4.500 4.500h-4A4.500 4.500 0 0 1 4 15.500zM17 12.500h1.500a2.300 2.300 0 0 1 0 4.600H17M8 4v3.500M12.500 4v3.500"/>',
    gift: '<rect x="4" y="11" width="16" height="9.500" rx="1.500"/><path d="M3 7.500h18V11H3zM12 7.500v13M12 7.500S10.800 3 8.300 3a2.200 2.200 0 0 0 0 4.500zM12 7.500S13.200 3 15.700 3a2.200 2.200 0 0 1 0 4.500z"/>',
    sprout: '<path d="M3 4h2.500l2.300 11h9.700L20 7.500H6.300"/><circle cx="9" cy="19" r="1.300"/><circle cx="16.500" cy="19" r="1.300"/>',
    gear: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    casa: '<path d="M4 11l8-7 8 7v8.500a1 1 0 0 1-1 1h-4.500V15h-5v5.500H5a1 1 0 0 1-1-1z"/>',
    esq: '<path d="M14.500 6l-6 6 6 6"/>',
    dir: '<path d="M9.500 6l6 6-6 6"/>',
    dado: '<rect x="4.500" y="3" width="15" height="18" rx="2.500"/><path d="M8 7h8v3H8zM8.300 14v.1M12 14v.1M15.700 14v.1M8.300 17.300v.1M12 17.300v.1M15.700 17.300v.1"/>',
    barras: '<path d="M4 17l5-5.500 3.500 3L20 7"/><path d="M15 7h5v5"/>',
    cartao: '<rect x="3" y="5.500" width="18" height="13" rx="2.500"/><path d="M3 10h18M7 14.800h3"/>',
    conta: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9.500 8h5M9.500 12h5"/>',
    trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5v1.500A3.500 3.500 0 0 0 8 11M16 6h3.500v1.500A3.500 3.500 0 0 1 16 11M12 14v3.500M8.500 20.500h7M10 17.500h4v3h-4z"/>',
    crown: '<path d="M4 8l4 3.500L12 5l4 6.500L20 8l-1.500 10h-13zM6 20.800h12"/>',
    diamond: '<path d="M7 4h10l4 5.500L12 20.500 3 9.500zM3 9.500h18M9 9.500l3 11 3-11M7 4l2 5.500L12 4l3 5.500L17 4"/>',
    castelo: '<path d="M4 20V6h3v3h3V6h4v3h3V6h3v14zM10 20v-4a2 2 0 0 1 4 0v4"/>',
    rocket: '<path d="M12 3c3.500 2.500 5 6 4 11.500H8C7 9 8.500 5.500 12 3zM8 12l-3 3v3.500l3.500-1.500M16 12l3 3v3.500L15.500 17M12 18v3"/><circle cx="12" cy="9.500" r="1.600"/>',
    leaf: '<path d="M5 19C4 10 9 5 20 4c0 10-4.500 15.500-13 14M5 20c2-5 5-8 9.500-10"/>',
    bolt: '<path d="M13 3L5 13.500h6L10.500 21 19 10h-6z"/>',
    flag: '<path d="M6 21V4M6 5h12l-2.500 4L18 13H6"/>',
    brain: '<path d="M12 3.500a6 6 0 0 1 3.500 10.900V17h-7v-2.600A6 6 0 0 1 12 3.500zM9.500 20.500h5"/>',
    lock: '<rect x="5" y="10.500" width="14" height="10" rx="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500M12 14.500v2.500"/>',
    bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 17.800h2"/>',
    fogo: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2.500 1.200-4.200 2.700-5.400.2 1.700 1 2.700 2 3.100C10 8.500 10.500 5.500 12 3z"/>',
    onda: '<path d="M3 9c3-3 6-3 9 0s6 3 9 0M3 15c3-3 6-3 9 0s6 3 9 0"/>',
    hero: '',
  };
  const TAM = { 2: 18, 3: 24, 4: 26, 5: 34, 6: 40 };
  function spr(nome, escala, cls) {
    if (!S[nome]) return '';
    const t = TAM[escala || 3] || 24;
    return '<svg class="spr ' + (cls || '') + '" viewBox="0 0 24 24" width="' + t + '" height="' + t + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + S[nome] + '</svg>';
  }

  /* logos: selo colorido (marcas não são baixadas; o usuário pode subir a foto real) */
  const LOGOS = {
    claude: { nome: 'Claude', bg: '#D97757', fg: '#2b1208', t: '✳' },
    prime: { nome: 'Amazon Prime + Prime Video', bg: '#1A98FF', fg: '#06121f', t: 'prime', preco: 19.9 },
    netflix: { nome: 'Netflix', bg: '#141414', fg: '#E50914', t: 'N' },
    spotify: { nome: 'Spotify', bg: '#1DB954', fg: '#06150b', t: 'S' },
    disney: { nome: 'Disney+', bg: '#0F2D8C', fg: '#ffffff', t: 'D+' },
    max: { nome: 'Max', bg: '#0B1FD6', fg: '#ffffff', t: 'max' },
    youtube: { nome: 'YouTube Premium', bg: '#FF0000', fg: '#ffffff', t: '▶' },
    globoplay: { nome: 'Globoplay', bg: '#F2503A', fg: '#ffffff', t: 'G' },
    apple: { nome: 'Apple TV+', bg: '#101010', fg: '#ffffff', t: 'tv' },
    crunchyroll: { nome: 'Crunchyroll', bg: '#F47521', fg: '#1d0d03', t: 'C' },
    paramount: { nome: 'Paramount+', bg: '#0064FF', fg: '#ffffff', t: 'P+' },
    deezer: { nome: 'Deezer', bg: '#EF5466', fg: '#2a0a10', t: 'd' },
    outro: { nome: 'Outro serviço', bg: '#5b6b73', fg: '#ffffff', t: '?' },
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function logo(it, tam) {
    const t = tam || 44;
    if (it.img) return '<span class="logo" style="width:' + t + 'px;height:' + t + 'px"><img src="' + esc(it.img) + '" alt=""></span>';
    const L = LOGOS[it.logo] || { bg: '#5b6b73', fg: '#fff', t: (it.nome || '?').trim().charAt(0).toUpperCase() };
    const sm = L.t.length > 2 ? 'sm' : '';
    return '<span class="logo ' + sm + '" style="width:' + t + 'px;height:' + t + 'px;background:' + L.bg + ';color:' + L.fg + '">' + esc(L.t) + '</span>';
  }

  root.Sprites = { S, spr, LOGOS, logo, esc };
})(typeof window !== 'undefined' ? window : globalThis);
