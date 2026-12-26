import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import ae86Url from '../assets/ae86-stylized.glb?url';
import fdUrl from '../assets/fd-wallon.glb?url';
import { disposeObject } from './dispose';
import { makeReflections } from './r32';

type DetailedCar = 'ae86' | 'fd';

// The source geometry retains the artists' bodywork and panel detail.  These
// measurements put it in the same vehicle-space as the existing R32 and keep
// the arcade simulation independent of the rendered mesh.
const MODELS = {
  ae86: {
    url: ae86Url, length: 4.205, width: 1.625, height: 1.335,
    wheels: ['FL_Wheel', 'FR_Wheel', 'RL_Wheel', 'RR_Wheel'],
  },
  fd: {
    url: fdUrl, length: 4.295, width: 1.76, height: 1.23,
    // GLTFLoader normalizes spaces in source node names to underscores.
    wheels: ['front_left_wheel', 'front_right_wheel', 'rear_left_wheel', 'rear_right_wheel'],
  },
} as const;

function styleCar(source: THREE.Group, id: DetailedCar) {
  const environment = makeReflections();
  const seen = new Set<THREE.Material>();
  source.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // The FD uses the same transparent material for the cabin and lamp covers.
    // Give the lenses their own material before making the cabin glass opaque.
    if (id === 'fd' && /headlight_case/i.test(mesh.name) && mesh.material instanceof THREE.MeshStandardMaterial) {
      const lens = mesh.material.clone();
      lens.name = 'Clear lamp cover';
      lens.color.set('#c3cbc3'); lens.opacity = .22; lens.transparent = true; lens.depthWrite = false;
      lens.roughness = .28; lens.metalness = .05; lens.envMap = environment; lens.envMapIntensity = .16;
      mesh.material = lens;
    }
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (seen.has(material) || !(material instanceof THREE.MeshStandardMaterial)) continue;
      seen.add(material);
      if ((id === 'ae86' && material.name === 'Primary') || (id === 'fd' && material.name === 'Car_body')) {
        material.color.set(id === 'ae86' ? '#d7d6c9' : '#d9ad28');
        material.roughness = .4;
        material.metalness = .22;
        material.envMap = environment;
        material.envMapIntensity = .38;
      } else if (id === 'ae86' && material.name === 'Windows') {
        material.color.set('#263437');
        material.transparent = true;
        material.opacity = .64;
        material.depthWrite = false;
        material.side = THREE.DoubleSide;
        material.roughness = .37;
        material.metalness = .08;
        material.envMap = environment;
        material.envMapIntensity = .19;
      } else if (id === 'fd' && material.name === 'Glasswindow') {
        material.color.set('#18252a');
        material.transparent = false;
        material.opacity = 1;
        material.depthWrite = true;
        material.roughness = .37;
        material.metalness = .08;
        material.envMap = environment;
        material.envMapIntensity = .19;
      } else if (id === 'ae86' && material.name === 'Secondary') {
        material.color.set('#202524');
        material.roughness = .48;
        material.metalness = .12;
        material.envMap = environment;
        material.envMapIntensity = .16;
      } else if (id === 'fd' && material.name === 'Black_Parts') {
        material.color.set('#232928');
        material.roughness = .53;
        material.metalness = .08;
      } else if (id === 'fd' && material.name === 'Headlight_textures') {
        material.opacity = 1;
        material.transparent = false;
        material.depthWrite = true;
      }
      material.needsUpdate = true;
    }
  });
}

