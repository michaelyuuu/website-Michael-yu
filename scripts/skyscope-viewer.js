(() => {
  const viewer = document.getElementById('skyscope-model');
  const status = document.getElementById('skyscope-model-status');
  const reset = document.getElementById('skyscope-reset');
  const load = document.getElementById('load-scene');
  const poster = document.querySelector('.model-box img');
  let timer;
  function unavailable() {
    clearTimeout(timer);
    reset.hidden = viewer.hidden = true;
    poster.hidden = load.hidden = false;
    load.textContent = 'Retry 3D scene';
    status.textContent = 'Unable to load the model. The recorded demo above is still available.';
    viewer.removeAttribute('src');
  }
  load.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    poster.hidden = load.hidden = true;
    viewer.hidden = false;
    status.textContent = 'Loading the 3D reconstruction…';
    viewer.src = load.href;
    viewer.focus({preventScroll: true});
    timer = setTimeout(unavailable, 60000);
  });
  reset.addEventListener('click', () => {
    viewer.contentWindow?.postMessage({type:'skyscope-reset'},location.origin);
  });
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== viewer.contentWindow || !event.data) return;
    if (event.data.type === 'skyscope-loaded') {
      clearTimeout(timer);
      reset.hidden = false;
      status.textContent = 'Drag to rotate. Scroll or pinch to zoom.';
    }
    if (event.data.type === 'skyscope-error') unavailable();
  });
})();
