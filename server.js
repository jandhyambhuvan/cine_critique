const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const path = require("path");

const app = express();
const PORT = 3000;
const JWT_SECRET = "cinecritique_secret_key_change_in_production";

// ── MIDDLEWARE ─────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ── MONGODB ────────────────────────────────────────────────────────────────────
mongoose.connect("mongodb://127.0.0.1:27017/cinecritique")
  .then(() => { console.log("✅ Connected to MongoDB"); seedMovies(); })
  .catch(err => console.error("❌ MongoDB error:", err));

// ── SCHEMAS ───────────────────────────────────────────────────────────────────
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  vault: { type: [String], default: [] }
});

const reviewSchema = new mongoose.Schema({
  user: String,
  rating: Number,
  text: String,
  date: { type: Date, default: Date.now }
});

const movieSchema = new mongoose.Schema({
  title: { type: String, required: true, unique: true },
  year: Number,
  poster: String,
  tags: [String],
  director: String,
  description: String,
  trailer: String,
  reviews: [reviewSchema]
});

const User = mongoose.model("User", userSchema);
const Movie = mongoose.model("Movie", movieSchema);

// ── AUTH MIDDLEWARE ────────────────────────────────────────────────────────────
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "No token provided" });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

// ── AUTH ROUTES ───────────────────────────────────────────────────────────────
app.post("/api/register", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "All fields required" });
  try {
    const hashed = await bcrypt.hash(password, 10);
    await new User({ username, password: hashed }).save();
    res.json({ message: "Account created successfully! You can now login." });
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ error: "Username already exists!" });
    res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "All fields required" });
  const user = await User.findOne({ username });
  if (!user) return res.status(400).json({ error: "Invalid username or password!" });
  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(400).json({ error: "Invalid username or password!" });
  const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, username });
});

// ── MOVIE ROUTES ──────────────────────────────────────────────────────────────
app.get("/api/movies", async (req, res) => {
  const movies = await Movie.find({});
  res.json(movies);
});

app.get("/api/movies/:title", async (req, res) => {
  const movie = await Movie.findOne({ title: req.params.title });
  if (!movie) return res.status(404).json({ error: "Movie not found" });
  res.json(movie);
});

// ── REVIEW ROUTES ─────────────────────────────────────────────────────────────
app.post("/api/movies/:title/reviews", authMiddleware, async (req, res) => {
  const { rating, text } = req.body;
  const username = req.user.username;
  if (!rating || !text)
    return res.status(400).json({ error: "Rating and review text required" });
  const movie = await Movie.findOne({ title: req.params.title });
  if (!movie) return res.status(404).json({ error: "Movie not found" });
  const already = movie.reviews.find(r => r.user.toLowerCase() === username.toLowerCase());
  if (already) return res.status(400).json({ error: "You have already rated this movie!" });
  movie.reviews.push({ user: username, rating: Number(rating), text });
  await movie.save();
  res.json(movie.reviews);
});

// ── VAULT ROUTES ──────────────────────────────────────────────────────────────
app.get("/api/vault", authMiddleware, async (req, res) => {
  const user = await User.findOne({ username: req.user.username });
  res.json(user.vault || []);
});

app.post("/api/vault/toggle", authMiddleware, async (req, res) => {
  const { title } = req.body;
  const user = await User.findOne({ username: req.user.username });
  user.vault = user.vault.includes(title)
    ? user.vault.filter(m => m !== title)
    : [...user.vault, title];
  await user.save();
  res.json(user.vault);
});

// ── HELPERS ───────────────────────────────────────────────────────────────────
// Converts "Movie Title: Part 1" -> "/posters/movie_title__part_1.jpg"
function localPoster(title) {
  return "/posters/" + title.replace(/[^a-z0-9]/gi, "_").toLowerCase() + ".jpg";
}

