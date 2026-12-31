// El color de la noche: sombras frías, luces cálidas y más contraste. Con 0 la imagen queda como en la portada.
// La película y la página usan esta misma cuenta, por eso el paso de una a otra no se nota.
import * as THREE from 'three';

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
vec3 CustomToneMapping( vec3 color ) {
  // La exposición trae dos números: de 4 en 4 va cuánta noche hay, y el resto es la exposición común
  float night = floor( toneMappingExposure / 4. ) / 100.;
  color *= mod( toneMappingExposure, 4. );
  // De noche, la curva ACES del cine; la portada sigue con la neutra para no cambiar sus colores
  vec3 film = mat3( .59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777 ) * ( color / .78 );
  film = mat3( 1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602 ) * RRTAndODTFit( film );
  float x = min( color.r, min( color.g, color.b ) );
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max( color.r, max( color.g, color.b ) );
  if ( peak >= 0.76 ) { float d = 0.24; float np = 1. - d * d / ( peak + d - 0.76 ); color *= np / peak; float g = 1. - 1. / ( 0.15 * ( peak - np ) + 1. ); color = mix( color, vec3( np ), g ); }
  film = clamp( film, 0., 1. );
  float l = dot( film, vec3( .2126, .7152, .0722 ) );
  vec3 graded = film * mix( vec3( .74, .97, 1.3 ), vec3( 1.07, 1., .9 ), smoothstep( .0, .42, l ) );
  graded = mix( vec3( l ), graded, 1.3 );
  graded *= mix( .62, 1.12, smoothstep( .0, .3, l ) );
  return mix( color, max( graded, 0. ), night );
}`);
export const NIGHT_COLOR = THREE.CustomToneMapping;
export const exposure = (value, night) => value + 4 * Math.round(night * 100);