function paintAe86Hood(group: THREE.Group, source: THREE.Group) {
  const body = source.getObjectByName('CarBody_Primary_0') as THREE.Mesh | undefined;
  const popup = source.getObjectByName('Headlights_Primary_0') as THREE.Mesh | undefined;
  if (!body || !popup || !(popup.material instanceof THREE.MeshStandardMaterial)) return;
  const dark = popup.material.clone();
  dark.color.set('#151b1a'); dark.roughness = .68; dark.metalness = .04; dark.envMapIntensity = .08;
  popup.material = dark;

  // Fit the paint to the imported hood rather than replacing its sculpted
  // surfaces with a flat panel. The sampled mesh follows the original slope.
  group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const direction = new THREE.Vector3(0, -1, 0).transformDirection(group.matrixWorld);
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const columns = 24, rows = 32, valid: boolean[] = [];
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= columns; col++) {
    const t = row / rows, z = THREE.MathUtils.lerp(.88, 1.80, t);
    const halfWidth = THREE.MathUtils.lerp(.48, .42, t);
    const x = THREE.MathUtils.lerp(-halfWidth, halfWidth, col / columns);
    ray.set(group.localToWorld(new THREE.Vector3(x, 3, z)), direction);
    const hit = ray.intersectObject(body)[0];
    const point = hit ? group.worldToLocal(hit.point.clone()) : new THREE.Vector3(x, 0, z);
    positions.push(point.x, point.y + .003, point.z); uvs.push(col / columns, t); valid.push(!!hit);
  }
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
    const a = row * (columns + 1) + col, b = a + columns + 1;
    if (valid[a] && valid[b] && valid[a + 1]) indices.push(a, b, a + 1);
    if (valid[a + 1] && valid[b] && valid[b + 1]) indices.push(a + 1, b, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const paint = dark.clone(); paint.side = THREE.DoubleSide;
  const hood = new THREE.Mesh(geometry, paint); hood.receiveShadow = true; group.add(hood);
}

