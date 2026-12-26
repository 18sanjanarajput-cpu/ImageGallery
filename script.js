const $ = (id) => document.getElementById(id);
const url = (id) => `https://images.unsplash.com/photo-${id}?w=1200`;

const photos = [
  ["1470770841072-f978cf4d019e", "Beautiful mountain landscape", "mountain"],
  ["1441974231531-c6227db76b6e", "Green forest", "nature"],
  ["1490750967868-88aa4486c946", "Beautiful flowers", "flowers"],
  ["1470252649378-9c29740c9fa8", "Sunrise landscape", "nature"],
  ["1464822759023-fed622ff2c3b", "Snow covered mountains", "mountain"],
  ["1499002238440-d264edd596ec", "Colorful flowers", "flowers"],
].map(([id, title, category]) => ({ id, title, category, src: url(id) }));

const labels = { all: "All", nature: "Nature", mountain: "Mountains", flowers: "Flowers", uploads: "My uploads", favorites: "Favorites" };

// Saving can be blocked by the browser, so fail quietly.
const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
};

const favorites = new Set(load("favorites", []));
let filter = "all";
let visible = [];
let current = 0;
let timer = null;

const inFilter = (p, f) => f === "all" || (f === "favorites" ? favorites.has(p.id) : p.category === f);

function render() {
  $("filters").replaceChildren(...Object.entries(labels).map(([key, label]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `${label} (${photos.filter((p) => inFilter(p, key)).length})`;
    b.className = key === filter ? "active" : "";
    b.onclick = () => { filter = key; render(); };
    return b;
  }));

  const query = $("search").value.trim().toLowerCase();
  const order = $("sort").value;
  visible = photos.filter((p) => inFilter(p, filter) && p.title.toLowerCase().includes(query));
  if (order !== "default") {
    visible.sort((a, b) => a.title.localeCompare(b.title) * (order === "az" ? 1 : -1));
  }

  $("gallery").replaceChildren(...visible.map((p, i) => {
    const item = document.createElement("div");
    item.className = "item";

    const open = document.createElement("button");
    open.type = "button";
    open.className = "open";
    const img = Object.assign(new Image(), { src: p.src, alt: p.title, loading: "lazy" });
    open.append(img);
    open.onclick = () => { show(i); $("lightbox").showModal(); };

    const heart = document.createElement("button");
    heart.type = "button";
    heart.className = "heart";
    heart.textContent = favorites.has(p.id) ? "♥" : "♡";
    heart.setAttribute("aria-label", `Favorite ${p.title}`);
    heart.setAttribute("aria-pressed", favorites.has(p.id));
    heart.onclick = () => toggleFavorite(p.id);

    item.append(open, heart);
    return item;
  }));

  $("empty").hidden = visible.length > 0;
}

function toggleFavorite(id) {
  favorites.has(id) ? favorites.delete(id) : favorites.add(id);
  // Uploaded photos vanish on reload, so only save the built-in ones.
  save("favorites", [...favorites].filter((f) => !f.startsWith("upload-")));
  render();
}

// Lightbox
let open = null;
function show(index, list = visible) {
  if (list === visible) open = [...visible];
  current = (index + open.length) % open.length;
  const p = open[current];
  $("lightboxImage").src = p.src;
  $("lightboxImage").alt = p.title;
  $("caption").textContent = `${p.title}, ${current + 1} of ${open.length}`;
  $("favBtn").textContent = favorites.has(p.id) ? "Remove from favorites" : "Add to favorites";
  setZoom(false);
}
const step = (n) => show(current + n, open);

function setZoom(on) {
  document.querySelector(".frame").classList.toggle("zoomed", on);
  $("zoomBtn").textContent = on ? "Zoom out" : "Zoom in";
}
const toggleZoom = () => setZoom($("zoomBtn").textContent === "Zoom in");

function stopSlideshow() {
  clearInterval(timer);
  timer = null;
  $("playBtn").textContent = "Play slideshow";
}
$("playBtn").onclick = () => {
  if (timer) return stopSlideshow();
  timer = setInterval(() => step(1), 3000);
  $("playBtn").textContent = "Pause slideshow";
};

$("prevBtn").onclick = () => step(-1);
$("nextBtn").onclick = () => step(1);
$("closeBtn").onclick = () => $("lightbox").close();
$("lightbox").addEventListener("close", stopSlideshow);
$("zoomBtn").onclick = toggleZoom;
$("lightboxImage").ondblclick = toggleZoom;
$("favBtn").onclick = () => { toggleFavorite(open[current].id); show(current, open); };

$("downloadBtn").onclick = async () => {
  const p = open[current];
  try {
    const response = await fetch(p.src);
    if (!response.ok) throw new Error("Download failed");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await response.blob());
    link.download = `${p.title}.jpg`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch {
    window.open(p.src, "_blank");
  }
};

document.addEventListener("keydown", (e) => {
  if (!$("lightbox").open) return;
  if (e.key === "ArrowLeft") step(-1);
  if (e.key === "ArrowRight") step(1);
});

// Swipe on phones (disabled while zoomed so you can pan)
let startX = 0;
$("lightbox").addEventListener("touchstart", (e) => (startX = e.touches[0].clientX), { passive: true });
$("lightbox").addEventListener("touchend", (e) => {
  const moved = e.changedTouches[0].clientX - startX;
  if (Math.abs(moved) > 50 && $("zoomBtn").textContent === "Zoom in") step(moved < 0 ? 1 : -1);
});

// Toolbar
$("search").oninput = render;
$("sort").onchange = render;
$("upload").onchange = (e) => {
  [...e.target.files].forEach((file) => photos.push({
    id: `upload-${crypto.randomUUID?.() ?? Math.random()}`,
    title: file.name.replace(/\.[^.]+$/, ""),
    category: "uploads",
    src: URL.createObjectURL(file),
  }));
  e.target.value = "";
  filter = "uploads";
  $("search").value = "";
  render();
};

function setTheme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  $("themeBtn").textContent = dark ? "Light mode" : "Dark mode";
  save("dark", dark);
}
$("themeBtn").onclick = () => setTheme(!document.documentElement.classList.contains("dark"));

setTheme(load("dark", matchMedia("(prefers-color-scheme: dark)").matches));
render();