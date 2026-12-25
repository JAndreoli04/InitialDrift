import * as THREE from 'three';

export function disposeObject(object: THREE.Object3D) {
  // Async model loads are aborted before their enclosing scene is released.
  object.traverse(child => { if (typeof child.userData.cleanup === 'function') child.userData.cleanup(); });
  const materials = new Set<THREE.Material>(), geometries = new Set<THREE.BufferGeometry>(), textures = new Set<THREE.Texture>();
  object.traverse(child => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (mesh.material) for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(material);
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    material.dispose();
  }
  geometries.forEach(geometry => geometry.dispose()); textures.forEach(texture => texture.dispose());
}
