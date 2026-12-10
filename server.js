
const contents = [
  {
    id: 1,
    title: "THE LAST EMPIRE",
    category: "Action",
    type: "Film",
    year: "2026",
    duration: "2h 08min",
    rating: "9.2",
    tag: "EXCLUSIF",
    image: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=700",
    description: "Dans un monde mystérieux, un jeune héros découvre un secret capable de changer le destin de l'humanité.",
    video: "",
    download: "",
    trending: true
  },
  {
    id: 2,
    title: "SHADOW WARRIOR",
    category: "Action",
    type: "Film",
    year: "2026",
    duration: "1h 52min",
    rating: "8.9",
    tag: "TOP FILM",
    image: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=700",
    description: "Un guerrier solitaire doit protéger son royaume contre une menace inconnue.",
    video: "",
    download: "",
    trending: true
  },
  {
    id: 3,
    title: "DARK UNIVERSE",
    category: "Science-fiction",
    type: "Film",
    year: "2025",
    duration: "2h 01min",
    rating: "8.7",
    tag: "POPULAIRE",
    image: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=700",
    description: "Une expédition spatiale découvre un univers que personne ne croyait possible.",
    video: "",
    download: "",
    trending: true
  },
  {
    id: 4,
    title: "THE FINAL KING",
    category: "Drame",
    type: "Film",
    year: "2025",
    duration: "1h 48min",
    rating: "8.5",
    tag: "À DÉCOUVRIR",
    image: "https://images.unsplash.com/photo-1518709594023-6eab9bab7b23?w=700",
    description: "Un roi doit choisir entre son peuple et son propre destin.",
    video: "",
    download: "",
    trending: false
  },
  {
    id: 5,
    title: "INTO THE NIGHT",
    category: "Action",
    type: "Série",
    year: "2026",
    duration: "8 épisodes",
    rating: "9.0",
    tag: "NOUVEAU",
    image: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=700",
    description: "Une série dramatique dans laquelle chaque nuit apporte un nouveau mystère.",
    video: "",
    download: "",
    trending: true
  },
  {
    id: 6,
    title: "NEON CITY",
    category: "Science-fiction",
    type: "Série",
    year: "2025",
    duration: "10 épisodes",
    rating: "8.6",
    tag: "SÉRIE",
    image: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=700",
    description: "Une métropole futuriste cache un immense complot.",
    video: "",
    download: "",
    trending: false
  },
  {
    id: 7,
    title: "NINJA LEGACY",
    category: "Anime",
    type: "Anime",
    year: "2026",
    duration: "24 épisodes",
    rating: "9.5",
    tag: "ANIME",
    image: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=700",
    description: "Un jeune ninja part à la recherche de son véritable pouvoir.",
    video: "",
    download: "",
    trending: true
  },
  {
    id: 8,
    title: "CRIMSON SOUL",
    category: "Anime",
    type: "Anime",
    year: "2025",
    duration: "12 épisodes",
    rating: "9.1",
    tag: "ANIME",
    image: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=700",
    description: "Une aventure fantastique entre pouvoirs et légendes.",
    video: "",
    download: "",
    trending: false
  },
  {
    id: 9,
    title: "LOST KINGDOM",
    category: "Drame",
    type: "Film",
    year: "2025",
    duration: "1h 55min",
    rating: "8.4",
    tag: "FILM",
    image: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=700",
    description: "Une aventure dans un royaume oublié.",
    video: "",
    download: "",
    trending: false
  },
  {
    id: 10,
    title: "BEYOND SPACE",
    category: "Science-fiction",
    type: "Film",
    year: "2026",
    duration: "2h 12min",
    rating: "9.0",
    tag: "4K",
    image: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=700",
    description: "L'humanité découvre une nouvelle frontière dans l'espace.",
    video: "",
    download: "",
    trending: false
  }
];

// ELEMENTS
const $ = id => document.getElementById(id);

let activeFilter = "Tous";
let selectedContent = null;

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

// CREATION DES CARTES
function createCard(item) {
  const card = document.createElement("article");
  card.className = "movie-card";

  const poster = document.createElement("div");
  poster.className = "poster";

  const art = document.createElement("div");
  art.className = "poster-art";
  art.style.backgroundImage = `url("${item.image}")`;

  const tag = document.createElement("span");
  tag.className = "poster-tag";
  tag.textContent = item.tag;

  const play = document.createElement("span");
  play.className = "poster-play";
  play.textContent = "▶";

  const posterTitle = document.createElement("div");
  posterTitle.className = "poster-title";
  posterTitle.textContent = item.title;

  poster.append(art, tag, play, posterTitle);

  const info = document.createElement("div");
  info.className = "movie-info";

  const title = document.createElement("h3");
  title.textContent = item.title;

  const details = document.createElement("p");
  details.textContent = `${item.year} • ${item.type} • ★ ${item.rating}`;
  details.classList.add("movie-rating");

  info.append(title, details);
  card.append(poster, info);

  card.addEventListener("click", () => openContent(item.id));

  return card;
}

// AFFICHAGE DES CARROUSELS
function renderRow(elementId, items) {
  const container = $(elementId);
  container.replaceChildren();

  items.forEach(item => {
    container.appendChild(createCard(item));
  });
}

