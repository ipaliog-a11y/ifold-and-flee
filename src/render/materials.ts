import * as THREE from 'three';
import { ShaderChunk } from 'three';

const SHADOW_LINE =
  'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';

const WRAPPED_LAMBERT = ShaderChunk.lights_lambert_pars_fragment.replace(
  'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
  'float dotNL = saturate( ( dot( geometryNormal, directLight.direction ) + 0.32 ) / 1.32 );',
);

/** Dead-matte lambert with a soft terminator and shadows tinted amber, not grey. */
export function paperMaterial(options: {
  color?: string;
  map?: THREE.Texture;
  side?: THREE.Side;
  alphaTest?: number;
  transparent?: boolean;
}): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({
    color: options.map ? '#ffffff' : (options.color ?? '#ffffff'),
    map: options.map,
    side: options.side ?? THREE.FrontSide,
    alphaTest: options.alphaTest ?? 0,
    transparent: options.transparent ?? false,
  });
  material.shadowSide = options.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>', WRAPPED_LAMBERT);
    shader.fragmentShader = shader.fragmentShader.replace(
      SHADOW_LINE,
      `float paperShadow = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
      directLight.color *= mix( vec3( 0.55, 0.34, 0.20 ), vec3( 1.0 ), paperShadow );`,
    );
  };
  return material;
}

export interface MaterialBag {
  materials: THREE.Material[];
  track<T extends THREE.Material>(material: T): T;
  dispose(): void;
}

export function createMaterialBag(): MaterialBag {
  const materials: THREE.Material[] = [];
  return {
    materials,
    track(material) {
      materials.push(material);
      return material;
    },
    dispose() {
      for (const material of materials) material.dispose();
      materials.length = 0;
    },
  };
}
