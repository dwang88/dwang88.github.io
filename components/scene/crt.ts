import * as THREE from "three";

/**
 * The picture tube. A physical material gives the glass its reflections;
 * the emissive term is replaced with a small CRT model: a raster that opens
 * from a bright line when the set warms up, scanlines, falloff toward the
 * corners and a slight shimmer.
 */
export function createCrtMaterial(picture: THREE.Texture) {
  const uniforms = {
    uPower: { value: 0 },
    uTime: { value: 0 },
    uLines: { value: 262 },
    uShimmer: { value: 1 },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: "#191d1b",
    roughness: 0.14,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    emissive: "#ffffff",
    emissiveMap: picture,
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform float uPower;
        uniform float uTime;
        uniform float uLines;
        uniform float uShimmer;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `
        #ifdef USE_EMISSIVEMAP
        {
          // The picture stops a little short of the edge of the glass.
          vec2 r = ( vEmissiveMapUv - 0.5 ) / vec2( 0.95, 0.94 ) + 0.5;
          vec2 fromCentre = abs( r - 0.5 );

          float p = clamp( uPower, 0.0, 1.0 );
          float openX = smoothstep( 0.0, 0.24, p );
          float openY = smoothstep( 0.14, 0.66, p );
          float halfX = 0.5 * openX;
          float halfY = mix( 0.0035, 0.5, openY );
          float bandX = 1.0 - smoothstep( halfX, halfX + 0.004 + 0.03 * ( 1.0 - openX ), fromCentre.x );
          float bandY = 1.0 - smoothstep( halfY, halfY + 0.003 + 0.018 * ( 1.0 - openY ), fromCentre.y );

          // While the raster is squeezed, so is the picture inside it.
          vec2 q = vec2(
            ( r.x - 0.5 ) / max( 2.0 * halfX, 1e-3 ),
            ( r.y - 0.5 ) / max( 2.0 * halfY, 1e-3 )
          ) + 0.5;
          vec3 picture = texture2D( emissiveMap, q ).rgb;

          // Scanlines, faded out wherever they are too fine to resolve.
          float line = q.y * uLines;
          float lineWidth = fwidth( line );
          float scan = 0.5 + 0.5 * cos( line * 6.2831853 );
          float scanAmount = 0.36 * ( 1.0 - smoothstep( 0.28, 0.6, lineWidth ) );
          picture *= ( 1.0 - scanAmount * ( 1.0 - scan ) ) / ( 1.0 - 0.5 * scanAmount );

          float lit = smoothstep( 0.55, 1.0, p );
          float corner = 1.0 - 0.8 * dot( fromCentre, fromCentre );
          vec3 haze = vec3( 0.016, 0.018, 0.022 ) * lit;
          float roll = smoothstep( 0.0, 0.12, fract( r.y * 0.8 + uTime * 0.11 ) )
                     * ( 1.0 - smoothstep( 0.12, 0.5, fract( r.y * 0.8 + uTime * 0.11 ) ) );
          float shimmer = 1.0 + uShimmer * ( 0.012 * sin( uTime * 377.0 ) + 0.035 * roll );
          float gain = mix( 1.7, 1.0, smoothstep( 0.45, 1.0, p ) );

          vec3 flash = vec3( 0.82, 0.88, 1.0 ) * 1.5 * ( 1.0 - openY );
          vec3 tube = ( ( picture * gain + haze ) * corner * shimmer + flash ) * bandX * bandY;

          vec2 edge = fromCentre * 2.0;
          float mask = ( 1.0 - smoothstep( 0.985, 1.0, edge.x ) ) * ( 1.0 - smoothstep( 0.985, 1.0, edge.y ) );
          totalEmissiveRadiance = tube * mask * smoothstep( 0.0, 0.07, p );
        }
        #endif
        `,
      );
  };
  material.customProgramCacheKey = () => "crt-tube";

  return { material, uniforms };
}
