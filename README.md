# 🌤️ Clima NOA

App del clima enfocada en el **Noroeste Argentino**. Muestra datos en tiempo real de la API gratuita de [Open-Meteo](https://open-meteo.com/) y el fondo cambia según el clima y la hora del día.

🔗 **Demo:** https://leonardoquinterosguanca.github.io/clima-noa/

![Captura de Clima NOA](screenshot.png)

## ✨ Funcionalidades

- **Clima actual**: temperatura con contador animado, sensación térmica, humedad, viento con brújula, salida y puesta del sol e índice UV.
- **Pronóstico de 7 días** en tarjetas de vidrio, con barra de rango de temperatura y probabilidad de lluvia.
- **Gráfico de las próximas 24 horas** dibujado en SVG a mano (sin librerías). La línea se dibuja animada y tiene un tooltip interactivo para mouse y pantalla táctil.
- **Fondo animado** con un degradado distinto para cada combinación de clima y hora: despejado, nublado, lluvia, tormenta, nieve y niebla, de día o de noche. Tiene partículas de lluvia, nieve o estrellas.
- **Íconos del clima animados**, hechos con SVG y CSS.
- **Buscador con autocompletado**: usa la API de geocoding de Open-Meteo, con *debounce*, cancelación de pedidos (`AbortController`) y navegación con el teclado. El atajo `/` enfoca el buscador.
- **Accesos rápidos**: Salta, Jujuy, Tucumán, Cafayate y Cachi.
- **Geolocalización** del navegador.
- **Skeleton loaders** mientras carga y **mensajes de error** claros (sin conexión, ubicación bloqueada, etc.) con botón para reintentar.
- **Recuerda la última ciudad** consultada con `localStorage`.
- 100 % responsive, accesible y con soporte para `prefers-reduced-motion`.

## 🛠️ Tecnologías

- HTML5 semántico y ARIA (patrón *combobox* en el buscador)
- CSS3: Grid (bento grid), variables, `backdrop-filter`, animaciones con `@keyframes`
- JavaScript (ES6+): `fetch` con `async/await`, Promesas, `localStorage`, Geolocation API
- SVG generado con JavaScript (íconos y gráfico)
- API: [Open-Meteo Forecast](https://open-meteo.com/en/docs) y [Geocoding](https://open-meteo.com/en/docs/geocoding-api). Son gratis y no necesitan clave.

## 📁 Estructura

```
clima-noa/
├── index.html
├── css/styles.css
└── js/
    ├── api.js      → llamadas a la API (fetch + async/await)
    ├── iconos.js   → códigos del clima (WMO) e íconos SVG animados
    └── app.js      → interfaz: render, gráfico, buscador, fondo, errores
```

## 🚀 Cómo correrlo localmente

```bash
git clone https://github.com/LeonardoQuinterosGuanca/clima-noa.git
cd clima-noa
```

Abrí `index.html` en el navegador, o usá la extensión **Live Server** de VS Code. Para que la geolocalización funcione, el navegador exige `https` o `localhost`; con Live Server alcanza.

## 📝 Créditos

Datos meteorológicos de [Open-Meteo.com](https://open-meteo.com/) (licencia CC BY 4.0). Esta app no usa fotos.

---

Hecho por **Máximo**, desarrollador frontend de Salta, Argentina · [GitHub](https://github.com/LeonardoQuinterosGuanca)
