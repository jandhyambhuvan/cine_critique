/**
 * Run this ONCE: node download-posters.js
 * It downloads all movie posters into public/posters/
 * After that, all images are served locally — no external URLs needed.
 */

const https = require("https");
const http  = require("http");
const fs    = require("fs");
const path  = require("path");

const POSTER_DIR = path.join(__dirname, "public", "posters");
if (!fs.existsSync(POSTER_DIR)) fs.mkdirSync(POSTER_DIR, { recursive: true });

// Every movie title -> direct image URL (multiple fallbacks per movie)
const POSTERS = {
  "Dhurandhar: The Revenge":      "https://m.media-amazon.com/images/M/MV5BMzFiNTVkZjYtM2I3Yi00MGNjLWEyYTAtMGViNGExZmMzMGMzXkEyXkFqcGc@._V1_QL75_UY281_CR18,0,190,281_.jpg",
  "Ustaad Bhagat Singh":          "https://m.media-amazon.com/images/M/MV5BYjk4ZTQxMzMtZmMxNC00YWY2LWI3NTYtODMzYjUzMTAxMmY0XkEyXkFqcGc@._V1_.jpg",
  "Dacoit":                       "https://m.media-amazon.com/images/M/MV5BYTJlNjc1MzMtZmM5ZC00ZTQ5LWI3NmUtMDllMWI1ZjA1NzFiXkEyXkFqcGc@._V1_.jpg",
  "RRR":                          "https://m.media-amazon.com/images/M/MV5BOGEzYzcxYjAtNzI3ZC00Y2YyLThlZmEtMDlhMjM3OTZhYzgzXkEyXkFqcGc@._V1_.jpg",
  "Baahubali: The Beginning":     "https://m.media-amazon.com/images/M/MV5BYzFjNTMzOTktZmZiNy00NGZhLTllZGEtM2E4ZTI5Zjg1MDVkXkEyXkFqcGc@._V1_.jpg",
  "Baahubali: The Conclusion":    "https://m.media-amazon.com/images/M/MV5BNjliNjY0MzktMzE4YS00MDQ4LWI5NTEtNGM4ODU1ZWFhNGQ5XkEyXkFqcGc@._V1_.jpg",
  "Pushpa: The Rise":             "https://m.media-amazon.com/images/M/MV5BMmY3NTk4NjctMTFjMS00ZjI4LTkwOWEtMGNiODA3YWZmMGY1XkEyXkFqcGc@._V1_.jpg",
  "Pushpa: The Rule":             "https://m.media-amazon.com/images/M/MV5BMzA3OGIxNGMtZjZkOS00MDY1LWI3NjktOTE3YTgxNGZkYzViXkEyXkFqcGc@._V1_.jpg",
  "Magadheera":                   "https://m.media-amazon.com/images/M/MV5BYjYyNjkxMjEtNmFmOC00NWZiLWE1ZTItM2IxY2Q1ZTlhYTIyXkEyXkFqcGc@._V1_.jpg",
  "Pokiri":                       "https://m.media-amazon.com/images/M/MV5BOTdmZDdmZmEtN2FlZS00NDI2LTlmMmEtMzU0MDk4NmMxZjVhXkEyXkFqcGc@._V1_.jpg",
  "Geetha Govindam":              "https://m.media-amazon.com/images/M/MV5BNzU2OTY0NzgtMzYzMi00NzM1LWJiOWUtMGFkNTgzNzlmNDhhXkEyXkFqcGc@._V1_.jpg",
  "Ala Vaikunthapurramuloo":      "https://m.media-amazon.com/images/M/MV5BNjZiZWJkMzctZjQyZi00N2ZiLTkxZjYtNjY1NzQyYmI1ZGRkXkEyXkFqcGc@._V1_.jpg",
  "Kalki 2898 AD":                "https://m.media-amazon.com/images/M/MV5BOGQ3YWZkNjEtMDA1Ni00ZjIwLWJlNTMtMzMzN2ZmOTEzY2FmXkEyXkFqcGc@._V1_.jpg",
  "Salaar: Part 1":               "https://m.media-amazon.com/images/M/MV5BYWU2MDdiMWYtOTExMy00ZjliLWFlZTctMmNmYTlhZWZlNGEzXkEyXkFqcGc@._V1_.jpg",
  "Devara: Part 1":               "https://m.media-amazon.com/images/M/MV5BZWQ4YjhiY2QtMzE1OS00NjZkLWIzNGUtNWZhNzU4YTA1MjZlXkEyXkFqcGc@._V1_.jpg",
  "Bommarillu":                   "https://m.media-amazon.com/images/M/MV5BMTMxOTEwMzMzNl5BMl5BanBnXkFtZTcwMjY1NTMzMQ@@._V1_.jpg",
  "3 Idiots":                     "https://m.media-amazon.com/images/M/MV5BNTkyOGVjMGEtNmIzNS00NzFlLTlhZWMtMzQ3OTc3YWZhOWRlXkEyXkFqcGc@._V1_.jpg",
  "Dangal":                       "https://m.media-amazon.com/images/M/MV5BMjY5OTM1NzgxNV5BMl5BanBnXkFtZTgwODQ3NDM2OTI@._V1_.jpg",
  "PK":                           "https://m.media-amazon.com/images/M/MV5BMTYzOTE2NjkxN15BMl5BanBnXkFtZTgwMDgzMTg0MzE@._V1_.jpg",
  "KGF: Chapter 1":               "https://m.media-amazon.com/images/M/MV5BOWY4NDdhNGMtNzFmMy00NzViLWI1MjYtZGNlMmFiYTU4OGVlXkEyXkFqcGc@._V1_.jpg",
  "KGF: Chapter 2":               "https://m.media-amazon.com/images/M/MV5BMjMwNDkxMTgzOF5BMl5BanBnXkFtZTcwNDU4NTQ2OA@@._V1_.jpg",
  "Taare Zameen Par":             "https://m.media-amazon.com/images/M/MV5BMDhjZWFlMzItMGE1OS00ZmE0LWEyZmItNjA4MTdlYjY5YzU2XkEyXkFqcGc@._V1_.jpg",
  "Andhadhun":                    "https://m.media-amazon.com/images/M/MV5BZWZhMjhhZmYtOGUxNy00MGZlLWJiNWMtM2I5OTM4OTE4YmM0XkEyXkFqcGc@._V1_.jpg",
  "Dilwale Dulhania Le Jayenge":  "https://m.media-amazon.com/images/M/MV5BZTJhNjFiZTEtYmZiZC00NGQ2LTk2YWMtNGRhZjY1NGZiYWM1XkEyXkFqcGc@._V1_.jpg",
  "URI: The Surgical Strike":     "https://m.media-amazon.com/images/M/MV5BMjMzNDYxMzcyMl5BMl5BanBnXkFtZTgwMjc0NTgyNjM@._V1_.jpg",
  "Gangs of Wasseypur":           "https://m.media-amazon.com/images/M/MV5BMTMzMzA0Njk2NF5BMl5BanBnXkFtZTcwNTczNTIxNw@@._V1_.jpg",
  "Dil Chahta Hai":               "https://m.media-amazon.com/images/M/MV5BNjM4MTUxNDkwM15BMl5BanBnXkFtZTYwODc4NDA2._V1_.jpg",
  "Kabir Singh":                  "https://m.media-amazon.com/images/M/MV5BZTliNjNhOTMtMmI4Yy00YWFhLTkwNzAtYjA3NjFhNjAyZjFiXkEyXkFqcGc@._V1_.jpg",
  "Pathaan":                      "https://m.media-amazon.com/images/M/MV5BNDdkNTY1MDQtY2I5MC00OTFlLTg5OWQtZWE2YzE5NWFiMDgzXkEyXkFqcGc@._V1_FMjpg_UX1000_.jpg",
  "Lagaan":                       "https://m.media-amazon.com/images/M/MV5BNjM4YzZiNTctOWNlMS00NzI4LWE5MmUtNzFmMjdmZWYzZTVmXkEyXkFqcGc@._V1_.jpg",
  "The Dark Knight":              "https://m.media-amazon.com/images/M/MV5BMTMxNTMwODM0NF5BMl5BanBnXkFtZTcwODAyMTk2Mw@@._V1_.jpg",
  "Inception":                    "https://m.media-amazon.com/images/M/MV5BMjAxMzY3NjcxNF5BMl5BanBnXkFtZTcwNTI5OTM0Mw@@._V1_.jpg",
  "Interstellar":                 "https://m.media-amazon.com/images/M/MV5BZjdkOTU3MDktN2IxOS00OGEyLWFmMjktY2FiMmZkNWIyODZiXkEyXkFqcGc@._V1_.jpg",
  "The Shawshank Redemption":     "https://m.media-amazon.com/images/M/MV5BNDE3ODcxYzMtY2YzZC00NiYyLTg3ZTUtYWM4ZWE4YzZhMDQ2XkEyXkFqcGc@._V1_.jpg",
  "The Godfather":                "https://m.media-amazon.com/images/M/MV5BM2MyNjYxNmUtYTAwNi00MTYxLWJmNWYtYzZlODY3ZTk3OTFlXkEyXkFqcGc@._V1_.jpg",
  "Pulp Fiction":                 "https://m.media-amazon.com/images/M/MV5BNGNhMDIzZTUtNTBlZi00MTRlLWFjM2ItYzViMjE3YzI5MjljXkEyXkFqcGc@._V1_.jpg",
  "Avengers: Endgame":            "https://m.media-amazon.com/images/M/MV5BMTc5MDE2ODcwNV5BMl5BanBnXkFtZTgwMzI2NzQ2NzM@._V1_.jpg",
  "Joker":                        "https://m.media-amazon.com/images/M/MV5BNGVjNWI4ZGUtNzE0MS00YTJmLWE0ZDctN2ZiYTk2YmI3NTYyXkEyXkFqcGc@._V1_.jpg",
  "Oppenheimer":                  "https://m.media-amazon.com/images/M/MV5BMDBmYTZjNjUtN2M1MS00MTQ2LTk2ODgtNzc2M2QyZGE5NTVjXkEyXkFqcGc@._V1_.jpg",
  "Top Gun: Maverick":            "https://m.media-amazon.com/images/M/MV5BZWYzOGEwNTgtNWU3NS00ZTQ0LWJkODUtMmVhMjIwMjA1ZmQwXkEyXkFqcGc@._V1_.jpg",
  "John Wick":                    "https://m.media-amazon.com/images/M/MV5BMTM2MTI3OTAzNF5BMl5BanBnXkFtZTgwNDQ4NjcxMTE@._V1_.jpg",
  "Gladiator":                    "https://m.media-amazon.com/images/M/MV5BMDliMmNhNDctMjE1NS00NmQ4LTljZWMtMzY2OTU5NTQwNGZlXkEyXkFqcGc@._V1_.jpg",
  "Forrest Gump":                 "https://m.media-amazon.com/images/M/MV5BNWIwODRlZTUtY2U3ZS00Yjg3LWJjYTAtNGQyZDg1MjM0Mzc3XkEyXkFqcGc@._V1_.jpg",
  "The Matrix":                   "https://m.media-amazon.com/images/M/MV5BNzQzOTk3OTAtNDQ0Zi00ZTVlLTM5YTUtZGNmMDhhNjk1NmRkXkEyXkFqcGc@._V1_.jpg",
  "Spider-Man: No Way Home":      "https://m.media-amazon.com/images/M/MV5BZWMyYzFjYTYtNTRjYi00OGExLWE2YzgtOGRmYjAxZTU3NzAyXkEyXkFqcGc@._V1_.jpg",
  "Goodfellas":                   "https://m.media-amazon.com/images/M/MV5BY2NkZjEzMDItZTVmMi00MDljLThiZWEtNjM4YTNkMjIxZGEzXkEyXkFqcGc@._V1_.jpg",
};

