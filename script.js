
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
  playerOpen: false
};

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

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
    poster: item.poster_path ? IMAGE_BASE + item.poster_path : "",
    backdrop: item.backdrop_path ? BACKDROP_BASE + item.backdrop_path : "",
    date: item.release_date || item.first_air_date || "",
    year: (item.release_date || item.first_air_date || "").slice(0, 4),
    rating: Number(item.vote_average || 0).toFixed(1),
    language: item.original_language || "",
    genres,
    popularity: item.popularity || 0,
    isAnime: genres.includes(16) && item.original_language === "ja"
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
  const poster = item.poster ? escapeHTML(item.poster) : "";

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

  if (filter === "Anime") return item.isAnime;

  const genreMap = {
    Action: 28,
    Aventure: 12,
    Drame: 18,
    "Science-fiction": 878,
    Comédie: 35,
    Horreur: 27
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

/* OUVRIR LES DETAILS */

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

  if (description) description.textContent = item.description;

  if (cover) {
    cover.src = item.backdrop || item.poster || "";
    cover.alt = item.title;
  }

  if (player) {
    player.pause();
    player.removeAttribute("src");
    player.load();
    player.hidden = true;
  }

  if (message) {
    message.textContent =
      "Cliquez sur REGARDER pour rechercher une bande-annonce officielle.";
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
    player.pause();
    player.removeAttribute("src");
    player.load();
  }

  if (modal) {
    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");
  }

  document.body.classList.remove("modal-open");
}

/* LECTEUR VIDEO */

function getPlayerElements() {
  return {
    screen: $("#playerScreen"),
    video: $("#playerVideo"),
    title: $("#playerTitle"),
    status: $("#playerStatus")
  };
}

function openPlayerScreen(item) {
  const elements = getPlayerElements();

  if (!elements.screen || !elements.video) {
    toast("Écran lecteur introuvable. Vérifiez index.html.");
    return false;
  }

  state.playerOpen = true;

  closeModal();

  elements.title.textContent = item.title;
  elements.status.textContent = "Recherche d'une bande-annonce...";

  elements.video.pause();
  elements.video.removeAttribute("src");
  elements.video.poster = item.backdrop || item.poster || "";
  elements.video.load();

  elements.screen.hidden = false;
  elements.screen.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";

  return true;
}

function showYouTubeTrailer(key) {
  const elements = getPlayerElements();

  if (!elements.screen) return;

  const container = $(".player-video-container");
  if (!container) return;

  let iframe = $("#youtubeTrailer");

  if (!iframe) {
    iframe = document.createElement("iframe");
    iframe.id = "youtubeTrailer";
    iframe.title = "Bande-annonce officielle";
    iframe.allow =
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.allowFullscreen = true;

    iframe.style.width = "100%";
    iframe.style.aspectRatio = "16 / 9";
    iframe.style.display = "block";
    iframe.style.border = "0";

    container.appendChild(iframe);
  }

  const video = elements.video;
  video.pause();
  video.hidden = true;

  iframe.hidden = false;

  iframe.src =
    `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1&rel=0`;

  elements.status.textContent =
    "Bande-annonce officielle • YouTube";
}

function showDirectVideo(url) {
  const elements = getPlayerElements();

  if (!elements.video) return;

  const iframe = $("#youtubeTrailer");

  if (iframe) {
    iframe.src = "";
    iframe.hidden = true;
  }

  elements.video.hidden = false;
  elements.video.src = url;
  elements.video.load();

  elements.video.play().catch(() => {
    elements.status.textContent =
      "Appuyez sur Play pour démarrer la vidéo.";
  });

  elements.status.textContent = "Lecture vidéo";
}


async function playTrailer(item) {
  if (!openPlayerScreen(item)) return;

  const elements = getPlayerElements();

  try {
    elements.status.textContent =
      "Recherche de vidéos sur Internet Archive...";

    const data = await apiRequest(
      `/api/archive/search?q=${encodeURIComponent(item.title)}`
    );

    if (!state.playerOpen || state.selected?.id !== item.id) return;

    const results = data.results || [];

    if (!results.length) {
      elements.status.textContent =
        "Aucune vidéo avec une licence compatible trouvée pour ce titre.";

      toast("Aucune vidéo disponible.");
      return;
    }

    const video = results.find(item =>
      item.videoUrl &&
      item.videoUrl.startsWith("https://archive.org/download/")
    );

    if (!video) {
      elements.status.textContent =
        "Aucun fichier vidéo compatible trouvé.";
      return;
    }

    showDirectVideo(video.videoUrl);

    elements.status.textContent =
      `Source : Internet Archive • ${video.title} • Licence : ${video.license || "À vérifier"}`;

    console.log("Vidéo trouvée :", video);

  } catch (error) {
    console.error("Erreur Internet Archive :", error);

    elements.status.textContent =
      "Impossible de récupérer les vidéos. Réessayez.";

    toast("Erreur de connexion Internet Archive.");
  }
}

