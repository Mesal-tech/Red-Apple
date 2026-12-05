import * as THREE from 'three';

export function createThreeRenderer({ canvas, gl, ...options }) {
  const isWebGL2 = Boolean(
    gl?.supportsWebGL2 || gl?.constructor?.name === 'WebGL2RenderingContext'
  );
  if (!isWebGL2) {
    return new THREE.WebGLRenderer({ canvas, context: gl, ...options });
  }

  const origWarn = console.warn;
  console.warn = (...args) => {
    if (
      typeof args[0] === 'string' &&
      args[0].includes('THREE.WebGLRenderer: WebGL 1 support was deprecated')
    ) {
      return;
    }
    origWarn.apply(console, args);
  };
  try {
    return new THREE.WebGLRenderer({ canvas, context: gl, ...options });
  } finally {
    console.warn = origWarn;
  }
}
