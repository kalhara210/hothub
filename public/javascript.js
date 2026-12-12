const postGrid = document.getElementById("postGrid");
const featureGrid = document.querySelector(".feature-grid");
const countText = document.getElementById("countText");
const searchInput = document.getElementById("searchInput");
const categories = document.querySelectorAll(".category");

const CATS = { hot: "Hot", leak: "Leak", other: "Other" };

let posts = [];
let sliderTimer = null;

// ---------- HELPERS ----------

function fileUrl(item) {
    return (item.type === "video" ? "/uploads/videos/" : "/uploads/photos/") + item.file;
}

function catOf(item) {
    return CATS[item.category] ? item.category : "other";
}

function makeMedia(item) {
    let media;

    if (item.type === "video") {
        media = document.createElement("video");
        media.className = "my-video";
        media.muted = true;
        media.defaultMuted = true;
        media.loop = true;
        media.playsInline = true;
        media.controls = false;
        media.preload = "metadata";
        media.disablePictureInPicture = true;
        media.setAttribute("muted", "");
        media.setAttribute("playsinline", "");
        media.src = fileUrl(item) + "#t=0.1";
    } else {
        media = document.createElement("img");
        media.className = "my-photo";
        media.src = fileUrl(item);
        media.alt = item.title;
        media.loading = "lazy";
    }

    return media;
}

function hoverPlay(card) {
    const v = card.querySelector("video");
    if (!v) return;

    card.addEventListener("mouseenter", () => v.play().catch(() => {}));
    card.addEventListener("mouseleave", () => {
        v.pause();
        v.currentTime = 0.1;
    });
}

// ---------- VIDEO PLAYER ----------

function fmt(t) {
    if (!isFinite(t)) return "0:00";
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return m + ":" + String(s).padStart(2, "0");
}

function buildPlayer(src) {
    const wrap = document.createElement("div");
    wrap.className = "vp";

    const v = document.createElement("video");
    v.src = src;
    v.autoplay = true;
    v.playsInline = true;
    v.controls = false;

    const bar = document.createElement("div");
    bar.className = "vp-bar";
    bar.innerHTML =
        '<button type="button" class="vp-btn vp-play"><i class="fa-solid fa-pause"></i></button>' +
        '<span class="vp-time vp-cur">0:00</span>' +
        '<input class="vp-seek" type="range" min="0" max="1000" value="0">' +
        '<span class="vp-time vp-dur">0:00</span>' +
        '<button type="button" class="vp-btn vp-mute"><i class="fa-solid fa-volume-high"></i></button>' +
        '<input class="vp-vol" type="range" min="0" max="100" value="100">' +
        '<button type="button" class="vp-btn vp-full"><i class="fa-solid fa-expand"></i></button>';

    wrap.appendChild(v);
    wrap.appendChild(bar);

    const playBtn = bar.querySelector(".vp-play");
    const cur = bar.querySelector(".vp-cur");
    const dur = bar.querySelector(".vp-dur");
    const seek = bar.querySelector(".vp-seek");
    const muteBtn = bar.querySelector(".vp-mute");
    const vol = bar.querySelector(".vp-vol");
    const fullBtn = bar.querySelector(".vp-full");

    function toggle() {
        if (v.paused) v.play().catch(() => {});
        else v.pause();
    }

    playBtn.addEventListener("click", toggle);
    v.addEventListener("click", toggle);

    v.addEventListener("play", () => {
        playBtn.innerHTML = '<i class="fa-solid fa-pause"></i>';
    });
    v.addEventListener("pause", () => {
        playBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
    });

    v.addEventListener("loadedmetadata", () => {
        dur.textContent = fmt(v.duration);
    });

    v.addEventListener("timeupdate", () => {
        cur.textContent = fmt(v.currentTime);
        if (v.duration) seek.value = (v.currentTime / v.duration) * 1000;
    });

    seek.addEventListener("input", () => {
        if (v.duration) v.currentTime = (seek.value / 1000) * v.duration;
    });

    vol.addEventListener("input", () => {
        v.volume = vol.value / 100;
        v.muted = v.volume === 0;
    });

    muteBtn.addEventListener("click", () => {
        v.muted = !v.muted;
    });

    v.addEventListener("volumechange", () => {
        muteBtn.innerHTML = (v.muted || v.volume === 0)
            ? '<i class="fa-solid fa-volume-xmark"></i>'
            : '<i class="fa-solid fa-volume-high"></i>';
    });

    fullBtn.addEventListener("click", () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (wrap.requestFullscreen) wrap.requestFullscreen();
    });

    return wrap;
}

// ---------- VIEWER ----------

const viewer = document.getElementById("lightbox");
const viewerBody = document.getElementById("lightboxBody");

function openViewer(item) {
    viewerBody.innerHTML = "";

    if (item.type === "video") {
        viewerBody.appendChild(buildPlayer(fileUrl(item)));
    } else {
        const img = document.createElement("img");
        img.src = fileUrl(item);
        img.alt = item.title;
        viewerBody.appendChild(img);
    }

    viewer.classList.add("show");
}

function closeViewer() {
    const v = viewerBody.querySelector("video");
    if (v) v.pause();
    if (document.fullscreenElement) document.exitFullscreen();

    viewer.classList.remove("show");
    viewerBody.innerHTML = "";
}

viewer.addEventListener("click", e => {
    if (e.target === viewer || e.target === viewerBody || e.target.id === "lightboxClose") {
        closeViewer();
    }
});

document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeViewer();
});

// ---------- SLIDESHOW (photos විතරයි, උපරිම 5) ----------

