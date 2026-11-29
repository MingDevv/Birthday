export const CAMERA_Z = 10;
export const CAMERA_FOV = 50;

/** World scale so a unit-radius shape fills 80% of the shorter screen side at z=10. */
export function fitScale(width, height, fov = CAMERA_FOV, z = CAMERA_Z) {
  const visibleH = 2 * z * Math.tan((fov * Math.PI) / 360);
  const visibleShort = width >= height ? visibleH : visibleH * (width / height);
  return (visibleShort * 0.8) / 2;
}

export function bindResize({ renderer, camera, onResize }) {
  const apply = () => {
    const w = window.innerWidth; const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    onResize?.(w, h, fitScale(w, h));
  };
  window.addEventListener('resize', apply);
  window.visualViewport?.addEventListener('resize', apply);
  apply();
  return () => { window.removeEventListener('resize', apply); window.visualViewport?.removeEventListener('resize', apply); };
}