function addAe86Interior(group: THREE.Group) {
  const cabin = new THREE.Group();
  cabin.name = 'AE86 interior';
  group.add(cabin);

  const carpet = new THREE.MeshStandardMaterial({ color: '#171c1b', roughness: .96 });
  const vinyl = new THREE.MeshStandardMaterial({ color: '#242927', roughness: .82 });
  const fabric = new THREE.MeshStandardMaterial({ color: '#303532', roughness: .94 });
  const inset = new THREE.MeshStandardMaterial({ color: '#3c403a', roughness: .96 });
  const trim = new THREE.MeshStandardMaterial({ color: '#101514', roughness: .58, metalness: .08 });
  const metal = new THREE.MeshStandardMaterial({ color: '#a7a798', roughness: .38, metalness: .62 });
  const glass = new THREE.MeshStandardMaterial({ color: '#b6b9a8', roughness: .3, metalness: .24 });
  const display = new THREE.MeshStandardMaterial({ color: '#111817', roughness: .52, emissive: '#899474', emissiveIntensity: .12 });

  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material, position: [number, number, number], rotation?: [number, number, number]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(...position);
    if (rotation) mesh.rotation.set(...rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    cabin.add(mesh);
    return mesh;
  };
  const box = (name: string, size: [number, number, number], position: [number, number, number], material: THREE.Material, radius = .02, rotation?: [number, number, number]) =>
    add(name, new RoundedBoxGeometry(...size, 3, radius), material, position, rotation);
  const rod = (name: string, start: THREE.Vector3, end: THREE.Vector3, radius: number, material: THREE.Material) => {
    const direction = end.clone().sub(start);
    const mesh = add(name, new THREE.CylinderGeometry(radius, radius, direction.length(), 8), material, [
      (start.x + end.x) / 2, (start.y + end.y) / 2, (start.z + end.z) / 2,
    ]);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return mesh;
  };

  box('Cabin floor', [1.08, .09, 1.64], [0, .47, -.16], carpet, .025);
  box('Dashboard', [1.03, .16, .30], [0, .80, .66], vinyl, .045, [-.05, 0, 0]);
  box('Dashboard brow', [.98, .035, .13], [0, .89, .60], trim, .015, [-.08, 0, 0]);
  box('Center stack', [.25, .28, .12], [.13, .68, .48], vinyl, .025, [-.15, 0, 0]);
  box('Center stack display', [.14, .055, .012], [.13, .77, .548], display, .006);
  for (const x of [.08, .13, .18]) {
    box(`Center vent ${x}`, [.027, .012, .009], [x, .84, .545], trim, .003);
  }
  for (const x of [-.39, -.27]) {
    add(`Instrument dial ${x}`, new THREE.CircleGeometry(.041, 24), display, [x, .855, .821]);
    add(`Instrument bezel ${x}`, new THREE.TorusGeometry(.041, .004, 5, 24), metal, [x, .855, .825]);
    rod(`Instrument needle ${x}`, new THREE.Vector3(x, .855, .829), new THREE.Vector3(x + .018, .878, .829), .002, glass);
  }
  box('Passenger glovebox', [.32, .065, .012], [.29, .755, .818], trim, .008);
  box('Glovebox latch', [.045, .009, .009], [.29, .755, .827], metal, .003);

  box('Center tunnel', [.24, .13, .78], [.02, .54, -.02], carpet, .04, [-.04, 0, 0]);
  box('Center console', [.22, .09, .38], [.02, .61, .12], vinyl, .03, [-.08, 0, 0]);
  rod('Gear lever', new THREE.Vector3(.02, .64, .07), new THREE.Vector3(.02, .76, .02), .012, metal);
  add('Gear knob', new THREE.SphereGeometry(.025, 12, 10), trim, [.02, .77, .02]);
  rod('Handbrake', new THREE.Vector3(-.08, .64, -.02), new THREE.Vector3(-.09, .72, -.12), .009, metal);
  add('Handbrake grip', new THREE.SphereGeometry(.018, 10, 8), trim, [-.09, .72, -.12]);

  const steering = new THREE.Vector3(-.30, .90, .43);
  add('Steering wheel rim', new THREE.TorusGeometry(.105, .009, 8, 32), trim, [steering.x, steering.y, steering.z]);
  add('Steering wheel hub', new THREE.CylinderGeometry(.025, .025, .025, 16), metal, [steering.x, steering.y, steering.z], [Math.PI / 2, 0, 0]);
  for (const angle of [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6]) {
    const end = new THREE.Vector3(steering.x + Math.cos(angle) * .083, steering.y + Math.sin(angle) * .083, steering.z);
    rod('Steering spoke', steering, end, .006, metal);
  }
  rod('Steering column', new THREE.Vector3(steering.x, .82, .52), steering, .018, trim);

  for (const side of [-1, 1]) {
    const x = side * .285;
    box(`Front seat ${side} cushion`, [.34, .12, .40], [x, .57, .02], fabric, .055, [-.04, 0, 0]);
    box(`Front seat ${side} back`, [.35, .44, .14], [x, .81, -.13], fabric, .055, [-.10, 0, 0]);
    box(`Front seat ${side} center insert`, [.22, .31, .012], [x, .82, -.052], inset, .035, [-.10, 0, 0]);
    box(`Front seat ${side} headrest`, [.21, .16, .13], [x, 1.09, -.20], fabric, .05, [-.08, 0, 0]);
    rod(`Front seat ${side} headrest post`, new THREE.Vector3(x - .055, 1.00, -.15), new THREE.Vector3(x - .055, 1.04, -.15), .006, metal);
    rod(`Front seat ${side} headrest post`, new THREE.Vector3(x + .055, 1.00, -.15), new THREE.Vector3(x + .055, 1.04, -.15), .006, metal);
    box(`Door card ${side}`, [.035, .25, .76], [side * .48, .68, -.18], vinyl, .018);
    box(`Door armrest ${side}`, [.07, .045, .34], [side * .45, .66, -.15], trim, .018);
    box(`Door pull ${side}`, [.025, .025, .12], [side * .43, .70, -.06], metal, .01);
  }
  box('Rear seat cushion', [.72, .12, .35], [0, .57, -.91], fabric, .05);
  box('Rear seat back', [.72, .34, .13], [0, .77, -1.07], fabric, .05, [-.08, 0, 0]);
  for (const x of [-.22, .22]) {
    box(`Rear headrest ${x}`, [.18, .13, .11], [x, .99, -1.10], fabric, .035);
  }

  box('Interior mirror mount', [.035, .09, .025], [0, 1.14, .28], trim, .01, [.25, 0, 0]);
  box('Rear-view mirror', [.16, .055, .035], [0, 1.11, .25], metal, .012);
  for (const side of [-1, 1]) {
    box(`Sun visor ${side}`, [.27, .035, .13], [side * .22, 1.15, .20], vinyl, .012, [-.1, 0, 0]);
  }
}

