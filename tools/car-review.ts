import * as THREE from 'three';
import { createCarModel } from '../src/game/models';
import type { CarId } from '../src/game/cars';

const requested = new URLSearchParams(location.search).get('car');
const id: CarId = requested === 'fc' || requested === 'fd' || requested === 'r32' ? requested : 'ae86';
const names = { ae86: 'TOYOTA SPRINTER TRUENO · AE86', fc: 'MAZDA SAVANNA RX-7 · FC', fd: 'MAZDA RX-7 · FD', r32: 'NISSAN SKYLINE GT-R · R32' };
document.getElementById('car-name')!.textContent = names[id];
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d4d1c8');
scene.add(new THREE.HemisphereLight('#f8eed0', '#5d766b', 2.2));
const sun = new THREE.DirectionalLight('#ffe2a6', 2.8);
sun.position.set(-8, 12, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -5; sun.shadow.camera.right = 5; sun.shadow.camera.top = 5; sun.shadow.camera.bottom = -5;
sun.shadow.normalBias = .02; scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#c6c5bd', roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -.01; ground.receiveShadow = true; scene.add(ground);
const car = createCarModel(id); scene.add(car);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(1000, 560); renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.OrthographicCamera(-3, 3, 1.68, -1.68, .1, 100);
const positions: [string, [number, number, number], number][] = [
  ['FRONT', [0, 1.9, 10], 2.0], ['SIDE', [10, 2.0, 0], 3.2], ['REAR', [0, 1.9, -10], 2.0], ['FRONT THREE-QUARTER', [7.5, 3.0, 7.7], 3.2],
];
try {
  if (car.userData.ready) await car.userData.ready;
  for (const [label, position, halfWidth] of positions) {
    camera.left = -halfWidth; camera.right = halfWidth; camera.top = halfWidth * .56; camera.bottom = -halfWidth * .56; camera.updateProjectionMatrix();
    camera.position.set(...position); camera.lookAt(0, .85, 0); renderer.render(scene, camera);
    const card = document.createElement('section'); card.className = 'card';
    const heading = document.createElement('div'); heading.className = 'label'; heading.textContent = label;
    const img = document.createElement('img'); img.alt = `${names[id]} ${label.toLowerCase()} view`; img.src = renderer.domElement.toDataURL('image/png');
    card.append(heading, img); document.getElementById('views')!.append(card);
  }
  document.body.dataset.ready = 'true';
} catch (error) { document.body.dataset.error = String(error); throw error; }
