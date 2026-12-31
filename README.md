# Portfolio de Ariel López

Desarrollador SAP ABAP y backend.

La portada es un teclado mecánico en 3D: suena al escribir y, con el scroll, se separa en cuatro capas. Después, una notebook gira y en cada vuelta cambian el proyecto y el color de toda la pantalla. Los sonidos se generan en el navegador con Web Audio, arrancan después del primer clic o tecla y se apagan desde el menú.

## Estructura

| Archivo | Qué hace |
| --- | --- |
| `index.html`, `css/site.css` | Contenido y estilos |
| `src/keyboard.js` | El teclado de la portada |
| `src/showcase.js` | La notebook y el cambio de proyecto |
| `src/sound.js` | Sonidos |
| `src/ia.js` | Los ejemplos de Claude Code, Codex y Copilot |
| `js/carga.js` | La pantalla de carga: la tecla que falta (se edita directo, sin compilar) |
| `src/carga-render.js` | Fabrica las imágenes 3D de la pantalla de carga; no va en la página |
| `demos/` | Hotel Dora y Señora Mila, listas para abrir |
| `src/site.js` | Menú, conocimientos y contacto |
| `js/site.js` | Todo lo anterior, ya compilado |

## Cambiar algo

Los textos y estilos se editan directo. Después de tocar `src/`, hay que compilar:

```sh
npm install three@0.170.0 esbuild@0.24.0
npx esbuild src/site.js --bundle --minify --format=esm --target=es2020 --legal-comments=none --outfile=js/site.js
```

Para verlo hace falta un servidor local, por ejemplo `python -m http.server`.

Si el navegador no tiene WebGL, la página se lee igual sin las escenas. Con movimiento reducido, cada paso muestra su resultado final.

## Licencias

[three.js](https://github.com/mrdoob/three.js), MIT. Poppins, SIL OFL (`assets/poppins-OFL.txt`).
