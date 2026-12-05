/* =========================================================
   CLIMA NOA · Códigos del clima e íconos SVG animados
   Open-Meteo usa los códigos WMO (estándar meteorológico internacional).
   Acá los traducimos a: descripción en español, ícono y tipo de fondo.
   ========================================================= */

const CODIGOS_WMO = {
  0: { desc: 'Despejado', icono: 'sol', fondo: 'despejado' },
  1: { desc: 'Mayormente despejado', icono: 'sol-nubes', fondo: 'despejado' },
  2: { desc: 'Parcialmente nublado', icono: 'sol-nubes', fondo: 'nublado' },
  3: { desc: 'Nublado', icono: 'nubes', fondo: 'nublado' },
  45: { desc: 'Niebla', icono: 'niebla', fondo: 'niebla' },
  48: { desc: 'Niebla con escarcha', icono: 'niebla', fondo: 'niebla' },
  51: { desc: 'Llovizna leve', icono: 'llovizna', fondo: 'lluvia' },
  53: { desc: 'Llovizna', icono: 'llovizna', fondo: 'lluvia' },
  55: { desc: 'Llovizna intensa', icono: 'llovizna', fondo: 'lluvia' },
  56: { desc: 'Llovizna helada', icono: 'llovizna', fondo: 'lluvia' },
  57: { desc: 'Llovizna helada intensa', icono: 'llovizna', fondo: 'lluvia' },
  61: { desc: 'Lluvia leve', icono: 'lluvia', fondo: 'lluvia' },
  63: { desc: 'Lluvia', icono: 'lluvia', fondo: 'lluvia' },
  65: { desc: 'Lluvia intensa', icono: 'lluvia', fondo: 'lluvia' },
  66: { desc: 'Lluvia helada', icono: 'lluvia', fondo: 'lluvia' },
  67: { desc: 'Lluvia helada intensa', icono: 'lluvia', fondo: 'lluvia' },
  71: { desc: 'Nevada leve', icono: 'nieve', fondo: 'nieve' },
  73: { desc: 'Nevada', icono: 'nieve', fondo: 'nieve' },
  75: { desc: 'Nevada intensa', icono: 'nieve', fondo: 'nieve' },
  77: { desc: 'Granos de nieve', icono: 'nieve', fondo: 'nieve' },
  80: { desc: 'Chaparrones leves', icono: 'lluvia', fondo: 'lluvia' },
  81: { desc: 'Chaparrones', icono: 'lluvia', fondo: 'lluvia' },
  82: { desc: 'Chaparrones fuertes', icono: 'lluvia', fondo: 'tormenta' },
  85: { desc: 'Chaparrones de nieve', icono: 'nieve', fondo: 'nieve' },
  86: { desc: 'Chaparrones de nieve fuertes', icono: 'nieve', fondo: 'nieve' },
  95: { desc: 'Tormenta eléctrica', icono: 'tormenta', fondo: 'tormenta' },
  96: { desc: 'Tormenta con granizo', icono: 'tormenta', fondo: 'tormenta' },
  99: { desc: 'Tormenta fuerte con granizo', icono: 'tormenta', fondo: 'tormenta' },
};

// Devuelve la info de un código; si llega uno desconocido usamos "nublado"
function infoClima(codigo, esDeDia = true) {
  const info = CODIGOS_WMO[codigo] || { desc: 'Sin datos', icono: 'nubes', fondo: 'nublado' };
  // De noche cambiamos el sol por la luna
  let icono = info.icono;
  if (!esDeDia && icono === 'sol') icono = 'luna';
  if (!esDeDia && icono === 'sol-nubes') icono = 'luna-nubes';
  return { ...info, icono };
}

