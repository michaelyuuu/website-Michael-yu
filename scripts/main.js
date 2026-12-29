(() => {
  const one = selector => document.querySelector(selector);
  const menu = one("#menu");
  const toggle = one(".menu-toggle");
  if (!menu || !toggle) return;
  const setMenu = open => {
    menu.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.hidden = false;
  document.documentElement.classList.add("enhanced");
  toggle.addEventListener("click", () => {
    setMenu(!menu.classList.contains("open"));
    if (menu.classList.contains("open")) menu.querySelector("a").focus({preventScroll: true});
  });
  document.addEventListener("click", e => { if (!toggle.contains(e.target)) setMenu(false); });
  document.addEventListener("focusin", e => {
    if (!menu.contains(e.target) && !toggle.contains(e.target)) setMenu(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && menu.classList.contains("open")) {
      setMenu(false);
      toggle.focus();
    }
  });
  matchMedia("(max-width:800px)").addEventListener("change", () => setMenu(false));
  document.addEventListener("play", e => {
    if (e.target.tagName === "VIDEO") {
      document.querySelectorAll("video").forEach(v => { if (v !== e.target) v.pause(); });
    }
  }, true);

  const video = one("#trial");
  if (!video) return;
  const filters = one(".filters");
  const rows = [...document.querySelectorAll("[data-area]")];
  function filter(name) {
    for (const button of filters.children) {
      button.setAttribute("aria-pressed", String(button.dataset.filter === name));
    }
    rows.forEach(row => { row.hidden = name !== "All" && name !== row.dataset.area; });
    const total = rows.filter(row => !row.hidden).length;
    one("#result-count").textContent = total + (total === 1 ? " project" : " projects");
  }
  filters.hidden = false;
  filters.addEventListener("click", e => { if (e.target.dataset.filter) filter(e.target.dataset.filter); });
  window.addEventListener("hashchange", () => {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.hidden && target.dataset.area) {
      filter("All");
      target.scrollIntoView();
    }
  });
  const path = "media/startup-robotics/";
  const clips = [
    ["laundry-room-trial", "Laundry room trial", "0:12"],
    ["corridor-navigation", "Indoor navigation", "0:13"],
    ["cloth-folding-demo", "Cloth folding", "0:16", "cloth-folding"],
    ["human-interaction-trial", "Human interaction", "0:16"],
    ["operator-view", "Operator view", "0:23"]
  ];
  let current = 0;
  const play = one(".play");
  const arrows = one(".arrows");
  const count = one(".count");
  const fallback = one(".no-js");
  function ready() {
    play.hidden = false;
    video.controls = false;
    fallback.hidden = true;
  }
  function select(offset) {
    current = (current + offset + clips.length) % clips.length;
    const [file, caption, length, poster] = clips[current];
    video.pause();
    ready();
    video.poster = path + (poster || file) + "-poster.webp";
    video.src = path + file + ".mp4";
    video.querySelector("a").href = video.src;
    video.setAttribute("aria-label", caption);
    video.load();
    count.textContent = "0" + (current + 1) + " / 05";
    one(".clip-label strong").textContent = caption;
    one(".time").textContent = length;
    play.setAttribute("aria-label", "Play " + caption.toLowerCase());
  }
  ready();
  arrows.hidden = count.hidden = false;
  arrows.firstElementChild.addEventListener("click", () => select(-1));
  arrows.lastElementChild.addEventListener("click", () => select(1));
  play.addEventListener("click", async () => {
    const at = current;
    play.hidden = true;
    video.controls = true;
    video.focus({preventScroll:true});
    try { await video.play(); }
    catch (error) {
      if (current === at && error.name !== "AbortError") fallback.hidden = false;
    }
  });
  video.addEventListener("ended", () => {
    video.load();
    ready();
  });
})();