function buildSlider(list) {
    const banner = document.getElementById("banner");
    const slider = document.getElementById("slider");
    const dots = document.getElementById("sliderDots");

    slider.innerHTML = "";
    dots.innerHTML = "";
    clearInterval(sliderTimer);

    const slides = list.filter(item => item.type === "photo").slice(0, 5);

    if (slides.length === 0) {
        banner.classList.remove("has-slides");
        return;
    }

    banner.classList.add("has-slides");

    const slideEls = [];
    const dotEls = [];
    let current = 0;

    function show(n) {
        current = n;
        slideEls.forEach((s, i) => {
            s.classList.toggle("active", i === n);
            dotEls[i].classList.toggle("active", i === n);
        });
    }

    function restartTimer() {
        clearInterval(sliderTimer);
        if (slides.length > 1) {
            sliderTimer = setInterval(() => show((current + 1) % slides.length), 5000);
        }
    }

    slides.forEach((item, i) => {
        const slide = document.createElement("div");
        slide.className = "slide";

        const bg = document.createElement("img");
        bg.className = "slide-bg";
        bg.src = fileUrl(item);
        bg.alt = "";

        const main = document.createElement("img");
        main.className = "slide-main";
        main.src = fileUrl(item);
        main.alt = item.title;

        slide.appendChild(bg);
        slide.appendChild(main);
        slide.addEventListener("click", () => openViewer(item));
        slider.appendChild(slide);
        slideEls.push(slide);

        const dot = document.createElement("button");
        dot.addEventListener("click", () => {
            show(i);
            restartTimer();
        });
        dots.appendChild(dot);
        dotEls.push(dot);
    });

    show(0);
    restartTimer();
}

// ---------- LOAD MEDIA FROM SERVER ----------

function metaText(item) {
    return item.date + " · " + CATS[catOf(item)] + " · " + (item.type === "video" ? "Video" : "Photo");
}

async function loadMedia() {
    let list = [];

    try {
        const res = await fetch("/api/media");
        list = await res.json();
    } catch (e) {
        list = [];
    }

    buildSlider(list);

    // ----- MOST VIEWED -----

    featureGrid.innerHTML = "";

    const featuredList = list.filter(item => item.featured).slice(0, 6);

    if (featuredList.length === 0) {
        featureGrid.innerHTML = '<p class="feature-empty">Coming soon...</p>';
    }

    featuredList.forEach(item => {
        const card = document.createElement("article");
        card.className = "feature-card";

        const imgWrap = document.createElement("div");
        imgWrap.className = "feature-image" + (item.type === "photo" ? " is-photo" : "");

        const badge = document.createElement("span");
        badge.className = "new";
        badge.textContent = "HOT";

        imgWrap.appendChild(makeMedia(item));
        imgWrap.appendChild(badge);

        const info = document.createElement("div");
        info.className = "feature-info";

        const h3 = document.createElement("h3");
        h3.textContent = item.title;

        const date = document.createElement("p");
        date.className = "date";
        date.textContent = item.date;

        info.appendChild(h3);
        info.appendChild(date);
        card.appendChild(imgWrap);
        card.appendChild(info);

        card.addEventListener("click", () => openViewer(item));
        hoverPlay(card);
        featureGrid.appendChild(card);
    });

    // ----- LATEST -----

    postGrid.innerHTML = "";

    if (list.length === 0) {
        postGrid.innerHTML = '<p style="color:#aaa">No content yet.</p>';
    }

    list.forEach(item => {
        const card = document.createElement("article");
        card.className = "post-card";
        card.dataset.category = catOf(item);

        const info = document.createElement("div");
        info.className = "post-info";

        const h3 = document.createElement("h3");
        h3.textContent = item.title;

        const meta = document.createElement("p");
        meta.className = "post-meta";
        meta.textContent = metaText(item);

        info.appendChild(h3);
        info.appendChild(meta);
        card.appendChild(makeMedia(item));
        card.appendChild(info);

        card.addEventListener("click", () => openViewer(item));
        hoverPlay(card);
        postGrid.appendChild(card);
    });

    posts = document.querySelectorAll(".post-card");
    updateCount();
}

function updateCount() {
    let visible = 0;
    posts.forEach(p => {
        if (p.style.display !== "none") visible++;
    });
    countText.textContent = "(" + visible + ")";
}

// ---------- MOBILE MENU ----------

const menuBtn = document.getElementById("menuBtn");
const nav = document.getElementById("nav");

menuBtn.addEventListener("click", () => {
    nav.classList.toggle("open");
});

// ---------- CATEGORY FILTER ----------

categories.forEach(button => {
    button.addEventListener("click", () => {
        categories.forEach(item => item.classList.remove("active"));
        button.classList.add("active");

        const selected = button.dataset.category;

        posts.forEach(post => {
            const match = selected === "all" || post.dataset.category === selected;
            post.style.display = match ? "" : "none";
        });

        updateCount();
    });
});

// ---------- SEARCH ----------

searchInput.addEventListener("input", () => {
    const text = searchInput.value.toLowerCase();

    posts.forEach(post => {
        post.style.display = post.innerText.toLowerCase().includes(text) ? "" : "none";
    });

    updateCount();
});

// ---------- LOADING SCREEN ----------

window.addEventListener("load", () => {
    const loader = document.getElementById("loader");
    setTimeout(() => loader.classList.add("hide"), 500);
});

// ---------- BACK TO TOP ----------

const backToTop = document.getElementById("backToTop");

window.addEventListener("scroll", () => {
    backToTop.classList.toggle("show", window.scrollY > 300);
});

backToTop.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
});

loadMedia();