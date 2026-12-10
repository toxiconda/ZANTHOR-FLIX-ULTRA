
/* ==========================================
   ZANTHOR FLIX ULTRA
   AUTOMATIC TMDB CATALOGUE
   Node.js + Express + Render
========================================== */

const API_BASE = "https://zanthor-flix-server.onrender.com";

const TMDB_IMAGE = "https://image.tmdb.org/t/p/w500";

let contents = [];
let activeFilter = "Tous";
let selectedContent = null;
let remoteResults = null;
let searchTimer = null;
let searchRequest = 0;

const $ = id => document.getElementById(id);

// GENRES TMDB
const genres = {
  28: "Action",
  12: "Aventure",
  16: "Animation",
  18: "Drame",
  27: "Horreur",
  35: "Comédie",
  53: "Thriller",
  878: "Science-fiction",
  14: "Fantastique",
  10749: "Romance",
  80: "Crime",
  99: "Documentaire",
  9648: "Mystère",
  10751: "Familial"
};

// TOAST
function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

// APPEL API
async function apiRequest(endpoint) {
  const response = await fetch(API_BASE + endpoint);

  if (!response.ok) {
    throw new Error("Erreur API : " + response.status);
  }

  return response.json();
}

// CONVERSION DES DONNEES TMDB
function formatContent(item, forcedType = null) {
  const isMovie = item.media_type
    ? item.media_type === "movie"
    : forcedType === "Film";

  const originalTitle =
    item.title || item.name || "Titre inconnu";

  const genreIds = item.genre_ids || [];

  const isAnime =
    genreIds.includes(16) &&
    item.original_language === "ja";

  const type = isAnime
    ? "Anime"
    : isMovie
      ? "Film"
      : "Série";

  const date = item.release_date || item.first_air_date || "";

  const year = date
    ? date.substring(0, 4)
    : "Année inconnue";

  const category = genreIds.length
    ? genres[genreIds[0]] || "Divertissement"
    : "Divertissement";

  const image = item.poster_path
    ? TMDB_IMAGE + item.poster_path
    : "";

  return {
    id: `${type}-${item.id}`,
    tmdbId: item.id,
    title: originalTitle,
    category,
    type,
    year,
    duration: isMovie ? "Film" : "Série TV",
    rating: Number(item.vote_average || 0).toFixed(1),
    tag: isAnime ? "ANIME" : "TMDB",
    image,
    description:
      item.overview || "Aucune description disponible.",
    video: "",
    download: "",
    trending: false,
    backdrop: item.backdrop_path
      ? "https://image.tmdb.org/t/p/original" +
        item.backdrop_path
      : image
  };
}

// CHARGEMENT DES CATALOGUES
async function loadCatalogue() {
  try {
    showToast("Chargement du catalogue...");

    const [trending, movies, series] = await Promise.all([
      apiRequest("/api/movies/trending"),
      apiRequest("/api/movies/popular"),
      apiRequest("/api/series/popular")
    ]);

    const all = new Map();

    (trending.results || []).forEach(item => {
      const formatted = formatContent(item);
      formatted.trending = true;
      all.set(formatted.id, formatted);
    });

    (movies.results || []).forEach(item => {
      const formatted = formatContent(item, "Film");
      all.set(formatted.id, {
        ...all.get(formatted.id),
        ...formatted,
        trending: all.get(formatted.id)?.trending || false
      });
    });

    (series.results || []).forEach(item => {
      const formatted = formatContent(item, "Série");
      all.set(formatted.id, {
        ...all.get(formatted.id),
        ...formatted,
        trending: all.get(formatted.id)?.trending || false
      });
    });

    contents = Array.from(all.values());

    renderAll();

    showToast(contents.length + " contenus chargés !");
  } catch (error) {
    console.error("Catalogue :", error);
    showToast("Impossible de charger le catalogue. Réessaie.");
  }
}

// CREATION DES CARTES
function createCard(item) {
  const card = document.createElement("article");
  card.className = "movie-card";

  const poster = document.createElement("div");
  poster.className = "poster";

  const art = document.createElement("div");
  art.className = "poster-art";

  art.style.backgroundImage = item.image
    ? `url("${item.image}")`
    : "linear-gradient(135deg,#171923,#540019)";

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

  details.textContent =
    `${item.year} • ${item.type} • ★ ${item.rating}`;

  details.classList.add("movie-rating");

  info.append(title, details);
  card.append(poster, info);

  card.addEventListener("click", () => {
    openContent(item.id);
  });

  return card;
}

