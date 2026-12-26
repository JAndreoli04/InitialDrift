import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getCar, type CarId } from './cars';
import { createR32Model } from './r32';
import { createDetailedCarModel } from './detailed-cars';
import { createLowPolyCarModel } from './low-poly-cars';

type Section = { z: number; width: number; top: number };
type BodySpec = {
  sections: Section[]; wheelbase: number; roofHeight: number; roofFront: number;
  roofRear: number; windshieldBase: number; rearBase: number; cabinWidth: number;
};

// Coordinates are metres in car space: +Z is forward, +Y is up. These are
// individual coachwork profiles, not a scaled version of a common box.
const SPECS: Record<CarId, BodySpec> = {
  ae86: { sections: [
    {z:-2.10,width:.72,top:.75},{z:-1.87,width:.79,top:.84},{z:-1.35,width:.83,top:.86},
    {z:-.65,width:.82,top:.86},{z:.50,width:.82,top:.86},{z:1.25,width:.82,top:.84},
    {z:1.85,width:.77,top:.77},{z:2.10,width:.71,top:.69}],
    wheelbase:1.31, roofHeight:1.43, roofFront:.20, roofRear:-.90, windshieldBase:.98, rearBase:-1.86, cabinWidth:.63 },
  fc: { sections: [
    {z:-2.14,width:.71,top:.70},{z:-1.82,width:.79,top:.79},{z:-1.32,width:.84,top:.84},
    {z:-.60,width:.83,top:.82},{z:.40,width:.82,top:.79},{z:1.25,width:.83,top:.75},
    {z:1.82,width:.77,top:.68},{z:2.14,width:.70,top:.60}],
    wheelbase:1.31, roofHeight:1.33, roofFront:-.08, roofRear:-.82, windshieldBase:.78, rearBase:-1.87, cabinWidth:.62 },
  fd: { sections: [
    {z:-2.14,width:.68,top:.66},{z:-1.92,width:.76,top:.77},{z:-1.48,width:.87,top:.84},
    {z:-1.20,width:.90,top:.86},{z:-.65,width:.84,top:.82},{z:.15,width:.82,top:.79},
    {z:.90,width:.85,top:.79},{z:1.31,width:.90,top:.80},{z:1.75,width:.82,top:.72},
    {z:2.02,width:.75,top:.63},{z:2.14,width:.65,top:.57}],
    wheelbase:1.31, roofHeight:1.27, roofFront:-.08, roofRear:-.77, windshieldBase:.76, rearBase:-1.84, cabinWidth:.60 },
  r32: { sections: [
    {z:-2.33,width:.77,top:.75},{z:-2.02,width:.86,top:.85},{z:-1.48,width:.90,top:.89},
    {z:-.70,width:.89,top:.90},{z:.50,width:.89,top:.89},{z:1.45,width:.90,top:.86},
    {z:2.05,width:.84,top:.79},{z:2.33,width:.77,top:.72}],
    wheelbase:1.47, roofHeight:1.44, roofFront:.22, roofRear:-.96, windshieldBase:1.04, rearBase:-1.89, cabinWidth:.67 },
  'r32-low': { sections: [
    {z:-2.33,width:.77,top:.75},{z:-2.02,width:.86,top:.85},{z:-1.48,width:.90,top:.89},
    {z:-.70,width:.89,top:.90},{z:.50,width:.89,top:.89},{z:1.45,width:.90,top:.86},
    {z:2.05,width:.84,top:.79},{z:2.33,width:.77,top:.72}],
    wheelbase:1.47, roofHeight:1.44, roofFront:.22, roofRear:-.96, windshieldBase:1.04, rearBase:-1.89, cabinWidth:.67 },
  'rx7-low': { sections: [
    {z:-2.14,width:.71,top:.70},{z:-1.82,width:.79,top:.79},{z:-1.32,width:.84,top:.84},
    {z:-.60,width:.83,top:.82},{z:.40,width:.82,top:.79},{z:1.25,width:.83,top:.75},
    {z:1.82,width:.77,top:.68},{z:2.14,width:.70,top:.60}],
    wheelbase:1.31, roofHeight:1.33, roofFront:-.08, roofRear:-.82, windshieldBase:.78, rearBase:-1.87, cabinWidth:.62 },
};