function renderAll() {
  renderRow(
    "trendingRow",
    contents.filter(item => item.trending)
  );

  renderRow(
    "moviesRow",
    contents.filter(item => item.type === "Film")
  );

  renderRow(
    "seriesRow",
    contents.filter(item => item.type === "Série")
  );

  renderRow(
    "animeRow",
    contents.filter(item => item.type === "Anime")
  );

  renderCatalog();
}

// CATALOGUE
function renderCatalog() {
  const query = $("searchInput").value.toLowerCase().trim();

  const filtered = contents.filter(item => {
    const matchesCategory =
      activeFilter === "Tous" ||
      item.category === activeFilter ||
      (activeFilter === "Série" && item.type === "Série");

    const matchesSearch =
      item.title.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query) ||
      item.type.toLowerCase().includes(query);

    return matchesCategory && matchesSearch;
  });

  const grid = $("catalogGrid");
  grid.replaceChildren();

  filtered.forEach(item => {
    grid.appendChild(createCard(item));
  });

  $("emptyState").hidden = filtered.length !== 0;
}

// FILTRES
document.querySelectorAll(".filter").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach(b =>
      b.classList.remove("active")
    );

    button.classList.add("active");
    activeFilter = button.dataset.filter;

    renderCatalog();
  });
});

// RECHERCHE
$("searchToggle").addEventListener("click", () => {
  $("searchPanel").classList.toggle("show");

  if ($("searchPanel").classList.contains("show")) {
    $("searchInput").focus();
  }
});

$("searchInput").addEventListener("input", () => {
  activeFilter = "Tous";

  document.querySelectorAll(".filter").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.filter === "Tous"
    );
  });

  renderCatalog();

  if ($("searchInput").value.trim()) {
    $("allContent").scrollIntoView({ behavior: "smooth" });
  }
});

$("clearSearch").addEventListener("click", () => {
  $("searchInput").value = "";
  renderCatalog();
});

// MENU MOBILE
$("menuBtn").addEventListener("click", () => {
  $("navigation").classList.toggle("show");
});

document.querySelectorAll(".nav-link").forEach(link => {
  link.addEventListener("click", () => {
    $("navigation").classList.remove("show");
  });
});

// DEFILEMENT DES CARROUSELS
document.querySelectorAll(".arrow-btn").forEach(button => {
  button.addEventListener("click", () => {
    const row = $(button.dataset.scroll);
    const direction = Number(button.dataset.direction);

    row.scrollBy({
      left: direction * 400,
      behavior: "smooth"
    });
  });
});

// OUVERTURE DES FICHES
function openContent(id) {
  selectedContent = contents.find(item => item.id === id);

  if (!selectedContent) return;

  $("modalTitle").textContent = selectedContent.title;
  $("modalCategory").textContent =
    selectedContent.category + " • " + selectedContent.type;

  $("modalMeta").textContent =
    `${selectedContent.year} • ${selectedContent.duration} • ★ ${selectedContent.rating}`;

  $("modalDescription").textContent =
    selectedContent.description;

  $("modalCover").textContent = selectedContent.title;
  $("modalCover").style.backgroundImage =
    `linear-gradient(0deg, #13151d, transparent), url("${selectedContent.image}")`;

  const player = $("videoPlayer");
  player.pause();
  player.removeAttribute("src");
  player.load();
  player.hidden = true;

  $("mediaMessage").textContent =
    "La vidéo et le téléchargement seront disponibles lorsque le contenu sera ajouté par l'administrateur.";

  $("movieModal").classList.add("show");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  $("movieModal").classList.remove("show");
  document.body.style.overflow = "";

  const player = $("videoPlayer");
  player.pause();
  player.removeAttribute("src");
  player.load();
  player.hidden = true;
}

$("modalClose").addEventListener("click", closeModal);

$("movieModal").addEventListener("click", event => {
  if (event.target === $("movieModal")) {
    closeModal();
  }
});

// LECTEUR VIDEO
$("watchBtn").addEventListener("click", () => {
  if (!selectedContent) return;

  if (!selectedContent.video) {
    $("mediaMessage").textContent =
      "Ce contenu est une démonstration. Aucune vidéo n'a encore été ajoutée.";
    return;
  }

  const player = $("videoPlayer");
  player.src = selectedContent.video;
  player.hidden = false;

  player.play().catch(() => {
    $("mediaMessage").textContent =
      "La lecture n'a pas pu démarrer. Vérifie la source vidéo.";
  });
});

// TELECHARGEMENT
$("downloadBtn").addEventListener("click", () => {
  if (!selectedContent) return;

  if (!selectedContent.download) {
    $("mediaMessage").textContent =
      "Aucun fichier de téléchargement autorisé n'est disponible.";
    return;
  }

  const link = document.createElement("a");
  link.href = selectedContent.download;
  link.download = "";
  link.rel = "noopener";
  link.target = "_blank";

  document.body.appendChild(link);
  link.click();
  link.remove();
});

// BANNIERE PRINCIPALE
function openHeroContent() {
  openContent(1);
}

$("heroWatch").addEventListener("click", openHeroContent);
$("heroDetails").addEventListener("click", openHeroContent);

// PROFIL DEMO
$("profileBtn").addEventListener("click", () => {
  showToast("Espace membre : prochaine étape du projet.");
});

// FERMETURE AVEC ECHAP
document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeModal();
    $("navigation").classList.remove("show");
    $("searchPanel").classList.remove("show");
  }
});

// INITIALISATION
renderAll();