// AFFICHAGE DES CARROUSELS
function renderRow(elementId, items) {
  const container = $(elementId);
  if (!container) return;

  container.replaceChildren();

  items.forEach(item => {
    container.appendChild(createCard(item));
  });
}

// AFFICHAGE GENERAL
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

// CATALOGUE ET FILTRES
function renderCatalog() {
  const query = $("searchInput").value
    .toLowerCase()
    .trim();

  const source = remoteResults !== null
    ? remoteResults
    : contents;

  const filtered = source.filter(item => {
    const matchesCategory =
      activeFilter === "Tous" ||
      item.category === activeFilter ||
      item.type === activeFilter;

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

// RECHERCHE AUTOMATIQUE TMDB
async function searchTMDB(query) {
  const requestId = ++searchRequest;

  try {
    const data = await apiRequest(
      "/api/search?q=" + encodeURIComponent(query)
    );

    if (requestId !== searchRequest) return;

    remoteResults = (data.results || [])
      .filter(item =>
        item.media_type === "movie" ||
        item.media_type === "tv"
      )
      .map(item => formatContent(item));

    renderCatalog();
  } catch (error) {
    console.error("Recherche :", error);
    showToast("Erreur pendant la recherche.");
  }
}

// OUVERTURE DE LA RECHERCHE
$("searchToggle").addEventListener("click", () => {
  $("searchPanel").classList.toggle("show");

  if ($("searchPanel").classList.contains("show")) {
    $("searchInput").focus();
  }
});

// SAISIE RECHERCHE
$("searchInput").addEventListener("input", () => {
  const query = $("searchInput").value.trim();

  activeFilter = "Tous";
  remoteResults = null;

  document.querySelectorAll(".filter").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.filter === "Tous"
    );
  });

  clearTimeout(searchTimer);
  renderCatalog();

  if (!query) return;

  searchTimer = setTimeout(() => {
    searchTMDB(query);
  }, 500);
});

// EFFACER RECHERCHE
$("clearSearch").addEventListener("click", () => {
  $("searchInput").value = "";
  remoteResults = null;
  searchRequest++;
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

// DEFILEMENT CARROUSELS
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

// OUVERTURE FICHE
function openContent(id) {
  selectedContent = contents.find(item => item.id === id);

  if (!selectedContent && remoteResults) {
    selectedContent = remoteResults.find(item => item.id === id);
  }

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
    `linear-gradient(0deg,#13151d,transparent),url("${selectedContent.backdrop || selectedContent.image}")`;

  const player = $("videoPlayer");

  player.pause();
  player.removeAttribute("src");
  player.load();
  player.hidden = true;

  $("mediaMessage").textContent =
    "Les informations proviennent de TMDB. Aucune vidéo complète n'est fournie par TMDB.";

  $("movieModal").classList.add("show");
  document.body.style.overflow = "hidden";
}

// FERMER FICHE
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

  showToast(
    "Aucune source vidéo autorisée n'est configurée pour ce titre."
  );
});

// TELECHARGEMENT
$("downloadBtn").addEventListener("click", () => {
  if (!selectedContent) return;

  showToast(
    "Aucun fichier vidéo autorisé n'est disponible."
  );
});

// BANNIERE PRINCIPALE
function openHeroContent() {
  const item =
    contents.find(content => content.trending) ||
    contents[0];

  if (item) {
    openContent(item.id);
  } else {
    showToast("Le catalogue est encore en chargement.");
  }
}

$("heroWatch").addEventListener("click", openHeroContent);
$("heroDetails").addEventListener("click", openHeroContent);

// PROFIL
$("profileBtn").addEventListener("click", () => {
  showToast("Espace membre : prochaine étape du projet.");
});

// FERMETURE AVEC ESCAPE
document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeModal();
    $("navigation").classList.remove("show");
    $("searchPanel").classList.remove("show");
  }
});

// DEMARRAGE
loadCatalogue();
