# Reclamar las infraestructuras · edición web

Edición web interactiva del libro *Reclamar las infraestructuras*, de Alberto Corsín Jiménez (colección La Aventura de Aprender, INTEF, 2017).

La web se publica con GitHub Pages en https://reclamar-las-infraestructuras.github.io/

## Cómo se recorre

- **Portada** (`#inicio`): una ciudad ilustrada en sección (cielo, calle y subsuelo). Cada elemento abre un capítulo o un juego. Las palabras *con*, *desde* y *como* del texto de bienvenida cambian la mirada sobre la ciudad. `#subsuelo` baja a la red del Canal de Isabel II. Cada juego terminado deja una huella visible en la calle.
- **Pensar** (`#pensar`): los capítulos ordenados en tres recorridos. Cada capítulo está en `#capitulo-<id>`.
- **Jugar** (`#jugar`): los siete juegos como una baraja, con un pasaporte de sellos. Cada juego tiene ficha imprimible (`#juego-<id>`), actividad (`#juego-<id>/actividad`: un juego en pantalla y, debajo, la herramienta para salir a la calle) y texto del libro (`#juego-<id>/texto`).
- **Aprender** (`#aprender`): lecturas, proyectos y herramientas, con filtros (`#aprender/<capítulo o tipo>`), y el muro de imágenes del libro (`#aprender/imagenes`).
- **El libro** (`#libro`): presentación, cita y licencia. El visor página a página está en `#visor-<n>`.

**Conexiones**: un panel lateral, disponible en todas las páginas menos la portada, que muestra con qué capítulos, juegos, lecturas, imágenes y páginas del libro se enlaza cada pieza, y permite saltar de una a otra sin perder el punto de lectura. Las conexiones se deducen de `content.json`: un recurso nuevo queda conectado sin tocar nada más.

Las direcciones de los borradores anteriores (`#leer`, `#recursos…`, `#pagina-<n>`) redirigen a las nuevas.

## Estructura

Sitio estático sin compilación, pensado para GitHub Pages:

- `index.html`, `style.css`, `app.js`: la aplicación (rutas con `#hash`).
- `content.json`: todo el contenido (texto, juegos, recursos, imágenes y páginas).
- `calle.js`: la salida de cada juego (antes de salir, en la calle, puesta en común), la hoja del cuaderno de campo para imprimir y el mural de fotos, que se guardan solo en el navegador. Textos en `salida` (interfaz.json e interfaz.en.json).
- `subsuelo.js`: el dibujo del subsuelo de Carmen (la calle en corte y el barrio desde arriba), trazado con pulso de mano. No contiene textos y sirve para los dos idiomas.
- `juegos.js`: los siete juegos en pantalla, que sirven para calentar antes de salir, en grupo o a solas. No contiene textos y sirve para los dos idiomas.
- `grupo.js`: lo que hace falta para jugar en grupo (nombres, cartas secretas, observatorio de la cancha y puesta en común del paseo). No hay servidor: el reparto sale de una clave, y varios móviles con la misma clave y el mismo número de personas ven las mismas cartas.
- `interfaz.json` e `interfaz.en.json`: los textos de los juegos y de «Conexiones», en español y en inglés.
- `en.html`, `app.en.js`, `content.en.json`: la versión en inglés, generada (ver más abajo).
- `arte/`: imágenes del libro en WebP. `p/`: páginas del PDF. `descargas/`: el PDF.
- `vendor/leaflet/`: Leaflet 1.9.4 (BSD-2), solo para el juego «Hacer mapas».

Para probarla en local: `python3 -m http.server` y abrir `http://localhost:8000`.

Lo que se hace en los juegos (y el pasaporte de sellos) se guarda solo en el `localStorage` del navegador.

## Versión en inglés

La web en inglés está en `en.html` (https://reclamar-las-infraestructuras.github.io/en.html). El botón EN/ES de la cabecera cambia de idioma sin salir de la sección. El visor página a página sigue mostrando el PDF original en español.

Los archivos ingleses (`en.html`, `app.en.js`, `content.en.json`) **se generan**: no se editan a mano. Las fuentes son las españolas más las traducciones de `i18n/`:

- `i18n/textos.en.json`: diccionario {texto en español: traducción} para `content.json`.
- `i18n/app.en.txt` y `i18n/index.en.txt`: pares de fragmentos para `app.js` e `index.html`.

`interfaz.en.json` sí se escribe a mano, a la vez que `interfaz.json`; el script comprueba que los dos tienen las mismas claves.

Tras cambiar `content.json`, `interfaz.json`, `app.js` o `index.html`, ejecutad `python3 i18n/build_en.py`. El script lista los textos nuevos o cambiados que aún no tienen traducción (se quedan en español hasta que se añada) y se detiene si un fragmento traducido de `app.js` o `index.html` ya no existe.

## Licencia

Texto del libro: CC BY-SA 3.0 (según el PDF; el depósito de Zenodo, https://doi.org/10.5281/zenodo.1197422, indica CC BY 4.0). Las imágenes conservan la licencia de sus autoras y autores (ver «Aprender › Las imágenes del libro»). Mapas base © colaboradores de OpenStreetMap.