const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const standard = (color: THREE.ColorRepresentation, roughness = .55, metalness = .05) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function rounded(parent: THREE.Object3D, size: [number, number, number], position: [number, number, number], material: THREE.Material, radius = .025) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 2, radius), material);
  mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh);
  return mesh;
}

function sectionAt(spec: BodySpec, z: number) {
  const sections = spec.sections;
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i], b = sections[i + 1];
    if (z <= b.z) {
      const t = THREE.MathUtils.clamp((z - a.z) / (b.z - a.z), 0, 1);
      return { width: THREE.MathUtils.lerp(a.width, b.width, t), top: THREE.MathUtils.lerp(a.top, b.top, t) };
    }
  }
  return sections[sections.length - 1];
}

function wheelArchHeight(z: number, wheelbase: number) {
  let bottom = .24;
  for (const center of [-wheelbase, wheelbase]) {
    const dz = z - center, radius = .42;
    if (Math.abs(dz) < radius) bottom = Math.max(bottom, .36 + Math.sqrt(radius * radius - dz * dz));
  }
  return bottom;
}

function bodyGeometry(spec: BodySpec, id: CarId) {
  const start = spec.sections[0].z, end = spec.sections.at(-1)!.z;
  // Include the arch endpoints so the wheel openings are smooth and symmetrical.
  const samples = Array.from({length: 181}, (_, i) => THREE.MathUtils.lerp(start, end, i / 180));
  for (const center of [-spec.wheelbase, spec.wheelbase]) for (let j = 0; j <= 32; j++) samples.push(center + .42 * Math.cos(Math.PI * j / 32));
  samples.sort((a, b) => a - b);
  const vertices: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = [], hood: number[] = [];
  const black = new THREE.Color('#292f2d'), base = new THREE.Color('#ffffff');
  for (const z of samples) {
    const { width: w, top } = sectionAt(spec, z), bottom = wheelArchHeight(z, spec.wheelbase);
    const side = [
      [w * .94, bottom], [w * .99, Math.max(bottom, .43)], [w, Math.max(bottom, .56)],
      [w, Math.max(bottom, .59)], [w * .985, Math.max(bottom, top - .09)],
      [w * .90, Math.max(bottom, top - .012)], [0, top + .018],
    ];
    const ring = [...side.slice(0, -1).map(p => [-p[0], p[1]]), side[side.length - 1], ...side.slice(0, -1).reverse()];
    ring.forEach(([x,y], j) => {
      vertices.push(x, y, z);
      uvs.push((z - start) / (end - start), j / 12);
      const lower = id === 'ae86' && y <= .56;
      const value = j === 6 ? 1 : j === 5 || j === 7 ? .94 : j === 4 || j === 8 ? .83 : .75;
      const color = (lower ? black : base).clone().multiplyScalar(value);
      colors.push(color.r, color.g, color.b);
    });
  }
  const columns = 13;
  for (let i = 0; i < samples.length - 1; i++) for (let j = 0; j < columns - 1; j++) {
    const a = i * columns + j, b = a + columns;
    const target = id === 'ae86' && samples[i] >= .91 && j >= 5 && j <= 6 ? hood : indices;
    target.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex([...indices, ...hood]);
  geometry.addGroup(0, indices.length, 0); geometry.addGroup(indices.length, hood.length, 1);
  geometry.computeVertexNormals();
  return geometry;
}

function paintedBodyTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#eeede8'; ctx.fillRect(0,0,1024,512);
  // Low-contrast washes suggest animation paint while preserving the 3D shape.
  const wash = ctx.createLinearGradient(0,0,800,500);
  wash.addColorStop(0,'rgba(255,245,222,.13)'); wash.addColorStop(.48,'rgba(255,255,255,.04)'); wash.addColorStop(1,'rgba(81,104,101,.07)');
  ctx.fillStyle = wash; ctx.fillRect(0,0,1024,512);
  let seed = 8627; const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i=0; i<650; i++) {
    const x=random()*1024, y=random()*512;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(92,102,99,.035)' : 'rgba(255,251,235,.07)';
    ctx.lineWidth = .4 + random() * 1.0; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x + 4 + random() * 22, y - random() * 2); ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; return texture;
}

