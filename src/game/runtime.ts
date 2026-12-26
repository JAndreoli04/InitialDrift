import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CarConfig } from './cars';
import type { Settings } from '../store';
import { DrivingAudio } from './audio';
import { createCarModel, disposeObject } from './models';
import { trackForMap, type MapId, type MountainTrack } from './track';
import { bankCombo, createScore, createVehicle, EMPTY_INPUT, recoverVehicle, shiftGear, stepVehicle, type DriveInput } from './simulation';
import { createWorld } from './world';

export interface HudSnapshot {
  speed: number; gear: number; rpm: number; score: number; combo: number; multiplier: number;
  bestCombo: number; drifting: boolean; slip: number; message: string;
  progress: number; x: number; z: number; heading: number; reverse: boolean;
}

// The Blender noise shader is not represented by glTF. Use a subtle,
// world-space grain so the visual texture remains independent of UV layout.
function styleNightAsphalt(material: THREE.MeshStandardMaterial) {
  // Blender's procedural color nodes cannot be exported to glTF, which
  // otherwise leaves this material white in the game.
  material.color.set('#303640');
  material.roughness = .82;
  material.metalness = .015;
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAsphaltWorld;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvAsphaltWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAsphaltWorld;\nfloat asphaltHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat fineGrain = asphaltHash(floor(vAsphaltWorld.xz * 5.0));\nfloat broadGrain = asphaltHash(floor(vAsphaltWorld.xz * 0.32));\ndiffuseColor.rgb *= 0.94 + 0.08 * fineGrain + 0.04 * broadGrain;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (fineGrain - 0.5) * 0.08, 0.65, 0.98);');
  };
  material.customProgramCacheKey = () => 'akina-asphalt-v1';
  material.needsUpdate = true;
}

export class GameRuntime {
  private scene = new THREE.Scene();
  private renderer: THREE.WebGLRenderer;
  private camera = new THREE.PerspectiveCamera(62, 1, .15, 1800);
  private track: MountainTrack;
  private vehicle: ReturnType<typeof createVehicle>;
  private previousPose: { x: number; y: number; z: number; heading: number };
  private score = createScore();
  private carModel: THREE.Group;
  private audio = new DrivingAudio();
  private input: DriveInput = { ...EMPTY_INPUT };
  private paused = false;
  private destroyed = false;
  private frame = 0;
  private previous = 0;
  private accumulator = 0;
  private hudClock = 0;
  private resizeObserver: ResizeObserver;
  private cameraTarget = new THREE.Vector3();
  private cameraPosition = new THREE.Vector3();
  private sun: THREE.DirectionalLight;
  private smoke: THREE.Points;
  private smokePositions = new Float32Array(100 * 3);
  private smokeAges = new Float32Array(100).fill(10);
  private smokeSizes = new Float32Array(100);
  private smokeCursor = 0;
  private smokeClock = 0;
  private banked = -1;
  private mapLoading = false;
  private nightLights: THREE.PointLight[] = [];