/* ---------- Piezas de SVG reutilizables ---------- */
// Cada pieza tiene una clase que CSS anima (girar, flotar, caer, titilar)
const piezas = {
  sol: (cx = 32, cy = 32, r = 11) => `
    <g class="i-sol">
      <g class="i-rayos" style="transform-origin:${cx}px ${cy}px">
        ${Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          const x1 = cx + Math.cos(a) * (r + 5), y1 = cy + Math.sin(a) * (r + 5);
          const x2 = cx + Math.cos(a) * (r + 10), y2 = cy + Math.sin(a) * (r + 10);
          return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
        }).join('')}
      </g>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#g-sol)"/>
    </g>`,
  luna: (cx = 32, cy = 30) => `
    <g class="i-luna">
      <path d="M${cx + 8} ${cy + 11}A13 13 0 1 1 ${cx - 2} ${cy - 13}a10 10 0 0 0 10 24Z" fill="url(#g-luna)"/>
      <circle class="i-estrella" cx="${cx + 14}" cy="${cy - 12}" r="1.6" fill="#fff"/>
      <circle class="i-estrella i-estrella--2" cx="${cx + 18}" cy="${cy - 2}" r="1.1" fill="#fff"/>
    </g>`,
  nube: (x = 0, y = 0, s = 1, clase = '', fill = 'url(#g-nube)') => `
    <path class="i-nube ${clase}" transform="translate(${x} ${y}) scale(${s})"
      d="M18 46h28a10 10 0 0 0 0-20 14 14 0 0 0-26.6 4.3A8 8 0 0 0 18 46Z" fill="${fill}"/>`,
  gotas: (n = 3, clase = 'i-gota') => Array.from({ length: n }, (_, i) =>
    `<line class="${clase}" style="animation-delay:${(i * 0.25).toFixed(2)}s" x1="${22 + i * 9}" y1="50" x2="${20 + i * 9}" y2="56"/>`).join(''),
  copos: () => [22, 32, 42].map((x, i) =>
    `<circle class="i-copo" style="animation-delay:${i * 0.4}s" cx="${x}" cy="52" r="2.2"/>`).join(''),
};

// Gradientes compartidos por todos los íconos (los ids deben ser únicos por SVG,
// por eso cada ícono recibe un sufijo)
const defs = (id) => `
  <defs>
    <radialGradient id="g-sol${id}" cx=".35" cy=".35"><stop offset="0" stop-color="#FFE27A"/><stop offset="1" stop-color="#FF9F2E"/></radialGradient>
    <linearGradient id="g-luna${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF6D8"/><stop offset="1" stop-color="#C9D2FF"/></linearGradient>
    <linearGradient id="g-nube${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D5DEEF"/></linearGradient>
    <linearGradient id="g-nube-osc${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B9C3D6"/><stop offset="1" stop-color="#7E8AA3"/></linearGradient>
  </defs>`;

let contadorIconos = 0;

// Crea el SVG completo de un ícono. "tamaño" es solo para el atributo (CSS puede cambiarlo).
function iconoSVG(tipo, etiqueta = '') {
  const id = ++contadorIconos;
  let cuerpo = '';
  switch (tipo) {
    case 'sol': cuerpo = piezas.sol(); break;
    case 'luna': cuerpo = piezas.luna(); break;
    case 'sol-nubes': cuerpo = piezas.sol(24, 24, 9) + piezas.nube(6, 4, 0.95, 'i-flota'); break;
    case 'luna-nubes': cuerpo = piezas.luna(26, 24) + piezas.nube(6, 6, 0.95, 'i-flota'); break;
    case 'nubes': cuerpo = piezas.nube(-6, -6, 0.8, 'i-flota i-flota--lenta', 'url(#g-nube-osc)') + piezas.nube(4, 2, 0.95, 'i-flota'); break;
    case 'niebla': cuerpo = piezas.nube(2, -6, 0.95, 'i-flota') +
      '<g class="i-niebla"><line x1="12" y1="48" x2="52" y2="48"/><line x1="18" y1="55" x2="46" y2="55"/></g>'; break;
    case 'llovizna': cuerpo = piezas.nube(2, -8, 0.95, 'i-flota') + piezas.gotas(3, 'i-gota i-gota--fina'); break;
    case 'lluvia': cuerpo = piezas.nube(-4, -12, 0.8, 'i-flota i-flota--lenta', 'url(#g-nube-osc)') + piezas.nube(2, -8, 0.95, 'i-flota') + piezas.gotas(4); break;
    case 'tormenta': cuerpo = piezas.nube(2, -8, 0.95, 'i-flota', 'url(#g-nube-osc)') +
      '<path class="i-rayo" d="M33 40l-6 10h6l-3 9 9-12h-6l4-7Z" fill="#FFD43B"/>' + piezas.gotas(2); break;
    case 'nieve': cuerpo = piezas.nube(2, -8, 0.95, 'i-flota') + piezas.copos(); break;
    default: cuerpo = piezas.nube(2, 0, 0.95);
  }
  // Reemplazamos los ids genéricos por ids únicos (si dos SVG comparten id, el navegador se confunde)
  cuerpo = cuerpo.replace(/url\(#(g-[a-z-]+)\)/g, `url(#$1${id})`);
  const accesible = etiqueta ? `role="img" aria-label="${etiqueta}"` : 'aria-hidden="true"';
  return `<svg class="icono icono--${tipo}" viewBox="0 0 64 64" ${accesible}>${defs(id)}${cuerpo}</svg>`;
}