function paintedReflections() {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const sky = ctx.createLinearGradient(0,0,0,256);
  sky.addColorStop(0,'#657a82'); sky.addColorStop(.34,'#adbaa9'); sky.addColorStop(.49,'#d1bda0');
  sky.addColorStop(.51,'#364942'); sky.addColorStop(.7,'#293b36'); sky.addColorStop(1,'#1c2b29');
  ctx.fillStyle=sky; ctx.fillRect(0,0,512,256);
  let seed=1873; const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  // Soft irregular strokes make a reflected canopy, without baking a camera
  // angle into the car or using an image of the car as a sprite.
  for(let i=0;i<220;i++) {
    const x=random()*512, y=102+random()*43, width=5+random()*30;
    ctx.fillStyle=i%5===0?'rgba(190,159,109,.16)':'rgba(20,36,32,.17)';
    ctx.beginPath();ctx.ellipse(x,y,width,2+random()*5,random()*.2,0,Math.PI*2);ctx.fill();
  }
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  texture.mapping=THREE.EquirectangularReflectionMapping; return texture;
}

function doorLettering() {
  const canvas = document.createElement('canvas'); canvas.width=512; canvas.height=128;
  const ctx=canvas.getContext('2d')!;
  ctx.clearRect(0,0,512,128); ctx.textAlign='center'; ctx.fillStyle='#2c302b';
  ctx.font='bold 53px sans-serif'; ctx.fillText('藤原とうふ店',256,72);
  ctx.font='24px sans-serif'; ctx.fillText('（自家用）',256,103);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace; return texture;
}

/** Thin, coloured panel laid on the coachwork, following the real wheel cut-outs. */
function sideBand(parent: THREE.Object3D, spec: BodySpec, side: number, y0: number, y1: number, material: THREE.Material, start: number, end: number) {
  const positions: number[] = [], indices: number[] = [];
  const count = 140;
  for (let i = 0; i <= count; i++) {
    const z = THREE.MathUtils.lerp(start, end, i / count), { width, top } = sectionAt(spec, z);
    const bottom = wheelArchHeight(z, spec.wheelbase);
    const low = Math.min(top - .05, Math.max(y0, bottom)), high = Math.min(top - .05, Math.max(y1, bottom));
    positions.push(side * (width + .006), low, z, side * (width + .006), high, z);
    if (i < count) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material); parent.add(mesh); return mesh;
}

function polygon(parent: THREE.Object3D, points: THREE.Vector3[], material: THREE.Material, uvs?: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(p => [p.x, p.y, p.z]), 3));
  if (uvs) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const indices: number[] = []; for (let i = 1; i < points.length - 1; i++) indices.push(0, i, i + 1);
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = true; parent.add(mesh); return mesh;
}

function tube(parent: THREE.Object3D, points: THREE.Vector3[], radius: number, material: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(4, points.length * 3), radius, 5), material);
  parent.add(mesh); return mesh;
}

function windowTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const background = ctx.createLinearGradient(0, 0, 230, 256);
  background.addColorStop(0, '#52635f'); background.addColorStop(.27, '#303f41'); background.addColorStop(.58, '#171f25'); background.addColorStop(1, '#10181e');
  ctx.fillStyle = background; ctx.fillRect(0, 0, 512, 256);
  // Broken, painted bands suggest the mountain canopy reflected in the glass.
  let seed = 9381; const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 85; i++) {
    const x = random() * 540 - 30, y = random() * 155 - 15;
    const light = i % 4 === 0;
    ctx.fillStyle = light ? `rgba(205,171,122,${.05 + random() * .14})` : `rgba(8,17,20,${.12 + random() * .23})`;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x + 14 + random() * 45, y - 6 - random() * 12); ctx.lineTo(x + 32 + random() * 45, y - 2 + random() * 12); ctx.lineTo(x + 8,y + 6 + random() * 9); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(226,217,181,.16)';
  ctx.beginPath(); ctx.moveTo(50,0); ctx.lineTo(115,0); ctx.lineTo(230,160); ctx.lineTo(211,164); ctx.closePath(); ctx.fill();
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; return texture;
}

function lensTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 64;
  const c = canvas.getContext('2d')!;
  const g = c.createLinearGradient(0,0,0,64); g.addColorStop(0,'#fff3cd'); g.addColorStop(.5,'#ead19b'); g.addColorStop(1,'#ab9871');
  c.fillStyle = g; c.fillRect(0,0,128,64);
  c.strokeStyle = 'rgba(255,248,219,.42)'; c.lineWidth = 2;
  for (let x = 4; x < 128; x += 8) { c.beginPath(); c.moveTo(x,4); c.lineTo(x,60); c.stroke(); }
  c.strokeStyle = 'rgba(90,80,64,.22)'; for (let y = 10; y < 60; y += 12) { c.beginPath(); c.moveTo(3,y); c.lineTo(125,y); c.stroke(); }
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function labelTexture(text: string, sub: string, dark = false) {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128;
  const c = canvas.getContext('2d')!;
  c.fillStyle = dark ? '#242b29' : '#dddcc8'; c.fillRect(0,0,256,128);
  c.strokeStyle = dark ? '#69726b' : '#697063'; c.lineWidth = 3; c.strokeRect(3,3,250,122);
  c.textAlign = 'center'; c.fillStyle = dark ? '#dcdcca' : '#293b32';
  c.font = '22px sans-serif'; c.fillText(sub,128,33); c.font = 'bold 55px sans-serif'; c.fillText(text,128,90);
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeWheel(parent: THREE.Group, x: number, z: number, id: CarId, materials: { tire: THREE.Material; rubber: THREE.Material; rim: THREE.Material; rimDark: THREE.Material; metal: THREE.Material; brake: THREE.Material }) {
  const pivot = new THREE.Group(); pivot.position.set(x, .37, z); parent.add(pivot);
  const spinning = new THREE.Group(); pivot.add(spinning);
  const cylinder = (radius: number, depth: number, mat: THREE.Material, xOffset = 0) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 32, 1), mat);
    mesh.rotation.z = Math.PI / 2; mesh.position.x = xOffset; mesh.castShadow = true; spinning.add(mesh); return mesh;
  };
  cylinder(.365, .27, materials.tire);
  cylinder(.265, .279, materials.rimDark);
  const side = Math.sign(x);
  cylinder(.205, .282, materials.brake);
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(.25, .018, 8, 40), materials.metal);
  rimRing.rotation.y = Math.PI / 2; rimRing.position.x = side * .147; spinning.add(rimRing);
  for (const r of [.292,.337]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, .006, 6, 40), materials.rubber);
    band.rotation.y = Math.PI / 2; band.position.x = side * .139; spinning.add(band);
  }
  const spokes = id === 'ae86' ? 8 : id === 'r32' ? 6 : 5;
  for (let i = 0; i < spokes; i++) {
    const a = i * Math.PI * 2 / spokes, inner = .068, outer = .226, w = id === 'ae86' ? .034 : .046;
    const radial = (r: number, tangent: number) => vec(side * .151, Math.sin(a) * r + Math.cos(a) * tangent, Math.cos(a) * r - Math.sin(a) * tangent);
    polygon(spinning, [radial(inner,-w*.7),radial(outer,-w*.65),radial(outer,w*.65),radial(inner,w*.7)], materials.rim);
  }
  cylinder(.073, .307, materials.rim, 0);
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5;
    const bolt = new THREE.Mesh(new THREE.SphereGeometry(.010, 7, 5), materials.metal);
    bolt.position.set(side * .158, Math.sin(a) * .049, Math.cos(a) * .049); spinning.add(bolt);
  }
  return { pivot, spinning };
}

