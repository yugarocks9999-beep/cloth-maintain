import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
    getFirestore,
    doc,
    getDoc,
    setDoc,
    onSnapshot,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

// FIREBASE CONFIGURATION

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

// DEFAULT DATA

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
        lastWorn: null
    })),

    history: [],
    selectedId: null,
    mode: "auto"
};

let data = structuredClone(defaultData);
let firebaseReady = false;
let applyingRemoteData = false;

// SAVE DATA TO FIREBASE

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

        console.error(
            "Could not save data to Firestore:",
            error
        );

        alert(
            "Firebase sync failed. Check your internet connection and Firestore Rules."
        );
    });
}

// LOAD DATA FROM FIREBASE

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
                console.warn("Could not read local backup:", error);
            }

            data =
                localData &&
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

        // REAL-TIME SYNC BETWEEN DEVICES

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

            console.error(
                "Firestore live sync error:",
                error
            );

        });

        console.log(
            "Dress Caring data loaded from Firebase successfully!"
        );

    } catch (error) {

        console.error(
            "Firebase data loading failed:",
            error
        );

        alert(
            "Could not load Firebase data. Check your internet connection, Firebase project and Firestore Rules."
        );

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

// DATE FUNCTIONS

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
    ).toLocaleDateString(
        "en-IN",
        {
            day: "2-digit",
            month: "short",
            year: "numeric"
        }
    );
}

// AUTOMATIC ROTATION

