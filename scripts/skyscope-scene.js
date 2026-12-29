const stage = document.getElementById('stage');
const loading = document.getElementById('loading');
const status = loading.querySelector('p');
const reset = document.getElementById('reset');
const report = type => {
  if (window.parent !== window) window.parent.postMessage({type}, location.origin);
};
const timer = setTimeout(() => {
  status.textContent = 'Still loading. The recorded demo is available below.';
}, 25000);

try {
  const [THREE, splats] = await Promise.all([import('three'), import('@mkkellogg/gaussian-splats-3d')]);
  const narrow = stage.clientWidth < 600;
  const viewer = new splats.Viewer({
    rootElement: stage,
    cameraUp: [0, 1, 0],
    initialCameraPosition: narrow ? [115, 104, 239] : [88, 75, 175],
    initialCameraLookAt: [9, -8, -8],
    sharedMemoryForWorkers: false,
    renderMode: splats.RenderMode.OnChange,
    sceneRevealMode: splats.SceneRevealMode.Instant,
    ignoreDevicePixelRatio: true,
    sphericalHarmonicsDegree: 0,
    maxScreenSpaceSplatSize: 128,
    useBuiltInControls: true
  });
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(
    181.3 * Math.PI / 180, -6.1 * Math.PI / 180, 3.9 * Math.PI / 180
  ));
  await viewer.addSplatScene('./media/skyscope/building-thermal.ksplat', {
    showLoadingUI: false,
    progressiveLoad: false,
    position: [9.2, -12.1, -8],
    rotation: rotation.toArray(),
    scale: [1.41, 1.41, 1.41]
  });
  viewer.controls.minDistance = narrow ? 225 : 165;
  viewer.controls.maxDistance = narrow ? 450 : 360;
  viewer.controls.maxPolarAngle = THREE.MathUtils.degToRad(75);
  viewer.controls.saveState();
  viewer.start();
  function resetView() {
    viewer.controls.reset();
    viewer.forceRenderNextFrame();
  }
  reset.addEventListener('click', resetView);
  window.addEventListener('message', event => {
    if (event.origin === location.origin && event.source === window.parent && event.data?.type === 'skyscope-reset') resetView();
  });
  reset.hidden = false;
  loading.hidden = true;
  report('skyscope-loaded');
} catch (error) {
  status.textContent = 'The model could not load on this device. Try the recorded demo below or open the viewer in a browser with WebGL 2.';
  report('skyscope-error');
  console.error('SkyScope viewer unavailable',error);
} finally {
  clearTimeout(timer);
}