function closePlayerScreen() {
  const elements = getPlayerElements();

  if (!elements.screen) return;

  if (elements.video) {
    elements.video.pause();
    elements.video.removeAttribute("src");
    elements.video.load();
  }

  const iframe = $("#youtubeTrailer");

  if (iframe) {
    iframe.src = "";
    iframe.hidden = true;
  }

  elements.screen.hidden = true;
  elements.screen.setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";
  document.body.classList.remove("modal-open");

  state.playerOpen = false;
}

function setupPlayer() {
  $("#playerBack")?.addEventListener("click", closePlayerScreen);

  $("#watchBtn")?.addEventListener("click", () => {
    if (!state.selected) {
      toast("Aucun contenu sélectionné.");
      return;
    }

    playTrailer(state.selected);
  });
}

/* CARTES */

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

/* NAVIGATION */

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

/* RECHERCHE */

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
      const requestNumber = ++state.searchRequest;

      if (!query) {
        applyFilter(state.currentFilter);
        return;
      }

      try {
        const data = await apiRequest(
          `/api/search?q=${encodeURIComponent(query)}`
        );

        if (requestNumber !== state.searchRequest) return;

        const results = (data.results || [])
          .filter(item =>
            item.media_type === "movie" ||
            item.media_type === "tv"
          )
          .map(item => formatContent(item));

        state.filtered = results;
        renderCatalog(results);

        if (!results.length) toast("Aucun résultat trouvé.");
      } catch (error) {
        console.error(error);
        toast("La recherche est momentanément indisponible.");
      }
    }, 450);
  });
}

/* FILTRES */

function setupFilters() {
  $$(".filter").forEach(button => {
    button.addEventListener("click", () => {
      applyFilter(button.dataset.filter || "Tous");
    });
  });
}

/* CAROUSELS */

function setupCarousels() {
  $$(".arrow-btn").forEach(button => {
    button.addEventListener("click", () => {
      const target = $("#" + button.dataset.scroll);
      if (!target) return;

      const direction = button.dataset.direction === "left" ? -1 : 1;

      target.scrollBy({
        left: direction * 280,
        behavior: "smooth"
      });
    });
  });
}

/* MODAL */

function setupModal() {
  $("#modalClose")?.addEventListener("click", closeModal);

  $("#movieModal")?.addEventListener("click", event => {
    if (event.target.id === "movieModal") closeModal();
  });

  $("#downloadBtn")?.addEventListener("click", () => {
    toast("Aucun fichier téléchargeable autorisé n'est configuré.");
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (state.playerOpen) {
        closePlayerScreen();
      } else {
        closeModal();
      }
    }
  });
}

/* HERO */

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

/* PROFIL */

function setupProfile() {
  $("#profileBtn")?.addEventListener("click", () => {
    toast("Espace profil : bientôt disponible.");
  });
}

/* CHARGEMENT CATALOGUE */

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

    const anime = state.contents.filter(item => item.isAnime);

    renderRow("#trendingRow", trendingItems);
    renderRow("#moviesRow", allMovies);
    renderRow("#seriesRow", allSeries);
    renderRow("#animeRow", anime);

    applyFilter("Tous");

    toast("Catalogue chargé avec succès.");
  } catch (error) {
    console.error("Erreur catalogue :", error);

    toast("Impossible de charger le catalogue. Réessayez.");

    const empty = $("#emptyState");

    if (empty) {
      empty.style.display = "block";
      empty.textContent =
        "Le catalogue est temporairement indisponible.";
    }
  }
}

/* ==========================================
   ZANTHOR FLIX ULTRA - FIREBASE AUTH
========================================== */

let authIsRegister = false;

function openAccountModal() {
  const modal = document.querySelector("#accountModal");
  if (!modal) return;

  modal.hidden = false;
  modal.setAttribute("aria-hidden", "false");
}

function closeAccountModal() {
  const modal = document.querySelector("#accountModal");
  if (!modal) return;

  modal.hidden = true;
  modal.setAttribute("aria-hidden", "true");
}

function showAuthError(message) {
  const error = document.querySelector("#authError");
  if (error) error.textContent = message;
}

function updateAuthForm() {
  const heading = document.querySelector("#accountHeading");
  const message = document.querySelector("#accountMessage");
  const name = document.querySelector("#authName");
  const button = document.querySelector("#emailAuthBtn");
  const switchButton = document.querySelector("#authSwitchBtn");

  if (heading) heading.textContent =
    authIsRegister ? "Créer un compte" : "Bienvenue";

  if (message) message.textContent =
    authIsRegister
      ? "Créez votre compte ZANTHOR FLIX."
      : "Connectez-vous à votre compte.";

  if (name) name.hidden = !authIsRegister;

  if (button) button.textContent =
    authIsRegister ? "CRÉER MON COMPTE" : "SE CONNECTER";

  if (switchButton) switchButton.textContent =
    authIsRegister
      ? "Déjà un compte ? Se connecter"
      : "Créer un compte";
}

