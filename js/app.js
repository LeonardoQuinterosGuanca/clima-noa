/* =========================================================
   CLIMA NOA · Lógica de la interfaz
   Usa las funciones de api.js (datos) e iconos.js (íconos).
   ========================================================= */

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const CLAVE_STORAGE = 'clima-noa:ultima-ciudad';
const CIUDAD_INICIAL = { nombre: 'Salta', region: 'Salta, Argentina', lat: -24.7859, lon: -65.4117 };

// Estado de la app: lo que necesitamos recordar entre una acción y otra
const estado = {
  ciudad: null,          // ciudad que se está mostrando
  horas: [],             // datos del gráfico (para redibujarlo al cambiar el tamaño)
  tempMostrada: 0,       // para que el contador arranque desde el valor anterior
  ultimaAccion: null,    // qué reintentar si hubo un error
};

/* ---------- Formatos de fecha y hora en español ---------- */
// La API devuelve horas locales de la ciudad como texto: "2026-12-05T14:00"
const aFecha = (texto) => new Date(texto);
// hourCycle 'h23' = formato de 24 horas (15:00 en vez de 03:00 p. m.)
const fmtHora = (texto) => aFecha(texto).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const capitalizar = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fmtDia = (texto) => aFecha(`${texto}T12:00`).toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '');
const fmtFechaLarga = (texto) => aFecha(texto).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
const puntosCardinales = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const direccion = (grados) => puntosCardinales[Math.round(grados / 45) % 8];

/* =========================================================
   1. CARGAR UNA CIUDAD (el corazón de la app)
   ========================================================= */
async function cargarCiudad(ciudad) {
  estado.ultimaAccion = () => cargarCiudad(ciudad);
  mostrarCargando(true);
  marcarChipActivo(ciudad);

  try {
    // "await" espera la respuesta sin bloquear la página (ver explicación en api.js)
    const datos = await obtenerClima(ciudad.lat, ciudad.lon);
    estado.ciudad = ciudad;
    render(datos, ciudad);
    guardarCiudad(ciudad);
    ocultarError();
  } catch (err) {
    console.error(err);
    mostrarError(err.message);
  } finally {
    // "finally" se ejecuta siempre, haya salido bien o mal
    mostrarCargando(false);
  }
}

/* =========================================================
   2. RENDER: pasar los datos a la pantalla
   ========================================================= */