// Kept for the preserved source AE86; the stylized GLB already includes this work.
void paintAe86Hood;
void addAe86Interior;

function addFdPopups(group: THREE.Group, source: THREE.Group) {
  const body = source.getObjectByName('Plane_Car_body_0') as THREE.Mesh | undefined;
  if (!body || !(body.material instanceof THREE.MeshStandardMaterial)) return;
  const yellow = body.material.clone();
  const surround = new THREE.MeshStandardMaterial({ color: '#222928', roughness: .5, metalness: .08 });
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const gradient = context.createLinearGradient(0, 0, 0, 128);
  gradient.addColorStop(0, '#d4d4c3'); gradient.addColorStop(.5, '#acae9d'); gradient.addColorStop(1, '#77817a');
  context.fillStyle = gradient; context.fillRect(0, 0, 256, 128);
  context.strokeStyle = 'rgba(250,245,218,.45)'; context.lineWidth = 2;
  for (let x = 4; x < 256; x += 9) { context.beginPath(); context.moveTo(x, 3); context.lineTo(x, 125); context.stroke(); }
  context.strokeStyle = 'rgba(48,57,51,.24)';
  for (let y = 15; y < 128; y += 22) { context.beginPath(); context.moveTo(3, y); context.lineTo(253, y); context.stroke(); }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const lens = new THREE.MeshStandardMaterial({ map: texture, color: '#ece4ca', emissive: '#8e784a', emissiveIntensity: .15, roughness: .4, metalness: .08 });
  const profile = new THREE.Shape();
  profile.moveTo(-.23, 0);
  profile.quadraticCurveTo(-.20, .09, -.11, .13);
  profile.quadraticCurveTo(.01, .155, .14, .14);
  profile.lineTo(.15, 0); profile.closePath();
  const housingGeometry = new THREE.ExtrudeGeometry(profile, { depth: .30, bevelEnabled: true, bevelThickness: .009, bevelSize: .009, bevelSegments: 3, curveSegments: 10 });
  housingGeometry.rotateY(-Math.PI / 2);
  housingGeometry.translate(.15, 0, 0);
  for (const side of [-1, 1]) {
    const assembly = new THREE.Group();
    assembly.position.set(side * .51, .70, 1.44);
    const housing = new THREE.Mesh(housingGeometry, yellow);
    housing.castShadow = true; housing.receiveShadow = true; assembly.add(housing);
    const frame = new THREE.Mesh(new RoundedBoxGeometry(.26, .10, .014, 3, .013), surround);
    frame.position.set(0, .083, .155); assembly.add(frame);
    const glass = new THREE.Mesh(new RoundedBoxGeometry(.215, .07, .008, 3, .01), lens);
    glass.position.set(0, .083, .166); assembly.add(glass);
    group.add(assembly);
  }
}

function addFdPlates(group: THREE.Group, source: THREE.Group) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#d8d9c8'; context.fillRect(0, 0, 512, 256);
  context.strokeStyle = '#506255'; context.lineWidth = 7; context.strokeRect(5, 5, 502, 246);
  context.textAlign = 'center'; context.fillStyle = '#263f33';
  context.font = '40px sans-serif'; context.fillText('群馬 33', 256, 68);
  context.font = 'bold 98px sans-serif'; context.fillText('23-739', 256, 184);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({ map, roughness: .8 });
  const frame = new THREE.MeshStandardMaterial({ color: '#242b28', roughness: .7 });
  group.updateMatrixWorld(true);
  for (const end of [-1, 1]) {
    const ray = new THREE.Raycaster();
    ray.set(group.localToWorld(new THREE.Vector3(0, .46, end * 4)), new THREE.Vector3(0, 0, -end).transformDirection(group.matrixWorld));
    const hit = ray.intersectObject(source, true)[0];
    if (!hit) continue;
    const point = group.worldToLocal(hit.point.clone());
    const holder = new THREE.Group(); holder.position.set(0, .46, point.z + end * .006);
    if (end < 0) holder.rotation.y = Math.PI;
    holder.add(new THREE.Mesh(new THREE.PlaneGeometry(.36, .17), frame));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(.33, .145), material);
    plate.position.z = .002; holder.add(plate); group.add(holder);
  }
}

