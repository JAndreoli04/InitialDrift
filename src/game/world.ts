import * as THREE from 'three';
import { MountainTrack, ROAD_WIDTH, TURNAROUND_RADIUS, type TrackTunnel } from './track';
import { createTerrain } from './terrain';

const toon = (color: string) => new THREE.MeshToonMaterial({ color });

function ribbon(track: MountainTrack, from: number, to: number, lift: number, material: THREE.Material, line = false) {
  const positions: number[] = [], indices: number[] = [], uvs: number[] = [];
  track.points.forEach((p, i) => {
    for (const offset of [from, to]) {
      positions.push(p.x + p.nx * offset, p.y + lift, p.z + p.nz * offset);
      uvs.push(line ? (offset - from) / (to - from) : offset / 3.5, p.distance / (line ? 8 : 3.5));
    }
    if (i < track.points.length - 1) { const a = i * 2; indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geometry.setIndex(indices); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material); mesh.receiveShadow = true;
  return mesh;
}

function wornPaintTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ededed'; ctx.fillRect(0, 0, 128, 512);
  let seed = 1751;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2400; i++) {
    const value = Math.floor(100 + random() * 150);
    ctx.fillStyle = `rgb(${value},${value},${value})`;
    ctx.fillRect(random() * 128, random() * 512, 1 + random() * 3, 1 + random() * 7);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping; texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = 4;
  return texture;
}

function tireWear(track: MountainTrack) {
  const positions: number[] = [], indices: number[] = [], colors: number[] = [];
  for (let i = 8; i < track.points.length - 9; i++) {
    const p = track.points[i], q = track.points[i + 1], before = track.points[i - 8], after = track.points[i + 8];
    const bend = Math.abs(before.nx * after.nz - before.nz * after.nx);
    if (bend < .08) continue;
    for (const side of [-1, 1]) for (const lane of [-1, 1]) {
      const offset = lane + side * .35;
      const a = positions.length / 3;
      for (const [point, shift] of [[p,-.10],[p,.10],[q,-.10],[q,.10]] as const) {
        positions.push(point.x + point.nx * (offset + shift), point.y + .033, point.z + point.nz * (offset + shift));
        const alpha = Math.min(.22, (bend - .08) * .8) * (.78 + .22 * Math.sin(point.distance * .17 + side));
        colors.push(.10,.105,.105,Math.max(0,alpha));
      }
      indices.push(a,a+2,a+1,a+1,a+2,a+3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4)); geometry.setIndex(indices); geometry.computeVertexNormals();
  const material = new THREE.MeshBasicMaterial({ vertexColors:true, transparent:true, depthWrite:false, side:THREE.DoubleSide });
  return new THREE.Mesh(geometry,material);
}

function drainageGutters(track: MountainTrack, side: -1 | 1) {
  const positions: number[] = [], indices: number[] = [], grooves: number[] = [];
  const edge = ROAD_WIDTH / 2 + .1, width = .95;
  let run: typeof track.points = [];
  const flush = () => {
    if (run.length > 1) {
      const start = positions.length / 3;
      for (const p of run) {
        for (const offset of [edge, edge + width]) positions.push(p.x + p.nx * side * offset, p.y + .035, p.z + p.nz * side * offset);
      }
      for (let i = 0; i < run.length - 1; i++) {
        const a = start + i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    run = [];
  };
  track.points.forEach((p, i) => {
    if (i < 8 || i >= track.points.length - 8) { flush(); return; }
    const before = track.points[i - 8], after = track.points[i + 8];
    const bend = before.nx * after.nz - before.nz * after.nx;
    if (Math.abs(bend) <= .2 || -Math.sign(bend) !== side) { flush(); return; }
    run.push(p);
    if (i % 6 === 0) {
      const tx = -p.nz, tz = p.nx;
      for (const offset of [edge + .06, edge + width - .06]) for (const along of [-.045, .045]) {
        grooves.push(p.x + p.nx * side * offset + tx * along, p.y + .055, p.z + p.nz * side * offset + tz * along);
      }
    }
  });
  flush();

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const channel = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: '#858b83', roughness: .96, side: THREE.DoubleSide }));
  channel.receiveShadow = true;

  const groovePositions: number[] = [];
  for (let i = 0; i < grooves.length; i += 12) groovePositions.push(...grooves.slice(i, i + 12));
  const grooveIndices: number[] = [];
  for (let i = 0; i < groovePositions.length / 3; i += 4) grooveIndices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  const grooveGeometry = new THREE.BufferGeometry();
  grooveGeometry.setAttribute('position', new THREE.Float32BufferAttribute(groovePositions, 3));
  grooveGeometry.setIndex(grooveIndices);
  const groove = new THREE.Mesh(grooveGeometry, new THREE.MeshBasicMaterial({ color: '#454b47', side: THREE.DoubleSide }));
  return new THREE.Group().add(channel, groove);
}

function tunnel(track: MountainTrack, section: TrackTunnel) {
  const halfWidth = ROAD_WIDTH / 2 + 1.2;
  const profile: [number, number][] = [
    [-halfWidth, 0], [-halfWidth, 4.2], [-halfWidth * .76, 5.0],
    [-halfWidth * .42, 5.8], [0, 6.1], [halfWidth * .42, 5.8],
    [halfWidth * .76, 5.0], [halfWidth, 4.2], [halfWidth, 0],
  ];
  const point = (p: MountainTrack['points'][number], lateral: number, height: number) =>
    [p.x + p.nx * lateral, p.y + height, p.z + p.nz * lateral];
  const positions: number[] = [], indices: number[] = [];
  const profileSize = profile.length;
  for (let i = section.startIndex; i <= section.endIndex; i++) {
    const p = track.points[i];
    for (const [lateral, height] of profile) positions.push(...point(p, lateral, height));
    if (i < section.endIndex) for (let j = 0; j < profileSize - 1; j++) {
      const a = (i - section.startIndex) * profileSize + j;
      indices.push(a, a + profileSize, a + 1, a + 1, a + profileSize, a + profileSize + 1);
    }
  }
  const shellGeometry = new THREE.BufferGeometry();
  shellGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shellGeometry.setIndex(indices); shellGeometry.computeVertexNormals();
  const shell = new THREE.Mesh(shellGeometry, new THREE.MeshStandardMaterial({ color: '#4b504b', roughness: 1, side: THREE.DoubleSide }));
  shell.receiveShadow = true;

  const portalPositions: number[] = [], portalIndices: number[] = [];
  for (const index of [section.startIndex, section.endIndex]) {
    const base = portalPositions.length / 3;
    const p = track.points[index];
    for (const [lateral, height] of profile) {
      portalPositions.push(...point(p, lateral, height));
      const outerLateral = lateral + Math.sign(lateral) * .45;
      portalPositions.push(...point(p, outerLateral, height === 0 ? 0 : height + .8));
    }
    for (let j = 0; j < profileSize - 1; j++) {
      const a = base + j * 2;
      portalIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const portalGeometry = new THREE.BufferGeometry();
  portalGeometry.setAttribute('position', new THREE.Float32BufferAttribute(portalPositions, 3));
  portalGeometry.setIndex(portalIndices); portalGeometry.computeVertexNormals();
  const portalMaterial = toon('#777a70');
  portalMaterial.side = THREE.DoubleSide;
  const portals = new THREE.Mesh(portalGeometry, portalMaterial);
  portals.castShadow = true; portals.receiveShadow = true;
  return new THREE.Group().add(shell, portals);
}

export function mountainSupport(track: MountainTrack, section: TrackTunnel) {
  const halfWidth = ROAD_WIDTH / 2 + 1.2;
  const openingHalfWidth = halfWidth + .65;
  const arch: [number, number][] = [
    [-openingHalfWidth, -1], [-openingHalfWidth, 4.75],
    [-openingHalfWidth * .76, 5.55], [-openingHalfWidth * .42, 6.25],
    [0, 6.55], [openingHalfWidth * .42, 6.25],
    [openingHalfWidth * .76, 5.55], [openingHalfWidth, 4.75],
    [openingHalfWidth, -1],
  ];
  const outlineAt = (index: number) => {
    const p = track.points[index], upper = track.points[section.upperIndex];
    const lateral = (upper.x - p.x) * p.nx + (upper.z - p.z) * p.nz;
    const height = upper.y - p.y - .35;
    const extent = Math.max(46, Math.abs(lateral) + 28);
    const outline: [number, number][] = [
      [-extent, -10], [-extent, 0], [lateral - 24, height * .88],
      [lateral - 12, height], [lateral + 12, height],
      [lateral + 24, height * .88], [extent, 0], [extent, -10],
    ];
    return outline.flatMap((point, i) => {
      const next = outline[(i + 1) % outline.length];
      return Array.from({ length: 8 }, (_, step) => {
        const t = step / 8;
        return [point[0] + (next[0] - point[0]) * t, point[1] + (next[1] - point[1]) * t] as [number, number];
      });
    });
  };
  const crossSections = Array.from(
    { length: section.endIndex - section.startIndex + 1 },
    (_, offset) => section.startIndex + offset,
  ).map(index => ({ index, outline: outlineAt(index) }));
  const position = (index: number, [lateral, height]: [number, number]) => {
    const p = track.points[index];
    return [p.x + p.nx * lateral, p.y + height, p.z + p.nz * lateral];
  };
  const surface = (contours: [number, number][][], closed: boolean) => {
    const positions: number[] = [], indices: number[] = [];
    const count = contours[0].length;
    crossSections.forEach(({ index }, sectionIndex) => {
      for (const point of contours[sectionIndex]) positions.push(...position(index, point));
    });
    for (let i = 0; i < crossSections.length - 1; i++) {
      const edgeCount = closed ? count : count - 1;
      for (let j = 0; j < edgeCount; j++) {
        const next = (j + 1) % count, a = i * count + j, b = i * count + next;
        indices.push(a, a + count, b, b, a + count, i * count + next + count);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    return geometry;
  };
  const cap = (index: number, outline: [number, number][]) => {
    const shape = new THREE.Shape();
    shape.moveTo(...outline[0]);
    for (const point of outline.slice(1)) shape.lineTo(...point);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(...arch.at(-1)!);
    for (const point of arch.slice(0, -1).reverse()) hole.lineTo(...point);
    hole.closePath(); shape.holes.push(hole);
    const geometry = new THREE.ShapeGeometry(shape);
    const vertices = geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const [x, y, z] = position(index, [vertices.getX(i), vertices.getY(i)]);
      vertices.setXYZ(i, x, y, z);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const clearAboveRoad = (geometry: THREE.BufferGeometry, clipFaces = true) => {
    const vertices = geometry.attributes.position;
    const upperSegments = Array.from({ length: 60 }, (_, offset) => section.upperIndex - 30 + offset);
    const lowerPoints = track.points.slice(section.startIndex, section.endIndex + 1);
    const requiredDrop = (x: number, z: number, y: number, width: number) => {
      let nearestLowerDistance = Infinity, lowerHeight = 0;
      for (const p of lowerPoints) {
        const distance = Math.hypot(x - p.x, z - p.z);
        if (distance < nearestLowerDistance) {
          nearestLowerDistance = distance;
          lowerHeight = p.y;
        }
      }
      let targetHeight = Infinity;
      for (const i of upperSegments) {
        const a = track.points[i], b = track.points[i + 1];
        const dx = b.x - a.x, dz = b.z - a.z, lengthSquared = dx * dx + dz * dz;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSquared));
        const distance = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
        const roadY = a.y + (b.y - a.y) * t + .012;
        if (distance <= width && roadY > lowerHeight + .15) {
          targetHeight = Math.min(targetHeight, Math.max(lowerHeight + .15, roadY - .9));
        }
      }
      return Number.isFinite(targetHeight) ? Math.max(0, y - targetHeight) : 0;
    };
    for (let vertex = 0; vertex < vertices.count; vertex++) {
      const drop = requiredDrop(vertices.getX(vertex), vertices.getZ(vertex), vertices.getY(vertex), ROAD_WIDTH / 2 + 7);
      if (drop > 0) vertices.setY(vertex, vertices.getY(vertex) - drop);
    }
    if (clipFaces) {
      const indices = geometry.index;
      const triangleCount = (indices?.count ?? vertices.count) / 3;
      for (let pass = 0; pass < 3; pass++) {
        let changed = false;
        for (let triangle = 0; triangle < triangleCount; triangle++) {
          const vertexIndices = [0, 1, 2].map(corner => indices?.getX(triangle * 3 + corner) ?? triangle * 3 + corner);
          let drop = 0;
          for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4 - a; b++) {
            const c = 4 - a - b;
            const x = (vertices.getX(vertexIndices[0]) * a + vertices.getX(vertexIndices[1]) * b + vertices.getX(vertexIndices[2]) * c) / 4;
            const y = (vertices.getY(vertexIndices[0]) * a + vertices.getY(vertexIndices[1]) * b + vertices.getY(vertexIndices[2]) * c) / 4;
            const z = (vertices.getZ(vertexIndices[0]) * a + vertices.getZ(vertexIndices[1]) * b + vertices.getZ(vertexIndices[2]) * c) / 4;
            drop = Math.max(drop, requiredDrop(x, z, y, ROAD_WIDTH / 2));
          }
          if (drop <= .001) continue;
          for (const index of vertexIndices) vertices.setY(index, vertices.getY(index) - drop);
          changed = true;
        }
        if (!changed) break;
      }
    }
    geometry.computeVertexNormals();
  };
  const outerSurface = surface(crossSections.map(section => section.outline), true);
  clearAboveRoad(outerSurface);
  const startCap = cap(section.startIndex, crossSections[0].outline);
  clearAboveRoad(startCap);
  const endCap = cap(section.endIndex, crossSections.at(-1)!.outline);
  clearAboveRoad(endCap);
  const innerSurface = surface(crossSections.map(() => arch), true);
  clearAboveRoad(innerSurface, false);
  const material = toon('#65775b');
  material.side = THREE.DoubleSide;
  const mountain = new THREE.Group();
  mountain.add(
    new THREE.Mesh(outerSurface, material),
    new THREE.Mesh(innerSurface, material),
    new THREE.Mesh(startCap, material),
    new THREE.Mesh(endCap, material),
  );
  for (const child of mountain.children) {
    child.castShadow = true;
    child.receiveShadow = true;
  }
  return mountain;
}

function signTexture(title: string, subtitle: string) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 224;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#283e37'; ctx.fillRect(0, 0, 512, 224);
  ctx.strokeStyle = '#e9ebd5'; ctx.lineWidth = 7; ctx.strokeRect(10, 10, 492, 204);
  ctx.fillStyle = '#e9ebd5'; ctx.textAlign = 'center'; ctx.font = 'bold 66px sans-serif'; ctx.fillText(title, 256, 101);
  ctx.font = '27px sans-serif'; ctx.fillText(subtitle, 256, 164);
  return new THREE.CanvasTexture(canvas);
}

export function createWorld(track: MountainTrack, low: boolean) {
  const world = new THREE.Group();
  const asphaltTexture = new THREE.TextureLoader().load('/asphalt-painted.jpg');
  asphaltTexture.colorSpace = THREE.SRGBColorSpace;
  asphaltTexture.wrapS = THREE.RepeatWrapping; asphaltTexture.wrapT = THREE.RepeatWrapping; asphaltTexture.anisotropy = low ? 2 : 8;
  const asphalt = new THREE.MeshStandardMaterial({ color:'#91a1a8', map:asphaltTexture, roughness:.96, metalness:0 });
  const shoulder = new THREE.MeshStandardMaterial({color:'#636d6b',roughness:.94});
  const wear = wornPaintTexture();
  const white = new THREE.MeshStandardMaterial({ color:'#dadbd1', roughness:.95, alphaMap:wear, transparent:true });
  const centerline = new THREE.MeshStandardMaterial({color:'#c38e44',roughness:.95,alphaMap:wear,transparent:true});
  world.add(ribbon(track, -ROAD_WIDTH / 2 - 1.5, ROAD_WIDTH / 2 + 1.5, -.035, shoulder));
  world.add(ribbon(track, -ROAD_WIDTH / 2, ROAD_WIDTH / 2, .012, asphalt));
  for (const offset of [-1, 1]) world.add(ribbon(track, offset * (ROAD_WIDTH / 2 - .27) - .065, offset * (ROAD_WIDTH / 2 - .27) + .065, .026, white, true));
  world.add(ribbon(track, -.085, .085, .028, centerline, true));
  world.add(tireWear(track));
  world.add(drainageGutters(track, -1), drainageGutters(track, 1));
  for (const section of track.tunnels) world.add(tunnel(track, section));

  for (const i of [0, track.points.length - 1]) {
    const p = track.points[i];
    const pad = new THREE.Mesh(new THREE.CircleGeometry(TURNAROUND_RADIUS, 48), asphalt);
    const padUV = pad.geometry.getAttribute('uv');
    for (let j = 0; j < padUV.count; j++) padUV.setXY(j, padUV.getX(j) * (TURNAROUND_RADIUS * 2 / 3.5), padUV.getY(j) * (TURNAROUND_RADIUS * 2 / 3.5));
    pad.rotation.x = -Math.PI / 2; pad.position.set(p.x, p.y + .04, p.z); pad.receiveShadow = true; world.add(pad);
    const ring = new THREE.Mesh(new THREE.RingGeometry(TURNAROUND_RADIUS - .6, TURNAROUND_RADIUS - .4, 64), white);
    ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, p.y + .055, p.z); world.add(ring);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.5), new THREE.MeshBasicMaterial({ map: signTexture(i === 0 ? '秋名山' : 'また来よう', i === 0 ? 'AKINA PASS  ·  ALT. 1,390 M' : 'THE LONG WAY HOME'), side: THREE.DoubleSide }));
    board.position.set(p.x + 14, p.y + 4.6, p.z); board.rotation.y = Math.PI / 2; world.add(board);
    for (const z of [-2.7, 2.7]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 5, 6), toon('#9baca4'));
      post.position.set(p.x + 14, p.y + 2.4, p.z + z); world.add(post);
    }
  }

  // A continuous terrain surface follows the height of the nearest road section.
  const terrain = createTerrain(track, low);
  const ground = new THREE.Mesh(terrain, new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true })); ground.receiveShadow = true; world.add(ground);
  for (const section of track.tunnels) world.add(mountainSupport(track, section));

  // Guardrails use instancing, keeping an entire mountain pass to a few draw calls.
  const railData: { position: THREE.Vector3; next: THREE.Vector3 }[] = [];
  const poles: THREE.Vector3[] = [];
  track.points.forEach((p, i) => {
    if (i === track.points.length - 1 || p.distance < 23 || p.distance > track.length - 23) return;
    const q = track.points[i + 1];
    for (const side of [-1, 1]) {
      railData.push({ position: new THREE.Vector3(p.x + p.nx * 8.1 * side, p.y + .78, p.z + p.nz * 8.1 * side), next: new THREE.Vector3(q.x + q.nx * 8.1 * side, q.y + .78, q.z + q.nz * 8.1 * side) });
      if (i % 4 === 0) poles.push(new THREE.Vector3(p.x + p.nx * 8.1 * side, p.y + .45, p.z + p.nz * 8.1 * side));
    }
  });
  const railShape = new THREE.Shape();
  railShape.moveTo(-.03,-.23); railShape.lineTo(.035,-.21); railShape.lineTo(.085,-.15); railShape.lineTo(.015,-.07);
  railShape.lineTo(.015,.07); railShape.lineTo(.085,.15); railShape.lineTo(.035,.21); railShape.lineTo(-.03,.23);
  railShape.lineTo(-.065,.18); railShape.lineTo(-.015,.10); railShape.lineTo(-.015,-.10); railShape.lineTo(-.065,-.18); railShape.closePath();
  const railGeometry = new THREE.ExtrudeGeometry(railShape,{depth:1,bevelEnabled:false}); railGeometry.translate(0,0,-.5);
  const rails = new THREE.InstancedMesh(railGeometry, new THREE.MeshStandardMaterial({color:'#8f9a95',metalness:.42,roughness:.55}), railData.length);
  const poleMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, .95, .12), new THREE.MeshStandardMaterial({color:'#7b8985',metalness:.36,roughness:.7}), poles.length);
  const dummy = new THREE.Object3D();
  railData.forEach(({ position, next }, i) => {
    dummy.position.copy(position).lerp(next, .5); dummy.lookAt(next); dummy.scale.set(1, 1, position.distanceTo(next) + .03); dummy.updateMatrix(); rails.setMatrixAt(i, dummy.matrix);
  });
  poles.forEach((position, i) => { dummy.position.copy(position); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); poleMesh.setMatrixAt(i, dummy.matrix); });
  world.add(rails, poleMesh);

  let seed = 1986;
  const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const trees: { x: number; y: number; z: number; h: number; color: THREE.Color }[] = [];
  for (let i = 0; i < track.points.length; i += low ? 6 : 3) {
    const p = track.points[i];
    for (const side of [-1, 1]) for (let n = 0; n < (low ? 2 : 3); n++) {
      const offset = 15 + random() * 85;
      const x = p.x + p.nx * offset * side + (random() - .5) * 15;
      const z = p.z + p.nz * offset * side + (random() - .5) * 15;
      const near = track.closest(x, z);
      const insideTunnelMountain = track.tunnels.some(({ lowerIndex }) => {
        const tunnelPoint = track.points[lowerIndex];
        return Math.hypot(x - tunnelPoint.x, z - tunnelPoint.z) < 55;
      });
      if (near.distance < 13 || track.endpoint(x, z) || insideTunnelMountain) continue;
      const y = near.point.y - .55 + Math.min(1, Math.max(0, near.distance - 14) / 75) * (Math.sin(x * .018) * 15 + Math.cos(z * .026) * 12 - 9);
      trees.push({ x, y, z, h: 5 + random() * 8, color: new THREE.Color().setHSL(.24 + random() * .07, .16 + random() * .13, .17 + random() * .1) });
    }
  }
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.11, .2, 1, 5), toon('#5c6450'), trees.length);
  const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), toon('#ffffff'), trees.length * 2);
  trees.forEach((tree, i) => {
    dummy.rotation.set(0, random() * 6.28, 0); dummy.position.set(tree.x, tree.y + tree.h * .25, tree.z); dummy.scale.set(1, tree.h * .55, 1); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
    for (let n = 0; n < 2; n++) {
      dummy.position.set(tree.x, tree.y + tree.h * (.56 + n * .23), tree.z); dummy.scale.set(tree.h * (.34 - n * .08), tree.h * .7, tree.h * (.34 - n * .08)); dummy.updateMatrix();
      crowns.setMatrixAt(i * 2 + n, dummy.matrix); crowns.setColorAt(i * 2 + n, tree.color);
    }
  });
  world.add(trunks, crowns);

  // Hand-painted-looking distant ridges make the valley feel much larger than the road.
  for (let i = 0; i < 22; i++) {
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(220 + random() * 190, 190 + random() * 230, 5), toon(i % 2 ? '#82978a' : '#91a396'));
    const angle = i / 22 * Math.PI * 2;
    mountain.position.set(Math.cos(angle) * 980, 45, -440 + Math.sin(angle) * 1300); mountain.rotation.y = random() * 6.28; world.add(mountain);
  }

  // Reflective chevrons are placed on the outside of the tighter bends.
  for (let i = 30; i < track.points.length - 30; i += 12) {
    const before = track.points[i - 8], p = track.points[i], after = track.points[i + 8];
    const bend = before.nx * after.nz - before.nz * after.nx;
    if (Math.abs(bend) < .28) continue;
    const side = Math.sign(bend);
    const marker = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.2, .85, .08), toon('#ead179')); board.position.y = 1.65; marker.add(board);
    const shape = new THREE.Shape(); shape.moveTo(-.3, -.3); shape.lineTo(.12, 0); shape.lineTo(-.3, .3); shape.lineTo(-.04, .3); shape.lineTo(.38, 0); shape.lineTo(-.04, -.3); shape.closePath();
    const arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: '#394439', side: THREE.DoubleSide })); arrow.position.set(0, 1.65, .048); marker.add(arrow);
    const post = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.3, .08), toon('#a8b0a0')); post.position.y = .65; marker.add(post);
    marker.position.set(p.x + p.nx * 9.2 * side, p.y, p.z + p.nz * 9.2 * side);
    marker.lookAt(p.x, p.y, p.z); world.add(marker);
  }
  return world;
}