const hasDetailedModel = (id: CarId): boolean => id === 'r32';

export function createCarModel(id: CarId) {
  if (id === 'ae86' || id === 'fd') return createDetailedCarModel(id);
  if (id === 'r32-low' || id === 'rx7-low') return createLowPolyCarModel(id);
  if (hasDetailedModel(id)) return createR32Model();
  return createProceduralCarModel(id);
}

function createProceduralCarModel(id: CarId) {
  const spec = SPECS[id], config = getCar(id), group = new THREE.Group();
  const paintColor: Record<CarId,string> = { ae86:'#d3d2c5', fc:'#d5d4ca', fd:'#c99c1b', r32:'#596267', 'r32-low':'#414653', 'rx7-low':'#f6c51b' };
  const paintTexture = paintedBodyTexture(), reflections = paintedReflections();
  const body = new THREE.MeshStandardMaterial({ color: paintColor[id], map:paintTexture, envMap:reflections, envMapIntensity:.48, roughness:.48, metalness:.22, vertexColors:true, side:THREE.DoubleSide });
  const paint = new THREE.MeshStandardMaterial({ color:paintColor[id], map:paintTexture, envMap:reflections, envMapIntensity:.48, roughness:.42, metalness:.22, side:THREE.DoubleSide });
  const hood = new THREE.MeshStandardMaterial({ color:'#222827', map:paintTexture, envMap:reflections, envMapIntensity:.5, roughness:.4, metalness:.15, vertexColors:true, side:THREE.DoubleSide });
  const black = standard('#222625',.7), rubber = standard('#121719',.92), trim = standard('#353936',.65),
    chrome = standard('#a6aaa0',.32,.72), rim = standard(id === 'ae86' ? '#7b725e' : '#b0b0a5', .35,.72),
    rimDark = standard('#303634',.5,.55), brake = standard('#545956',.58,.65),
    glassBorder = new THREE.MeshBasicMaterial({ color:'#10191c', side:THREE.DoubleSide }),
    glass = new THREE.MeshStandardMaterial({ color:'#d1c9b6', map:windowTexture(), envMap:reflections, envMapIntensity:.5, roughness:.34, metalness:.22, side:THREE.DoubleSide }),
    headLens = new THREE.MeshBasicMaterial({ map:lensTexture(), color:'#fff2d6', side:THREE.DoubleSide }),
    tail = new THREE.MeshBasicMaterial({ color:'#a94231', side:THREE.DoubleSide }),
    amber = new THREE.MeshBasicMaterial({ color:'#b86f30', side:THREE.DoubleSide }),
    sideTrim = new THREE.MeshBasicMaterial({color:'#292c29',side:THREE.DoubleSide});
  rim.side = THREE.DoubleSide;
  chrome.envMap = reflections; chrome.envMapIntensity = .55;
  rim.envMap = reflections; rim.envMapIntensity = .55;
  const bodyMesh = new THREE.Mesh(bodyGeometry(spec, id), [body, hood]); bodyMesh.castShadow = true; bodyMesh.receiveShadow = true; group.add(bodyMesh);
  const start = spec.sections[0].z, end = spec.sections.at(-1)!.z;
  const centerTop = sectionAt(spec, 0).top;
  const maxWidth = Math.max(...spec.sections.map(s => s.width));
  const wheels: THREE.Group[] = [], frontPivots: THREE.Group[] = [];
  const wheelMaterials = { tire:rubber, rubber:trim, rim, rimDark, metal:chrome, brake };
  for (const side of [-1,1]) {
    for (const z of [-spec.wheelbase,spec.wheelbase]) {
      const width = sectionAt(spec,z).width;
      const wheel = makeWheel(group, side * (width - .015), z, id, wheelMaterials);
      wheels.push(wheel.spinning); if (z > 0) frontPivots.push(wheel.pivot);
      const arch: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const a = Math.PI * i / 24, zz = z + .426 * Math.cos(a);
        arch.push(vec(side * (sectionAt(spec,zz).width + .007), .37 + .426 * Math.sin(a), zz));
      }
      tube(group,arch,id === 'ae86' ? .018 : .009, id === 'ae86' ? trim : paint);
    }
    // Trim, seams and handles run around the wheel openings rather than over them.
    sideBand(group,spec,side,id === 'ae86' ? .48 : .37,id === 'ae86' ? .585 : .40,id === 'ae86' ? sideTrim : paint,start+.10,end-.10);
    if (id === 'ae86') sideBand(group,spec,side,.625,.66,sideTrim,start+.12,end-.16);
    const doorFront = .65, doorBack = id === 'r32' ? -.83 : -.76;
    for (const z of [doorFront,doorBack]) {
      const {width,top} = sectionAt(spec,z);
      tube(group,[vec(side*(width+.008),.42,z),vec(side*(width+.009),.62,z),vec(side*(width-.008),top-.09,z)],.0045,trim);
    }
    const doorWidth = sectionAt(spec,-.46).width;
    rounded(group,[.018,.035,.16],[side*(doorWidth+.014),centerTop-.09,-.46],black,.008);
    const mirrorX = side * (maxWidth+.06);
    const mirror = rounded(group,[.19,.105,.22],[mirrorX,1.02,.54],id === 'ae86' ? black : paint,.04);
    mirror.rotation.y = side * .15;
    rounded(group,[.04,.07,.13],[side*(maxWidth-.01),.98,.52],black,.012);
    // Amber side repeater and a soft, painted shoulder highlight.
    rounded(group,[.012,.045,.11],[side*(sectionAt(spec,1.65).width+.014),.65,1.65],amber,.008);
    const highlight = new THREE.MeshBasicMaterial({color: id==='fd' ? '#f4d474' : '#ede5d1', transparent:true, opacity:.24,side:THREE.DoubleSide,depthWrite:false});
    sideBand(group,spec,side,.70,.718,highlight,-.8,1.1);
    if (id === 'ae86') {
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(.68,.15),new THREE.MeshBasicMaterial({map:doorLettering(),transparent:true,depthWrite:false,side:THREE.DoubleSide}));
      decal.rotation.y = side * Math.PI / 2;
      decal.position.set(side * (sectionAt(spec,-.08).width + .012),.755,-.08); group.add(decal);
    }
  }

  // Sculpt the roof and individual panes; the painted glass is repeated on each
  // pane and the body-coloured pillars sit above it.
  const roofW = spec.cabinWidth, baseW = maxWidth * .84;
  const frontTopL = vec(-roofW,spec.roofHeight,spec.roofFront), frontTopR = vec(roofW,spec.roofHeight,spec.roofFront);
  const rearTopL = vec(-roofW*.96,spec.roofHeight-.015,spec.roofRear), rearTopR = vec(roofW*.96,spec.roofHeight-.015,spec.roofRear);
  const frontL = vec(-baseW,sectionAt(spec,spec.windshieldBase).top+.025,spec.windshieldBase), frontR = vec(baseW,frontL.y,spec.windshieldBase);
  const rearL = vec(-baseW,sectionAt(spec,spec.rearBase).top+.025,spec.rearBase), rearR = vec(baseW,rearL.y,spec.rearBase);
  const roofCenterFront = vec(0,spec.roofHeight+.035,spec.roofFront), roofCenterRear = vec(0,spec.roofHeight+.025,spec.roofRear);
  polygon(group,[frontTopL,roofCenterFront,roofCenterRear,rearTopL],paint);
  polygon(group,[roofCenterFront,frontTopR,rearTopR,roofCenterRear],paint);
  const addWindow = (points: THREE.Vector3[]) => {
    const center = points.reduce((v,p) => v.add(p),new THREE.Vector3()).multiplyScalar(1/points.length);
    const normal = new THREE.Vector3().subVectors(points[1],points[0]).cross(new THREE.Vector3().subVectors(points[2],points[0])).normalize();
    if (Math.abs(normal.y) > .3 && normal.y < 0) normal.negate();
    if (Math.abs(normal.x) > .3 && Math.sign(normal.x) !== Math.sign(center.x)) normal.negate();
    // Lift both layers off the painted panel to avoid flicker at a distance.
    polygon(group,points.map(p => p.clone().addScaledVector(normal,.003)),glassBorder);
    const inner = points.map(p => p.clone().lerp(center,.075).addScaledVector(normal,.006));
    polygon(group,inner,glass,[0,0,1,0,1,1,0,1]);
  };
  addWindow([frontL,frontR,frontTopR,frontTopL]);
  addWindow([rearR,rearL,rearTopL,rearTopR]);
  for (const side of [-1,1]) {
    const fTop = side < 0 ? frontTopL : frontTopR, rTop = side < 0 ? rearTopL : rearTopR;
    const fBottom = side < 0 ? frontL : frontR, rBottom = side < 0 ? rearL : rearR;
    const midTop = fTop.clone().lerp(rTop,.54), midBottom = fBottom.clone().lerp(rBottom,.53);
    polygon(group,[fBottom,rBottom,rTop,fTop],paint);
    addWindow([fBottom,midBottom,midTop,fTop]);
    const rearWindowBase = rBottom.clone().lerp(midBottom,id === 'ae86' ? .18 : .12);
    const rearWindowTop = rTop.clone().lerp(midTop,id === 'ae86' ? .12 : .06);
    addWindow([midBottom,rearWindowBase,rearWindowTop,midTop]);
    tube(group,[fBottom,fTop,rTop,rBottom],.019,paint);
    tube(group,[midBottom,midTop],.016,id === 'ae86' ? black : paint);
    // Wiper on the front glass, placed as a tapered pair of fine ink strokes.
    const startWipe = fBottom.clone().lerp(side < 0 ? frontR : frontL,.07).lerp(fTop,.09);
    const endWipe = fBottom.clone().lerp(side < 0 ? frontR : frontL,.39).lerp(fTop,.105);
    tube(group,[startWipe,endWipe],.009,black);
  }

  // Bumper fascias and model-specific intake treatment.
  const bumper = id === 'ae86' ? black : paint;
  const frontWidth = sectionAt(spec,end).width, rearWidth = sectionAt(spec,start).width;
  rounded(group,[frontWidth*1.98,.16,.16],[0,.40,end-.005],bumper,.045);
  rounded(group,[rearWidth*1.98,.15,.15],[0,.39,start+.01],id === 'ae86' ? black : paint,.035);
  const grilleWidth = id === 'r32' ? 1.16 : id === 'fd' ? .92 : 1.05;
  rounded(group,[grilleWidth,.13,.025],[0,.39,end+.08],black,.025);
  for (let i = 0; i < 3; i++) rounded(group,[grilleWidth*.93,.008,.008],[0,.355+i*.037,end+.098],trim,.003);
  if (id === 'r32') {
    rounded(group,[.65,.095,.025],[0,.72,end+.015],black,.006);
    for (let i = 0; i < 3; i++) rounded(group,[.61,.009,.01],[0,.69+i*.025,end+.033],chrome,.003);
  }
  for (const side of [-1,1]) {
    if (id !== 'r32') {
      const lightZ = end - .34, top = sectionAt(spec,lightZ).top;
      const pod = rounded(group,[.39,.22,.34],[side*.55,top+.105,lightZ],id === 'ae86' ? black : paint,.025); pod.rotation.x = -.12;
      rounded(group,[.32,.15,.012],[side*.55,top+.11,lightZ+.175],black,.012);
      polygon(group,[vec(side*.55-.14,top+.045,lightZ+.184),vec(side*.55+.14,top+.045,lightZ+.184),vec(side*.55+.14,top+.17,lightZ+.184),vec(side*.55-.14,top+.17,lightZ+.184)],headLens,[0,0,1,0,1,1,0,1]);
      rounded(group,[.39,.035,.34],[side*.55,top+.22,lightZ],id === 'ae86' ? black : paint,.012);
    } else {
      rounded(group,[.58,.17,.025],[side*.52,.73,end+.012],black,.018);
      polygon(group,[vec(side*.52-.25,.665,end+.032),vec(side*.52+.25,.665,end+.032),vec(side*.52+.25,.79,end+.032),vec(side*.52-.25,.79,end+.032)],headLens,[0,0,1,0,1,1,0,1]);
    }
    rounded(group,[.15,.07,.025],[side*(maxWidth*.73),.49,end+.082],amber,.009);
    if (id === 'r32' || id === 'fd') {
      rounded(group,[.62,.18,.035],[side*.46,.69,start-.025],black,.016);
      for (let i = 0; i < 2; i++) {
        const light = new THREE.Mesh(new THREE.CylinderGeometry(i ? .075 : .095,i ? .075 : .095,.022,24),tail);
        light.rotation.x = Math.PI / 2; light.position.set(side*(.34+i*.24),.70,start-.05); group.add(light);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(i ? .078 : .098,.009,5,24),trim); ring.position.set(light.position.x,light.position.y,start-.064); group.add(ring);
      }
    } else {
      rounded(group,[.59,.18,.035],[side*.48,.70,start-.025],black,.012);
      rounded(group,[.49,.115,.015],[side*.48,.70,start-.05],tail,.008);
      for (let i=0;i<3;i++) rounded(group,[.009,.11,.012],[side*.48+(i-1)*.12,.70,start-.062],trim,.002);
    }
  }
  const plateNumbers: Record<CarId,string> = { ae86:'13-954', fc:'21-619', fd:'23-739', r32:'32-240', 'r32-low':'32-240', 'rx7-low':'21-619' };
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(.36,.18), new THREE.MeshBasicMaterial({map:labelTexture(plateNumbers[id],'群馬 55'),side:THREE.DoubleSide}));
  plate.position.set(0,.61,start-.055); plate.rotation.y=Math.PI; group.add(plate);
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(.21,.05),new THREE.MeshBasicMaterial({map:labelTexture(id === 'ae86' ? 'TRUENO' : config.code,'',true),side:THREE.DoubleSide}));
  badge.position.set(-.48,.82,start-.045); badge.rotation.y=Math.PI; group.add(badge);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(.065,.075,.22,16,1,true),chrome);
  exhaust.rotation.x = Math.PI/2; exhaust.position.set(-.62,.29,start-.1); group.add(exhaust);
  const exhaustHole = new THREE.Mesh(new THREE.CircleGeometry(.052,16),black); exhaustHole.position.set(-.62,.29,start-.215); exhaustHole.rotation.y=Math.PI; group.add(exhaustHole);

  if (id !== 'ae86') {
    const wingY = id === 'fd' ? 1.15 : id === 'fc' ? .91 : 1.07, wingZ = start + .27;
    for (const x of [-.55,.55]) rounded(group,[.065,wingY-.75,.13],[x,(wingY+.75)/2,wingZ],paint,.015);
    const wing = rounded(group,[maxWidth*1.82,.065,id === 'fd' ? .31 : .23],[0,wingY,wingZ],paint,.025); wing.rotation.x = -.07;
    if (id === 'fd') for (const side of [-1,1]) rounded(group,[.04,.14,.30],[side*maxWidth*.91,wingY+.02,wingZ],paint,.018);
  } else {
    rounded(group,[1.37,.045,.16],[0,.86,start+.12],black,.015);
  }
  // Rear window defroster lines convey scale without covering the reflection.
  for (let i = 1; i <= 4; i++) {
    const t = .14+i*.13, left = rearL.clone().lerp(rearTopL,t), right = rearR.clone().lerp(rearTopR,t);
    left.y += .006; right.y += .006; tube(group,[left,right],.0025,trim);
  }
  group.userData = { wheels, frontPivots, taillights:tail, length:end };
  group.scale.setScalar(1.18);
  return group;
}

export { disposeObject } from './dispose';
