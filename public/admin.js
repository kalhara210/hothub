const loginBox = document.getElementById("loginBox");
const panel = document.getElementById("panel");
const loginMsg = document.getElementById("loginMsg");
const uploadMsg = document.getElementById("uploadMsg");
const itemList = document.getElementById("itemList");
const itemCount = document.getElementById("itemCount");
const logoutBtn = document.getElementById("logoutBtn");

const CATS = { hot: "🔥 Hot", leak: "💧 Leak", other: "Other" };

async function checkLogin() {
    const res = await fetch("/api/me");
    const data = await res.json();

    if (data.admin) {
        loginBox.style.display = "none";
        panel.style.display = "block";
        logoutBtn.style.display = "block";
        loadItems();
    } else {
        loginBox.style.display = "block";
        panel.style.display = "none";
        logoutBtn.style.display = "none";
    }
}

// ---------- LOGIN ----------

async function doLogin() {
    loginMsg.textContent = "";

    const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            username: document.getElementById("username").value,
            password: document.getElementById("password").value
        })
    });

    const data = await res.json();

    if (res.ok) {
        document.getElementById("password").value = "";
        checkLogin();
    } else {
        loginMsg.textContent = data.error || "Login failed";
    }
}

document.getElementById("loginBtn").addEventListener("click", doLogin);

document.getElementById("password").addEventListener("keydown", e => {
    if (e.key === "Enter") doLogin();
});

logoutBtn.addEventListener("click", async () => {
    await fetch("/api/logout", { method: "POST" });
    checkLogin();
});

// ---------- PHOTO CROP ----------

const fileInput = document.getElementById("file");
const cropModal = document.getElementById("cropModal");
const cropImg = document.getElementById("cropImg");
const cropPreviewWrap = document.getElementById("cropPreviewWrap");
const cropPreview = document.getElementById("cropPreview");

let cropper = null;
let croppedBlob = null;
let cropObjectUrl = null;

function closeCrop() {
    cropModal.style.display = "none";
    if (cropper) {
        cropper.destroy();
        cropper = null;
    }
}

function openCrop() {
    const f = fileInput.files[0];
    if (!f) return;

    if (cropper) {
        cropper.destroy();
        cropper = null;
    }

    if (cropObjectUrl) URL.revokeObjectURL(cropObjectUrl);
    cropObjectUrl = URL.createObjectURL(f);

    document.querySelectorAll(".ratio-btn").forEach(b => {
        b.classList.toggle("active", b.dataset.ratio === "1.7778");
    });

    cropModal.style.display = "flex";

    cropImg.onload = () => {
        cropper = new Cropper(cropImg, {
            aspectRatio: 16 / 9,
            viewMode: 1,
            autoCropArea: 1,
            background: false
        });
    };

    cropImg.src = cropObjectUrl;
}

fileInput.addEventListener("change", () => {
    croppedBlob = null;
    cropPreviewWrap.style.display = "none";

    const f = fileInput.files[0];

    if (f && f.type.startsWith("image/") && f.type !== "image/gif") {
        openCrop();
    }
});

document.querySelectorAll(".ratio-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".ratio-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");

        if (!cropper) return;

        const r = parseFloat(btn.dataset.ratio);
        cropper.setAspectRatio(r > 0 ? r : NaN);
    });
});

document.getElementById("cropApply").addEventListener("click", () => {
    if (!cropper) return;

    cropper.getCroppedCanvas({ maxWidth: 2400, maxHeight: 2400 }).toBlob(blob => {
        croppedBlob = blob;
        cropPreview.src = URL.createObjectURL(blob);
        cropPreviewWrap.style.display = "block";
        closeCrop();
    }, "image/jpeg", 0.92);
});

document.getElementById("cropSkip").addEventListener("click", () => {
    croppedBlob = null;
    closeCrop();
});

document.getElementById("cropCancel").addEventListener("click", () => {
    croppedBlob = null;
    fileInput.value = "";
    cropPreviewWrap.style.display = "none";
    closeCrop();
});

document.getElementById("recropBtn").addEventListener("click", openCrop);

// ---------- UPLOAD ----------