function safeName(title) {
  return title.replace(/[^a-z0-9]/gi, "_").toLowerCase() + ".jpg";
}

function download(url, dest) {
  return new Promise((resolve) => {
    if (fs.existsSync(dest)) { return resolve({ ok: true, cached: true }); }
    const proto = url.startsWith("https") ? https : http;
    const file  = fs.createWriteStream(dest);
    const req   = proto.get(url, { headers: { "User-Agent": "Mozilla/5.0", "Referer": "https://www.imdb.com/" } }, res => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        file.close();
        fs.unlinkSync(dest);
        return download(res.headers.location, dest).then(resolve);
      }
      if (res.statusCode !== 200) {
        file.close();
        fs.unlinkSync(dest);
        return resolve({ ok: false, status: res.statusCode });
      }
      res.pipe(file);
      file.on("finish", () => { file.close(); resolve({ ok: true }); });
    });
    req.on("error", e => { try { fs.unlinkSync(dest); } catch {} resolve({ ok: false, err: e.message }); });
    req.setTimeout(10000, () => { req.destroy(); try { fs.unlinkSync(dest); } catch {} resolve({ ok: false, err: "timeout" }); });
  });
}

(async () => {
  console.log(`\n📥 Downloading ${Object.keys(POSTERS).length} posters to public/posters/\n`);
  let ok = 0, fail = 0;
  for (const [title, url] of Object.entries(POSTERS)) {
    const filename = safeName(title);
    const dest     = path.join(POSTER_DIR, filename);
    const result   = await download(url, dest);
    if (result.ok) {
      console.log(`  ✅ ${title}`);
      ok++;
    } else {
      console.log(`  ❌ ${title} — ${result.status || result.err}`);
      fail++;
    }
  }
  console.log(`\n✅ ${ok} downloaded  ❌ ${fail} failed\n`);
  if (ok > 0) console.log("🚀 Now run: npm start");
})();