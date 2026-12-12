import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
    getFirestore,
    doc,
    getDoc,
    setDoc,
    onSnapshot,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


// =====================================
// FIREBASE CONFIGURATION
// =====================================

const firebaseConfig = {
    apiKey: "AIzaSyCR0YlJaYWNmc1gX02vDeTOEGAfBLE8hB4",
    authDomain: "cloth-maintain-bfe94.firebaseapp.com",
    projectId: "cloth-maintain-bfe94",
    storageBucket: "cloth-maintain-bfe94.firebasestorage.app",
    messagingSenderId: "1034852664295",
    appId: "1:1034852664295:web:e9a5c5609e2a9d2962f342",
    measurementId: "G-XFHTM4HQN6"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

console.log("Firebase Connected Successfully!");

const STORAGE_KEY = "dressCaringData";
const APP_DATA_REF = doc(db, "dressCaring", "main");


// =====================================
// CLOUDINARY CONFIGURATION
// =====================================

const CLOUDINARY_CLOUD_NAME = "i9utznfx";

const CLOUDINARY_UPLOAD_PRESET = "dress_caring_upload";

const CLOUDINARY_UPLOAD_URL =
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;


// =====================================
// DEFAULT DATA
// =====================================

const defaultData = {

    dresses: Array.from({ length: 20 }, (_, i) => ({

        id: i + 1,

        name: `Dress #${String(i + 1).padStart(2, "0")}`,

        emoji: "👔",

        color: [
            "#e9e9e9",
            "#333333",
            "#8b394c",
            "#78845b",
            "#75a9d7",
            "#263d5d",
            "#999999",
            "#d8c4a0"
        ][i % 8],

        lastWorn: null,

        imageURL: "",

        imagePublicId: ""

    })),

    history: [],

    selectedId: null,

    mode: "auto"

};

let data = structuredClone(defaultData);

let firebaseReady = false;

let applyingRemoteData = false;


// =====================================
// SAVE DATA
// =====================================

function saveData() {

    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(data)
    );

    if (!firebaseReady || applyingRemoteData) return;

    setDoc(APP_DATA_REF, {

        ...data,

        updatedAt: serverTimestamp()

    }).catch(error => {

        console.error("Firebase save error:", error);

        alert("Firebase sync failed. Check your internet connection.");

    });

}


// =====================================
// LOAD DATA
// =====================================

async function initializeData() {

    try {

        const snapshot = await getDoc(APP_DATA_REF);

        if (snapshot.exists()) {

            const cloudData = snapshot.data();

            data = {

                dresses: Array.isArray(cloudData.dresses)
                    ? cloudData.dresses
                    : structuredClone(defaultData.dresses),

                history: Array.isArray(cloudData.history)
                    ? cloudData.history
                    : [],

                selectedId: cloudData.selectedId ?? null,

                mode: cloudData.mode === "manual"
                    ? "manual"
                    : "auto"

            };

        } else {

            let localData = null;

            try {

                localData = JSON.parse(
                    localStorage.getItem(STORAGE_KEY)
                );

            } catch (error) {

                console.warn(error);

            }

            data = localData &&
                Array.isArray(localData.dresses) &&
                Array.isArray(localData.history)
                    ? localData
                    : structuredClone(defaultData);

            await setDoc(APP_DATA_REF, {

                ...data,

                updatedAt: serverTimestamp()

            });

        }


        if (!data.dresses.some(d => d.id === data.selectedId)) {

            const next = data.mode === "auto"
                ? getNextDress()
                : data.dresses[0];

            data.selectedId = next ? next.id : null;

        }

        firebaseReady = true;

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(data)
        );

        render();

        await setDoc(APP_DATA_REF, {

            ...data,

            updatedAt: serverTimestamp()

        });


        // REAL-TIME FIREBASE SYNC

        onSnapshot(APP_DATA_REF, snapshot => {

            if (!snapshot.exists()) return;

            const cloudData = snapshot.data();

            applyingRemoteData = true;

            data = {

                dresses: Array.isArray(cloudData.dresses)
                    ? cloudData.dresses
                    : [],

                history: Array.isArray(cloudData.history)
                    ? cloudData.history
                    : [],

                selectedId: cloudData.selectedId ?? null,

                mode: cloudData.mode === "manual"
                    ? "manual"
                    : "auto"

            };

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(data)
            );

            render();

            applyingRemoteData = false;

        }, error => {

            console.error("Firebase sync error:", error);

        });


        console.log("Dress Caring loaded successfully!");

    } catch (error) {

        console.error("Firebase loading error:", error);

        alert("Could not load Firebase data. Check your connection and rules.");

        try {

            const saved = JSON.parse(
                localStorage.getItem(STORAGE_KEY)
            );

            if (
                saved &&
                Array.isArray(saved.dresses) &&
                Array.isArray(saved.history)
            ) {

                data = saved;

            }

        } catch (localError) {

            data = structuredClone(defaultData);

        }

        render();

    }

}


