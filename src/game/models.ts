import * as THREE from 'three';
import { getCar, type CarId } from './cars';

const paint = (color: THREE.ColorRepresentation) => new THREE.MeshToonMaterial({ color });

function box(parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh);
  return mesh;
}

function hull(sections: number[][], material: THREE.Material) {
  const vertices: number[] = [], indices: number[] = [];
  for (const [z, width, bottom, top] of sections) vertices.push(-width, bottom, z, width, bottom, z, width, top, z, -width, top, z);
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < 4; j++) {
      const a = i * 4 + j, b = i * 4 + (j + 1) % 4, c = b + 4, d = a + 4;
      indices.push(a, b, d, b, c, d);
    }
  }
  indices.push(0, 3, 1, 1, 3, 2);
  const n = (sections.length - 1) * 4;
  indices.push(n, n + 1, n + 3, n + 1, n + 2, n + 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

function outline(mesh: THREE.Mesh, color = '#202922') {
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 28), new THREE.LineBasicMaterial({ color, transparent: true, opacity: .72 }));
  mesh.add(lines);
}

export function createCarModel(id: CarId) {
  const config = getCar(id);
  const group = new THREE.Group();
  const bodyColor = paint(config.color), black = paint('#242b2a'), tire = paint('#171d1c');
  const glass = paint('#283e40'), trim = paint('#7e8e8b'), rim = paint(id === 'ae86' ? '#756f58' : '#afb7ad');
  const headlights = new THREE.MeshBasicMaterial({ color: '#fff4bb' });
  const taillights = new THREE.MeshBasicMaterial({ color: '#c34936' });
  const width = id === 'r32' ? .91 : id === 'fd' ? .9 : .84;
  const length = id === 'r32' ? 2.33 : id === 'ae86' ? 2.08 : 2.14;
  const round = id === 'fd';
  const body = hull([
    [-length, width * .89, .34, .79], [-length + .38, width, .32, .92],
    [.3, width, .32, .9], [length - .35, width * .96, .35, round ? .74 : .85],
    [length, width * .88, .4, round ? .62 : .75],
  ], bodyColor);
  group.add(body); outline(body);
  box(group, width * 2 + .015, .19, length * 1.91, 0, .43, -.03, id === 'ae86' ? black : bodyColor);
  box(group, width * 1.96, .15, .2, 0, .45, length + .025, black);
  box(group, width * 1.94, .14, .15, 0, .43, -length - .03, black);
  const roofFront = round ? .12 : .25;
  const roofBack = id === 'ae86' ? -.98 : id === 'r32' ? -.95 : -.78;
  const roofHeight = round ? 1.36 : 1.47;
  const cabin = hull([
    [-1.68, width * .92, .82, .89], [roofBack, width * .78, .85, roofHeight],
    [roofFront, width * .78, .85, roofHeight], [.95, width * .88, .82, .91],
  ], glass);
  group.add(cabin); outline(cabin);
  box(group, width * 1.58, .045, roofFront - roofBack + .08, 0, roofHeight + .012, (roofFront + roofBack) / 2, bodyColor);
  // A narrow body-colour B-pillar separates the side windows.
  for (const side of [-1, 1]) {
    box(group, .037, .54, .065, side * width * .805, 1.16, -.45, bodyColor);
    box(group, .15, .1, .27, side * (width + .09), 1.02, .65, black);
    box(group, .028, .035, .19, side * (width + .012), .84, -.35, black);
    const panel = box(group, .018, .012, 1.7, side * (width + .012), .63, -.11, black);
    panel.material = new THREE.MeshBasicMaterial({ color: '#37423a', transparent: true, opacity: .5 });
  }
  box(group, .012, .025, .63, -.3, .98, .71, black).rotation.x = -.5;
  box(group, .012, .025, .63, .3, .98, .71, black).rotation.x = -.5;

  const wheels: THREE.Group[] = [], frontPivots: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    for (const axle of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * (width - .015), .37, axle * (id === 'r32' ? 1.47 : 1.31));
      const wheel = new THREE.Group();
      const rubber = new THREE.Mesh(new THREE.CylinderGeometry(.365, .365, .255, 16), tire);
      rubber.rotation.z = Math.PI / 2; rubber.castShadow = true; wheel.add(rubber);
      const alloy = new THREE.Mesh(new THREE.CylinderGeometry(.255, .255, .266, 12), rim);
      alloy.rotation.z = Math.PI / 2; wheel.add(alloy);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .28, 8), black);
      hub.rotation.z = Math.PI / 2; wheel.add(hub);
      for (let i = 0; i < (id === 'ae86' ? 8 : 5); i++) {
        const angle = i / (id === 'ae86' ? 8 : 5) * Math.PI * 2;
        const spoke = box(wheel, .276, .045, .2, 0, Math.sin(angle) * .13, Math.cos(angle) * .13, black);
        spoke.rotation.x = -angle;
      }
      pivot.add(wheel); group.add(pivot); wheels.push(wheel);
      if (axle === 1) frontPivots.push(pivot);
      // The dark wheel opening gives the tyres a clean inked silhouette.
      const arch = new THREE.Mesh(new THREE.TorusGeometry(.385, .04, 4, 14, Math.PI), black);
      arch.rotation.set(0, Math.PI / 2, 0); arch.position.copy(pivot.position); group.add(arch);
    }
  }

  if (id !== 'r32') {
    for (const side of [-1, 1]) {
      const light = box(group, .42, id === 'fd' ? .19 : .24, .32, side * .56, .91, length - .26, bodyColor);
      light.rotation.x = -.15;
      box(group, .34, id === 'fd' ? .13 : .17, .025, side * .56, .94, length - .075, headlights);
    }
  } else {
    for (const side of [-1, 1]) box(group, .6, .17, .03, side * .53, .72, length + .015, headlights);
    box(group, .3, .15, .03, 0, .7, length + .02, black);
  }
  for (const side of [-1, 1]) {
    box(group, .16, .08, .035, side * .69, .52, length + .135, new THREE.MeshBasicMaterial({ color: '#e8b14f' }));
    if (id === 'fd' || id === 'r32') {
      for (let j = 0; j < 2; j++) {
        const light = new THREE.Mesh(new THREE.CylinderGeometry(j === 0 ? .105 : .08, j === 0 ? .105 : .08, .035, 16), taillights);
        light.rotation.x = Math.PI / 2; light.position.set(side * (.42 + j * .24), .72, -length - .012); group.add(light);
      }
    } else box(group, .56, .17, .04, side * .52, .73, -length - .02, taillights);
  }
  // Recessed front intake, license plates, exhaust, and a recognisable rear wing.
  box(group, .77, .13, .04, 0, .42, length + .14, black);
  box(group, .38, .16, .025, 0, .64, length + .14, paint('#eee8ca'));
  box(group, .36, .15, .025, 0, .65, -length - .06, paint('#eee8ca'));
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .23, 8), trim);
  pipe.rotation.x = Math.PI / 2; pipe.position.set(-.62, .32, -length - .1); group.add(pipe);
  if (id !== 'ae86') {
    const wingY = id === 'fd' ? 1.19 : 1.08;
    for (const x of [-.58, .58]) box(group, .065, wingY - .83, .12, x, (wingY + .83) / 2, -length + .2, bodyColor);
    const wing = box(group, width * 2.05, .07, .32, 0, wingY, -length + .18, bodyColor); outline(wing);
  } else {
    box(group, width * 1.88, .06, .2, 0, .92, -length + .04, black);
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 512, 96); ctx.fillStyle = '#232c26'; ctx.font = 'bold 46px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('秋名 とうふ店', 256, 61);
      const texture = new THREE.CanvasTexture(canvas);
      for (const side of [-1, 1]) {
        const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.32, .247), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
        decal.rotation.y = side * Math.PI / 2; decal.position.set(side * (width + .025), .78, -.2); group.add(decal);
      }
    }
  }
  group.userData = { wheels, frontPivots, taillights, length };
  return group;
}

export function disposeObject(object: THREE.Object3D) {
  const materials = new Set<THREE.Material>();
  object.traverse(child => {
    const mesh = child as THREE.Mesh;
    mesh.geometry?.dispose();
    if (mesh.material) for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(mat);
  });
  for (const material of materials) {
    if ('map' in material) (material as THREE.MeshBasicMaterial).map?.dispose();
    material.dispose();
  }
}
