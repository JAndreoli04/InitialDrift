import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import r32Url from '../assets/r32-gtr-david-holiday.glb?url';
import { disposeObject } from './dispose';

// The source mesh is oriented +Z forward. Normalize the coachwork to Nissan's
// published 4545 × 1755 × 1340 mm dimensions, with the wheelbase centred on
// the same origin used by the arcade vehicle. The game's existing visual scale
// is retained after normalization.
const TARGET = { length: 4.545, width: 1.755, height: 1.340, visualScale: 1.18 };
const WHEEL_MESHES = ['Object_18', 'Object_22', 'Object_26', 'Object_30'];
const BODY_MATERIAL = 'Material.003';
const WINDOW_MATERIALS = new Set(['Material.038', 'Material.001']);

export function makeReflections() {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const grad = context.createLinearGradient(0,0,0,256);
  grad.addColorStop(0,'#687a83'); grad.addColorStop(.34,'#b9c3ba');
  grad.addColorStop(.49,'#d0bd9e'); grad.addColorStop(.515,'#465851');
  grad.addColorStop(.7,'#303f39'); grad.addColorStop(1,'#26332f');
  context.fillStyle=grad; context.fillRect(0,0,512,256);
  let seed=931; const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let i=0;i<120;i++){
    const x=random()*512, y=105+random()*37;
    context.fillStyle=i%4?'rgba(25,37,34,.12)':'rgba(208,176,127,.12)';
    context.beginPath(); context.ellipse(x,y,5+random()*27,1+random()*4,0,0,Math.PI*2); context.fill();
  }
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  texture.mapping=THREE.EquirectangularReflectionMapping; return texture;
}