// =====================================
// DATE FUNCTIONS
// =====================================

function today() {

    const d = new Date();

    const year = d.getFullYear();

    const month = String(
        d.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        d.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;

}


function formatDate(date) {

    return new Date(
        date + "T00:00:00"
    ).toLocaleDateString("en-IN", {

        day: "2-digit",

        month: "short",

        year: "numeric"

    });

}


// =====================================
// AUTOMATIC ROTATION
// =====================================

function getNextDress() {

    if (!data.dresses.length) return null;

    return [...data.dresses].sort((a, b) => {

        if (!a.lastWorn && b.lastWorn) return -1;

        if (a.lastWorn && !b.lastWorn) return 1;

        if (a.lastWorn !== b.lastWorn) {

            return (a.lastWorn || "").localeCompare(
                b.lastWorn || ""
            );

        }

        return a.id - b.id;

    })[0];

}


function selectDress(id) {

    const dress = data.dresses.find(
        d => d.id === id
    );

    if (!dress) return;

    data.selectedId = id;

    saveData();

    render();

}


// =====================================
// TODAY'S DRESS
// =====================================

function renderToday() {

    const dress = data.dresses.find(
        d => d.id === data.selectedId
    );

    const image = document.getElementById("todayImage");

    if (!dress) {

        image.textContent = "👔";

        document.getElementById("todayName").textContent =
            "No dresses available";

        document.getElementById("todayNumber").textContent =
            "Add a dress to get started";

        document.getElementById("wearBtn").disabled = true;

        return;

    }

    document.getElementById("wearBtn").disabled = false;

    image.style.background = dress.color;

    image.innerHTML = "";

    if (dress.imageURL) {

        const photo = document.createElement("img");

        photo.src = dress.imageURL;

        photo.alt = dress.name;

        image.appendChild(photo);

    } else {

        image.textContent = dress.emoji || "👔";

    }

    document.getElementById("todayName").textContent =
        dress.name;

    document.getElementById("todayNumber").textContent =
        "Last worn: " +
        (
            dress.lastWorn
                ? formatDate(dress.lastWorn)
                : "Never worn"
        );

}


// =====================================
// DRESS GRID
// =====================================

function renderDresses() {

    const grid = document.getElementById("dressGrid");

    grid.innerHTML = "";

    data.dresses.forEach(dress => {

        const card = document.createElement("div");

        card.className = "dress-card";

        if (dress.id === data.selectedId) {

            card.classList.add("selected");

        }


        // DRESS IMAGE

        const icon = document.createElement("div");

        icon.className = "dress-icon";

        icon.style.background = dress.color;

        if (dress.imageURL) {

            const photo = document.createElement("img");

            photo.src = dress.imageURL;

            photo.alt = dress.name;

            photo.loading = "lazy";

            icon.appendChild(photo);

        } else {

            icon.textContent = dress.emoji || "👔";

        }


        // DRESS NAME

        const name = document.createElement("h4");

        name.textContent = dress.name;


        // LAST WORN STATUS

        const status = document.createElement("p");

        status.textContent = dress.lastWorn
            ? "Worn: " + formatDate(dress.lastWorn)
            : "Not worn yet";


        // PHOTO BUTTON

        const photoButton = document.createElement("button");

        photoButton.className = "photo-btn";

        photoButton.type = "button";

        photoButton.dataset.dressId = String(dress.id);

        photoButton.textContent = dress.imageURL
            ? "✏️ Change Photo"
            : "＋ Add Photo";

        photoButton.addEventListener("click", event => {

            event.stopPropagation();

            chooseDressPhoto(dress.id);

        });


        // DELETE BUTTON

        const deleteButton = document.createElement("button");

        deleteButton.className = "delete-btn";

        deleteButton.textContent = "×";

        deleteButton.title = "Delete dress";

        deleteButton.addEventListener("click", event => {

            event.stopPropagation();

            deleteDress(dress.id);

        });


        card.append(

            icon,

            name,

            status,

            photoButton,

            deleteButton

        );


        card.addEventListener("click", () => {

            if (data.mode === "manual") {

                selectDress(dress.id);

            } else {

                alert("Switch to Manual mode to choose a dress.");

            }

        });

        grid.appendChild(card);

    });


    document.getElementById("totalDresses").textContent =
        data.dresses.length;

    document.getElementById("dressHeadingCount").textContent =
        data.dresses.length;

}


// =====================================
// STATISTICS
// =====================================

function renderStats() {

    const wornIds = new Set(
        data.history.map(item => item.dressId)
    );

    const worn = wornIds.size;

    const total = data.dresses.length;

    const progress = total
        ? Math.round((worn / total) * 100)
        : 0;

    document.getElementById("wornCount").textContent = worn;

    document.getElementById("progress").textContent =
        progress + "%";

    document.getElementById("statWorn").textContent = worn;

    document.getElementById("statProgress").textContent =
        progress + "%";

    document.getElementById("remaining").textContent =
        Math.max(0, total - worn);

}


// =====================================
// HISTORY
// =====================================

function renderHistory() {

    const list = document.getElementById("historyList");

    list.innerHTML = "";

    if (!data.history.length) {

        list.innerHTML = `
            <p class="empty-history">
                No usage history yet.
            </p>
        `;

        return;

    }

    data.history.forEach((item, index) => {

        const row = document.createElement("div");

        row.className = "history-item";

        const emoji = document.createElement("span");

        emoji.className = "history-emoji";

        emoji.textContent = item.emoji || "👔";

        const details = document.createElement("div");

        const date = document.createElement("strong");

        date.textContent = formatDate(item.date);

        const name = document.createElement("p");

        name.textContent = item.name;

        details.append(date, name);


        // HISTORY ACTIONS

        const actions = document.createElement("div");

        actions.className = "history-actions";


        // EDIT HISTORY

        const editBtn = document.createElement("button");

        editBtn.className = "edit-history";

        editBtn.textContent = "✏️";

        editBtn.title = "Edit History";

        editBtn.onclick = () => editHistory(index);


        // DELETE HISTORY

        const deleteBtn = document.createElement("button");

        deleteBtn.className = "delete-history";

        deleteBtn.textContent = "🗑️";

        deleteBtn.title = "Delete History";

        deleteBtn.onclick = () => deleteHistory(index);


        actions.append(editBtn, deleteBtn);

        row.append(emoji, details, actions);

        list.appendChild(row);

    });

}


// =====================================
// EDIT HISTORY
// =====================================

function editHistory(index) {

    const item = data.history[index];

    if (!item) return;

    const newName = prompt(
        "Edit dress name:",
        item.name
    );

    if (newName === null || !newName.trim()) return;

    const newDate = prompt(
        "Edit date (YYYY-MM-DD):",
        item.date
    );

    if (newDate === null) return;

    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(newDate) ||
        !Number.isFinite(Date.parse(newDate + "T00:00:00"))
    ) {

        alert("Please enter a valid date.");

        return;

    }

    item.name = newName.trim();

    item.date = newDate;

    const dress = data.dresses.find(
        d => d.id === item.dressId
    );

    if (dress) {

        const relatedDates = data.history
            .filter(h => h.dressId === dress.id)
            .map(h => h.date)
            .sort();

        dress.lastWorn = relatedDates.length
            ? relatedDates[relatedDates.length - 1]
            : null;

    }

    saveData();

    render();

    alert("History updated successfully!");

}


