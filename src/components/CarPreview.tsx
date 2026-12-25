import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { CarId } from '../game/cars';
import { createCarModel, disposeObject } from '../game/models';

export function CarPreview({ carId, animated = false, className = '' }: { carId: CarId; animated?: boolean; className?: string }) {
  const element = useRef<HTMLDivElement>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const host = element.current;
    if (!host) return;
    setUnavailable(false);
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); }
    catch { setUnavailable(true); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#fff5d4', '#889684', 2.8));
    const light = new THREE.DirectionalLight('#fff2d0', 3); light.position.set(-5, 8, 7); scene.add(light);
    const fill = new THREE.DirectionalLight('#c7dbe2', 1.2); fill.position.set(5, 3, -4); scene.add(fill);
    const car = createCarModel(carId); car.rotation.y = -.48; scene.add(car);
    renderer.domElement.dataset.carReady = car.userData.ready ? 'false' : 'true';
    const shadowCanvas = document.createElement('canvas'); shadowCanvas.width = 128; shadowCanvas.height = 128;
    const ctx = shadowCanvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64); gradient.addColorStop(0, 'rgba(30,39,31,0.28)'); gradient.addColorStop(1, 'rgba(30,39,31,0)'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6, 8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -.02; scene.add(shadow);
    const camera = new THREE.OrthographicCamera(-4, 4, 2.5, -2.5, .1, 100);
    camera.position.set(6, 3.2, 7.3); camera.lookAt(0, .6, 0);
    const render = () => {
      const width = host.clientWidth, height = host.clientHeight;
      if (!width || !height) return;
      const aspect = width / height, scale = animated ? 2.25 : 2.03;
      camera.left = -scale * aspect; camera.right = scale * aspect; camera.top = scale; camera.bottom = -scale; camera.updateProjectionMatrix();
      renderer.setSize(width, height); renderer.render(scene, camera);
    };
    let active = true;
    if (car.userData.ready) {
      void (car.userData.ready as Promise<void>).then(() => { if (active) { renderer.domElement.dataset.carReady = 'true'; render(); } }).catch(error => {
        if (active && error?.name !== 'AbortError') { console.error(`${carId} preview failed to load:`, error); setUnavailable(true); }
      });
    }
    const observer = new ResizeObserver(render); observer.observe(host); render();
    let frame = 0;
    const start = performance.now();
    const loop = (now: number) => {
      car.rotation.y = -.48 + Math.sin((now - start) * .00016) * .5;
      renderer.render(scene, camera); frame = requestAnimationFrame(loop);
    };
    if (animated && !matchMedia('(prefers-reduced-motion: reduce)').matches) frame = requestAnimationFrame(loop);
    return () => { active = false; cancelAnimationFrame(frame); observer.disconnect(); disposeObject(scene); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); };
  }, [carId, animated]);
  return <div ref={element} className={`car-preview ${className}`} aria-label={`${carId.toUpperCase()} 3D car preview`} role="img">{unavailable && <span className="preview-fallback">{carId.toUpperCase()}</span>}</div>;
}