function makeHeadlightLens() {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=160;
  const ctx=canvas.getContext('2d')!;
  const base=ctx.createLinearGradient(0,0,0,160);
  base.addColorStop(0,'#74817d'); base.addColorStop(.25,'#c6c9ba'); base.addColorStop(.6,'#899492'); base.addColorStop(1,'#475451');
  ctx.fillStyle=base; ctx.fillRect(0,0,512,160);
  // Projector and reflector are painted onto the existing headlight surface.
  // They therefore follow the original curved, recessed fascia.
  for(const [x,r] of [[182,48]] as const) {
    ctx.fillStyle='#343d3c';ctx.beginPath();ctx.ellipse(x,80,r,r*.9,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#d9d7c6';ctx.lineWidth=5;ctx.stroke();
    const lens=ctx.createRadialGradient(x-12,62,2,x,80,r);
    lens.addColorStop(0,'#aab5ae');lens.addColorStop(.34,'#5d6c69');lens.addColorStop(.7,'#303f3f');lens.addColorStop(1,'#172526');
    ctx.fillStyle=lens;ctx.beginPath();ctx.ellipse(x,80,r*.77,r*.68,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(255,247,216,.65)';ctx.beginPath();ctx.ellipse(x-13,61,10,5,-.3,0,Math.PI*2);ctx.fill();
  }
  const reflector=ctx.createLinearGradient(306,0,410,0);
  reflector.addColorStop(0,'#687573');reflector.addColorStop(.5,'#d1d4c7');reflector.addColorStop(1,'#63706d');
  ctx.fillStyle=reflector;ctx.fillRect(310,30,96,100);
  ctx.strokeStyle='#414d4b';ctx.lineWidth=5;ctx.strokeRect(310,30,96,100);
  ctx.strokeStyle='rgba(231,232,216,.22)';ctx.lineWidth=2;
  for(let x=5;x<512;x+=12){ctx.beginPath();ctx.moveTo(x,5);ctx.lineTo(x,155);ctx.stroke();}
  ctx.strokeStyle='#303b38';ctx.lineWidth=7;ctx.strokeRect(4,4,504,152);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}

function addFinishingDetails(group: THREE.Group) {
  // The original mesh has a single glass surface along each side. Add a fine
  // black B-pillar at the stock position so the door glass and quarter glass
  // keep the distinctive R32 profile in side and three-quarter views.
  const trim=new THREE.MeshStandardMaterial({color:'#141c1e',roughness:.58,metalness:.12});
  for(const side of [-1,1]) {
    const path=new THREE.CatmullRomCurve3([
      new THREE.Vector3(side*.698,.923,-.61),new THREE.Vector3(side*.66,.995,-.58),
      new THREE.Vector3(side*.62,1.07,-.54),new THREE.Vector3(side*.53,1.23,-.47),
    ]);
    const pillar=new THREE.Mesh(new THREE.TubeGeometry(path,16,.012,6),trim);group.add(pillar);
  }
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#d6d6c3';c.fillRect(0,0,512,256);
  c.strokeStyle='#526257';c.lineWidth=8;c.strokeRect(5,5,502,246);
  c.textAlign='center';c.fillStyle='#263f33';c.font='42px sans-serif';c.fillText('群馬 33',256,69);
  c.font='bold 100px sans-serif';c.fillText('32-240',256,185);
  const plateTexture=new THREE.CanvasTexture(canvas);plateTexture.colorSpace=THREE.SRGBColorSpace;
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(.31,.155),new THREE.MeshStandardMaterial({map:plateTexture,roughness:.82}));
  plate.position.set(0,.565,-2.274);plate.rotation.y=Math.PI;group.add(plate);
}

function addIntercooler(group: THREE.Group, source: THREE.Group) {
  const grille=source.getObjectByName('Object_6') as THREE.Mesh | undefined;
  if(!grille) throw new Error('R32 front grille surface is missing');
  group.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(), direction=new THREE.Vector3(0,0,-1).transformDirection(group.matrixWorld);
  const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  const columns=8, rows=4;
  for(let row=0;row<=rows;row++) for(let col=0;col<=columns;col++) {
    const x=THREE.MathUtils.lerp(-.30,.30,col/columns),y=THREE.MathUtils.lerp(.315,.43,row/rows);
    ray.set(group.localToWorld(new THREE.Vector3(x,y,4)),direction);
    const hit=ray.intersectObject(grille)[0];
    if(!hit) throw new Error('R32 intercooler could not be fitted to the grille');
    const point=group.worldToLocal(hit.point.clone());point.z+=.002;
    positions.push(point.x,point.y,point.z);uvs.push(col/columns,row/rows);
    if(row<rows && col<columns){const a=row*(columns+1)+col,b=a+columns+1;indices.push(a,a+1,b,a+1,b+1,b);}
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const c=canvas.getContext('2d')!;
  c.fillStyle='#242c2c';c.fillRect(0,0,512,128);
  for(let y=3;y<128;y+=6){c.fillStyle=y%12===3?'#66706c':'#3f4947';c.fillRect(0,y,512,2);}
  c.fillStyle='rgba(18,25,24,.36)';for(let x=8;x<512;x+=18)c.fillRect(x,0,3,128);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  const material=new THREE.MeshStandardMaterial({map:texture,color:'#a0a6a0',metalness:.25,roughness:.72,side:THREE.DoubleSide});
  group.add(new THREE.Mesh(geometry,material));
}

function fitHeadlights(group: THREE.Group, source: THREE.Group) {
  const lens=source.getObjectByName('Object_11') as THREE.Mesh | undefined;
  if(!lens || !(lens.material instanceof THREE.MeshStandardMaterial)) throw new Error('R32 headlight surface is missing');
  group.updateMatrixWorld(true);
  const toCar=group.matrixWorld.clone().invert().multiply(lens.matrixWorld);
  const geometry=lens.geometry.clone(), position=geometry.getAttribute('position');
  const uv=new Float32Array(position.count*2), point=new THREE.Vector3();
  for(let i=0;i<position.count;i++) {
    point.fromBufferAttribute(position,i).applyMatrix4(toCar);
    uv[i*2]=THREE.MathUtils.clamp((Math.abs(point.x)-.27)/.44,0,1);
    uv[i*2+1]=THREE.MathUtils.clamp((point.y-.56)/.15,0,1);
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  lens.geometry.dispose();lens.geometry=geometry;
  lens.material.map=makeHeadlightLens();lens.material.color.set('#b8bdb4');
  lens.material.roughness=.42;lens.material.metalness=.08;lens.material.needsUpdate=true;
}

function styleSource(scene: THREE.Group) {
  const reflections=makeReflections();
  const seen = new Set<THREE.Material>();
  scene.traverse(object=>{
    const mesh=object as THREE.Mesh;
    if(!mesh.isMesh) return;
    mesh.castShadow=true; mesh.receiveShadow=true;
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]) {
      if(seen.has(material)) continue; seen.add(material);
      if(!(material instanceof THREE.MeshStandardMaterial)) continue;
      if(material.name===BODY_MATERIAL) {
        // KH2-inspired gunmetal. The body retains its original smooth normals,
        // panel shapes, and distinct geometry; only the finish is replaced.
        material.color.set('#4d575b'); material.metalness=.46; material.roughness=.38;
        material.envMap=reflections; material.envMapIntensity=.52;
      } else if(WINDOW_MATERIALS.has(material.name)) {
        material.color.set(material.name==='Material.038' ? '#172126' : '#1d2526');
        material.metalness=.08; material.roughness=.4;
        material.envMap=reflections; material.envMapIntensity=.18;
      } else if(material.name==='Material.020') {
        material.color.set('#777d79'); material.metalness=.62; material.roughness=.42;
        material.envMap=reflections; material.envMapIntensity=.45;
      } else if(material.name==='Material.022' || material.name==='Material.044') {
        material.color.set('#171c1c'); material.metalness=.05; material.roughness=.88;
      } else if(material.name==='Material.009') {
        material.color.set('#b77432'); material.metalness=.05; material.roughness=.55;
      } else if(material.name==='Material.012' || material.name==='Material.013') {
        material.color.set('#7f241b');material.metalness=.06;material.roughness=.36;
      }
      material.needsUpdate=true;
    }
  });
}

function bakeWheel(parent: THREE.Group, source: THREE.Group, meshName: string) {
  const mesh = source.getObjectByName(meshName) as THREE.Mesh | undefined;
  const wheel = mesh?.parent;
  if (!mesh || !wheel) throw new Error(`R32 wheel mesh ${meshName} is missing`);
  parent.updateMatrixWorld(true);
  // The car may already be translated and rotated in the game or turntable.
  // Bake into car-local coordinates, not world coordinates.
  const inverseCar = parent.matrixWorld.clone().invert();
  const center = new THREE.Box3().setFromObject(wheel).getCenter(new THREE.Vector3()).applyMatrix4(inverseCar);
  const steering = new THREE.Group(); steering.position.copy(center); parent.add(steering);
  const rolling = new THREE.Group(); steering.add(rolling);
  const originals: THREE.Mesh[]=[];
  wheel.traverse(child=>{ if((child as THREE.Mesh).isMesh) originals.push(child as THREE.Mesh); });
  for(const original of originals) {
    const geometry=original.geometry.clone().applyMatrix4(inverseCar.clone().multiply(original.matrixWorld));
    geometry.translate(-center.x,-center.y,-center.z);
    const part=new THREE.Mesh(geometry,original.material);
    part.castShadow=true; part.receiveShadow=true; rolling.add(part);
  }
  wheel.removeFromParent();
  for(const original of originals) original.geometry.dispose();
  return { steering, rolling, center };
}

async function prepareR32(group: THREE.Group, signal: AbortSignal) {
  const response=await fetch(r32Url,{signal});
  if(!response.ok) throw new Error(`R32 asset request failed (${response.status})`);
  const data=await response.arrayBuffer();
  const result=await new GLTFLoader().parseAsync(data,'');
  if(signal.aborted) { disposeObject(result.scene); throw new DOMException('Model loading cancelled','AbortError'); }
  const source=result.scene;
  styleSource(source);
  source.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(source), size=bounds.getSize(new THREE.Vector3()), center=bounds.getCenter(new THREE.Vector3());
  if(!Number.isFinite(size.x) || size.x<=0 || size.y<=0 || size.z<=0) { disposeObject(source); throw new Error('R32 model has invalid bounds'); }
  const sx=TARGET.width/size.x, sy=TARGET.height/size.y, sz=TARGET.length/size.z;
  source.scale.set(sx,sy,sz);
  source.position.set(-center.x*sx,-bounds.min.y*sy,-center.z*sz);
  group.add(source); group.updateMatrixWorld(true);
  fitHeadlights(group,source);
  addIntercooler(group,source);
  const wheels=WHEEL_MESHES.map(name=>bakeWheel(group,source,name));
  addFinishingDetails(group);
  const tail=source.getObjectByName('Object_12') as THREE.Mesh | undefined;
  if(!tail || !(tail.material instanceof THREE.MeshStandardMaterial)) {
    throw new Error('R32 rear light material is missing');
  }
  const old=group.userData.taillights as THREE.Material;
  group.userData.taillights=tail.material; old.dispose();
  group.userData.brakeLights=['Object_12','Object_13','Object_14'].map(name=>(source.getObjectByName(name) as THREE.Mesh).material);
  group.userData.wheels=wheels.map(wheel=>wheel.rolling);
  group.userData.frontPivots=wheels.filter(wheel=>wheel.center.z>0).map(wheel=>wheel.steering);
  if(group.userData.frontPivots.length!==2) throw new Error('R32 front wheel pivots could not be identified');
  group.scale.setScalar(TARGET.visualScale);
  group.userData.loaded=true;
}

export function createR32Model() {
  const group=new THREE.Group();
  const controller=new AbortController();
  const placeholderTail=new THREE.MeshBasicMaterial({color:'#a94231'});
  group.userData={ wheels:[],frontPivots:[],taillights:placeholderTail,length:TARGET.length/2,loaded:false,
    cleanup:()=>{controller.abort(); placeholderTail.dispose();} };
  group.userData.ready=prepareR32(group,controller.signal);
  return group;
}