function render(datos, ciudad) {
  const { current: actual, daily: diario, hourly: horario } = datos;
  const esDeDia = actual.is_day === 1;
  const info = infoClima(actual.weather_code, esDeDia);

  // --- Fondo según clima y hora ---
  cambiarFondo(info.fondo, esDeDia);

  // --- Tarjeta principal ---
  $('#city').textContent = ciudad.nombre;
  $('#region').textContent = ciudad.region;
  $('#local-time').textContent = `${capitalizar(fmtFechaLarga(actual.time))} · ${fmtHora(actual.time)} h`;
  $('#now-icon').innerHTML = iconoSVG(info.icono, info.desc);
  $('#desc').textContent = info.desc;
  $('#range').innerHTML = `Máx. <strong>${Math.round(diario.temperature_2m_max[0])}°</strong> · Mín. <strong>${Math.round(diario.temperature_2m_min[0])}°</strong>`;
  animarNumero($('#temp'), estado.tempMostrada, Math.round(actual.temperature_2m));
  estado.tempMostrada = Math.round(actual.temperature_2m);
  document.title = `${Math.round(actual.temperature_2m)}° ${ciudad.nombre} · Clima NOA`;

  // --- Sensación térmica ---
  const sensacion = Math.round(actual.apparent_temperature);
  const diferencia = sensacion - Math.round(actual.temperature_2m);
  $('#feels').textContent = `${sensacion}°`;
  $('#feels-hint').textContent = diferencia === 0 ? 'Igual a la temperatura real'
    : diferencia > 0 ? `Se siente ${diferencia}° más cálido` : `Se siente ${Math.abs(diferencia)}° más frío`;

  // --- Humedad (la barra usa transform: scaleX, que es barato de animar) ---
  $('#humidity').textContent = `${actual.relative_humidity_2m}%`;
  $('#humidity-bar').style.transform = `scaleX(${actual.relative_humidity_2m / 100})`;

  // --- Viento: la flecha apunta hacia donde VA el viento (+180°) ---
  $('#wind').innerHTML = `${Math.round(actual.wind_speed_10m)} <small>km/h</small>`;
  $('#wind-dir').textContent = `Desde el ${direccion(actual.wind_direction_10m)} (${actual.wind_direction_10m}°)`;
  $('#wind-arrow').style.transform = `translate(-50%, -50%) rotate(${actual.wind_direction_10m + 180}deg)`;

  // --- Sol y UV ---
  $('#sun').innerHTML = `↑ ${fmtHora(diario.sunrise[0])} <span>·</span> ↓ ${fmtHora(diario.sunset[0])}`;
  const uv = Math.round(diario.uv_index_max[0]);
  const nivelUV = uv <= 2 ? 'bajo' : uv <= 5 ? 'moderado' : uv <= 7 ? 'alto' : uv <= 10 ? 'muy alto' : 'extremo';
  $('#uv').textContent = `Índice UV máx.: ${uv} (${nivelUV})`;

  // --- Próximas 24 horas: buscamos la hora actual dentro del array horario ---
  const horaActual = actual.time.slice(0, 13); // "2026-12-05T14"
  let inicio = horario.time.findIndex((t) => t.startsWith(horaActual));
  if (inicio < 0) inicio = 0;
  estado.horas = horario.time.slice(inicio, inicio + 25).map((t, i) => ({
    hora: t.slice(11, 13),
    temp: horario.temperature_2m[inicio + i],
    lluvia: horario.precipitation_probability[inicio + i],
    info: infoClima(horario.weather_code[inicio + i], horario.is_day[inicio + i] === 1),
  }));
  dibujarGrafico(estado.horas, true);

  // --- Pronóstico de 7 días ---
  const minSemana = Math.min(...diario.temperature_2m_min);
  const maxSemana = Math.max(...diario.temperature_2m_max);
  $('#week').innerHTML = diario.time.map((dia, i) => {
    const d = infoClima(diario.weather_code[i], true);
    const min = Math.round(diario.temperature_2m_min[i]);
    const max = Math.round(diario.temperature_2m_max[i]);
    // Barra de rango: ubica el min/max del día dentro del rango de toda la semana
    const desde = ((diario.temperature_2m_min[i] - minSemana) / (maxSemana - minSemana || 1)) * 100;
    const hasta = ((diario.temperature_2m_max[i] - minSemana) / (maxSemana - minSemana || 1)) * 100;
    return `
      <li class="day tilt" style="--i:${i}">
        <p class="day__name">${i === 0 ? 'Hoy' : fmtDia(dia)}</p>
        <div class="day__icon">${iconoSVG(d.icono, d.desc)}</div>
        <p class="day__rain" title="Probabilidad de lluvia">💧 ${diario.precipitation_probability_max[i] ?? 0}%</p>
        <div class="day__temps">
          <span class="day__max">${max}°</span>
          <span class="day__range" aria-hidden="true"><span style="left:${desde}%;right:${100 - hasta}%"></span></span>
          <span class="day__min">${min}°</span>
        </div>
      </li>`;
  }).join('');

  // Animación de entrada de las tarjetas del pronóstico
  $$('#week .day').forEach((el) => el.classList.add('is-entering'));
}

/* =========================================================
   3. CONTADOR ANIMADO de la temperatura
   ========================================================= */
