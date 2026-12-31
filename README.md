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
| `js/carga.js`, `src/entrada.js` | La entrada: una mano golpea el teclado y con eso se arma la página. `carga.js` se edita directo, sin compilar |
| `src/golpe-render.js`, `src/golpe.js`, `src/mano.js`, `src/color.js`, `src/taller.js` | Fabrican la película del golpe (`assets/golpe*`); no van en la página |
| `src/piezas.js` | El teclado y las luces; los usan la portada y la película |
| `demos/` | Hotel Dora y Señora Mila, listas para abrir |
| `src/site.js` | Menú, conocimientos y contacto |
| `js/site.js` | Todo lo anterior, ya compilado |

## Cambiar algo

Los textos y estilos se editan directo. Después de tocar `src/`, hay que compilar:

```sh
npm install three@0.170.0 esbuild@0.24.0
npx esbuild src/site.js --bundle --minify --format=esm --target=es2022 --legal-comments=none --outfile=js/site.js
```

Para verlo hace falta un servidor local, por ejemplo `python -m http.server`.

Si el navegador no tiene WebGL, la página se lee igual sin las escenas. Con movimiento reducido, cada paso muestra su resultado final.

La entrada es una película que arranca apenas se abre la página. El 3D se prepara cuando termina, detrás del último cuadro, que es igual: si se hacen a la vez, la película se traba. Si en 4 segundos no llegó a bajarse, se entra directo.

## Licencias

[three.js](https://github.com/mrdoob/three.js), MIT. La mano es de [Whorl Hand](https://github.com/britonbaker/whorl-hand), de Briton Baker, MIT. Poppins, SIL OFL (`assets/poppins-OFL.txt`).
