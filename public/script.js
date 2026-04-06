// ─── STATE ───────────────────────────────────────────────────────────────────
let movies         = {};    // full cache { title: movieObject with reviews }
let currentMovie   = null;
let selectedRating = 0;
let userVault      = [];    // cached vault list

const SIDEBAR_MOVIES = ["Dhurandhar: The Revenge", "Ustaad Bhagat Singh", "Dacoit"];

const token        = () => localStorage.getItem("cinecritique_token");
const loggedInUser = () => localStorage.getItem("cinecritique_user");

// ─── INIT ─────────────────────────────────────────────────────────────────────
window.onload = async function () {
  document.getElementById("welcomeUser").innerText = "Welcome, " + loggedInUser();
  document.getElementById("reviewUsername").value  = loggedInUser();

  if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark");
    document.querySelector(".theme-toggle").innerText = "☀️";
  }

  document.querySelectorAll("#starInput span").forEach(star => {
    star.addEventListener("click", function () {
      selectedRating = parseInt(this.dataset.value);
      document.querySelectorAll("#starInput span").forEach(s => {
        s.classList.toggle("active", parseInt(s.dataset.value) <= selectedRating);
      });
    });
  });

  // ONE fetch for everything — no repeat API calls
  await fetchAllMovies();
  await loadVaultCache();
};