document.getElementById("uploadBtn").addEventListener("click", () => {
    const title = document.getElementById("title").value;
    const category = document.getElementById("category").value;
    const featuredCheck = document.getElementById("featuredCheck");
    const chosen = fileInput.files[0];

    if (!chosen) {
        uploadMsg.textContent = "File එකක් select කරන්න";
        return;
    }

    const formData = new FormData();
    formData.append("title", title);
    formData.append("category", category);
    formData.append("featured", featuredCheck.checked ? "1" : "0");

    // file එක අන්තිමට තියෙන්න ඕන
    if (croppedBlob && chosen.type.startsWith("image/")) {
        formData.append("file", croppedBlob, "photo.jpg");
    } else {
        formData.append("file", chosen);
    }

    const xhr = new XMLHttpRequest();
    const wrap = document.getElementById("progressWrap");
    const bar = document.getElementById("progressBar");
    const btn = document.getElementById("uploadBtn");

    wrap.style.display = "block";
    bar.style.width = "0%";
    btn.disabled = true;
    uploadMsg.textContent = "Uploading...";

    xhr.upload.addEventListener("progress", e => {
        if (e.lengthComputable) {
            bar.style.width = Math.round((e.loaded / e.total) * 100) + "%";
        }
    });

    xhr.addEventListener("load", () => {
        btn.disabled = false;
        wrap.style.display = "none";

        let data = {};
        try { data = JSON.parse(xhr.responseText); } catch (e) {}

        if (xhr.status === 200) {
            uploadMsg.textContent = "✔ Upload වුණා!";
            fileInput.value = "";
            croppedBlob = null;
            cropPreviewWrap.style.display = "none";
            document.getElementById("title").value = "";
            featuredCheck.checked = false;
            loadItems();
        } else if (xhr.status === 401) {
            checkLogin();
        } else {
            uploadMsg.textContent = "✖ " + (data.error || "Upload failed");
        }
    });

    xhr.addEventListener("error", () => {
        btn.disabled = false;
        wrap.style.display = "none";
        uploadMsg.textContent = "✖ Network error";
    });

    xhr.open("POST", "/api/upload");
    xhr.send(formData);
});

// ---------- LIST + CATEGORY + MOST VIEWED + DELETE ----------

async function loadItems() {
    const res = await fetch("/api/media");
    const list = await res.json();

    itemList.innerHTML = "";
    itemCount.textContent = "(" + list.length + ")";

    if (list.length === 0) {
        itemList.innerHTML = '<p style="color:#aaa">තාම කිසිවක් upload කරලා නෑ.</p>';
        return;
    }

    list.forEach(item => {
        const card = document.createElement("article");
        card.className = "post-card";
        card.style.cursor = "default";

        let media;

        if (item.type === "video") {
            media = document.createElement("video");
            media.controls = true;
            media.preload = "metadata";
            media.className = "my-video";
            const source = document.createElement("source");
            source.src = "/uploads/videos/" + item.file;
            media.appendChild(source);
        } else {
            media = document.createElement("img");
            media.src = "/uploads/photos/" + item.file;
            media.alt = item.title;
            media.className = "my-photo";
            media.loading = "lazy";
        }

        const cat = CATS[item.category] ? item.category : "other";

        const info = document.createElement("div");
        info.className = "post-info";

        const h3 = document.createElement("h3");
        h3.textContent = item.title;

        if (item.featured) {
            const badge = document.createElement("span");
            badge.className = "star-badge";
            badge.textContent = "★ MOST VIEWED";
            h3.appendChild(badge);
        }

        const meta = document.createElement("p");
        meta.className = "post-meta";
        meta.textContent = item.date + " · " + (item.type === "video" ? "Video" : "Photo");

        const actions = document.createElement("div");
        actions.className = "admin-actions";

        // category වෙනස් කරන dropdown
        const sel = document.createElement("select");
        sel.className = "admin-select small";
        Object.keys(CATS).forEach(key => {
            const opt = document.createElement("option");
            opt.value = key;
            opt.textContent = CATS[key];
            if (key === cat) opt.selected = true;
            sel.appendChild(opt);
        });

        sel.addEventListener("change", async () => {
            const r = await fetch("/api/media/" + item.id + "/category", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ category: sel.value })
            });
            if (r.ok) loadItems();
            else checkLogin();
        });

        const star = document.createElement("button");
        star.className = "admin-btn small star" + (item.featured ? " on" : "");
        star.textContent = item.featured ? "★ Most viewed ඉවත් කරන්න" : "☆ Most viewed එකට දාන්න";

        star.addEventListener("click", async () => {
            const r = await fetch("/api/media/" + item.id + "/featured", { method: "POST" });
            if (r.ok) loadItems();
            else checkLogin();
        });

        const del = document.createElement("button");
        del.className = "admin-btn small danger";
        del.textContent = "Delete";

        del.addEventListener("click", async () => {
            if (!confirm("Delete කරන්නද?")) return;

            const r = await fetch("/api/media/" + item.id, { method: "DELETE" });
            if (r.ok) loadItems();
            else checkLogin();
        });

        actions.appendChild(sel);
        actions.appendChild(star);
        actions.appendChild(del);

        info.appendChild(h3);
        info.appendChild(meta);
        info.appendChild(actions);

        card.appendChild(media);
        card.appendChild(info);
        itemList.appendChild(card);
    });
}

checkLogin();