// =====================================
// DELETE HISTORY
// =====================================

function deleteHistory(index) {

    if (!confirm("Are you sure you want to delete this history?")) {
        return;
    }

    const deletedItem = data.history[index];

    if (!deletedItem) return;

    data.history.splice(index, 1);

    const dress = data.dresses.find(
        d => d.id === deletedItem.dressId
    );

    if (dress) {

        const relatedDates = data.history
            .filter(h => h.dressId === dress.id)
            .map(h => h.date)
            .sort();

        dress.lastWorn = relatedDates.length
            ? relatedDates[relatedDates.length - 1]
            : null;

    }

    saveData();

    render();

    alert("History deleted successfully!");

}


// =====================================
// WEAR TODAY
// =====================================

document.getElementById("wearBtn").addEventListener("click", () => {

    const dress = data.dresses.find(
        d => d.id === data.selectedId
    );

    if (!dress) return;

    if (dress.lastWorn === today()) {

        alert("You have already marked this dress as worn today!");

        return;

    }

    dress.lastWorn = today();

    data.history.unshift({

        dressId: dress.id,

        name: dress.name,

        emoji: dress.emoji,

        date: today()

    });

    data.history = data.history.slice(0, 100);

    if (data.mode === "auto") {

        const next = getNextDress();

        data.selectedId = next ? next.id : null;

    }

    saveData();

    render();

    alert("Great! Your dress usage has been saved.");

});