// ─── API HELPER ───────────────────────────────────────────────────────────────
async function apiFetch(path, options = {}) {
  options.headers = {
    "Content-Type": "application/json",
    ...(token() ? { Authorization: "Bearer " + token() } : {}),
    ...(options.headers || {})
  };
  const res  = await fetch(path, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

// ─── FETCH ALL MOVIES ONCE (includes reviews) ─────────────────────────────────
async function fetchAllMovies() {
  const list = await apiFetch("/api/movies");
  list.forEach(m => { movies[m.title] = m; });
  renderSidebar();
  showHome();
}

// ─── CACHE VAULT ──────────────────────────────────────────────────────────────
async function loadVaultCache() {
  try { userVault = await apiFetch("/api/vault"); }
  catch { userVault = []; }
}

// ─── SIDEBAR — only 3 fixed movies ───────────────────────────────────────────
function renderSidebar() {
  const container = document.getElementById("movieList");
  container.innerHTML = "";

  SIDEBAR_MOVIES.forEach((title, index) => {
    const movie = movies[title];
    if (!movie) return;

    const div = document.createElement("div");
    div.classList.add("movie-item");
    if (index === 0) div.classList.add("active");

    div.innerHTML = `
      <img src="${movie.poster}?v=arya" alt="${title}"
           onerror="this.src='https://placehold.co/60x85/1a1a1a/ff9900?text=🎬'">
      <div>
        <h4>${title}</h4>
        <span>${movie.year}</span>
      </div>
    `;

    div.addEventListener("click", () => {
      document.querySelectorAll(".movie-item").forEach(m => m.classList.remove("active"));
      div.classList.add("active");
      openMovie(title);
    });

    container.appendChild(div);
  });
}

// ─── SHOW HOME GRID ───────────────────────────────────────────────────────────
function showHome() {
  const home    = document.getElementById("homeSection");
  const details = document.getElementById("movieDetails");

  home.innerHTML        = "";
  home.style.display    = "grid";
  details.style.display = "none";

  Object.keys(movies).forEach(title => {
    const movie = movies[title];
    const div   = document.createElement("div");
    div.classList.add("movie-card-small");

    div.innerHTML = `
      <img src="${movie.poster}?v=arya" alt="${title}"
           onerror="this.src='https://placehold.co/180x260/1a1a1a/ff9900?text=🎬'">
      <div class="info">
        <h4>${title}</h4>
        <span>${movie.year}</span>
      </div>
    `;

    div.onclick = () => openMovie(title);
    home.appendChild(div);
  });
}

// ─── OPEN MOVIE — instant from cache, scroll to top ──────────────────────────
async function openMovie(title) {
  document.getElementById("homeSection").style.display  = "none";
  document.getElementById("movieDetails").style.display = "block";

  // Scroll to top so poster + name is visible immediately
  window.scrollTo({ top: 0, behavior: "smooth" });

  // Render from cache immediately (no wait)
  if (movies[title]) renderMovieDetails(title, movies[title]);

  // Only hit server if we somehow don't have reviews
  if (!movies[title]?.reviews) {
    const movie = await apiFetch(`/api/movies/${encodeURIComponent(title)}`);
    movies[title] = movie;
    renderMovieDetails(title, movie);
  }
}

// ─── RENDER MOVIE DETAILS ─────────────────────────────────────────────────────
function renderMovieDetails(title, movie) {
  currentMovie = title;

  const posterEl = document.querySelector(".poster");
  posterEl.src   = movie.poster + "?v=arya";
  posterEl.onerror = () => {
    posterEl.src = "https://placehold.co/260x390/1a1a1a/ff9900?text=🎬";
  };

  document.getElementById("movieTitle").innerText       = title;
  document.getElementById("movieDirector").innerText    = "Dir. " + movie.director;
  document.getElementById("movieDescription").innerText = movie.description;

  const tagContainer = document.querySelector(".tags");
  tagContainer.innerHTML = "";
  movie.tags.forEach(tag => {
    const span = document.createElement("span");
    span.innerText = tag;
    tagContainer.appendChild(span);
  });

  displayReviews(movie.reviews || []);
  updateOverallRating(movie.reviews || []);
  updateVaultButtonFromList(userVault);
}

// ─── TRENDING — from cache, no fetch ─────────────────────────────────────────
function showTrending() {
  const home    = document.getElementById("homeSection");
  document.getElementById("movieDetails").style.display = "none";
  home.style.display = "block";
  home.innerHTML = "<h2 style='margin-bottom:20px;grid-column:1/-1'>🔥 Trending Movies</h2>";

  Object.values(movies)
    .sort((a, b) => (b.reviews?.length || 0) - (a.reviews?.length || 0))
    .forEach((movie, i) => home.appendChild(createRankedCard(movie.title, i + 1)));
}

// ─── TOP RATED — from cache, no fetch ────────────────────────────────────────
function showTopRated() {
  const home = document.getElementById("homeSection");
  document.getElementById("movieDetails").style.display = "none";
  home.style.display = "block";
  home.innerHTML = "<h2 style='margin-bottom:20px;grid-column:1/-1'>⭐ Top Rated Movies</h2>";

  Object.values(movies)
    .sort((a, b) => getAvg(b.reviews) - getAvg(a.reviews))
    .forEach((movie, i) => home.appendChild(createRankedCard(movie.title, i + 1)));
}

function getAvg(reviews = []) {
  if (!reviews?.length) return 0;
  return reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
}

// ─── MY REVIEWS ───────────────────────────────────────────────────────────────
function showMyReviews() {
  const home = document.getElementById("homeSection");
  document.getElementById("movieDetails").style.display = "none";
  home.style.display = "block";
  home.innerHTML = `
    <div class="my-review-tabs" style="grid-column:1/-1">
      <button onclick="showVault()">My Vault</button>
      <button onclick="showMyRatings()">My Ratings</button>
    </div>
    <div id="myReviewContent" style="grid-column:1/-1"></div>
  `;
}

// ─── VAULT — from cache ───────────────────────────────────────────────────────
function showVault() {
  const container = document.getElementById("myReviewContent");
  container.innerHTML = "";

  if (!userVault.length) {
    container.innerHTML = "<p style='color:#999'>No movies in your vault yet.</p>";
    return;
  }
  userVault.forEach(title => {
    if (movies[title]) container.appendChild(createHorizontalCard(title));
  });
}

// ─── MY RATINGS — from cache, FIXED ──────────────────────────────────────────
function showMyRatings() {
  const container = document.getElementById("myReviewContent");
  container.innerHTML = "";

  const user  = loggedInUser().toLowerCase();
  const rated = Object.values(movies).filter(m =>
    m.reviews?.some(r => r.user.toLowerCase() === user)
  );

  if (!rated.length) {
    container.innerHTML = "<p style='color:#999'>You haven't rated any movies yet.</p>";
    return;
  }
  rated.forEach(m => container.appendChild(createHorizontalCard(m.title)));
}

// ─── PUBLISH REVIEW ───────────────────────────────────────────────────────────
async function publishReview() {
  const reviewText = document.getElementById("reviewText").value.trim();

  if (!reviewText || selectedRating === 0) {
    alert("Please write a review and select a star rating.");
    return;
  }

  try {
    const reviews = await apiFetch(`/api/movies/${encodeURIComponent(currentMovie)}/reviews`, {
      method: "POST",
      body: JSON.stringify({ rating: selectedRating, text: reviewText })
    });

    movies[currentMovie].reviews = reviews; // update cache

    document.getElementById("reviewText").value = "";
    selectedRating = 0;
    document.querySelectorAll("#starInput span").forEach(s => s.classList.remove("active"));

    displayReviews(reviews);
    updateOverallRating(reviews);
  } catch (e) {
    alert(e.message);
  }
}

// ─── DISPLAY REVIEWS ─────────────────────────────────────────────────────────
function displayReviews(reviews = []) {
  const list = document.getElementById("commentList");
  list.innerHTML = "";

  if (!reviews.length) {
    list.innerHTML = "<p style='color:#999;font-size:13px'>No reviews yet. Be the first!</p>";
    return;
  }

  reviews.forEach(review => {
    const div = document.createElement("div");
    div.classList.add("comment");
    div.innerHTML = `
      <strong>${review.user}</strong>
      <div class="stars">${"★".repeat(Math.round(review.rating))}${"☆".repeat(5 - Math.round(review.rating))}</div>
      <p>${review.text}</p>
    `;
    list.appendChild(div);
  });
}

// ─── OVERALL RATING ───────────────────────────────────────────────────────────
function updateOverallRating(reviews = []) {
  const overallStars  = document.getElementById("overallStars");
  const overallNumber = document.getElementById("overallNumber");

  if (!reviews.length) {
    overallStars.innerText  = "☆☆☆☆☆";
    overallNumber.innerText = "0.0";
    return;
  }

  const avg     = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  const rounded = Math.round(avg);
  overallStars.innerText  = "★".repeat(rounded) + "☆".repeat(5 - rounded);
  overallNumber.innerText = avg.toFixed(1);
}

// ─── VAULT TOGGLE ─────────────────────────────────────────────────────────────
async function toggleVault() {
  try {
    userVault = await apiFetch("/api/vault/toggle", {
      method: "POST",
      body: JSON.stringify({ title: currentMovie })
    });
    updateVaultButtonFromList(userVault);
  } catch (e) {
    alert(e.message);
  }
}

function updateVaultButtonFromList(vault) {
  const btn = document.getElementById("vaultBtn");
  if (!btn) return;
  btn.innerText = vault.includes(currentMovie)
    ? "💔 Remove from Vault"
    : "♡ Save to Vault";
}

// ─── TRAILER ──────────────────────────────────────────────────────────────────
function openTrailer() {
  const frame = document.getElementById("trailerFrame");
  frame.src   = movies[currentMovie]?.trailer || "";
  document.getElementById("trailerModal").style.display = "flex";
}

function closeTrailer() {
  document.getElementById("trailerModal").style.display = "none";
  document.getElementById("trailerFrame").src = "";
}

// ─── CARD HELPERS ─────────────────────────────────────────────────────────────
function createRankedCard(title, rank) {
  const movie = movies[title];
  const div   = document.createElement("div");
  div.classList.add("horizontal-card");
  div.innerHTML = `
    <div class="rank">${rank}</div>
    <img src="${movie.poster}?v=arya" alt="${title}"
         onerror="this.src='https://placehold.co/70x100/1a1a1a/ff9900?text=🎬'">
    <div class="info">
      <h4>${title}</h4>
      <span>${movie.year}</span>
    </div>
  `;
  div.onclick = () => openMovie(title);
  return div;
}

function createHorizontalCard(title) {
  const movie = movies[title];
  const div   = document.createElement("div");
  div.classList.add("horizontal-card");
  div.innerHTML = `
    <img src="${movie.poster}?v=arya" alt="${title}"
         onerror="this.src='https://placehold.co/70x100/1a1a1a/ff9900?text=🎬'">
    <div class="info">
      <h4>${title}</h4>
      <span>${movie.year}</span>
    </div>
  `;
  div.onclick = () => openMovie(title);
  return div;
}

// ─── THEME ────────────────────────────────────────────────────────────────────
function toggleTheme() {
  const btn    = document.querySelector(".theme-toggle");
  const isDark = document.body.classList.toggle("dark");
  localStorage.setItem("theme", isDark ? "dark" : "light");
  btn.innerText = isDark ? "☀️" : "🌙";
}

// ─── LOGOUT ───────────────────────────────────────────────────────────────────
function logout() {
  localStorage.removeItem("cinecritique_token");
  localStorage.removeItem("cinecritique_user");
  window.location.href = "login.html";
}