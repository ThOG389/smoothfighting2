import * as THREE from 'three';

/**
 * Generates a high-resolution 1D cel gradient texture with crisp stepped transitions
 * and a subtle 2-texel anti-aliased edge so cel bands look clean like Unreal Engine toon shaders.
 */
function createSteppedCelGradient(): THREE.DataTexture {
  const width = 256;
  const data = new Uint8Array(width * 4);

  for (let i = 0; i < width; i++) {
    const t = i / (width - 1);
    let lum: number;

    // Band 1: Cool deep core shadow (0..0.34)
    // Band 2: Mid clay bounce (0.37..0.63)
    // Band 3: Bright key-lit clay (0.66..1.0)
    if (t < 0.33) {
      lum = 128;
    } else if (t < 0.36) {
      const k = (t - 0.33) / 0.03;
      lum = Math.round(128 + (196 - 128) * k);
    } else if (t < 0.62) {
      lum = 196;
    } else if (t < 0.65) {
      const k = (t - 0.62) / 0.03;
      lum = Math.round(196 + (248 - 196) * k);
    } else {
      lum = 248;
    }

    data[i * 4 + 0] = lum;
    data[i * 4 + 1] = lum;
    data[i * 4 + 2] = Math.min(255, lum + 3); // tiny cool-slate neutrality
    data[i * 4 + 3] = 255;
  }

  const tex = new THREE.DataTexture(data, width, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const SHARED_CEL_GRADIENT = createSteppedCelGradient();

export const CLAY_PALETTE = {
  skin: 0xdedfe4,
  skinBaron: 0xd9dbe0,
  vestBaron: 0xd2d4da,
  vestKai: 0xe3e4e9,
  shirtKai: 0xd3d5dc,
  pantsBaron: 0xc4c7cf,
  pantsKai: 0xc9ccd4,
  wraps: 0xe7e8ec,
  hairKai: 0xc5c8d0,
  mustache: 0x454851,
  buttons: 0x3b3e47,
  boots: 0x80848f,
  eyes: 0x32353d,
  outline: 0x30333b,
};

/**
 * Creates a matte clay cel-shaded material that receives crisp Three.js directional shadows
 * and adds a subtle Fresnel grazing edge sheen.
 */
export function createClayToonMaterial(
  colorHex: number,
  options?: { doubleSide?: boolean; rimIntensity?: number }
): THREE.MeshToonMaterial {
  const mat = new THREE.MeshToonMaterial({
    color: colorHex,
    gradientMap: SHARED_CEL_GRADIENT,
    side: options?.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });

  const rimStrength = options?.rimIntensity ?? 0.14;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uRimStrength;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
         // Subtle clay Fresnel rim light on grazing silhouettes
         vec3 viewDirNorm = normalize(vViewPosition);
         float fresnel = pow(1.0 - clamp(dot(normal, viewDirNorm), 0.0, 1.0), 3.2);
         gl_FragColor.rgb += vec3(0.88, 0.90, 0.94) * fresnel * uRimStrength;
         #include <dithering_fragment>
        `
      );
  };
  mat.customProgramCacheKey = () => `clay-toon-${rimStrength}`;
  return mat;
}

/**
 * Computes averaged smooth normals grouped by vertex position so inverted-hull
 * outlines never split apart on UV seams or sharp bevels.
 */
function buildSmoothNormalAttribute(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = geometry.clone();
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const normAttr = geo.attributes.normal as THREE.BufferAttribute;
  if (!posAttr || !normAttr) {
    geo.computeVertexNormals();
  }

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const accum = new Map<string, THREE.Vector3>();

  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 1000)}_${Math.round(
      pos.getY(i) * 1000
    )}_${Math.round(pos.getZ(i) * 1000)}`;
    let sum = accum.get(key);
    if (!sum) {
      sum = new THREE.Vector3();
      accum.set(key, sum);
    }
    sum.x += norm.getX(i);
    sum.y += norm.getY(i);
    sum.z += norm.getZ(i);
  }

  const smoothNormals = new Float32Array(pos.count * 3);
  const tmp = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 1000)}_${Math.round(
      pos.getY(i) * 1000
    )}_${Math.round(pos.getZ(i) * 1000)}`;
    const sum = accum.get(key)!;
    tmp.copy(sum).normalize();
    smoothNormals[i * 3 + 0] = tmp.x;
    smoothNormals[i * 3 + 1] = tmp.y;
    smoothNormals[i * 3 + 2] = tmp.z;
  }

  geo.setAttribute('aSmoothNormal', new THREE.BufferAttribute(smoothNormals, 3));
  return geo;
}

const OUTLINE_MAT_CACHE = new Map<string, THREE.ShaderMaterial>();

function getOutlineMaterial(thickness: number, colorHex: number): THREE.ShaderMaterial {
  const key = `${thickness.toFixed(4)}_${colorHex}`;
  const cached = OUTLINE_MAT_CACHE.get(key);
  if (cached) return cached;

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: true,
    uniforms: {
      uThickness: { value: thickness },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
      attribute vec3 aSmoothNormal;
      uniform float uThickness;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        // Slightly adapt thickness by camera distance so lines stay crisp at all zooms
        float distScale = clamp(-mvPos.z * 0.22, 0.72, 1.45);
        vec3 extruded = position + normalize(aSmoothNormal) * (uThickness * distScale);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
  });

  OUTLINE_MAT_CACHE.set(key, mat);
  return mat;
}

/**
 * Creates a stylized mesh paired with a clean dark-graphite cel outline child mesh.
 */
export function createOutlinedMesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  outlineThickness = 0.0065,
  outlineColor = CLAY_PALETTE.outline,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;

  if (outlineThickness > 0) {
    const smoothGeo = buildSmoothNormalAttribute(geometry);
    const outlineMat = getOutlineMaterial(outlineThickness, outlineColor);
    const outline = new THREE.Mesh(smoothGeo, outlineMat);
    outline.castShadow = false;
    outline.receiveShadow = false;
    outline.renderOrder = -1;
    mesh.add(outline);
  }

  return mesh;
}