// =====================================
// AUTOMATIC MODE
// =====================================

document.getElementById("autoBtn").addEventListener("click", () => {

    data.mode = "auto";

    const next = getNextDress();

    data.selectedId = next ? next.id : null;

    saveData();

    render();

});


// =====================================
// MANUAL MODE
// =====================================

document.getElementById("manualBtn").addEventListener("click", () => {

    data.mode = "manual";

    saveData();

    render();

});


function renderMode() {

    document.getElementById("autoBtn").classList.toggle(
        "active",
        data.mode === "auto"
    );

    document.getElementById("manualBtn").classList.toggle(
        "active",
        data.mode === "manual"
    );

}


// =====================================
// ADD NEW DRESS
// =====================================

document.getElementById("addBtn").addEventListener("click", () => {

    const name = prompt("Enter your dress name:");

    if (!name || !name.trim()) return;

    const cleanName = name.trim();

    const id = Math.max(
        0,
        ...data.dresses.map(d => d.id)
    ) + 1;

    const colors = [
        "#e9e9e9",
        "#333333",
        "#8b394c",
        "#78845b",
        "#75a9d7",
        "#263d5d",
        "#999999",
        "#d8c4a0"
    ];

    data.dresses.push({

        id,

        name: cleanName,

        emoji: "👔",

        color: colors[(id - 1) % colors.length],

        lastWorn: null,

        imageURL: "",

        imagePublicId: ""

    });

    if (!data.selectedId) {

        data.selectedId = id;

    }

    saveData();

    render();

    if (confirm("Dress added! Would you like to add a shirt photo now?")) {

        chooseDressPhoto(id);

    }

});


// =====================================
// CLOUDINARY PHOTO UPLOAD AND EDIT
// =====================================

const shirtImageInput = document.getElementById("shirtImageInput");

let photoTargetDressId = null;

let photoUploadInProgress = false;


// OPEN FILE SELECTOR

function chooseDressPhoto(dressId) {

    if (photoUploadInProgress) {

        alert("A photo is uploading. Please wait.");

        return;

    }

    photoTargetDressId = dressId;

    shirtImageInput.value = "";

    shirtImageInput.click();

}