function setupAuth() {
  const modal = document.querySelector("#accountModal");
  if (!modal) {
    console.error("accountModal introuvable dans index.html");
    return;
  }

  const emailInput = document.querySelector("#authEmail");
  const passwordInput = document.querySelector("#authPassword");
  const nameInput = document.querySelector("#authName");

  const emailButton = document.querySelector("#emailAuthBtn");
  const googleButton = document.querySelector("#googleAuthBtn");
  const switchButton = document.querySelector("#authSwitchBtn");
  const logoutButton = document.querySelector("#logoutBtn");

  const forms = document.querySelector("#authForms");
  const profile = document.querySelector("#accountProfile");

  const googleProvider = new firebase.auth.GoogleAuthProvider();

  firebase.auth().setPersistence(
    firebase.auth.Auth.Persistence.LOCAL
  ).catch(error => console.error(error));

  switchButton?.addEventListener("click", () => {
    authIsRegister = !authIsRegister;
    showAuthError("");
    updateAuthForm();
  });

  emailButton?.addEventListener("click", async () => {
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const name = nameInput.value.trim();

    showAuthError("");

    if (!email || !password) {
      showAuthError("Remplissez votre email et votre mot de passe.");
      return;
    }

    if (password.length < 6) {
      showAuthError("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }

    if (authIsRegister && !name) {
      showAuthError("Entrez votre nom.");
      return;
    }

    emailButton.disabled = true;

    try {
      if (authIsRegister) {
        const result = await firebase.auth()
          .createUserWithEmailAndPassword(email, password);

        await result.user.updateProfile({
          displayName: name
        });

        toast("Compte créé avec succès !");
      } else {
        await firebase.auth()
          .signInWithEmailAndPassword(email, password);

        toast("Connexion réussie !");
      }

      closeAccountModal();

    } catch (error) {
      const messages = {
        "auth/email-already-in-use": "Cette adresse email est déjà utilisée.",
        "auth/invalid-email": "Adresse email invalide.",
        "auth/weak-password": "Mot de passe trop faible.",
        "auth/user-not-found": "Aucun compte trouvé avec cet email.",
        "auth/wrong-password": "Mot de passe incorrect.",
        "auth/invalid-credential": "Email ou mot de passe incorrect.",
        "auth/too-many-requests": "Trop de tentatives. Réessayez plus tard."
      };

      showAuthError(
        messages[error.code] || "Une erreur est survenue. Réessayez."
      );

      console.error("Firebase Auth:", error);

    } finally {
      emailButton.disabled = false;
    }
  });

  googleButton?.addEventListener("click", async () => {
    showAuthError("");
    googleButton.disabled = true;

    try {
      await firebase.auth().signInWithPopup(googleProvider);
      closeAccountModal();
      toast("Connexion Google réussie !");

    } catch (error) {
      if (
        error.code === "auth/popup-blocked" ||
        error.code === "auth/popup-closed-by-user" ||
        error.code === "auth/cancelled-popup-request"
      ) {
        try {
          await firebase.auth().signInWithRedirect(googleProvider);
          return;
        } catch (redirectError) {
          showAuthError("Connexion Google impossible. Réessayez.");
          console.error(redirectError);
        }
      } else {
        showAuthError("Connexion Google impossible. Vérifiez votre configuration.");
        console.error(error);
      }
    } finally {
      googleButton.disabled = false;
    }
  });

  logoutButton?.addEventListener("click", async () => {
    try {
      await firebase.auth().signOut();
      toast("Déconnexion réussie.");
      closeAccountModal();
    } catch (error) {
      showAuthError("Impossible de vous déconnecter.");
      console.error(error);
    }
  });

  document.querySelector("#accountClose")
    ?.addEventListener("click", closeAccountModal);

  modal.addEventListener("click", event => {
    if (event.target === modal) closeAccountModal();
  });

  firebase.auth().getRedirectResult().catch(error => {
    console.error("Google redirect:", error);
    showAuthError("La connexion Google n'a pas abouti.");
  });

  firebase.auth().onAuthStateChanged(user => {
    if (user) {
      if (forms) forms.hidden = true;
      if (profile) profile.hidden = false;

      const userName = document.querySelector("#accountUserName");
      const userEmail = document.querySelector("#accountUserEmail");

      if (userName) {
        userName.textContent = user.displayName || "Utilisateur ZANTHOR";
      }

      if (userEmail) {
        userEmail.textContent = user.email || "";
      }

      const profileButton = document.querySelector("#profileBtn");
      if (profileButton) {
        profileButton.textContent = user.displayName || "Mon compte";
      }

    } else {
      if (forms) forms.hidden = false;
      if (profile) profile.hidden = true;

      const profileButton = document.querySelector("#profileBtn");
      if (profileButton) profileButton.textContent = "Mon compte";
    }
  });

  updateAuthForm();
}

/* OUVERTURE DU COMPTE */

function setupProfile() {
  document.querySelector("#profileBtn")
    ?.addEventListener("click", openAccountModal);
}

/* INITIALISATION */

function initialize() {
  bindCardEvents();
  setupNavigation();
  setupSearch();
  setupFilters();
  setupCarousels();
  setupModal();
  setupPlayer();
  setupAuth();
  setupHero();
  setupProfile();

  loadCatalogue();
}

document.addEventListener("DOMContentLoaded", initialize);