  constructor(private container: HTMLDivElement, private car: CarConfig, private settings: Settings, private map: MapId, private onHud: (hud: HudSnapshot) => void, private onPause: () => void, private onRecord: (session: number, combo: number) => void, private onModelError: (error: Error) => void, private onMapReady: () => void, private onMapError: (error: Error) => void) {
    this.track = trackForMap(map);
    this.vehicle = createVehicle(this.track);
    this.previousPose = { x: this.vehicle.x, y: this.vehicle.y, z: this.vehicle.z, heading: this.vehicle.heading };
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.quality === 'low' ? 1 : 1.75));
    this.renderer.shadowMap.enabled = settings.quality === 'high'; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-label', '3D driving view of Mt. Akina');
    const night = map === 'akina-night';
    this.scene.background = new THREE.Color(night ? '#101a2a' : '#c8d1b7'); this.scene.fog = new THREE.Fog(night ? '#202e40' : '#a9bba7', night ? 55 : 110, night ? 330 : settings.quality === 'low' ? 320 : 520);
    this.scene.add(new THREE.HemisphereLight(night ? '#728db4' : '#f8eed0', night ? '#182820' : '#5d766b', night ? .8 : 2.2));
    this.sun = new THREE.DirectionalLight(night ? '#819ac8' : '#ffe2a6', night ? .8 : 2.8);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -28; this.sun.shadow.camera.right = 28; this.sun.shadow.camera.top = 28; this.sun.shadow.camera.bottom = -28;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 240; this.sun.shadow.normalBias = .04; this.sun.shadow.bias = -.0002;
    this.scene.add(this.sun, this.sun.target);
    if (night) {
      this.mapLoading = true;
      this.renderer.domElement.dataset.mapReady = 'false';
      new GLTFLoader().load('/maps/akina-night.glb', gltf => {
        if (this.destroyed) { disposeObject(gltf.scene); return; }
        // Batch repeated Blender meshes, especially trees and roadside assets.
        gltf.scene.updateMatrixWorld(true);
        const groups = new Map<string, THREE.Mesh[]>();
        gltf.scene.traverse(object => {
          if (!(object instanceof THREE.Mesh)) return;
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) {
            if (material instanceof THREE.MeshStandardMaterial && /road[_\s]*surface[_\s]*material/i.test(material.name)) styleNightAsphalt(material);
            if (material instanceof THREE.MeshStandardMaterial && /center[_\s]*marking[_\s]*material/i.test(material.name)) {
              material.color.set('#c68b35');
              material.roughness = .88;
            }
          }
          const key = `${object.geometry.uuid}:${materials.map(material => material.uuid).join(',')}`;
          const group = groups.get(key) ?? []; group.push(object); groups.set(key, group);
        });
        for (const meshes of groups.values()) {
          if (meshes.length < 2) continue;
          const batch = new THREE.InstancedMesh(meshes[0].geometry, meshes[0].material, meshes.length);
          meshes.forEach((mesh, i) => { batch.setMatrixAt(i, mesh.matrixWorld); mesh.visible = false; });
          batch.computeBoundingSphere(); gltf.scene.add(batch);
        }
        this.scene.add(gltf.scene);
        this.renderer.domElement.dataset.mapReady = 'true';
        this.mapLoading = false; this.onMapReady();
      }, undefined, error => { if (!this.destroyed) { this.mapLoading = false; this.setPaused(true); this.onMapError(error instanceof Error ? error : new Error('Unable to load the map')); } });
      for (let i = 0; i < 4; i++) {
        const light = new THREE.PointLight('#ffb35c', 75, 26, 2);
        this.nightLights.push(light); this.scene.add(light);
      }
    } else this.scene.add(createWorld(this.track, settings.quality === 'low'));
    this.carModel = createCarModel(car.id); this.scene.add(this.carModel);
    this.renderer.domElement.dataset.carReady = this.carModel.userData.ready ? 'false' : 'true';
    if (this.carModel.userData.ready) {
      void (this.carModel.userData.ready as Promise<void>).then(() => {
        if (!this.destroyed) this.renderer.domElement.dataset.carReady = 'true';
      }).catch(error => {
        if (!this.destroyed && error?.name !== 'AbortError') { this.setPaused(true); this.onModelError(error); }
      });
    }
    const smokeGeometry = new THREE.BufferGeometry();
    smokeGeometry.setAttribute('position', new THREE.BufferAttribute(this.smokePositions, 3));
    smokeGeometry.setAttribute('age', new THREE.BufferAttribute(this.smokeAges, 1));
    smokeGeometry.setAttribute('size', new THREE.BufferAttribute(this.smokeSizes, 1));
    const smokeMaterial = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'attribute float age; attribute float size; varying float vAlpha; void main(){vec4 p=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*p;gl_PointSize=min(120.0,size*320.0/max(1.0,-p.z));vAlpha=max(0.0,1.0-age/1.8)*0.38;}',
      fragmentShader: 'varying float vAlpha; void main(){float d=length(gl_PointCoord-vec2(0.5));gl_FragColor=vec4(0.92,0.93,0.83,smoothstep(0.5,0.05,d)*vAlpha);}',
    });
    this.smoke = new THREE.Points(smokeGeometry, smokeMaterial); this.smoke.frustumCulled = false; this.scene.add(this.smoke);
    this.audio.start(); this.audio.setVolume(settings.volume);
    this.syncModel(0, 1); this.updateCamera(1, true);
    this.resizeObserver = new ResizeObserver(this.resize); this.resizeObserver.observe(container); this.resize();
    window.addEventListener('keydown', this.keydown); window.addEventListener('keyup', this.keyup);
    window.addEventListener('blur', this.focusLost); document.addEventListener('visibilitychange', this.visibilityChanged);
    this.frame = requestAnimationFrame(this.animate);
  }

  private resize = () => {
    const width = this.container.clientWidth, height = this.container.clientHeight;
    this.renderer.setSize(width, height); this.camera.aspect = width / Math.max(1, height); this.camera.updateProjectionMatrix();
  };

  private keydown = (event: KeyboardEvent) => {
    if ((!this.paused || event.code === 'Escape') && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape'].includes(event.code)) event.preventDefault();
    if (event.code === 'Escape' && !event.repeat) { this.onPause(); return; }
    if (this.paused) return;
    this.setKey(event.code, true);
    if (!event.repeat) {
      if (event.code === 'KeyQ') shiftGear(this.vehicle, -1);
      if (event.code === 'KeyE') shiftGear(this.vehicle, 1);
      if (event.code === 'KeyR') this.recover();
    }
  };
  private keyup = (event: KeyboardEvent) => this.setKey(event.code, false);
  private setKey(code: string, value: boolean) {
    if (code === 'KeyW' || code === 'ArrowUp') this.input.throttle = value;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.brake = value;
    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = value;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = value;
    if (code === 'Space') this.input.handbrake = value;
  }
  private focusLost = () => { this.input = { ...EMPTY_INPUT }; if (!this.paused) { this.setPaused(true); this.onPause(); } };
  private visibilityChanged = () => { if (document.hidden) this.focusLost(); };

  setPaused(value: boolean) { this.paused = value; this.input = { ...EMPTY_INPUT }; this.accumulator = 0; }
  setSettings(settings: Settings) {
    this.settings = settings; this.audio.setVolume(settings.volume);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.quality === 'low' ? 1 : 1.75));
    this.renderer.shadowMap.enabled = settings.quality === 'high'; this.resize();
    (this.scene.fog as THREE.Fog).far = this.map === 'akina-night' ? 330 : settings.quality === 'low' ? 320 : 520;
  }
  recover() {
    recoverVehicle(this.vehicle, this.score, this.track);
    this.rememberPose(); this.syncModel(0, 1); this.updateCamera(1, true);
  }

  private rememberPose() {
    const { x, y, z, heading } = this.vehicle;
    Object.assign(this.previousPose, { x, y, z, heading });
  }

  private syncModel(dt: number, alpha: number) {
    const v = this.vehicle;
    const p = this.previousPose;
    const x = THREE.MathUtils.lerp(p.x, v.x, alpha), z = THREE.MathUtils.lerp(p.z, v.z, alpha);
    const heading = p.heading + Math.atan2(Math.sin(v.heading - p.heading), Math.cos(v.heading - p.heading)) * alpha;
    const wheels = this.carModel.userData.wheels as THREE.Group[];
    const frontPivots = this.carModel.userData.frontPivots as THREE.Group[];
    // Wheel animation now nests rolling under a fixed camber group.  Read the
    // steering pivot explicitly instead of assuming the rolling group's direct
    // parent is the axle pivot.
    const wheelPivots = wheels.map(wheel => wheel.userData.steeringPivot as THREE.Group | undefined)
      .filter((group): group is THREE.Group => group instanceof THREE.Group);
    const rearAxles = wheelPivots.filter(group => !frontPivots.includes(group));
    const fallbackHalfLength = typeof this.carModel.userData.length === 'number' ? this.carModel.userData.length : 2.1;
    const modelScale = this.carModel.scale.z;
    const frontOffset = (frontPivots.length
      ? frontPivots.reduce((sum, pivot) => sum + pivot.position.z, 0) / frontPivots.length
      : fallbackHalfLength) * modelScale;
    const rearOffset = (rearAxles.length
      ? rearAxles.reduce((sum, axle) => sum + axle.position.z, 0) / rearAxles.length
      : -fallbackHalfLength) * modelScale;
    const contact = this.track.contactPose(x, z, heading, frontOffset, rearOffset, v.trackIndex);
    this.carModel.position.set(x, contact.y + .08, z);
    this.carModel.rotation.set(contact.pitch, heading, -v.steering * Math.min(Math.abs(v.speed) / 400, .035), 'YXZ');
    for (const wheel of wheels) wheel.rotation.x += v.speed * dt / .36;
    for (const pivot of this.carModel.userData.frontPivots as THREE.Group[]) pivot.rotation.y = v.steering * .42;
    const lights = (this.carModel.userData.brakeLights || [this.carModel.userData.taillights]) as THREE.MeshBasicMaterial[];
    for (const light of lights) light.color.set(this.input.brake || this.input.handbrake ? '#ff4e30' : '#a94231');
    const emissiveLights = (this.carModel.userData.emissiveBrakeLights || []) as THREE.MeshStandardMaterial[];
    for (const light of emissiveLights) light.emissiveIntensity = this.input.brake || this.input.handbrake ? .9 : .05;
  }

  private updateCamera(dt: number, instant = false) {
    const v = this.vehicle;
    const fx = Math.sin(this.carModel.rotation.y), fz = Math.cos(this.carModel.rotation.y);
    const distance = 8.8 + Math.min(Math.abs(v.speed) * .035, 1.8);
    const position = this.carModel.position;
    const desired = new THREE.Vector3(position.x - fx * distance, position.y + 4.42, position.z - fz * distance);
    const target = new THREE.Vector3(position.x + fx * 5, position.y + 1.07, position.z + fz * 5);
    const blend = instant ? 1 : 1 - Math.exp(-6 * dt);
    this.cameraPosition.lerp(desired, blend); this.cameraTarget.lerp(target, blend);
    this.camera.position.copy(this.cameraPosition);
    if (this.settings.shake && Math.abs(v.speed) > 14 && !this.paused) this.camera.position.y += Math.sin(performance.now() * .035) * Math.min(.025, Math.abs(v.speed) * .0005);
    this.camera.lookAt(this.cameraTarget); this.camera.fov += ((62 + Math.min(Math.abs(v.speed) * .18, 9)) - this.camera.fov) * blend; this.camera.updateProjectionMatrix();
    this.sun.position.set(v.x + 65, v.y + 100, v.z + 35); this.sun.target.position.set(v.x, v.y, v.z);
    if (this.nightLights.length) {
      const current = this.track.points[v.trackIndex].distance;
      const base = Math.floor((current - 20) / 40);
      this.nightLights.forEach((light, i) => {
        const distance = Math.max(0, Math.min(this.track.length, 20 + (base + i - 1) * 40));
        const index = Math.min(this.track.points.length - 1, Math.round(distance / this.track.length * (this.track.points.length - 1)));
        const p = this.track.points[index], side = (base + i) % 2 ? -1 : 1;
        light.position.set(p.x + p.nx * side * 7.7, p.y + 5.2, p.z + p.nz * side * 7.7);
      });
    }
  }

  private updateSmoke(dt: number) {
    const v = this.vehicle;
    this.smokeClock += dt;
    if ((this.score.drifting || this.input.handbrake && Math.abs(v.speed) > 5) && this.smokeClock > .035) {
      this.smokeClock = 0;
      for (const side of [-1, 1]) {
        const i = this.smokeCursor++ % 100;
        this.smokeAges[i] = 0; this.smokeSizes[i] = .65;
        this.smokePositions[i * 3] = v.x - Math.sin(v.heading) * 1.4 + Math.cos(v.heading) * .85 * side;
        this.smokePositions[i * 3 + 1] = v.y + .4;
        this.smokePositions[i * 3 + 2] = v.z - Math.cos(v.heading) * 1.4 - Math.sin(v.heading) * .85 * side;
      }
    }
    for (let i = 0; i < 100; i++) {
      this.smokeAges[i] += dt;
      if (this.smokeAges[i] < 2) { this.smokeSizes[i] += dt * 2; this.smokePositions[i * 3 + 1] += dt * .7; }
    }
    this.smoke.geometry.attributes.position.needsUpdate = true; this.smoke.geometry.attributes.age.needsUpdate = true; this.smoke.geometry.attributes.size.needsUpdate = true;
  }

  getSnapshot(): HudSnapshot {
    const v = this.vehicle, s = this.score, p = this.track.points[v.trackIndex];
    return { speed: Math.round(Math.abs(v.speed) * 3.6), gear: v.gear, rpm: v.rpm, score: Math.floor(s.total), combo: Math.floor(s.combo * s.multiplier), multiplier: s.multiplier, bestCombo: s.bestCombo, drifting: s.drifting, slip: Math.round(Math.abs(v.slip)), message: s.messageTime > 0 ? s.message : '', progress: p.distance / this.track.length, x: v.x, z: v.z, heading: v.heading, reverse: v.speed < -.5 };
  }

  endSession() { bankCombo(this.score); this.onRecord(this.score.total, this.score.bestCombo); }

  private animate = (timestamp: number) => {
    if (this.destroyed) return;
    this.frame = requestAnimationFrame(this.animate);
    const dt = this.previous ? Math.min((timestamp - this.previous) / 1000, .08) : 1 / 60; this.previous = timestamp;
    if (!this.paused && !this.mapLoading) {
      this.accumulator += dt;
      while (this.accumulator >= 1 / 60) {
        this.rememberPose();
        stepVehicle(this.vehicle, this.input, this.car, this.track, this.score, 1 / 60, this.settings.sensitivity);
        this.accumulator -= 1 / 60;
      }
      this.syncModel(dt, this.accumulator / (1 / 60)); this.updateSmoke(dt); this.updateCamera(dt);
    }
    this.audio.update(this.vehicle, this.score.drifting || this.input.handbrake && Math.abs(this.vehicle.speed) > 5, this.paused);
    this.hudClock += dt;
    if (this.hudClock > .075) { this.hudClock = 0; this.onHud(this.getSnapshot()); }
    if (this.banked !== this.score.total) { this.banked = this.score.total; this.onRecord(this.score.total, this.score.bestCombo); }
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.destroyed = true; cancelAnimationFrame(this.frame); this.resizeObserver.disconnect(); this.audio.dispose();
    window.removeEventListener('keydown', this.keydown); window.removeEventListener('keyup', this.keyup); window.removeEventListener('blur', this.focusLost); document.removeEventListener('visibilitychange', this.visibilityChanged);
    disposeObject(this.scene); this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove();
  }
}
