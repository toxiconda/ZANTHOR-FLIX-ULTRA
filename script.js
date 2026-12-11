
/* =====================================================
   ZANTHOR FLIX ULTRA
   COMPLETE FRONTEND SCRIPT
   TMDB + FIREBASE + INTERNET ARCHIVE
===================================================== */

"use strict";

/* =====================================================
   CONFIGURATION
===================================================== */

const API_BASE = "https://zanthor-flix-server.onrender.com";

const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";
const BACKDROP_BASE = "https://image.tmdb.org/t/p/w1280";

const state = {
  contents: [],
  filtered: [],
  selected: null,
  currentFilter: "Tous",
  searchTimer: null,
  searchRequest: 0,
  user: null,
  playerOpen: false,
  loading: false
};

const $ = (selector, parent = document) =>
  parent.querySelector(selector);

const $$ = (selector, parent = document) =>
  [...parent.querySelectorAll(selector)];


/* =====================================================
   API
===================================================== */

async function apiRequest(path, options = {}) {
  const url = `${API_BASE}${path}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error("Réponse invalide du serveur.");
  }

  if (!response.ok) {
    throw new Error(
      data.error || `Erreur serveur (${response.status})`
    );
  }

  return data;
}


/* =====================================================
   NOTIFICATIONS
===================================================== */

function showToast(message, type = "info") {
  let toast = $("#zfToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "zfToast";

    Object.assign(toast.style, {
      position: "fixed",
      bottom: "25px",
      left: "50%",
      transform: "translateX(-50%)",
      zIndex: "99999",
      padding: "13px 20px",
      borderRadius: "10px",
      background: "#171717",
      color: "#fff",
      fontSize: "14px",
      boxShadow: "0 5px 25px #0009",
      maxWidth: "90%",
      textAlign: "center",
      transition: "opacity .3s"
    });

    document.body.appendChild(toast);
  }

  toast.textContent = message;

  toast.style.border =
    type === "error"
      ? "1px solid #ff1744"
      : "1px solid #333";

  toast.style.opacity = "1";

  clearTimeout(toast._timer);

  toast._timer = setTimeout(() => {
    toast.style.opacity = "0";
  }, 3000);
}


/* =====================================================
   DATA NORMALIZATION
===================================================== */

function normalizeContent(item, forcedType = null) {
  if (!item) return null;

  const isTV =
    forcedType === "tv" ||
    item.media_type === "tv" ||
    Boolean(item.first_air_date);

  const isMovie =
    forcedType === "movie" ||
    item.media_type === "movie" ||
    Boolean(item.release_date);

  const type = isTV ? "tv" : "movie";

  const genres = item.genre_ids || [];

  const isAnime =
    genres.includes(16) &&
    (
      item.original_language === "ja" ||
      item.origin_country?.includes("JP")
    );

  return {
    id: item.id,
    media_type: type,

    title:
      item.title ||
      item.name ||
      "Sans titre",

    original_title:
      item.original_title ||
      item.original_name ||
      "",

    overview:
      item.overview ||
      "Aucune description disponible.",

    poster_path: item.poster_path || null,
    backdrop_path: item.backdrop_path || null,

    release_date:
      item.release_date ||
      item.first_air_date ||
      "",

    year: (
      item.release_date ||
      item.first_air_date ||
      ""
    ).slice(0, 4),

    vote_average: item.vote_average || 0,

    genre_ids: genres,

    original_language: item.original_language || "",

    isAnime,

    category: isAnime
      ? "Anime"
      : isTV
        ? "Série"
        : "Film"
  };
}


/* =====================================================
   IMAGES
===================================================== */

function poster(item) {
  return item.poster_path
    ? IMAGE_BASE + item.poster_path
    : "https://placehold.co/500x750/111111/ffffff?text=ZANTHOR";
}

function backdrop(item) {
  return item.backdrop_path
    ? BACKDROP_BASE + item.backdrop_path
    : poster(item);
}


/* =====================================================
   LOAD CATALOGUE
===================================================== */

async function loadCatalogue() {
  if (state.loading) return;

  state.loading = true;

  try {
    const results = await Promise.allSettled([
      apiRequest("/api/movies/trending"),
      apiRequest("/api/movies/popular"),
      apiRequest("/api/series/popular")
    ]);

    let all = [];

    results.forEach((result, index) => {
      if (result.status !== "fulfilled") {
        console.warn("Chargement catalogue:", result.reason);
        return;
      }

      const data = result.value;

      const items = Array.isArray(data)
        ? data
        : data.results || [];

      const forcedType =
        index === 2 ? "tv" : "movie";

      all.push(
        ...items.map(item =>
          normalizeContent(item, forcedType)
        )
      );
    });

    const unique = new Map();

    all.forEach(item => {
      if (item?.id) {
        unique.set(
          `${item.media_type}-${item.id}`,
          item
        );
      }
    });

    state.contents = [...unique.values()];
    state.filtered = [...state.contents];

    renderCatalogue();

    if (!state.contents.length) {
      showToast("Aucun contenu reçu du serveur.", "error");
    }

  } catch (error) {
    console.error(error);
    showToast("Impossible de charger le catalogue.", "error");
  } finally {
    state.loading = false;
  }
}


/* =====================================================
   ANIME
===================================================== */

async function loadAnime() {
  const row = $("#animeRow");

  if (!row) return;

  try {
    /*
      Cette route doit exister dans le backend :
      GET /api/anime
    */

    let data;

    try {
      data = await apiRequest("/api/anime");
    } catch {
      /*
        Solution de secours :
        recherche de contenus japonais.
      */

      const fallback = await apiRequest(
        "/api/search?query=anime"
      );

      data = fallback;
    }

    const results = Array.isArray(data)
      ? data
      : data.results || [];

    const anime = results
      .map(item => normalizeContent(item))
      .filter(item =>
        item &&
        (
          item.isAnime ||
          item.genre_ids.includes(16)
        )
      );

    renderRow(row, anime);

  } catch (error) {
    console.error("Anime:", error);
    row.innerHTML =
      '<p class="empty-message">Animes indisponibles.</p>';
  }
}


/* =====================================================
   RENDER CONTENT CARD
===================================================== */

function createCard(item) {
  const card = document.createElement("article");

  card.className = "movie-card";
  card.dataset.id = item.id;
  card.dataset.type = item.media_type;

  const image = document.createElement("img");

  image.src = poster(item);
  image.alt = item.title;
  image.loading = "lazy";

  image.onerror = () => {
    image.src =
      "https://placehold.co/500x750/111111/ffffff?text=ZANTHOR";
  };

  const info = document.createElement("div");
  info.className = "movie-card-info";

  const title = document.createElement("h3");
  title.textContent = item.title;

  const meta = document.createElement("p");

  meta.textContent =
    `${item.year || "Année inconnue"} • ` +
    `${item.vote_average.toFixed(1)} ★`;

  info.append(title, meta);
  card.append(image, info);

  card.addEventListener("click", () => {
    openContent(item);
  });

  return card;
}


/* =====================================================
   RENDER ROW
===================================================== */

function renderRow(container, items) {
  if (!container) return;

  container.innerHTML = "";

  if (!items.length) {
    container.innerHTML =
      '<p class="empty-message">Aucun contenu disponible.</p>';
    return;
  }

  items.forEach(item => {
    container.appendChild(createCard(item));
  });
}


/* =====================================================
   RENDER CATALOGUE
===================================================== */

function renderCatalogue() {
  renderRow($("#trendingRow"), state.contents.slice(0, 12));

  renderRow(
    $("#moviesRow"),
    state.contents.filter(item =>
      item.media_type === "movie" && !item.isAnime
    ).slice(0, 12)
  );

  renderRow(
    $("#seriesRow"),
    state.contents.filter(item =>
      item.media_type === "tv" && !item.isAnime
    ).slice(0, 12)
  );

  renderRow(
    $("#animeRow"),
    state.contents.filter(item =>
      item.isAnime
    ).slice(0, 12)
  );

  renderGrid(state.filtered);
}


/* =====================================================
   MAIN GRID
===================================================== */

function renderGrid(items) {
  const grid =
    $("#catalogueGrid") ||
    $("#contentGrid") ||
    $("#moviesGrid");

  if (!grid) return;

  grid.innerHTML = "";

  if (!items.length) {
    grid.innerHTML =
      '<p class="empty-message">Aucun résultat trouvé.</p>';
    return;
  }

  items.forEach(item => {
    grid.appendChild(createCard(item));
  });
}


/* =====================================================
   CONTENT DETAILS
===================================================== */

function openContent(item) {
  if (!item) return;

  state.selected = item;

  const modal = $("#movieModal");

  if (!modal) {
    showToast("Fenêtre de détails introuvable.", "error");
    return;
  }

  const title = $("#movieTitle", modal);
  const description = $("#movieOverview", modal);
  const image = $("#movieBackdrop", modal);
  const rating = $("#movieRating", modal);
  const year = $("#movieYear", modal);
  const category = $("#movieCategory", modal);

  if (title) title.textContent = item.title;

  if (description) {
    description.textContent = item.overview;
  }

  if (image) {
    image.src = backdrop(item);
  }

  if (rating) {
    rating.textContent =
      `${item.vote_average.toFixed(1)} / 10`;
  }

  if (year) {
    year.textContent = item.year || "Inconnu";
  }

  if (category) {
    category.textContent = item.category;
  }

  modal.hidden = false;
  modal.classList.add("active");

  document.body.classList.add("modal-open");
}


/* =====================================================
   CLOSE MODALS
===================================================== */

function closeModal(modal) {
  if (!modal) return;

  modal.classList.remove("active");
  modal.hidden = true;

  document.body.classList.remove("modal-open");
}

function closeMovieModal() {
  closeModal($("#movieModal"));
}

function closeAccountModal() {
  closeModal($("#accountModal"));
}


/* =====================================================
   TRAILERS
===================================================== */

async function playTrailer(item = state.selected) {
  if (!item) {
    showToast("Sélectionne d'abord un film ou une série.");
    return;
  }

  const type = item.media_type || "movie";

  try {
    showToast("Recherche de la bande-annonce...");

    const data = await apiRequest(
      `/api/${type}/${item.id}/videos`
    );

    const videos = data.results || [];

    const trailer =
      videos.find(video =>
        video.site === "YouTube" &&
        video.type === "Trailer" &&
        video.iso_639_1 === "fr"
      ) ||
      videos.find(video =>
        video.site === "YouTube" &&
        video.type === "Trailer"
      ) ||
      videos.find(video =>
        video.site === "YouTube" &&
        video.type === "Teaser"
      );

    if (!trailer) {
      showToast(
        "Aucune bande-annonce disponible pour ce contenu.",
        "error"
      );
      return;
    }

    openPlayerScreen(item, trailer.key);

  } catch (error) {
    console.error(error);
    showToast(
      "Impossible de charger la bande-annonce.",
      "error"
    );
  }
}


/* =====================================================
   PLAYER
===================================================== */

function openPlayerScreen(item, youtubeKey = null) {
  const screen = $("#playerScreen");
  const video = $("#playerVideo");
  const title = $("#playerTitle");
  const status = $("#playerStatus");

  if (!screen || !video) {
    showToast("Lecteur introuvable dans index.html.", "error");
    return;
  }

  if (title) {
    title.textContent = item.title;
  }

  /*
    On utilise une iframe pour YouTube.
    Cela évite de mettre une URL YouTube dans
    un élément HTML video.
  */

  let iframe = video.tagName === "IFRAME"
    ? video
    : null;

  if (!iframe) {
    iframe = document.createElement("iframe");

    iframe.id = "playerVideo";
    iframe.title = "Lecteur vidéo ZANTHOR";
    iframe.allow =
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.allowFullscreen = true;

    video.replaceWith(iframe);
  }

  if (youtubeKey) {
    iframe.src =
      `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeKey)}?autoplay=1&rel=0`;

    if (status) {
      status.textContent = "Bande-annonce officielle";
    }
  }

  screen.hidden = false;
  screen.classList.add("active");

  state.playerOpen = true;

  closeMovieModal();
}


/* =====================================================
   CLOSE PLAYER
===================================================== */

function closePlayer() {
  const screen = $("#playerScreen");
  const player = $("#playerVideo");

  if (player) {
    if (player.tagName === "IFRAME") {
      player.src = "about:blank";
    } else {
      player.pause?.();
      player.removeAttribute("src");
      player.load?.();
    }
  }

  if (screen) {
    screen.classList.remove("active");
    screen.hidden = true;
  }

  state.playerOpen = false;
}


/* =====================================================
   SEARCH
===================================================== */

async function searchContent(query) {
  const term = query.trim();

  if (!term) {
    state.filtered = [...state.contents];
    renderGrid(state.filtered);
    return;
  }

  const requestNumber = ++state.searchRequest;

  try {
    const data = await apiRequest(
      `/api/search?query=${encodeURIComponent(term)}`
    );

    if (requestNumber !== state.searchRequest) return;

    const results = Array.isArray(data)
      ? data
      : data.results || [];

    const items = results
      .filter(item =>
        item.media_type === "movie" ||
        item.media_type === "tv" ||
        item.title ||
        item.name
      )
      .map(item => normalizeContent(item));

    state.filtered = items;

    renderGrid(items);

    if (!items.length) {
      showToast("Aucun résultat trouvé.");
    }

  } catch (error) {
    console.error(error);
    showToast("Erreur pendant la recherche.", "error");
  }
}


/* =====================================================
   FILTERS
===================================================== */

function applyFilter(filter) {
  state.currentFilter = filter;

  let items = [...state.contents];

  if (filter === "Films" || filter === "Film") {
    items = items.filter(item =>
      item.media_type === "movie" && !item.isAnime
    );
  }

  else if (filter === "Séries" || filter === "Series") {
    items = items.filter(item =>
      item.media_type === "tv" && !item.isAnime
    );
  }

  else if (filter === "Animes" || filter === "Anime") {
    items = items.filter(item => item.isAnime);
  }

  else if (filter === "Tendances") {
    items = items.slice(0, 12);
  }

  state.filtered = items;

  renderGrid(items);

  $$(".filter-btn, [data-filter]").forEach(button => {
    const value =
      button.dataset.filter ||
      button.textContent.trim();

    button.classList.toggle(
      "active",
      value === filter
    );
  });
}


/* =====================================================
   FIREBASE
===================================================== */

function getFirebaseAuth() {
  if (
    typeof firebase === "undefined" ||
    !firebase.apps ||
    !firebase.apps.length
  ) {
    return null;
  }

  return firebase.auth();
}


/* =====================================================
   DISPLAY USER
===================================================== */

function displayUser(user) {
  state.user = user || null;

  const forms = $("#authForms");
  const profile = $("#accountProfile");

  const userName = $("#accountUserName");
  const userEmail = $("#accountUserEmail");

  const profileButton = $("#profileBtn");

  if (user) {
    if (forms) forms.hidden = true;
    if (profile) profile.hidden = false;

    if (userName) {
      userName.textContent =
        user.displayName || "Utilisateur ZANTHOR";
    }

    if (userEmail) {
      userEmail.textContent = user.email || "";
    }

    if (profileButton) {
      profileButton.textContent = "👤";
      profileButton.title =
        user.displayName || "Mon compte";

      profileButton.classList.add("logged-in");
    }

  } else {
    if (forms) forms.hidden = false;
    if (profile) profile.hidden = true;

    if (profileButton) {
      profileButton.textContent = "♙";
      profileButton.title = "Se connecter";

      profileButton.classList.remove("logged-in");
    }
  }
}


/* =====================================================
   GOOGLE LOGIN
===================================================== */

async function loginWithGoogle() {
  const auth = getFirebaseAuth();

  if (!auth) {
    showToast("Firebase n'est pas configuré.", "error");
    return;
  }

  try {
    const provider = new firebase.auth.GoogleAuthProvider();

    provider.setCustomParameters({
      prompt: "select_account"
    });

    await auth.signInWithPopup(provider);

    showToast("Connexion Google réussie.");

    closeAccountModal();

  } catch (error) {
    console.error("Google login:", error);

    showToast(
      error.message || "Connexion Google impossible.",
      "error"
    );
  }
}


/* =====================================================
   EMAIL LOGIN
===================================================== */

async function loginWithEmail(email, password) {
  const auth = getFirebaseAuth();

  if (!auth) {
    showToast("Firebase n'est pas configuré.", "error");
    return;
  }

  try {
    await auth.signInWithEmailAndPassword(
      email,
      password
    );

    showToast("Connexion réussie.");

    closeAccountModal();

  } catch (error) {
    console.error(error);

    showToast(
      error.message || "Connexion impossible.",
      "error"
    );
  }
}


/* =====================================================
   EMAIL REGISTER
===================================================== */

async function registerWithEmail(email, password) {
  const auth = getFirebaseAuth();

  if (!auth) {
    showToast("Firebase n'est pas configuré.", "error");
    return;
  }

  try {
    await auth.createUserWithEmailAndPassword(
      email,
      password
    );

    showToast("Compte créé avec succès.");

    closeAccountModal();

  } catch (error) {
    console.error(error);

    showToast(
      error.message || "Inscription impossible.",
      "error"
    );
  }
}


/* =====================================================
   LOGOUT
===================================================== */

async function logoutUser() {
  const auth = getFirebaseAuth();

  if (!auth) return;

  try {
    await auth.signOut();
    showToast("Déconnexion réussie.");

  } catch (error) {
    console.error(error);
    showToast("Erreur de déconnexion.", "error");
  }
}


/* =====================================================
   FIREBASE INITIALIZATION
===================================================== */

function initializeFirebase() {
  const auth = getFirebaseAuth();

  if (!auth) {
    console.warn("Firebase non initialisé.");
    return;
  }

  auth.onAuthStateChanged(user => {
    displayUser(user);
  });
}


/* =====================================================
   AUTH FORMS
===================================================== */

function initializeAuthForms() {
  const loginForm = $("#loginForm");
  const registerForm = $("#registerForm");

  if (loginForm) {
    loginForm.addEventListener("submit", event => {
      event.preventDefault();

      const email =
        $("#loginEmail")?.value.trim();

      const password =
        $("#loginPassword")?.value;

      if (!email || !password) {
        showToast("Remplis tous les champs.");
        return;
      }

      loginWithEmail(email, password);
    });
  }

  if (registerForm) {
    registerForm.addEventListener("submit", event => {
      event.preventDefault();

      const email =
        $("#registerEmail")?.value.trim();

      const password =
        $("#registerPassword")?.value;

      if (!email || !password) {
        showToast("Remplis tous les champs.");
        return;
      }

      if (password.length < 6) {
        showToast(
          "Le mot de passe doit contenir au moins 6 caractères."
        );
        return;
      }

      registerWithEmail(email, password);
    });
  }
}


/* =====================================================
   SEARCH INPUT
===================================================== */

function initializeSearch() {
  const input =
    $("#searchInput") ||
    $("#search") ||
    $("#globalSearch");

  if (!input) return;

  input.addEventListener("input", event => {
    const value = event.target.value;

    clearTimeout(state.searchTimer);

    state.searchTimer = setTimeout(() => {
      searchContent(value);
    }, 450);
  });
}


/* =====================================================
   BUTTON EVENTS
===================================================== */

function initializeButtons() {

  // Google
  $("#googleLoginBtn")?.addEventListener(
    "click",
    loginWithGoogle
  );

  $("#googleSignIn")?.addEventListener(
    "click",
    loginWithGoogle
  );

  // Login / register
  $("#loginBtn")?.addEventListener("click", () => {
    const email = $("#loginEmail")?.value.trim();
    const password = $("#loginPassword")?.value;

    if (email && password) {
      loginWithEmail(email, password);
    }
  });

  $("#registerBtn")?.addEventListener("click", () => {
    const email = $("#registerEmail")?.value.trim();
    const password = $("#registerPassword")?.value;

    if (email && password) {
      registerWithEmail(email, password);
    }
  });

  // Account
  $("#profileBtn")?.addEventListener("click", () => {
    const modal = $("#accountModal");

    if (!modal) return;

    modal.hidden = false;
    modal.classList.add("active");
  });

  $("#logoutBtn")?.addEventListener(
    "click",
    logoutUser
  );

  $("#accountClose")?.addEventListener(
    "click",
    closeAccountModal
  );

  // Details
  $("#movieClose")?.addEventListener(
    "click",
    closeMovieModal
  );

  $("#closeMovieModal")?.addEventListener(
    "click",
    closeMovieModal
  );

  // Trailer
  $("#watchBtn")?.addEventListener(
    "click",
    () => playTrailer()
  );

  $("#playBtn")?.addEventListener(
    "click",
    () => playTrailer()
  );

  $("#trailerBtn")?.addEventListener(
    "click",
    () => playTrailer()
  );

  // Player
  $("#playerBack")?.addEventListener(
    "click",
    closePlayer
  );

  // Download
  $("#downloadBtn")?.addEventListener("click", () => {
    showToast(
      "Le téléchargement dépend de la disponibilité et des droits du contenu."
    );
  });

  // Filters
  $$("[data-filter], .filter-btn").forEach(button => {
    button.addEventListener("click", () => {
      const filter =
        button.dataset.filter ||
        button.textContent.trim();

      applyFilter(filter);
    });
  });

  // Navigation
  $$("[data-section]").forEach(button => {
    button.addEventListener("click", () => {
      const section = button.dataset.section;

      if (section === "home") {
        applyFilter("Tous");
      }

      if (section === "movies") {
        applyFilter("Films");
      }

      if (section === "series") {
        applyFilter("Séries");
      }

      if (section === "anime") {
        applyFilter("Animes");
      }
    });
  });

  // Search clear
  $("#clearSearch")?.addEventListener("click", () => {
    const input = $("#searchInput");

    if (input) {
      input.value = "";
      searchContent("");
    }
  });
}


/* =====================================================
   ESCAPE KEY
===================================================== */

function initializeKeyboard() {
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (state.playerOpen) {
        closePlayer();
        return;
      }

      closeMovieModal();
      closeAccountModal();
    }
  });
}


/* =====================================================
   START APPLICATION
===================================================== */

async function initializeApp() {
  console.log("ZANTHOR FLIX ULTRA - INITIALISATION");

  initializeFirebase();
  initializeAuthForms();
  initializeSearch();
  initializeButtons();
  initializeKeyboard();

  await loadCatalogue();

  /*
    Anime est chargé séparément.
  */

  await loadAnime();

  console.log("ZANTHOR FLIX ULTRA - PRÊT");
}


/* =====================================================
   START WHEN HTML IS READY
===================================================== */

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeApp
  );
} else {
  initializeApp();
}