function separateRearLights(group: THREE.Group, source: THREE.Group, id: DetailedCar) {
  const name = id === 'ae86' ? 'CarBody_LampCovers_0' : 'Headlight_Glass_Headlight_textures_0';
  const mesh = source.getObjectByName(name) as THREE.Mesh | undefined;
  if (!mesh || !(mesh.material instanceof THREE.MeshStandardMaterial)) return;
  group.updateMatrixWorld(true);
  const geometry = mesh.geometry.clone(), position = geometry.getAttribute('position');
  const originalIndex = geometry.index;
  const length = originalIndex ? originalIndex.count : position.count;
  const transform = group.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  const point = new THREE.Vector3(), regular: number[] = [], rear: number[] = [];
  for (let i = 0; i < length; i += 3) {
    const tri = [0, 1, 2].map(offset => originalIndex ? originalIndex.getX(i + offset) : i + offset);
    const z = tri.reduce((sum, vertex) => sum + point.fromBufferAttribute(position, vertex).applyMatrix4(transform).z, 0) / 3;
    (z < -.5 ? rear : regular).push(...tri);
  }
  if (!rear.length) { geometry.dispose(); return; }
  geometry.setIndex([...regular, ...rear]); geometry.clearGroups();
  geometry.addGroup(0, regular.length, 0); geometry.addGroup(regular.length, rear.length, 1);
  const brake = mesh.material.clone();
  brake.name = `${id} rear lamps`;
  brake.emissive.set('#8d2113'); brake.emissiveMap = brake.map; brake.emissiveIntensity = .05;
  mesh.geometry.dispose(); mesh.geometry = geometry; mesh.material = [mesh.material, brake];
  group.userData.emissiveBrakeLights = [brake];
}

// Copy a source component into vehicle-local space so the whole wheel can
// spin and the front suspension can steer, regardless of imported transforms.
function copyParts(component: THREE.Object3D, target: THREE.Group, inverseCar: THREE.Matrix4, center: THREE.Vector3) {
  const meshes: THREE.Mesh[] = [];
  component.traverse(object => { if ((object as THREE.Mesh).isMesh) meshes.push(object as THREE.Mesh); });
  for (const mesh of meshes) {
    const geometry = mesh.geometry.clone().applyMatrix4(inverseCar.clone().multiply(mesh.matrixWorld));
    geometry.translate(-center.x, -center.y, -center.z);
    const part = new THREE.Mesh(geometry, mesh.material);
    part.castShadow = true;
    part.receiveShadow = true;
    target.add(part);
  }
  component.removeFromParent();
  for (const mesh of meshes) mesh.geometry.dispose();
}