// ── SEED ──────────────────────────────────────────────────────────────────────
async function seedMovies() {
  const count = await Movie.countDocuments();
  if (count > 0) { await addNewMovies(); return; }
  await Movie.insertMany(allMovies());
  console.log("🎬 Movies seeded to MongoDB");
}

async function addNewMovies() {
  let added = 0;
  for (const movie of allMovies()) {
    const exists = await Movie.findOne({ title: movie.title });
    if (!exists) { await Movie.create(movie); added++; }
  }
  if (added > 0) console.log(`🎬 Added ${added} new movies`);
}

// ── ALL MOVIES ────────────────────────────────────────────────────────────────
// poster = local path served from public/posters/ (run download-posters.js first)
function allMovies() {
  return [
    // ═══ SIDEBAR FEATURED 3 ════════════════════════════════════════════════════
    {
      title: "Dhurandhar: The Revenge", year: 2026,
      poster: localPoster("Dhurandhar: The Revenge"),
      tags: ["Hindi", "Action", "Thriller"], director: "Aditya Dhar",
      description: "A fearless and strategic man takes on powerful enemies to bring justice using intelligence, strength and unmatched courage.",
      trailer: "https://www.youtube.com/embed/BKOVzHcjEIo",
      reviews: [{ user: "Admin", rating: 4, text: "Strong action and gripping story." }, { user: "User1", rating: 4, text: "Interesting and engaging." }]
    },
    {
      title: "Ustaad Bhagat Singh", year: 2026,
      poster: localPoster("Ustaad Bhagat Singh"),
      tags: ["Telugu", "Action", "Drama", "History"], director: "Harish Shankar",
      description: "A fearless young man fights corrupt authority with the spirit and ideology of the legendary revolutionary Bhagat Singh.",
      trailer: "https://www.youtube.com/embed/sHmFBsVxbPY",
      reviews: [{ user: "Admin", rating: 5, text: "Pawan Kalyan is electrifying." }, { user: "User1", rating: 5, text: "Mass and meaning combined perfectly." }]
    },
    {
      title: "Dacoit", year: 2026,
      poster: localPoster("Dacoit"),
      tags: ["Telugu", "Action", "Crime", "Romance"], director: "Shaneil Deo",
      description: "A dacoit falls in love with a girl, but their worlds collide as violence and loyalty are put to the ultimate test.",
      trailer: "https://www.youtube.com/embed/5fjnOiHoRkY",
      reviews: [{ user: "Admin", rating: 4, text: "Raw and intense action drama." }, { user: "User1", rating: 4, text: "Adivi Sesh delivers big." }]
    },
    // ═══ TELUGU ════════════════════════════════════════════════════════════════
    {
      title: "RRR", year: 2022,
      poster: localPoster("RRR"),
      tags: ["Telugu", "Action", "Drama", "Epic"], director: "S. S. Rajamouli",
      description: "Two revolutionaries fight side by side against British colonial rule in a saga of friendship, sacrifice and fire.",
      trailer: "https://www.youtube.com/embed/NgBoMJy386M",
      reviews: [{ user: "Admin", rating: 5, text: "All-time favorite!" }, { user: "User1", rating: 5, text: "Naatu Naatu forever!" }]
    },
    {
      title: "Baahubali: The Beginning", year: 2015,
      poster: localPoster("Baahubali: The Beginning"),
      tags: ["Telugu", "Action", "Epic", "Fantasy"], director: "S. S. Rajamouli",
      description: "A young man raised in a remote tribe discovers his royal heritage and sets out to free the kingdom of Mahishmati.",
      trailer: "https://www.youtube.com/embed/f_vbAtFSEc0",
      reviews: [{ user: "Admin", rating: 5, text: "Grand visuals and storytelling!" }, { user: "User1", rating: 4, text: "Epic and engaging." }]
    },
    {
      title: "Baahubali: The Conclusion", year: 2017,
      poster: localPoster("Baahubali: The Conclusion"),
      tags: ["Telugu", "Action", "Drama", "Epic"], director: "S. S. Rajamouli",
      description: "Baahubali must reclaim his throne and avenge his father's betrayal in the epic conclusion of Mahishmati's saga.",
      trailer: "https://www.youtube.com/embed/G62HrubdD6o",
      reviews: [{ user: "Admin", rating: 5, text: "Perfect epic conclusion!" }, { user: "User1", rating: 5, text: "Goosebumps throughout." }]
    },
    {
      title: "Pushpa: The Rise", year: 2021,
      poster: localPoster("Pushpa: The Rise"),
      tags: ["Telugu", "Action", "Crime", "Drama"], director: "Sukumar",
      description: "A laborer with burning ambition rises through the dangerous world of red sandalwood smuggling.",
      trailer: "https://www.youtube.com/embed/Q1NKMPhP8PY",
      reviews: [{ user: "Admin", rating: 4, text: "Mass entertainer!" }, { user: "User1", rating: 4, text: "Stylish performance." }]
    },
    {
      title: "Pushpa: The Rule", year: 2024,
      poster: localPoster("Pushpa: The Rule"),
      tags: ["Telugu", "Action", "Crime", "Drama"], director: "Sukumar",
      description: "Pushpa Raj faces his most dangerous adversary yet as his empire grows and enemies close in from all sides.",
      trailer: "https://www.youtube.com/embed/f0RP76kFNO4",
      reviews: [{ user: "Admin", rating: 5, text: "Allu Arjun delivers an unforgettable performance." }, { user: "User1", rating: 5, text: "The rule has begun!" }]
    },
    {
      title: "Magadheera", year: 2009,
      poster: localPoster("Magadheera"),
      tags: ["Telugu", "Action", "Fantasy", "Romance"], director: "S. S. Rajamouli",
      description: "A warrior reincarnates in the present day and relives an epic love story tied to his past life on a medieval battlefield.",
      trailer: "https://www.youtube.com/embed/l0PkRFGtzuA",
      reviews: [{ user: "Admin", rating: 5, text: "Rajamouli's visual fantasy at its peak!" }, { user: "User1", rating: 5, text: "Ram Charan is breathtaking." }]
    },
    {
      title: "Pokiri", year: 2006,
      poster: localPoster("Pokiri"),
      tags: ["Telugu", "Action", "Crime", "Thriller"], director: "Puri Jagannadh",
      description: "An undercover cop infiltrates a gangster's network to bring down a deadly crime lord from within.",
      trailer: "https://www.youtube.com/embed/kGNLmSHi35w",
      reviews: [{ user: "Admin", rating: 5, text: "Mahesh Babu's best action film." }, { user: "User1", rating: 5, text: "Puri's direction is fire." }]
    },
    {
      title: "Geetha Govindam", year: 2018,
      poster: localPoster("Geetha Govindam"),
      tags: ["Telugu", "Romance", "Comedy", "Drama"], director: "Parasuram",
      description: "A traditional young man must win a girl's trust after a misunderstanding puts their relationship in jeopardy.",
      trailer: "https://www.youtube.com/embed/lz1r8GFPYR8",
      reviews: [{ user: "Admin", rating: 4, text: "Allu Arjun and Rashmika's best chemistry." }, { user: "User1", rating: 5, text: "Super entertaining!" }]
    },
    {
      title: "Ala Vaikunthapurramuloo", year: 2020,
      poster: localPoster("Ala Vaikunthapurramuloo"),
      tags: ["Telugu", "Drama", "Family", "Comedy"], director: "Trivikram Srinivas",
      description: "A middle-class man discovers he was switched at birth with a rich family's son, turning his world upside down.",
      trailer: "https://www.youtube.com/embed/Q1NKMPhP8PY",
      reviews: [{ user: "Admin", rating: 5, text: "Trivikram's dialogues are gold." }, { user: "User1", rating: 5, text: "Allu Arjun mass!" }]
    },
    {
      title: "Kalki 2898 AD", year: 2024,
      poster: localPoster("Kalki 2898 AD"),
      tags: ["Telugu", "Action", "Sci-Fi", "Mythology"], director: "Nag Ashwin",
      description: "In a dystopian future, a bounty hunter and a divine figure clash in a world blending mythology with technology.",
      trailer: "https://www.youtube.com/embed/Ggh0IFN3kpI",
      reviews: [{ user: "Admin", rating: 4, text: "A visual spectacle for Indian cinema." }, { user: "User1", rating: 5, text: "Prabhas was made for this role." }]
    },
    {
      title: "Salaar: Part 1", year: 2023,
      poster: localPoster("Salaar: Part 1"),
      tags: ["Telugu", "Action", "Thriller", "Crime"], director: "Prashanth Neel",
      description: "A violent man is torn between keeping a dying promise to his closest friend and protecting him from powerful enemies.",
      trailer: "https://www.youtube.com/embed/Rr9-hFoC2gI",
      reviews: [{ user: "Admin", rating: 4, text: "Intense and brutal action." }, { user: "User1", rating: 4, text: "Raw power on screen." }]
    },
    {
      title: "Devara: Part 1", year: 2024,
      poster: localPoster("Devara: Part 1"),
      tags: ["Telugu", "Action", "Thriller", "Drama"], director: "Koratala Siva",
      description: "A feared coastal warlord and his cowardly son face a shared enemy in a battle that tests courage and legacy.",
      trailer: "https://www.youtube.com/embed/j9GnS1F_3KY",
      reviews: [{ user: "Admin", rating: 4, text: "Jr NTR is a powerhouse." }, { user: "User1", rating: 4, text: "The sea sequences are stunning." }]
    },
    {
      title: "Bommarillu", year: 2006,
      poster: localPoster("Bommarillu"),
      tags: ["Telugu", "Drama", "Romance", "Family"], director: "Bhaskar",
      description: "A son raised under a controlling father falls in love, forcing him to find his own identity and stand up for himself.",
      trailer: "https://www.youtube.com/embed/4sj9sAMn4yU",
      reviews: [{ user: "Admin", rating: 5, text: "Siddharth and Genelia's best film." }, { user: "User1", rating: 5, text: "Every family must watch this." }]
    },
    // ═══ HINDI ═════════════════════════════════════════════════════════════════
    {
      title: "3 Idiots", year: 2009,
      poster: localPoster("3 Idiots"),
      tags: ["Hindi", "Comedy", "Drama"], director: "Rajkumar Hirani",
      description: "Three friends navigate the crushing pressure of India's top engineering college, questioning what success truly means.",
      trailer: "https://www.youtube.com/embed/xvszmNXdM4w",
      reviews: [{ user: "Admin", rating: 5, text: "Very inspiring story!" }, { user: "User1", rating: 5, text: "Emotional and powerful." }]
    },
    {
      title: "Dangal", year: 2016,
      poster: localPoster("Dangal"),
      tags: ["Hindi", "Drama", "Sports", "Biography"], director: "Nitesh Tiwari",
      description: "A former wrestler defies all odds to train his daughters to become world-class wrestlers, changing their destiny.",
      trailer: "https://www.youtube.com/embed/x_7YlGv9u1g",
      reviews: [{ user: "Admin", rating: 5, text: "Aamir Khan's most inspiring film." }, { user: "User1", rating: 5, text: "Brought tears to my eyes." }]
    },
    {
      title: "PK", year: 2014,
      poster: localPoster("PK"),
      tags: ["Hindi", "Comedy", "Drama", "Sci-Fi"], director: "Rajkumar Hirani",
      description: "An alien stranded on Earth questions religious hypocrisy as he searches for his stolen device with a journalist's help.",
      trailer: "https://www.youtube.com/embed/cBKDCBJeHrI",
      reviews: [{ user: "Admin", rating: 5, text: "Bold and brilliantly written." }, { user: "User1", rating: 5, text: "Aamir Khan is phenomenal." }]
    },
    {
      title: "KGF: Chapter 1", year: 2018,
      poster: localPoster("KGF: Chapter 1"),
      tags: ["Hindi", "Action", "Drama", "Crime"], director: "Prashanth Neel",
      description: "A man born into poverty rises to dominate the treacherous gold mining underworld through sheer will and violence.",
      trailer: "https://www.youtube.com/embed/-KfsY-qwBS0",
      reviews: [{ user: "Admin", rating: 4, text: "Power-packed!" }, { user: "User1", rating: 5, text: "Mass level high!" }]
    },
    {
      title: "KGF: Chapter 2", year: 2022,
      poster: localPoster("KGF: Chapter 2"),
      tags: ["Hindi", "Action", "Drama", "Crime"], director: "Prashanth Neel",
      description: "Rocky's grip on the KGF mines tightens, but a ruthless government official and old enemies threaten his empire.",
      trailer: "https://www.youtube.com/embed/pLAnt6HoOtA",
      reviews: [{ user: "Admin", rating: 4, text: "Bigger, louder, bolder." }, { user: "User1", rating: 5, text: "Yash is a phenomenon." }]
    },
    {
      title: "Taare Zameen Par", year: 2007,
      poster: localPoster("Taare Zameen Par"),
      tags: ["Hindi", "Drama", "Family"], director: "Aamir Khan",
      description: "A dyslexic 8-year-old finds hope through a compassionate art teacher who recognises the genius hidden within him.",
      trailer: "https://www.youtube.com/embed/I2EeNHBQYqw",
      reviews: [{ user: "Admin", rating: 5, text: "Every child is special." }, { user: "User1", rating: 5, text: "Deeply moving and beautiful." }]
    },
    {
      title: "Andhadhun", year: 2018,
      poster: localPoster("Andhadhun"),
      tags: ["Hindi", "Thriller", "Crime", "Dark Comedy"], director: "Sriram Raghavan",
      description: "A seemingly blind pianist witnesses a murder and gets dragged into a deadly spiral of deceit and blackmail.",
      trailer: "https://www.youtube.com/embed/l7KZBAfXEhw",
      reviews: [{ user: "Admin", rating: 5, text: "Best Hindi thriller in years." }, { user: "User1", rating: 5, text: "You never see the twist coming." }]
    },
    {
      title: "Dilwale Dulhania Le Jayenge", year: 1995,
      poster: localPoster("Dilwale Dulhania Le Jayenge"),
      tags: ["Hindi", "Romance", "Drama"], director: "Aditya Chopra",
      description: "A young NRI falls in love with a girl promised to another and travels to India to win her father's approval the right way.",
      trailer: "https://www.youtube.com/embed/IECFpGPmqTk",
      reviews: [{ user: "Admin", rating: 5, text: "Timeless Bollywood classic." }, { user: "User1", rating: 5, text: "SRK at his romantic best." }]
    },
    {
      title: "URI: The Surgical Strike", year: 2019,
      poster: localPoster("URI: The Surgical Strike"),
      tags: ["Hindi", "Action", "War", "Drama"], director: "Aditya Dhar",
      description: "India's military launches a daring cross-border surgical strike after a devastating militant attack on an army base.",
      trailer: "https://www.youtube.com/embed/ktKKpDvJhEY",
      reviews: [{ user: "Admin", rating: 5, text: "How's the josh?!" }, { user: "User1", rating: 5, text: "Vicky Kaushal is outstanding." }]
    },
    {
      title: "Gangs of Wasseypur", year: 2012,
      poster: localPoster("Gangs of Wasseypur"),
      tags: ["Hindi", "Crime", "Drama", "Thriller"], director: "Anurag Kashyap",
      description: "A multi-generational saga of revenge and power in a coal-mining town where crime, politics and ambition collide.",
      trailer: "https://www.youtube.com/embed/MYeHXSZhW4E",
      reviews: [{ user: "Admin", rating: 5, text: "India's answer to The Godfather." }, { user: "User1", rating: 5, text: "Raw, real and ruthless." }]
    },
    {
      title: "Dil Chahta Hai", year: 2001,
      poster: localPoster("Dil Chahta Hai"),
      tags: ["Hindi", "Comedy", "Drama", "Romance"], director: "Farhan Akhtar",
      description: "Three best friends with opposite views on love find their bonds tested by life, heartbreak and growing up.",
      trailer: "https://www.youtube.com/embed/GkBq5CW9-HA",
      reviews: [{ user: "Admin", rating: 5, text: "Defined a generation of friendships." }, { user: "User1", rating: 5, text: "Ahead of its time." }]
    },
    {
      title: "Kabir Singh", year: 2019,
      poster: localPoster("Kabir Singh"),
      tags: ["Hindi", "Romance", "Drama"], director: "Sandeep Reddy Vanga",
      description: "A brilliant but self-destructive surgeon spirals into addiction after his college sweetheart is married off to someone else.",
      trailer: "https://www.youtube.com/embed/AHgYCBqJRas",
      reviews: [{ user: "Admin", rating: 4, text: "Shahid Kapoor's most intense performance." }, { user: "User1", rating: 4, text: "Raw and emotionally overwhelming." }]
    },
    {
      title: "Pathaan", year: 2023,
      poster: localPoster("Pathaan"),
      tags: ["Hindi", "Action", "Thriller", "Spy"], director: "Siddharth Anand",
      description: "A spy comes out of exile to stop a deadly attack on India planned by a rogue agent with a deep personal vendetta.",
      trailer: "https://www.youtube.com/embed/vqu4z34wENw",
      reviews: [{ user: "Admin", rating: 4, text: "SRK is back and how!" }, { user: "User1", rating: 4, text: "High energy and slick action." }]
    },
    {
      title: "Lagaan", year: 2001,
      poster: localPoster("Lagaan"),
      tags: ["Hindi", "Drama", "Sports", "History"], director: "Ashutosh Gowariker",
      description: "Desperate villagers in 1893 India challenge their arrogant British rulers to a cricket match to avoid crushing taxes.",
      trailer: "https://www.youtube.com/embed/hDDlXFNBIkQ",
      reviews: [{ user: "Admin", rating: 5, text: "India's finest sports film." }, { user: "User1", rating: 5, text: "Goosebumps every watch." }]
    },
    // ═══ ENGLISH ═══════════════════════════════════════════════════════════════
    {
      title: "The Dark Knight", year: 2008,
      poster: localPoster("The Dark Knight"),
      tags: ["English", "Action", "Crime", "Drama"], director: "Christopher Nolan",
      description: "When the Joker plunges Gotham into chaos, Batman must accept one of the greatest psychological and moral tests of his life.",
      trailer: "https://www.youtube.com/embed/EXeTwQWrcwY",
      reviews: [{ user: "Admin", rating: 5, text: "Masterpiece of cinema." }, { user: "User1", rating: 5, text: "Best superhero movie ever." }]
    },
    {
      title: "Inception", year: 2010,
      poster: localPoster("Inception"),
      tags: ["English", "Action", "Sci-Fi", "Thriller"], director: "Christopher Nolan",
      description: "A thief who steals secrets through dream-sharing is given the impossible task of planting an idea in a CEO's mind.",
      trailer: "https://www.youtube.com/embed/YoHD9XEInc0",
      reviews: [{ user: "Admin", rating: 5, text: "Brilliant concept!" }, { user: "User1", rating: 5, text: "Very engaging." }]
    },
    {
      title: "Interstellar", year: 2014,
      poster: localPoster("Interstellar"),
      tags: ["English", "Sci-Fi", "Adventure", "Drama"], director: "Christopher Nolan",
      description: "Explorers travel through a wormhole near Saturn in a desperate bid to find a new home for humanity.",
      trailer: "https://www.youtube.com/embed/zSWdZVtXT7E",
      reviews: [{ user: "Admin", rating: 5, text: "Mind-blowing sci-fi." }, { user: "User1", rating: 5, text: "Emotionally and intellectually stunning." }]
    },
    {
      title: "The Shawshank Redemption", year: 1994,
      poster: localPoster("The Shawshank Redemption"),
      tags: ["English", "Drama"], director: "Frank Darabont",
      description: "Two imprisoned men form an unlikely bond and find hope and redemption through acts of common decency.",
      trailer: "https://www.youtube.com/embed/6hB3S9bIaco",
      reviews: [{ user: "Admin", rating: 5, text: "Greatest film ever made." }, { user: "User1", rating: 5, text: "Timeless masterpiece." }]
    },
    {
      title: "The Godfather", year: 1972,
      poster: localPoster("The Godfather"),
      tags: ["English", "Crime", "Drama"], director: "Francis Ford Coppola",
      description: "The patriarch of an organized crime dynasty transfers control of his empire to his reluctant youngest son.",
      trailer: "https://www.youtube.com/embed/sY1S34973zA",
      reviews: [{ user: "Admin", rating: 5, text: "The gold standard of cinema." }, { user: "User1", rating: 5, text: "An offer you can't refuse." }]
    },
    {
      title: "Pulp Fiction", year: 1994,
      poster: localPoster("Pulp Fiction"),
      tags: ["English", "Crime", "Drama", "Thriller"], director: "Quentin Tarantino",
      description: "Intersecting stories of mob hitmen, a boxer and a gangster told in Tarantino's signature nonlinear style.",
      trailer: "https://www.youtube.com/embed/s7EdQ4FqbhY",
      reviews: [{ user: "Admin", rating: 5, text: "Tarantino at his absolute best." }, { user: "User1", rating: 5, text: "Every scene is iconic." }]
    },
    {
      title: "Avengers: Endgame", year: 2019,
      poster: localPoster("Avengers: Endgame"),
      tags: ["English", "Action", "Superhero", "Sci-Fi"], director: "Russo Brothers",
      description: "The surviving Avengers devise a time heist to undo Thanos's snap and save the universe in one final epic battle.",
      trailer: "https://www.youtube.com/embed/KyIlDZ2RyDc",
      reviews: [{ user: "Admin", rating: 5, text: "Epic conclusion to the saga." }, { user: "User1", rating: 5, text: "I am Iron Man. Chills every time." }]
    },
    {
      title: "Joker", year: 2019,
      poster: localPoster("Joker"),
      tags: ["English", "Crime", "Drama", "Thriller"], director: "Todd Phillips",
      description: "A failed comedian's descent into madness transforms him into Gotham's most iconic villain.",
      trailer: "https://www.youtube.com/embed/zAGVQLHvwOY",
      reviews: [{ user: "Admin", rating: 5, text: "Dark and brilliant performance." }, { user: "User1", rating: 4, text: "Very intense and realistic." }]
    },
    {
      title: "Oppenheimer", year: 2023,
      poster: localPoster("Oppenheimer"),
      tags: ["English", "Drama", "History", "Thriller"], director: "Christopher Nolan",
      description: "J. Robert Oppenheimer leads the Manhattan Project to build the atomic bomb, forever changing the course of history.",
      trailer: "https://www.youtube.com/embed/uYPbbksJxIg",
      reviews: [{ user: "Admin", rating: 5, text: "A cinematic event of our generation." }, { user: "User1", rating: 5, text: "Cillian Murphy was born for this role." }]
    },
    {
      title: "Top Gun: Maverick", year: 2022,
      poster: localPoster("Top Gun: Maverick"),
      tags: ["English", "Action", "Drama"], director: "Joseph Kosinski",
      description: "After 30 years Maverick trains elite Top Gun pilots for a near-impossible mission while confronting his own past.",
      trailer: "https://www.youtube.com/embed/qSqVVswa420",
      reviews: [{ user: "Admin", rating: 5, text: "Best action sequel ever made." }, { user: "User1", rating: 5, text: "Tom Cruise never misses." }]
    },
    {
      title: "John Wick", year: 2014,
      poster: localPoster("John Wick"),
      tags: ["English", "Action", "Thriller", "Crime"], director: "Chad Stahelski",
      description: "A retired hitman hunts down the gangsters who killed his puppy — the last gift from his deceased wife.",
      trailer: "https://www.youtube.com/embed/2AUmvWm5ZDQ",
      reviews: [{ user: "Admin", rating: 5, text: "Incredible action choreography." }, { user: "User1", rating: 5, text: "Keanu Reeves is unstoppable." }]
    },
    {
      title: "Gladiator", year: 2000,
      poster: localPoster("Gladiator"),
      tags: ["English", "Action", "Drama", "History"], director: "Ridley Scott",
      description: "A betrayed Roman general becomes a gladiator and fights his way back to exact vengeance on the emperor.",
      trailer: "https://www.youtube.com/embed/owK1qxDselE",
      reviews: [{ user: "Admin", rating: 5, text: "Are you not entertained?!" }, { user: "User1", rating: 5, text: "Epic and emotional." }]
    },
    {
      title: "Forrest Gump", year: 1994,
      poster: localPoster("Forrest Gump"),
      tags: ["English", "Drama", "Romance"], director: "Robert Zemeckis",
      description: "A kind-hearted man from Alabama accidentally witnesses and influences decades of American history.",
      trailer: "https://www.youtube.com/embed/bLvqoHBptjg",
      reviews: [{ user: "Admin", rating: 5, text: "Life is like a box of chocolates." }, { user: "User1", rating: 5, text: "Pure emotional magic." }]
    },
    {
      title: "The Matrix", year: 1999,
      poster: localPoster("The Matrix"),
      tags: ["English", "Action", "Sci-Fi"], director: "The Wachowskis",
      description: "A computer hacker discovers the world is a simulated reality and joins a rebellion against its machine controllers.",
      trailer: "https://www.youtube.com/embed/vKQi3bBA1y8",
      reviews: [{ user: "Admin", rating: 5, text: "Redefined action cinema forever." }, { user: "User1", rating: 5, text: "Take the red pill." }]
    },
    {
      title: "Spider-Man: No Way Home", year: 2021,
      poster: localPoster("Spider-Man: No Way Home"),
      tags: ["English", "Action", "Superhero", "Sci-Fi"], director: "Jon Watts",
      description: "Peter Parker opens the multiverse, causing villains from alternate dimensions to cross over into his world.",
      trailer: "https://www.youtube.com/embed/JfVOs4VSpmA",
      reviews: [{ user: "Admin", rating: 5, text: "Fan service done perfectly." }, { user: "User1", rating: 5, text: "Nostalgic tears throughout." }]
    },
    {
      title: "Goodfellas", year: 1990,
      poster: localPoster("Goodfellas"),
      tags: ["English", "Crime", "Drama", "Biography"], director: "Martin Scorsese",
      description: "The rise and fall of Henry Hill, a mob associate who lived the high life until it all came crashing down.",
      trailer: "https://www.youtube.com/embed/2ilzidi_J8Q",
      reviews: [{ user: "Admin", rating: 5, text: "Scorsese's finest work." }, { user: "User1", rating: 5, text: "As real as it gets." }]
    }
  ];
}

// ── START SERVER ──────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 CineCritique running at http://localhost:${PORT}`);
});