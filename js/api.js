/* =========================================================
   CLIMA NOA · Capa de datos (API)
   Todas las llamadas a internet están en este archivo.
   Así, si mañana cambiamos de API, solo tocamos acá.
   ========================================================= */

const API = {
  clima: 'https://api.open-meteo.com/v1/forecast',
  geocoding: 'https://geocoding-api.open-meteo.com/v1/search',
};

/*
  ¿Qué es async/await?
  --------------------
  Pedir datos a internet tarda (milisegundos o segundos). JavaScript no se queda
  "congelado" esperando: fetch() devuelve una PROMESA, un objeto que dice
  "más adelante te doy el resultado".

  - "async" delante de una función indica que adentro vamos a esperar promesas
    y que la función, a su vez, devuelve una promesa.
  - "await" pausa SOLO esa función hasta que la promesa se resuelve, y nos da
    el valor final. Mientras tanto, la página sigue respondiendo (animaciones,
    clics, etc.).
  - Si algo falla (sin internet, error del servidor), la promesa se "rechaza"
    y lo atrapamos con try/catch, igual que un error común.
*/

// Función genérica: pide una URL y devuelve el JSON, o lanza un error claro
async function pedirJSON(url, { signal } = {}) {
  let respuesta;
  try {
    respuesta = await fetch(url, { signal }); // 1) esperamos la respuesta HTTP
  } catch (err) {
    if (err.name === 'AbortError') throw err; // la cancelamos nosotros: no es un error real
    throw new Error('SIN_CONEXION');          // fetch solo falla así si no hay red
  }
  // fetch NO lanza error con 404 o 500: hay que revisar "ok" a mano
  if (!respuesta.ok) throw new Error(`HTTP_${respuesta.status}`);
  return respuesta.json(); // 2) leer el cuerpo como JSON también es asíncrono
}

// Clima actual + por hora + diario para una latitud/longitud
async function obtenerClima(lat, lon) {
  // URLSearchParams arma la "query string" (?a=1&b=2) y escapa los caracteres por nosotros
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code,is_day',
    hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max',
    timezone: 'auto',      // horarios en la zona horaria de la ciudad
    forecast_days: 7,
    wind_speed_unit: 'kmh',
  });
  return pedirJSON(`${API.clima}?${params}`);
}

// Busca ciudades por nombre (para el autocompletado)
async function buscarCiudades(texto, signal) {
  const params = new URLSearchParams({ name: texto, count: 6, language: 'es', format: 'json' });
  const datos = await pedirJSON(`${API.geocoding}?${params}`, { signal });
  // Si no hay coincidencias, la API no manda "results": devolvemos un array vacío
  return (datos.results || []).map((c) => ({
    nombre: c.name,
    region: [c.admin1, c.country].filter(Boolean).join(', '),
    lat: c.latitude,
    lon: c.longitude,
  }));
}

// Pide la ubicación al navegador. Envolvemos la API vieja (con callbacks) en una promesa
// para poder usarla con await.
function obtenerUbicacion() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('GEO_NO_SOPORTADA'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => reject(new Error(err.code === 1 ? 'GEO_DENEGADA' : 'GEO_FALLO')),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  });
}
