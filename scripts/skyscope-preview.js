// Draw the centers of the original Gaussian splats without starting a WebGL renderer.
// The high-detail view uses the same scene with the original orientation and scale.
const stage = document.getElementById('stage');
const cover = document.getElementById('loading');
const reset = document.getElementById('reset');
const status = cover.querySelector('p');
const mode = document.getElementById('mode');
const canvas = document.createElement('canvas');
const timer = setTimeout(() => {
  status.textContent = 'Still loading the model. You can also watch the recorded demo below.';
}, 20000);

async function readPoints() {
  const [THREE, splats, response] = await Promise.all([
    import('three'), import('@mkkellogg/gaussian-splats-3d'),
    fetch('./media/skyscope/building-thermal.ksplat')
  ]);
  if (!response.ok) throw new Error('Model download failed');
  const data = await response.arrayBuffer();
  splats.KSplatLoader.checkVersion(data);
  const buffer = new splats.SplatBuffer(data);
  const n = buffer.getSplatCount();
  const target = Math.min(145000, n);
  const xyz = new Float32Array(target * 3);
  const rgb = new Uint32Array(target);
  const position = new THREE.Vector3(), color = new THREE.Vector4();
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(
    181.3 * Math.PI / 180, -6.1 * Math.PI / 180, 3.9 * Math.PI / 180
  ));
  let count = 0;
  for (let i = 0; i < target; i++) {
    const id = Math.floor(i * n / target);
    buffer.getSplatColor(id, color);
    if (color.w < 8) continue;
    buffer.getSplatCenter(id, position);
    position.applyQuaternion(rotation);
    if (!Number.isFinite(position.x + position.y + position.z)) continue;
    position.toArray(xyz, 3 * count);
    rgb[count++] = (255 << 24) | (color.z << 16) | (color.y << 8) | color.x;
  }
  if (!count) throw new Error('Empty scene');
  // Fit the main building and surrounding surfaces, excluding distant outliers.
  const center = [], radii = [];
  for (let axis = 0; axis < 3; axis++) {
    const sample = [];
    for (let i = 0; i < count; i += 11) sample.push(xyz[3*i+axis]);
    sample.sort((a,b) => a-b);
    const lo = sample[Math.floor(sample.length * .035)];
    const hi = sample[Math.floor(sample.length * .965)];
    center.push((hi + lo) / 2);
    radii.push((hi - lo) / 2);
  }
  const radius = Math.max(...radii, .001);
  for (let k = 0; k < 3 * count; k++) xyz[k] = (xyz[k] - center[k%3]) / radius;
  return {xyz, rgb, count};
}

function start({xyz, rgb, count}) {
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label','Building point cloud. Use arrow keys to orbit, plus or minus to zoom and Home to reset.');
  stage.append(canvas);
  const ctx = canvas.getContext('2d', {alpha:false});
  let image, pixels, depth, width, height, yaw, pitch, zoom;
  let queued = false;
  function request() {
    if (!queued) { queued = true; requestAnimationFrame(draw); }
  }
  function home() { yaw = .41; pitch = .52; zoom = 1; request(); }
  function resize() {
    width = canvas.width = Math.max(stage.clientWidth, 1);
    height = canvas.height = Math.max(stage.clientHeight, 1);
    image = ctx.createImageData(width, height);
    pixels = new Uint32Array(image.data.buffer);
    depth = new Float32Array(width * height);
    request();
  }
  function draw() {
    queued = false;
    pixels.fill(0xff211b15);
    depth.fill(-Infinity);
    const c = Math.cos(yaw), s = Math.sin(yaw), u = Math.sin(pitch), v = Math.cos(pitch);
    const scale = Math.min(width * .41, height * .48) * zoom;
    const radius = Math.max(1, Math.min(3, Math.round(scale / 145)));
    for (let i = 0, j = 0; i < count; i++, j += 3) {
      const x = xyz[j], y = xyz[j+1], z = xyz[j+2];
      const f = s*x+c*z;
      const px = Math.round(width/2 + scale*(c*x-s*z));
      const py = Math.round(height/2 - scale*(v*y-u*f));
      if (px < radius || py < radius || px >= width-radius || py >= height-radius) continue;
      const d = v*f+u*y;
      for (let dy=-radius; dy<=radius; dy++) {
        const base = (py+dy)*width+px;
        const span = radius === 1 || Math.abs(dy)<radius ? radius : radius-1;
        for (let k=base-span; k<=base+span; k++) {
          if (depth[k] < d) { depth[k] = d; pixels[k] = rgb[i]; }
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    cover.hidden = true;
  }
  function move(dx,dy,factor=1) {
    yaw -= dx;
    pitch = Math.min(1.52,Math.max(-1.45,pitch+dy));
    zoom = Math.min(4,Math.max(.32,zoom * factor));
    request();
  }
  const pointers = new Map();
  const gap = () => {
    const [a,b] = pointers.values();
    return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  };
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
  });
  canvas.addEventListener('pointermove', e => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const before = pointers.size === 2 ? gap() : 0;
    pointers.set(e.pointerId,e);
    if (before) move(0,0,gap()/before);
    else move((e.clientX-last.clientX)*.008,(e.clientY-last.clientY)*.008);
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(event, e => pointers.delete(e.pointerId));
  }
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    move(0,0,Math.exp(-e.deltaY*.0013));
  },{passive:false});
  canvas.addEventListener('keydown', e => {
    const keys = {ArrowUp:[0,.1],ArrowDown:[0,-.1],ArrowLeft:[-.1,0],ArrowRight:[.1,0],'+':[0,0,1.15],'=':[0,0,1.15],'-':[0,0,1/1.15]};
    if (e.key === 'Home') home();
    else if (Object.hasOwn(keys,e.key)) move(...keys[e.key]);
    else return;
    e.preventDefault();
  });
  reset.addEventListener('click', home);
  reset.hidden = false;
  home();
  resize();
  new ResizeObserver(resize).observe(stage);
}

if (new URLSearchParams(location.search).get('detail') === 'full') {
  mode.textContent = 'Return to point cloud';
  mode.href = './skyscope-splat-viewer.html?v=10';
  document.querySelector('.mode-label').textContent = 'Gaussian splats · WebGL 2';
  clearTimeout(timer);
  await import('./skyscope-scene.js?v=10');
} else {
  try {
    start(await readPoints());
  } catch (error) {
    status.textContent = 'Preview unavailable. Watch the recorded inspection below.';
    console.error('Scene preview unavailable',error);
  } finally { clearTimeout(timer); }
}
