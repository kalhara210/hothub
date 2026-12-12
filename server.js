const express = require("express");
const session = require("express-session");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// =====================================================
//  SETTINGS: ඔයාගේ username/password මෙතන දාන්න
// =====================================================

const ADMINS = [
    { username: "piyumi", password: "piyumi5567" },
];

const SESSION_SECRET = "meka-wenas-karanna-lamga-random-akuru-tikak-dapan-8f3k2j";
const PORT = process.env.PORT || 3000;

// =====================================================

const CATEGORIES = ["hot", "leak", "other"];

const app = express();

const UPLOAD_DIR = path.join(__dirname, "uploads");
const DATA_FILE = path.join(__dirname, "data", "media.json");

["uploads", "uploads/videos", "uploads/photos", "data"].forEach(dir => {
    fs.mkdirSync(path.join(__dirname, dir), { recursive: true });
});

if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, "[]");
}

function readMedia() {
    try {
        return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    } catch (e) {
        return [];
    }
}

function writeMedia(list) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2));
}

app.use(express.json());

app.use(session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 1000 * 60 * 60 * 8
    }
}));

// ---------- helpers ----------

function safeEqual(a, b) {
    const ha = crypto.createHash("sha256").update(String(a)).digest();
    const hb = crypto.createHash("sha256").update(String(b)).digest();
    return crypto.timingSafeEqual(ha, hb);
}

function requireAdmin(req, res, next) {
    if (req.session && req.session.admin) return next();
    res.status(401).json({ error: "Not allowed" });
}

const attempts = {};

// ---------- login ----------

app.post("/api/login", (req, res) => {
    const ip = req.ip;
    const now = Date.now();
    const rec = attempts[ip] || { count: 0, until: 0 };

    if (rec.until > now) {
        return res.status(429).json({ error: "Too many attempts. Try again later." });
    }

    const { username, password } = req.body || {};

    const found = ADMINS.find(a =>
        safeEqual(a.username, username || "") && safeEqual(a.password, password || "")
    );

    if (!found) {
        rec.count++;
        if (rec.count >= 5) {
            rec.until = now + 1000 * 60 * 10;
            rec.count = 0;
        }
        attempts[ip] = rec;
        return res.status(401).json({ error: "Wrong username or password" });
    }

    attempts[ip] = { count: 0, until: 0 };
    req.session.admin = found.username;
    res.json({ ok: true });
});

app.post("/api/logout", (req, res) => {
    req.session.destroy(() => res.json({ ok: true }));
});

app.get("/api/me", (req, res) => {
    res.json({ admin: !!(req.session && req.session.admin) });
});

// ---------- media list (හැමෝටම) ----------

app.get("/api/media", (req, res) => {
    res.json(readMedia());
});

// ---------- upload (admin විතරයි) ----------

const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const folder = VIDEO_TYPES.includes(file.mimetype) ? "videos" : "photos";
        cb(null, path.join(UPLOAD_DIR, folder));
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, Date.now() + "-" + crypto.randomBytes(4).toString("hex") + ext);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 500 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (VIDEO_TYPES.includes(file.mimetype) || PHOTO_TYPES.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Only mp4/webm/mov videos and jpg/png/webp/gif photos allowed"));
        }
    }
});

app.post("/api/upload", requireAdmin, (req, res) => {
    upload.single("file")(req, res, err => {
        if (err) return res.status(400).json({ error: err.message });
        if (!req.file) return res.status(400).json({ error: "No file selected" });

        const type = VIDEO_TYPES.includes(req.file.mimetype) ? "video" : "photo";
        const title = (req.body.title || "").trim() || req.file.originalname;
        const category = CATEGORIES.includes(req.body.category) ? req.body.category : "other";

        const item = {
            id: crypto.randomBytes(8).toString("hex"),
            type,
            file: req.file.filename,
            title,
            category,
            featured: req.body.featured === "1",
            date: new Date().toLocaleDateString("en-US", {
                year: "numeric", month: "long", day: "numeric"
            })
        };

        const list = readMedia();
        list.unshift(item);
        writeMedia(list);

        res.json({ ok: true, item });
    });
});

// ---------- Most viewed on/off (admin විතරයි) ----------

app.post("/api/media/:id/featured", requireAdmin, (req, res) => {
    const list = readMedia();
    const item = list.find(m => m.id === req.params.id);

    if (!item) return res.status(404).json({ error: "Not found" });

    item.featured = !item.featured;
    writeMedia(list);

    res.json({ ok: true, featured: item.featured });
});

// ---------- category වෙනස් කරන්න (admin විතරයි) ----------

app.post("/api/media/:id/category", requireAdmin, (req, res) => {
    const category = req.body && req.body.category;

    if (!CATEGORIES.includes(category)) {
        return res.status(400).json({ error: "Bad category" });
    }

    const list = readMedia();
    const item = list.find(m => m.id === req.params.id);

    if (!item) return res.status(404).json({ error: "Not found" });

    item.category = category;
    writeMedia(list);

    res.json({ ok: true, category });
});

// ---------- delete (admin විතරයි) ----------

app.delete("/api/media/:id", requireAdmin, (req, res) => {
    const list = readMedia();
    const item = list.find(m => m.id === req.params.id);

    if (!item) return res.status(404).json({ error: "Not found" });

    const folder = item.type === "video" ? "videos" : "photos";
    const filePath = path.join(UPLOAD_DIR, folder, item.file);

    fs.unlink(filePath, () => {});
    writeMedia(list.filter(m => m.id !== item.id));

    res.json({ ok: true });
});

// ---------- files ----------

app.use("/uploads", express.static(UPLOAD_DIR));
app.use(express.static(path.join(__dirname, "public")));

app.listen(PORT, () => {
    console.log("HoTHUB running: http://localhost:" + PORT);
    console.log("Admin page:     http://localhost:" + PORT + "/admin.html");
});