function rigWheel(group: THREE.Group, source: THREE.Group, name: string, id: DetailedCar) {
  const component = source.getObjectByName(name);
  if (!component) throw new Error(`${id} wheel ${name} is missing`);
  group.updateMatrixWorld(true);
  const inverseCar = group.matrixWorld.clone().invert();
  // The brake disc and other offset pieces skew the combined component bounds.
  // Use the tire's own bounds as the rolling centre so the spin axis runs
  // through the tire, rim and hub rather than through an asymmetric assembly.
  let tire: THREE.Object3D | undefined;
  component.traverse(object => { if (!tire && /tire/i.test(object.name)) tire = object; });
  const center = new THREE.Box3().setFromObject(tire ?? component).getCenter(new THREE.Vector3()).applyMatrix4(inverseCar);
  const steering = new THREE.Group();
  steering.position.copy(center);
  group.add(steering);
  // Camber must be a fixed pivot above the rolling wheel.  Spinning a wheel
  // whose tilt is baked into its geometry around an un-tilted X axis makes
  // the rim precess visually.  This keeps the wheel axle tilted while the
  // child rolling group spins around that axle.
  const camber = new THREE.Group();
  // The imported wheel geometry already carries its static visual camber.
  // Keep a dedicated pivot for it, but do not apply a second tilt here.
  camber.rotation.z = 0;
  steering.add(camber);
  const rolling = new THREE.Group();
  camber.add(rolling);
  rolling.userData.steeringPivot = steering;
  copyParts(component, rolling, inverseCar, center);
  if (id === 'fd' && name.startsWith('front_')) {
    // The original show-car mesh has ~32° of steering baked into both front
    // wheels. Straighten their geometry before the game's steering is applied.
    rolling.traverse(object => { if ((object as THREE.Mesh).isMesh) (object as THREE.Mesh).geometry.rotateY(.56); });
  }
  // The AE86's calipers turn with the steering but do not spin with the rim.
  if (id === 'ae86') {
    const caliper = source.getObjectByName(name.replace('Wheel', 'Caliper'));
    if (caliper) copyParts(caliper, steering, inverseCar, center);
  }
  return { center, steering, rolling };
}

async function prepare(group: THREE.Group, id: DetailedCar, signal: AbortSignal) {
  const spec = MODELS[id];
  const response = await fetch(spec.url, { signal });
  if (!response.ok) throw new Error(`${id} asset request failed (${response.status})`);
  const result = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
  if (signal.aborted) {
    disposeObject(result.scene);
    throw new DOMException('Model loading cancelled', 'AbortError');
  }
  const source = result.scene;
  styleCar(source, id);
  source.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(source);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  if (![size.x, size.y, size.z].every(value => Number.isFinite(value) && value > 0)) {
    disposeObject(source);
    throw new Error(`${id} model has invalid bounds`);
  }
  const wheelCenters = spec.wheels.map(name => {
    const wheel = source.getObjectByName(name);
    if (!wheel) throw new Error(`${id} wheel ${name} is missing`);
    return new THREE.Box3().setFromObject(wheel).getCenter(new THREE.Vector3());
  });
  const axleMidpoint = wheelCenters.reduce((sum, point) => sum + point.z, 0) / wheelCenters.length;
  const sx = spec.width / size.x, sy = spec.height / size.y, sz = spec.length / size.z;
  source.scale.set(sx, sy, sz);
  source.position.set(-center.x * sx, -bounds.min.y * sy, -axleMidpoint * sz);
  group.add(source);
  group.updateMatrixWorld(true);
  // The stylized AE86 GLB already carries its own authored body treatment.
  if (id === 'fd') { addFdPopups(group, source); addFdPlates(group, source); }
  separateRearLights(group, source, id);
  const wheels = spec.wheels.map(name => rigWheel(group, source, name, id));
  group.userData.wheels = wheels.map(wheel => wheel.rolling);
  group.userData.frontPivots = wheels.filter(wheel => wheel.center.z > 0).map(wheel => wheel.steering);
  if (group.userData.frontPivots.length !== 2) throw new Error(`${id} front wheels could not be identified`);
  group.scale.setScalar(1.18);
  group.userData.loaded = true;
}

export function createDetailedCarModel(id: DetailedCar) {
  const group = new THREE.Group();
  const controller = new AbortController();
  const placeholderTail = new THREE.MeshBasicMaterial({ color: '#a94231' });
  group.userData = {
    wheels: [], frontPivots: [], taillights: placeholderTail, length: MODELS[id].length / 2, loaded: false,
    cleanup: () => { controller.abort(); placeholderTail.dispose(); },
  };
  group.userData.ready = prepare(group, id, controller.signal);
  return group;
}