// UPLOAD / CHANGE PHOTO

shirtImageInput.addEventListener("change", async event => {

    const file = event.target.files?.[0];

    if (!file || photoTargetDressId === null) return;


    // IMAGE TYPE CHECK

    if (!file.type.startsWith("image/")) {

        alert("Please choose an image file.");

        photoTargetDressId = null;

        shirtImageInput.value = "";

        return;

    }


    // IMAGE SIZE CHECK

    if (file.size > 5 * 1024 * 1024) {

        alert("Please choose an image smaller than 5 MB.");

        photoTargetDressId = null;

        shirtImageInput.value = "";

        return;

    }


    const dressId = photoTargetDressId;

    const dress = data.dresses.find(
        d => d.id === dressId
    );

    if (!dress) return;

    photoUploadInProgress = true;


    // SHOW UPLOADING STATUS

    const photoButton = [
        ...document.querySelectorAll(".photo-btn")
    ].find(button =>
        button.dataset.dressId === String(dressId)
    );

    if (photoButton) {

        photoButton.disabled = true;

        photoButton.textContent = "Uploading...";

    }


    try {

        // SEND PHOTO TO CLOUDINARY

        const formData = new FormData();

        formData.append("file", file);

        formData.append(
            "upload_preset",
            CLOUDINARY_UPLOAD_PRESET
        );


        const response = await fetch(
            CLOUDINARY_UPLOAD_URL,
            {
                method: "POST",
                body: formData
            }
        );


        const result = await response.json();


        if (!response.ok) {

            console.error("Cloudinary error:", result);

            throw new Error(
                result?.error?.message ||
                `Upload failed (${response.status})`
            );

        }


        if (!result.secure_url) {

            throw new Error("Cloudinary did not return an image URL.");

        }


        // SAVE PHOTO URL TO FIREBASE

        dress.imageURL = result.secure_url;

        dress.imagePublicId = result.public_id || "";

        dress.imagePath = "";


        saveData();

        render();


        alert("Shirt photo uploaded / changed successfully!");


    } catch (error) {

        console.error("Cloudinary photo upload failed:", error);

        alert(
            "Photo upload failed: " +
            error.message +
            "\nCheck your Cloudinary Upload Preset."
        );

    } finally {

        photoUploadInProgress = false;

        photoTargetDressId = null;

        shirtImageInput.value = "";

        renderDresses();

    }

});


// =====================================
// DELETE DRESS
// =====================================

function deleteDress(id) {

    if (!confirm("Are you sure you want to delete this dress?")) {
        return;
    }

    // Remove the dress and its photo URL from Firestore.
    // Cloudinary asset deletion needs a server-side signed request.

    data.dresses = data.dresses.filter(
        d => d.id !== id
    );


    if (data.selectedId === id) {

        const next = data.mode === "auto"
            ? getNextDress()
            : data.dresses[0];

        data.selectedId = next
            ? next.id
            : null;

    }

    saveData();

    render();

}


// =====================================
// NAVIGATION
// =====================================

document.querySelectorAll(".nav-item").forEach(item => {

    item.addEventListener("click", () => {

        document.querySelectorAll(".nav-item").forEach(nav => {

            nav.classList.remove("active");

        });

        item.classList.add("active");

    });

});


// =====================================
// MENU BUTTON
// =====================================

document.getElementById("menuBtn").addEventListener("click", () => {

    alert("Welcome to Dress Caring!");

});


// =====================================
// MAIN RENDER
// =====================================

function render() {

    renderToday();

    renderDresses();

    renderStats();

    renderHistory();

    renderMode();

}


// =====================================
// CURRENT DATE
// =====================================

document.getElementById("currentDate").textContent =
    new Date().toLocaleDateString("en-IN", {

        weekday: "short",

        day: "numeric",

        month: "short",

        year: "numeric"

    });


// =====================================
// START APPLICATION
// =====================================

initializeData();