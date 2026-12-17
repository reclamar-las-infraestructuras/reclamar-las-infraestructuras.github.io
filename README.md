# Reclamar las infraestructuras · edición web

Edición web interactiva del libro *Reclamar las infraestructuras*, de Alberto Corsín Jiménez (colección La Aventura de Aprender, INTEF, 2017).

La web se publica con GitHub Pages en https://reclamar-las-infraestructuras.github.io/

## Cómo se recorre

- **Portada** (`#inicio`): una ciudad ilustrada en sección (cielo, calle y subsuelo). Cada elemento abre un capítulo o un juego. Las palabras *con*, *desde* y *como* del texto de bienvenida cambian la mirada sobre la ciudad. `#subsuelo` baja a la red del Canal de Isabel II.
- **Pensar** (`#pensar`): los capítulos ordenados en tres recorridos. Cada capítulo está en `#capitulo-<id>`.
- **Jugar** (`#jugar`): los siete juegos como una baraja, con un pasaporte de sellos. Cada juego tiene ficha imprimible (`#juego-<id>`), actividad en el navegador (`#juego-<id>/actividad`) y texto del libro (`#juego-<id>/texto`).
- **Aprender** (`#aprender`): lecturas, proyectos y herramientas, con filtros (`#aprender/<capítulo o tipo>`), y el muro de imágenes del libro (`#aprender/imagenes`).
- **El libro** (`#libro`): presentación, cita y licencia. El visor página a página está en `#visor-<n>`.

Las direcciones de los borradores anteriores (`#leer`, `#recursos…`, `#pagina-<n>`) redirigen a las nuevas.

## Estructura

Sitio estático sin compilación, pensado para GitHub Pages:

- `index.html`, `style.css`, `app.js`: la aplicación (rutas con `#hash`).
- `content.json`: todo el contenido (texto, juegos, recursos, imágenes y páginas).
- `arte/`: imágenes del libro en WebP. `p/`: páginas del PDF. `descargas/`: el PDF.
- `vendor/leaflet/`: Leaflet 1.9.4 (BSD-2), solo para el juego «Hacer mapas».

Para probarla en local: `python3 -m http.server` y abrir `http://localhost:8000`.

Lo que se hace en los juegos (y el pasaporte de sellos) se guarda solo en el `localStorage` del navegador.

## Licencia

Texto del libro: CC BY-SA 3.0 (según el PDF; el depósito de Zenodo, https://doi.org/10.5281/zenodo.1197422, indica CC BY 4.0). Las imágenes conservan la licencia de sus autoras y autores (ver «Aprender › Las imágenes del libro»). Mapas base © colaboradores de OpenStreetMap.
