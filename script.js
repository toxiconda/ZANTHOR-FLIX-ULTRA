const API_BASE = "https://zanthor-flix-server.onrender.com";
const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";
const BACKDROP_BASE = "https://image.tmdb.org/t/p/w1280";

const state = {
  contents: [],
  filtered: [],
  selected: null,
  currentFilter: "Tous",
  searchTimer: null
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function toast(message) {
  const element = $("#toast");

  if (!element) {
    console.log(message);
    return;
  }

  element.textContent = message;
  element.classList.add("show");

  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    element.classList.remove("show");
  }, 3000);
}

async function apiRequest(endpoint) {
  const response = await fetch(`${API_BASE}${endpoint}`);

  if (!response.ok) {
    throw new Error(`Erreur serveur : ${response.status}`);
  }

  return response.json();
}

function formatContent(item, forcedType = null) {
  const type = forcedType || (
    item.media_type === "tv" ? "Série" : "Film"
  );

  const genres = item.genre_ids || [];

  return {
    id: item.id,
    type,
    title: item.title || item.name || "Sans titre",
    originalTitle: item.original_title || item.original_name || "",
    description: item.overview || "Aucune description disponible.",
    poster: item.poster_path
      ? IMAGE_BASE + item.poster_path
      : "",
    backdrop: item.backdrop_path
      ? BACKDROP_BASE + item.backdrop_path
      : "",
    date: item.release_date || item.first_air_date || "",
    year: (item.release_date || item.first_air_date || "").slice(0, 4),
    rating: Number(item.vote_average || 0).toFixed(1),
    language: item.original_language || "",
    genres,
    popularity: item.popularity || 0,
    isAnime: genres.includes(16) &&
      item.original_language === "ja"
  };
}

function uniqueContents(items) {
  const seen = new Set();

  return items.filter(item => {
    const key = `${item.type}-${item.id}`;

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });
}

function cardHTML(item) {
  const title = escapeHTML(item.title);
  const poster = item.poster
    ? escapeHTML(item.poster)
    : "";

  return `
    <article class="media-card"
      data-id="${item.id}"
      data-type="${escapeHTML(item.type)}"
      tabindex="0"
      role="button"
      aria-label="Voir ${title}">

      <div class="poster-wrap">
        ${poster
          ? `<img src="${poster}" alt="${title}" loading="lazy"
              onerror="this.style.display='none'">`
          : `<div class="poster-placeholder">ZF</div>`
        }

        <span class="rating">★ ${item.rating}</span>
        <span class="card-type">${escapeHTML(item.type)}</span>

        <div class="poster-overlay">
          <span class="play-icon">▶</span>
        </div>
      </div>

      <h3>${title}</h3>
      <p>${escapeHTML(item.year || "Date inconnue")}</p>
    </article>
  `;
}

function renderRow(selector, items) {
  const container = $(selector);
  if (!container) return;

  container.innerHTML = items.length
    ? items.map(cardHTML).join("")
    : `<p class="empty-message">Aucun contenu disponible.</p>`;
}

function renderCatalog(items) {
  const grid = $("#catalogGrid");
  const empty = $("#emptyState");

  if (!grid) return;

  grid.innerHTML = items.map(cardHTML).join("");

  if (empty) {
    empty.style.display = items.length ? "none" : "block";
  }
}

function matchesFilter(item, filter) {
  if (filter === "Tous") return true;

  if (filter === "Film" || filter === "Série") {
    return item.type === filter;
  }

  if (filter === "Anime") {
    return item.isAnime;
  }

  const genreMap = {
    "Action": 28,
    "Aventure": 12,
    "Drame": 18,
    "Science-fiction": 878,
    "Comédie": 35,
    "Horreur": 27,
    "Animation": 16
  };

  const genreId = genreMap[filter];

  return genreId ? item.genres.includes(genreId) : true;
}

function applyFilter(filter) {
  state.currentFilter = filter;

  const results = state.contents.filter(item =>
    matchesFilter(item, filter)
  );

  state.filtered = results;
  renderCatalog(results);

  $$(".filter").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.filter === filter
    );
  });
}

function openContent(item) {
  if (!item) return;

  state.selected = item;

  const modal = $("#movieModal");
  if (!modal) return;

  const title = $("#modalTitle");
  const category = $("#modalCategory");
  const meta = $("#modalMeta");
  const description = $("#modalDescription");
  const cover = $("#modalCover");
  const player = $("#videoPlayer");
  const message = $("#mediaMessage");

  if (title) title.textContent = item.title;
  if (category) category.textContent = item.type;

  if (meta) {
    meta.textContent =
      `${item.year || "Date inconnue"} • ★ ${item.rating}`;
  }

  if (description) {
    description.textContent = item.description;
  }

  if (cover) {
    cover.src = item.backdrop || item.poster || "";
    cover.alt = item.title;
  }

  if (player) {
    player.pause?.();
    player.removeAttribute("src");
    player.load?.();
    player.style.display = "none";
  }

  if (message) {
    message.textContent =
      "La bande-annonce ou le lecteur vidéo n'est pas encore disponible pour ce titre.";
    message.style.display = "block";
  }

  modal.classList.add("show");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
}

function closeModal() {
  const modal = $("#movieModal");
  const player = $("#videoPlayer");

  if (player) {
    player.pause?.();
    player.removeAttribute("src");
    player.load?.();
  }

  if (modal) {
    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");
  }

  document.body.classList.remove("modal-open");
}