function animarNumero(el, desde, hasta, duracion = 1200) {
  if (reduceMotion) { el.textContent = hasta; return; }
  const inicio = performance.now();
  const paso = (ahora) => {
    const t = Math.min((ahora - inicio) / duracion, 1);
    const suave = 1 - Math.pow(1 - t, 4); // easeOutQuart: frena suavemente al final
    el.textContent = Math.round(desde + (hasta - desde) * suave);
    if (t < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

/* =========================================================
   4. GRÁFICO SVG de temperatura por hora
   ========================================================= */
// Convierte una lista de puntos en una curva suave (Catmull-Rom → curvas Bézier)
function curvaSuave(puntos) {
  let d = `M${puntos[0].x},${puntos[0].y}`;
  for (let i = 0; i < puntos.length - 1; i++) {
    const p0 = puntos[i - 1] || puntos[i];
    const p1 = puntos[i];
    const p2 = puntos[i + 1];
    const p3 = puntos[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

function dibujarGrafico(horas, animar = false) {
  const cont = $('#chart');
  if (!horas.length) return;
  const W = cont.clientWidth;
  const H = W < 500 ? 200 : 240;
  const pad = { l: 16, r: 16, t: 34, b: 52 };
  const temps = horas.map((h) => h.temp);
  const min = Math.min(...temps) - 2;
  const max = Math.max(...temps) + 2;

  // Escalas: convierten un dato (hora, temperatura) en una coordenada (x, y) en píxeles
  const paso = (W - pad.l - pad.r) / (horas.length - 1);
  const x = (i) => pad.l + i * paso;
  const y = (t) => pad.t + (1 - (t - min) / (max - min)) * (H - pad.t - pad.b);
  const puntos = horas.map((h, i) => ({ x: x(i), y: y(h.temp) }));
  const linea = curvaSuave(puntos);
  const base = H - pad.b;
  const area = `${linea} L${x(horas.length - 1)},${base} L${x(0)},${base} Z`;

  // En pantallas chicas mostramos etiquetas cada 4 horas; si no, cada 3
  const cada = W < 500 ? 4 : 3;
  const etiquetas = horas.map((h, i) => (i % cada === 0 ? `
      <text class="chart__temp" x="${x(i)}" y="${y(h.temp) - 12}">${Math.round(h.temp)}°</text>
      <circle class="chart__dot" cx="${x(i)}" cy="${y(h.temp)}" r="3.5" style="--i:${i / cada}"/>
      <text class="chart__hour" x="${x(i)}" y="${H - 14}">${i === 0 ? 'Ahora' : `${h.hora} h`}</text>` : '')).join('');

  cont.innerHTML = `
    <svg class="chart__svg ${animar && !reduceMotion ? 'is-animating' : ''}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img"
         aria-label="Temperatura de las próximas 24 horas: entre ${Math.round(min + 2)} y ${Math.round(max - 2)} grados">
      <defs>
        <linearGradient id="chart-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="var(--chart-1)" stop-opacity=".45"/>
          <stop offset="1" stop-color="var(--chart-1)" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="chart-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="var(--chart-1)"/>
          <stop offset="1" stop-color="var(--chart-2)"/>
        </linearGradient>
      </defs>
      <line class="chart__base" x1="${pad.l}" x2="${W - pad.r}" y1="${base}" y2="${base}"/>
      <path class="chart__area" d="${area}" fill="url(#chart-area)"/>
      <path class="chart__line" d="${linea}" stroke="url(#chart-line)"/>
      ${etiquetas}
      <line class="chart__guide" id="chart-guide" x1="0" x2="0" y1="${pad.t - 10}" y2="${base}"/>
      <circle class="chart__cursor" id="chart-cursor" r="6"/>
    </svg>
    <div class="chart__tip glass" id="chart-tip" hidden></div>`;

  // Efecto "se dibuja la línea": el trazo tiene un guion tan largo como la línea
  // y lo desplazamos (dashoffset) de "todo oculto" a 0
  const path = $('.chart__line', cont);
  const largo = path.getTotalLength();
  path.style.setProperty('--largo', largo);

  // --- Interacción: tooltip que sigue al puntero ---
  const svg = $('svg', cont);
  const guia = $('#chart-guide');
  const cursor = $('#chart-cursor');
  const tip = $('#chart-tip');

  const mover = (e) => {
    const r = svg.getBoundingClientRect();
    const i = Math.max(0, Math.min(horas.length - 1, Math.round((e.clientX - r.left - pad.l) / paso)));
    const h = horas[i];
    guia.setAttribute('x1', x(i)); guia.setAttribute('x2', x(i));
    cursor.setAttribute('cx', x(i)); cursor.setAttribute('cy', y(h.temp));
    svg.classList.add('is-hover');
    tip.hidden = false;
    tip.innerHTML = `<strong>${i === 0 ? 'Ahora' : `${h.hora}:00 h`}</strong>${Math.round(h.temp)}° · ${h.info.desc}<br><small>💧 ${h.lluvia ?? 0}% de lluvia</small>`;
    // Ubicamos el tooltip sin que se salga del gráfico
    const tx = Math.min(Math.max(x(i) - tip.offsetWidth / 2, 0), W - tip.offsetWidth);
    tip.style.transform = `translate(${tx}px, ${Math.max(y(h.temp) - tip.offsetHeight - 18, 0)}px)`;
  };
  const salir = () => { svg.classList.remove('is-hover'); tip.hidden = true; };
  svg.addEventListener('pointermove', mover);
  svg.addEventListener('pointerdown', mover);
  svg.addEventListener('pointerleave', salir);
}

/* =========================================================
   5. FONDO ANIMADO según clima y hora
   ========================================================= */
function cambiarFondo(fondo, esDeDia) {
  const momento = esDeDia ? 'dia' : 'noche';
  if (document.body.dataset.weather === fondo && document.body.dataset.time === momento && $('#sky-fx').childElementCount) return;

  // Fundido entre dos capas: la oculta toma el nuevo degradado y aparece encima
  const visible = $('.sky__layer.is-visible');
  const oculta = $$('.sky__layer').find((l) => l !== visible);
  oculta.dataset.sky = `${fondo}-${momento}`;
  oculta.classList.add('is-visible');
  visible.classList.remove('is-visible');

  document.body.dataset.weather = fondo;
  document.body.dataset.time = momento;

  // Efectos: gotas de lluvia, copos o estrellas (elementos que CSS anima con transform)
  const fx = $('#sky-fx');
  let html = '';
  const azar = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
  if (fondo === 'lluvia' || fondo === 'tormenta') {
    html = Array.from({ length: 70 }, () =>
      `<i class="drop" style="left:${azar(0, 100)}%;animation-delay:-${azar(0, 2)}s;animation-duration:${azar(0.6, 1.1)}s;opacity:${azar(0.2, 0.6)}"></i>`).join('');
    if (fondo === 'tormenta') html += '<i class="flash"></i>';
  } else if (fondo === 'nieve') {
    html = Array.from({ length: 50 }, () =>
      `<i class="flake" style="left:${azar(0, 100)}%;animation-delay:-${azar(0, 10)}s;animation-duration:${azar(6, 12)}s;--s:${azar(0.5, 1.2)}"></i>`).join('');
  } else if (!esDeDia) {
    html = Array.from({ length: 80 }, () =>
      `<i class="star" style="left:${azar(0, 100)}%;top:${azar(0, 70)}%;animation-delay:-${azar(0, 4)}s;--s:${azar(0.4, 1)}"></i>`).join('');
  }
  fx.innerHTML = html;
}

/* =========================================================
   6. CARGA Y ERRORES
   ========================================================= */
function mostrarCargando(si) {
  const panel = $('#dashboard');
  panel.classList.toggle('is-loading', si);
  panel.setAttribute('aria-busy', String(si));
}

const MENSAJES_ERROR = {
  SIN_CONEXION: ['Sin conexión', 'Parece que no hay internet. Revisá tu conexión y volvé a intentar.'],
  GEO_DENEGADA: ['Ubicación bloqueada', 'No diste permiso para usar tu ubicación. Podés habilitarlo desde el candado de la barra de direcciones, o buscar tu ciudad.'],
  GEO_FALLO: ['No pudimos ubicarte', 'El navegador no pudo obtener tu ubicación. Probá de nuevo o buscá tu ciudad.'],
  GEO_NO_SOPORTADA: ['Función no disponible', 'Tu navegador no permite obtener la ubicación. Buscá tu ciudad en el buscador.'],
};

function mostrarError(codigo) {
  const [titulo, mensaje] = MENSAJES_ERROR[codigo] || ['Algo se nubló', 'El servicio del clima no respondió como esperábamos. Intentá de nuevo en unos segundos.'];
  $('#error-title').textContent = titulo;
  $('#error-msg').textContent = mensaje;
  $('#error').hidden = false;
  // Si es la primera carga y no hay datos para mostrar, ocultamos el panel
  $('#dashboard').hidden = !estado.ciudad;
}
function ocultarError() {
  $('#error').hidden = true;
  $('#dashboard').hidden = false;
}

/* =========================================================
   7. LOCALSTORAGE: recordar la última ciudad
   ========================================================= */
function guardarCiudad(ciudad) {
  // localStorage solo guarda texto: convertimos el objeto a JSON
  try { localStorage.setItem(CLAVE_STORAGE, JSON.stringify(ciudad)); } catch (e) { /* modo privado: no pasa nada */ }
}
function leerCiudadGuardada() {
  try {
    const guardada = JSON.parse(localStorage.getItem(CLAVE_STORAGE));
    return guardada && typeof guardada.lat === 'number' ? guardada : null;
  } catch (e) { return null; }
}

/* =========================================================
   8. BUSCADOR CON AUTOCOMPLETADO
   ========================================================= */
function initBuscador() {
  const input = $('#search-input');
  const lista = $('#suggestions');
  let resultados = [];
  let activo = -1;
  let temporizador = null;
  let controlador = null; // AbortController: cancela la búsqueda anterior si el usuario sigue escribiendo

  const cerrar = () => {
    lista.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    activo = -1;
  };

  // Resalta en negrita la parte del nombre que coincide con lo escrito
  const resaltar = (nombre, texto) => {
    const i = nombre.toLowerCase().indexOf(texto.toLowerCase());
    if (i < 0) return nombre;
    return `${nombre.slice(0, i)}<mark>${nombre.slice(i, i + texto.length)}</mark>${nombre.slice(i + texto.length)}`;
  };

  const pintar = (texto) => {
    if (!resultados.length) {
      lista.innerHTML = `<li class="search__empty">No encontramos "${texto.replace(/</g, '&lt;')}"</li>`;
    } else {
      lista.innerHTML = resultados.map((c, i) => `
        <li id="sug-${i}" role="option" aria-selected="${i === activo}" data-i="${i}" style="--i:${i}">
          <span>${resaltar(c.nombre, texto)}</span><small>${c.region}</small>
        </li>`).join('');
    }
    lista.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };

  const elegir = (i) => {
    const c = resultados[i];
    if (!c) return;
    input.value = '';
    cerrar();
    input.blur();
    cargarCiudad(c);
  };

  input.addEventListener('input', () => {
    const texto = input.value.trim();
    clearTimeout(temporizador);
    if (texto.length < 2) { cerrar(); return; }
    // "Debounce": esperamos 300 ms sin teclear antes de llamar a la API (menos pedidos)
    temporizador = setTimeout(async () => {
      controlador?.abort();
      controlador = new AbortController();
      lista.innerHTML = '<li class="search__empty"><span class="spinner"></span> Buscando…</li>';
      lista.hidden = false;
      try {
        resultados = await buscarCiudades(texto, controlador.signal);
        activo = -1;
        pintar(texto);
      } catch (err) {
        if (err.name !== 'AbortError') {
          lista.innerHTML = '<li class="search__empty">No se pudo buscar. Revisá tu conexión.</li>';
        }
      }
    }, 300);
  });

  // Navegación con teclado dentro de la lista
  input.addEventListener('keydown', (e) => {
    if (lista.hidden || !resultados.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      activo = (activo + (e.key === 'ArrowDown' ? 1 : -1) + resultados.length) % resultados.length;
      $$('[role="option"]', lista).forEach((li, i) => li.setAttribute('aria-selected', String(i === activo)));
      input.setAttribute('aria-activedescendant', `sug-${activo}`);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      elegir(activo >= 0 ? activo : 0);
    } else if (e.key === 'Escape') {
      cerrar();
    }
  });

  // pointerdown (no click) para elegir antes de que el input pierda el foco
  lista.addEventListener('pointerdown', (e) => {
    const li = e.target.closest('[role="option"]');
    if (li) { e.preventDefault(); elegir(Number(li.dataset.i)); }
  });
  input.addEventListener('blur', () => setTimeout(cerrar, 120));

  // Atajo: "/" enfoca el buscador (como en GitHub o YouTube)
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== input) {
      e.preventDefault();
      input.focus();
    }
  });
}

/* =========================================================
   9. CIUDADES RÁPIDAS Y GEOLOCALIZACIÓN
   ========================================================= */
function marcarChipActivo(ciudad) {
  $$('.chip').forEach((chip) => {
    const igual = Math.abs(Number(chip.dataset.lat) - ciudad.lat) < 0.01 && Math.abs(Number(chip.dataset.lon) - ciudad.lon) < 0.01;
    chip.setAttribute('aria-pressed', String(igual));
  });
}

function initAccesos() {
  $$('.chip').forEach((chip) => chip.addEventListener('click', () => {
    cargarCiudad({ nombre: chip.dataset.city, region: chip.dataset.region, lat: Number(chip.dataset.lat), lon: Number(chip.dataset.lon) });
  }));

  const geo = $('#geo-btn');
  geo.addEventListener('click', async () => {
    geo.classList.add('is-loading');
    geo.disabled = true;
    try {
      const { lat, lon } = await obtenerUbicacion();
      await cargarCiudad({ nombre: 'Mi ubicación', region: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`, lat, lon });
    } catch (err) {
      estado.ultimaAccion = () => geo.click();
      mostrarError(err.message);
    } finally {
      geo.classList.remove('is-loading');
      geo.disabled = false;
    }
  });

  $('#retry').addEventListener('click', () => estado.ultimaAccion?.());
}

/* =========================================================
   10. MICROINTERACCIONES: tilt 3D y botón magnético
   (versión sin librerías: actualizamos variables CSS y el CSS hace el transform)
   ========================================================= */
function initEfectos() {
  if (!finePointer || reduceMotion) return;

  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest('.tilt');
    if (!card) return;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    card.style.setProperty('--rx', `${(-py * 10).toFixed(2)}deg`);
    card.style.setProperty('--ry', `${(px * 10).toFixed(2)}deg`);
    card.style.setProperty('--gx', `${(px + 0.5) * 100}%`);
    card.style.setProperty('--gy', `${(py + 0.5) * 100}%`);
  });
  document.addEventListener('pointerout', (e) => {
    const card = e.target.closest('.tilt');
    if (card && !card.contains(e.relatedTarget)) {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    }
  });

  $$('.magnetic').forEach((btn) => {
    btn.addEventListener('pointermove', (e) => {
      const r = btn.getBoundingClientRect();
      btn.style.setProperty('--mx', `${(e.clientX - r.left - r.width / 2) * 0.3}px`);
      btn.style.setProperty('--my', `${(e.clientY - r.top - r.height / 2) * 0.3}px`);
    });
    btn.addEventListener('pointerleave', () => {
      btn.style.setProperty('--mx', '0px');
      btn.style.setProperty('--my', '0px');
    });
  });
}

/* ---------- Arranque ---------- */
document.addEventListener('DOMContentLoaded', () => {
  // Retraso escalonado para la animación de entrada de cada tarjeta
  $$('[data-anim]').forEach((el, i) => el.style.setProperty('--i', i));
  initBuscador();
  initAccesos();
  initEfectos();

  // Redibujamos el gráfico al cambiar el tamaño de la ventana (esperando a que termine)
  let t;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(() => dibujarGrafico(estado.horas), 200);
  });

  // Última ciudad guardada, o Salta por defecto
  cargarCiudad(leerCiudadGuardada() || CIUDAD_INICIAL);
});