function getNextDress() {

    if (!data.dresses.length) return null;

    return [...data.dresses].sort((a, b) => {

        if (!a.lastWorn && b.lastWorn) return -1;

        if (a.lastWorn && !b.lastWorn) return 1;

        if (a.lastWorn !== b.lastWorn) {

            return (
                a.lastWorn || ""
            ).localeCompare(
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

// RENDER TODAY'S DRESS

function renderToday() {

    const dress = data.dresses.find(
        d => d.id === data.selectedId
    );

    const image = document.getElementById(
        "todayImage"
    );

    if (!dress) {

        image.textContent = "👔";

        document.getElementById(
            "todayName"
        ).textContent = "No dresses available";

        document.getElementById(
            "todayNumber"
        ).textContent = "Add a dress to get started";

        document.getElementById(
            "wearBtn"
        ).disabled = true;

        return;
    }

    document.getElementById(
        "wearBtn"
    ).disabled = false;

    image.textContent = dress.emoji;

    image.style.background = dress.color;

    document.getElementById(
        "todayName"
    ).textContent = dress.name;

    document.getElementById(
        "todayNumber"
    ).textContent =
        "Last worn: " +
        (
            dress.lastWorn
                ? formatDate(dress.lastWorn)
                : "Never worn"
        );
}

// RENDER DRESS GRID

function renderDresses() {

    const grid = document.getElementById(
        "dressGrid"
    );

    grid.innerHTML = "";

    data.dresses.forEach(dress => {

        const card = document.createElement("div");

        card.className = "dress-card";

        if (dress.id === data.selectedId) {
            card.classList.add("selected");
        }

        const icon = document.createElement("div");

        icon.className = "dress-icon";

        icon.style.background = dress.color;

        icon.textContent = dress.emoji;

        const name = document.createElement("h4");

        name.textContent = dress.name;

        const status = document.createElement("p");

        status.textContent = dress.lastWorn
            ? "Worn: " + formatDate(dress.lastWorn)
            : "Not worn yet";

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
            deleteButton
        );

        card.addEventListener("click", () => {

            if (data.mode === "manual") {

                selectDress(dress.id);

            } else {

                alert(
                    "Switch to Manual mode to choose a dress."
                );
            }

        });

        grid.appendChild(card);

    });

    document.getElementById(
        "totalDresses"
    ).textContent = data.dresses.length;

    document.getElementById(
        "dressHeadingCount"
    ).textContent = data.dresses.length;
}

// STATISTICS

function renderStats() {

    const wornIds = new Set(
        data.history.map(item => item.dressId)
    );

    const worn = wornIds.size;

    const total = data.dresses.length;

    const progress = total
        ? Math.round((worn / total) * 100)
        : 0;

    document.getElementById(
        "wornCount"
    ).textContent = worn;

    document.getElementById(
        "progress"
    ).textContent = progress + "%";

    document.getElementById(
        "statWorn"
    ).textContent = worn;

    document.getElementById(
        "statProgress"
    ).textContent = progress + "%";

    document.getElementById(
        "remaining"
    ).textContent = Math.max(
        0,
        total - worn
    );
}

// USAGE HISTORY

function renderHistory() {

    const list = document.getElementById(
        "historyList"
    );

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

        emoji.textContent = item.emoji;

        const details = document.createElement("div");

        const date = document.createElement("strong");

        date.textContent = formatDate(item.date);

        const name = document.createElement("p");

        name.textContent = item.name;

        details.append(date, name);

        const actions = document.createElement("div");

        actions.className = "history-actions";

        const editBtn = document.createElement("button");

        editBtn.className = "edit-history";

        editBtn.textContent = "✏️";

        editBtn.title = "Edit History";

        editBtn.onclick = () => editHistory(index);

        const deleteBtn = document.createElement("button");

        deleteBtn.className = "delete-history";

        deleteBtn.textContent = "🗑️";

        deleteBtn.title = "Delete History";

        deleteBtn.onclick = () => deleteHistory(index);

        actions.append(
            editBtn,
            deleteBtn
        );

        row.append(
            emoji,
            details,
            actions
        );

        list.appendChild(row);

    });
}

// EDIT HISTORY

function editHistory(index) {

    const item = data.history[index];

    if (!item) return;

    const newName = prompt(
        "Edit dress name:",
        item.name
    );

    if (
        newName === null ||
        !newName.trim()
    ) return;

    const newDate = prompt(
        "Edit date (YYYY-MM-DD):",
        item.date
    );

    if (newDate === null) return;

    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(newDate) ||
        !Number.isFinite(
            Date.parse(newDate + "T00:00:00")
        )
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

// DELETE HISTORY

function deleteHistory(index) {

    const confirmed = confirm(
        "Are you sure you want to delete this history?"
    );

    if (!confirmed) return;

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

// WEAR TODAY

document.getElementById(
    "wearBtn"
).addEventListener("click", () => {

    const dress = data.dresses.find(
        d => d.id === data.selectedId
    );

    if (!dress) return;

    if (dress.lastWorn === today()) {

        alert(
            "You have already marked this dress as worn today!"
        );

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

    alert(
        "Great! Your dress usage has been saved."
    );

});

// ROTATION MODES

document.getElementById(
    "autoBtn"
).addEventListener("click", () => {

    data.mode = "auto";

    const next = getNextDress();

    data.selectedId = next ? next.id : null;

    saveData();

    render();

});

document.getElementById(
    "manualBtn"
).addEventListener("click", () => {

    data.mode = "manual";

    saveData();

    render();

});

function renderMode() {

    document.getElementById(
        "autoBtn"
    ).classList.toggle(
        "active",
        data.mode === "auto"
    );

    document.getElementById(
        "manualBtn"
    ).classList.toggle(
        "active",
        data.mode === "manual"
    );
}

// ADD DRESS

document.getElementById(
    "addBtn"
).addEventListener("click", () => {

    const name = prompt(
        "Enter your dress name:"
    );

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

        lastWorn: null

    });

    if (!data.selectedId) {
        data.selectedId = id;
    }

    saveData();

    render();

});

// DELETE DRESS

function deleteDress(id) {

    const confirmed = confirm(
        "Are you sure you want to delete this dress?"
    );

    if (!confirmed) return;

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

// NAVIGATION

document.querySelectorAll(
    ".nav-item"
).forEach(item => {

    item.addEventListener("click", () => {

        document.querySelectorAll(
            ".nav-item"
        ).forEach(nav => {

            nav.classList.remove("active");

        });

        item.classList.add("active");

    });

});

// MENU BUTTON

document.getElementById(
    "menuBtn"
).addEventListener("click", () => {

    alert("Welcome to Dress Caring!");

});

// MAIN RENDER

function render() {

    renderToday();

    renderDresses();

    renderStats();

    renderHistory();

    renderMode();

}

// INITIALIZATION

document.getElementById(
    "currentDate"
).textContent = new Date().toLocaleDateString(
    "en-IN",
    {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    }
);

initializeData();