function findContent(card) {
  return state.contents.find(item =>
    item.id === Number(card.dataset.id) &&
    item.type === card.dataset.type
  );
}

function bindCardEvents() {
  document.addEventListener("click", event => {
    const card = event.target.closest(".media-card");
    if (!card) return;

    openContent(findContent(card));
  });

  document.addEventListener("keydown", event => {
    const card = event.target.closest(".media-card");

    if (card && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openContent(findContent(card));
    }
  });
}

function setupNavigation() {
  const menu = $("#menuBtn");
  const navigation = $("#navigation");

  menu?.addEventListener("click", () => {
    navigation?.classList.toggle("show");
  });

  $$(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
      $$(".nav-link").forEach(item =>
        item.classList.remove("active")
      );

      link.classList.add("active");
      navigation?.classList.remove("show");
    });
  });
}

function setupSearch() {
  const toggle = $("#searchToggle");
  const panel = $("#searchPanel");
  const input = $("#searchInput");
  const clear = $("#clearSearch");

  toggle?.addEventListener("click", () => {
    panel?.classList.toggle("show");
    input?.focus();
  });

  clear?.addEventListener("click", () => {
    if (input) input.value = "";
    applyFilter(state.currentFilter);
  });

  input?.addEventListener("input", () => {
    clearTimeout(state.searchTimer);

    state.searchTimer = setTimeout(async () => {
      const query = input.value.trim();

      if (!query) {
        applyFilter(state.currentFilter);
        return;
      }

      try {
        const data = await apiRequest(
          `/api/search?q=${encodeURIComponent(query)}`
        );

        const results = (data.results || [])
          .filter(item =>
            item.media_type === "movie" ||
            item.media_type === "tv"
          )
          .map(item => formatContent(item));

        state.filtered = results;
        renderCatalog(results);

        if (!results.length) {
          toast("Aucun résultat trouvé.");
        }
      } catch (error) {
        console.error(error);
        toast("La recherche est momentanément indisponible.");
      }
    }, 450);
  });
}

function setupFilters() {
  $$(".filter").forEach(button => {
    button.addEventListener("click", () => {
      applyFilter(button.dataset.filter || "Tous");
    });
  });
}

function setupCarousels() {
  $$(".arrow-btn").forEach(button => {
    button.addEventListener("click", () => {
      const target = $(button.dataset.scroll);
      if (!target) return;

      const direction = button.dataset.direction === "left"
        ? -1
        : 1;

      target.scrollBy({
        left: direction * 280,
        behavior: "smooth"
      });
    });
  });
}

function setupModal() {
  $("#modalClose")?.addEventListener("click", closeModal);

  $("#movieModal")?.addEventListener("click", event => {
    if (event.target.id === "movieModal") {
      closeModal();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeModal();
  });

  $("#watchBtn")?.addEventListener("click", () => {
    toast("Lecteur vidéo : source légale non configurée.");
  });

  $("#downloadBtn")?.addEventListener("click", () => {
    toast("Téléchargement : aucun fichier vidéo disponible.");
  });
}

function setupHero() {
  $("#heroWatch")?.addEventListener("click", () => {
    const item = state.contents[0];

    if (item) openContent(item);
    else toast("Chargement du catalogue...");
  });

  $("#heroDetails")?.addEventListener("click", () => {
    const item = state.contents[0];

    if (item) openContent(item);
    else toast("Chargement du catalogue...");
  });
}

function setupProfile() {
  $("#profileBtn")?.addEventListener("click", () => {
    toast("Espace profil : bientôt disponible.");
  });
}

async function loadCatalogue() {
  try {
    toast("Connexion au catalogue...");

    const [trending, movies, series] = await Promise.all([
      apiRequest("/api/movies/trending"),
      apiRequest("/api/movies/popular"),
      apiRequest("/api/series/popular")
    ]);

    const trendingItems = (trending.results || [])
      .filter(item =>
        item.media_type === "movie" ||
        item.media_type === "tv"
      )
      .map(item => formatContent(item));

    const movieItems = (movies.results || [])
      .map(item => formatContent(item, "Film"));

    const seriesItems = (series.results || [])
      .map(item => formatContent(item, "Série"));

    state.contents = uniqueContents([
      ...trendingItems,
      ...movieItems,
      ...seriesItems
    ]);

    const allMovies = state.contents.filter(item =>
      item.type === "Film"
    );

    const allSeries = state.contents.filter(item =>
      item.type === "Série"
    );

    const anime = state.contents.filter(item =>
      item.isAnime
    );

    renderRow("#trendingRow", trendingItems);
    renderRow("#moviesRow", allMovies);
    renderRow("#seriesRow", allSeries);
    renderRow("#animeRow", anime);

    applyFilter("Tous");

    toast("Catalogue chargé avec succès.");
  } catch (error) {
    console.error("Erreur catalogue :", error);

    toast("Impossible de charger le catalogue. Réessayez dans quelques instants.");

    const empty = $("#emptyState");
    if (empty) {
      empty.style.display = "block";
      empty.textContent =
        "Le catalogue est temporairement indisponible.";
    }
  }
}

function initialize() {
  bindCardEvents();
  setupNavigation();
  setupSearch();
  setupFilters();
  setupCarousels();
  setupModal();
  setupHero();
  setupProfile();

  loadCatalogue();
}

document.addEventListener("DOMContentLoaded", initialize);
