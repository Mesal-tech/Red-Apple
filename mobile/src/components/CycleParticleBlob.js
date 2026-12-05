import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { GLView } from 'expo-gl';
import * as THREE from 'three';
import { createThreeRenderer } from '../utils/createThreeRenderer';
import { View } from 'react-native';

const PARTICLE_COUNT = 300;
const BLOB_SIZE = 144;

function createBlobGeometry() {
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const sizes = new Float32Array(PARTICLE_COUNT);
  const phases = new Float32Array(PARTICLE_COUNT);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let index = 0; index < PARTICLE_COUNT; index += 1) {
    const y = 1 - (index / (PARTICLE_COUNT - 1)) * 2;
    const ring = Math.sqrt(1 - y * y);
    const angle = goldenAngle * index;
    const organic = 1 + 0.045 * Math.sin(angle * 3 + y * 5);
    const offset = index * 3;
    positions[offset] = Math.cos(angle) * ring * 35 * organic;
    positions[offset + 1] = y * 35 * organic;
    positions[offset + 2] = Math.sin(angle) * ring * 35 * organic;
    sizes[index] = 1.25 + (index % 4) * 0.2;
    phases[index] = (index * 1.618) % (Math.PI * 2);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aOriginalPos', new THREE.BufferAttribute(positions.slice(), 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  return geometry;
}

const vertexShader = `
  uniform float uTime;
  attribute vec3 aOriginalPos;
  attribute float aSize;
  attribute float aPhase;
  varying float vDepth;
  varying float vTwinkle;

  void main() {
    vec3 pos = aOriginalPos;
    pos.x += sin(uTime * 1.35 + aPhase) * 3.6;
    pos.y += cos(uTime * 1.15 + aPhase * 1.3) * 3.0;
    pos.z += sin(uTime * 1.05 + aPhase * 0.8) * 2.8;

    float turn = uTime * 0.72;
    float tilt = sin(uTime * 0.38) * 0.24;
    mat3 rotY = mat3(
      cos(turn), 0.0, sin(turn),
      0.0,       1.0, 0.0,
      -sin(turn), 0.0, cos(turn)
    );
    mat3 rotX = mat3(
      1.0, 0.0,       0.0,
      0.0, cos(tilt), -sin(tilt),
      0.0, sin(tilt), cos(tilt)
    );
    pos = rotX * rotY * pos;
    pos *= 1.0 + sin(uTime * 1.7 + aPhase * 0.35) * 0.035;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(aSize * (260.0 / -mvPosition.z), 1.5, 7.0);
    vDepth = clamp((pos.z + 18.0) / 36.0, 0.0, 1.0);
    vTwinkle = 0.78 + 0.22 * sin(uTime * 1.8 + aPhase);
  }
`;

const fragmentShader = `
  uniform vec3 uTint;
  varying float vDepth;
  varying float vTwinkle;

  void main() {
    vec2 point = gl_PointCoord - vec2(0.5);
    float radius = length(point);
    if (radius > 0.5) discard;

    float sphereZ = sqrt(max(0.0, 1.0 - radius * radius * 4.0));
    vec3 normal = normalize(vec3(-point.x * 1.5, point.y * 1.5, sphereZ));
    vec3 lightDirection = normalize(vec3(-0.45, 0.65, 0.9));
    float diffuse = max(dot(normal, lightDirection), 0.0);
    float highlight = pow(max(dot(reflect(-lightDirection, normal), vec3(0.0, 0.0, 1.0)), 0.0), 12.0);
    float depthFade = 0.55 + vDepth * 0.45;
    vec3 shaded = uTint * (0.34 + diffuse * 0.74) + vec3(highlight * 0.65);
    float edgeFade = 1.0 - smoothstep(0.28, 0.5, radius);
    gl_FragColor = vec4(shaded, edgeFade * depthFade * vTwinkle);
  }
`;

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  return [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16) / 255);
}

export default function CycleParticleBlob({ color }) {
  const cleanupRef = useRef(null);
  const tint = useMemo(() => hexToRgb(color), [color]);

  const onContextCreate = useCallback((gl) => {
    let renderer;
    let geometry;
    let material;
    let frameId;
    let disposed = false;

    try {
      const width = gl.drawingBufferWidth || 88;
      const height = gl.drawingBufferHeight || 56;
      const canvas = {
        width,
        height,
        style: {},
        clientWidth: width,
        clientHeight: height,
        addEventListener: () => {},
        removeEventListener: () => {},
        setPointerCapture: () => {},
        releasePointerCapture: () => {},
        getContext: () => gl,
      };

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, width / height, 1, 1000);
      camera.position.z = 118;
      renderer = createThreeRenderer({ canvas, gl, alpha: true, antialias: true });
      renderer.setSize(width, height, false);
      renderer.setClearColor(0x000000, 0);

      geometry = createBlobGeometry();
      material = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uTint: { value: new THREE.Vector3(...tint) } },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
      });
      scene.add(new THREE.Points(geometry, material));

      const render = (timestamp) => {
        if (disposed) return;
        material.uniforms.uTime.value = timestamp / 1000;
        renderer.render(scene, camera);
        gl.endFrameEXP();
        frameId = requestAnimationFrame(render);
      };
      frameId = requestAnimationFrame(render);
      cleanupRef.current = () => {
        disposed = true;
        if (frameId) cancelAnimationFrame(frameId);
        geometry?.dispose();
        material?.dispose();
        renderer?.dispose();
      };
    } catch (error) {
      console.warn('[CycleParticleBlob] Could not create particle scene:', error?.message || error);
      cleanupRef.current?.();
    }
  }, [tint]);

  useEffect(() => () => {
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Loading cycle overview" style={{ width: BLOB_SIZE, height: BLOB_SIZE, alignItems: 'center', justifyContent: 'center' }}>
      <GLView style={{ width: BLOB_SIZE, height: BLOB_SIZE }} onContextCreate={onContextCreate} />
    </View>
  );
}
