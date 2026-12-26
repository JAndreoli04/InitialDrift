import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import r32Url from '../assets/r32-low-poly.glb?url';
import rx7Url from '../assets/rx7-low-poly.glb?url';
import { disposeObject } from './dispose';
import { makeReflections } from './r32';

type LowPolyCar = 'r32-low' | 'rx7-low';

const MODELS = {
  'r32-low': { url: r32Url, length: 4.545, width: 1.755, height: 1.340, color: '#414653' },
  'rx7-low': { url: rx7Url, length: 4.315, width: 1.690, height: 1.230, color: '#f6c51b' },
} as const;

const WHEEL_PART = /_(\-?1)_(\-?125)(?:_\d+)?$/;

function styleCar(source: THREE.Group, id: LowPolyCar) {
  const environment = makeReflections();
  const paint = MODELS[id].color;
  source.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue;
      if (material.name === 'body' || material.name === 'roof') {
        material.color.set(paint);
        material.roughness = .42;
        material.metalness = .24;
        material.envMap = environment;
        material.envMapIntensity = .38;
      } else if (material.name === 'cabin') {
        material.color.set('#172326');
        material.roughness = .36;
        material.metalness = .08;
        material.envMap = environment;
        material.envMapIntensity = .2;
      }
      material.needsUpdate = true;
    }
  });
}

function wheelKey(name: string) {
  const match = WHEEL_PART.exec(name);
  return match ? `${match[1]}_${match[2]}` : undefined;
}

async function prepare(group: THREE.Group, id: LowPolyCar, signal: AbortSignal) {
  const spec = MODELS[id];
  const response = await fetch(spec.url, { signal });
  if (!response.ok) throw new Error(`${id} asset request failed (${response.status})`);
  const result = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
  if (signal.aborted) {
    disposeObject(result.scene);
    throw new DOMException('Model loading cancelled', 'AbortError');
  }

  const source = result.scene;
  source.rotation.y = Math.PI;
  styleCar(source, id);
  source.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(source);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  if (![size.x, size.y, size.z].every(value => Number.isFinite(value) && value > 0)) {
    disposeObject(source);
    throw new Error(`${id} model has invalid bounds`);
  }

  const parts = new Map<string, THREE.Mesh[]>();
  const tires = new Map<string, THREE.Mesh>();
  source.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const key = wheelKey(mesh.name);
    if (!key) return;
    const wheels = parts.get(key) || [];
    wheels.push(mesh);
    parts.set(key, wheels);
    if (mesh.name.startsWith('tire_')) tires.set(key, mesh);
  });
  if (tires.size !== 4 || [...tires.keys()].some(key => !parts.has(key))) {
    disposeObject(source);
    throw new Error(`${id} model must contain four wheel assemblies`);
  }

  const axleMidpoint = [...tires.values()]
    .map(tire => new THREE.Box3().setFromObject(tire).getCenter(new THREE.Vector3()).z)
    .reduce((sum, z) => sum + z, 0) / tires.size;
  const sx = spec.width / size.x, sy = spec.height / size.y, sz = spec.length / size.z;
  source.scale.set(sx, sy, sz);
  source.position.set(-center.x * sx, -bounds.min.y * sy, -axleMidpoint * sz);
  group.add(source);
  group.updateMatrixWorld(true);

  const inverseCar = group.matrixWorld.clone().invert();
  const wheels: THREE.Group[] = [];
  const frontPivots: THREE.Group[] = [];
  for (const [key, tire] of tires) {
    const center = new THREE.Box3().setFromObject(tire).getCenter(new THREE.Vector3()).applyMatrix4(inverseCar);
    const steering = new THREE.Group();
    steering.position.copy(center);
    group.add(steering);
    const rolling = new THREE.Group();
    steering.add(rolling);
    for (const mesh of parts.get(key)!) {
      const geometry = mesh.geometry.clone().applyMatrix4(inverseCar.clone().multiply(mesh.matrixWorld));
      geometry.translate(-center.x, -center.y, -center.z);
      const part = new THREE.Mesh(geometry, mesh.material);
      part.castShadow = true;
      part.receiveShadow = true;
      rolling.add(part);
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    wheels.push(rolling);
    if (center.z > 0) frontPivots.push(steering);
  }
  if (frontPivots.length !== 2) throw new Error(`${id} front wheels could not be identified`);

  const brakeLights = new Set<THREE.Material>();
  source.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.name.startsWith('tail')) {
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        brakeLights.add(material);
      }
    }
  });
  if (!brakeLights.size) throw new Error(`${id} rear light materials are missing`);

  group.userData.wheels = wheels;
  group.userData.frontPivots = frontPivots;
  group.userData.length = spec.length / 2;
  group.userData.brakeLights = [...brakeLights];
  group.userData.emissiveBrakeLights = [];
  group.scale.setScalar(1.18);
  group.userData.loaded = true;
}

export function createLowPolyCarModel(id: LowPolyCar) {
  const group = new THREE.Group();
  const controller = new AbortController();
  group.userData = {
    wheels: [],
    frontPivots: [],
    taillights: new THREE.MeshBasicMaterial({ color: '#a94231' }),
    length: MODELS[id].length / 2,
    loaded: false,
    cleanup: () => {
      controller.abort();
      (group.userData.taillights as THREE.Material).dispose();
    },
  };
  group.userData.ready = prepare(group, id, controller.signal);
  return group;
}
