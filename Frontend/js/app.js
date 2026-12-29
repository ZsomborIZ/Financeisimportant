const API_URL = "https://localhost:7123/api";

// Bejelentkezés és munkamenet
let authToken = null;
let expirationTimer;
let loginForm;
let loginPanel;
let appPanel;

function logout() {
    authToken = null;
    clearTimeout(expirationTimer);
    location.reload();
}

async function authenticatedFetch(url, options = {}) {
    if (!authToken) throw new Error("Bejelentkezés szükséges.");
    const headers = new Headers(options.headers);
    headers.set("Authorization", `Bearer ${authToken}`);
    const response = await fetch(url, { ...options, headers });
    if (response.status === 401) logout();
    return response;
}

document.addEventListener("DOMContentLoaded", () => {
    loginForm = document.getElementById("loginForm") ||
        document.querySelector('input[type="password"]')?.closest("form");
    if (!loginForm) {
        console.error("A bejelentkezési űrlap nem található.");
        return;
    }
    loginPanel = document.getElementById("loginScreen") ||
        document.getElementById("loginPage") || loginForm.closest("body > div, body > section");
    appPanel = document.getElementById("appContainer") ||
        document.getElementById("appContent") || document.querySelector(".sidebar")?.parentElement;
    if (!loginPanel || !appPanel || appPanel === document.body || appPanel.contains(loginForm) || loginPanel.contains(appPanel)) {
        console.error("A bejelentkezési és alkalmazáskonténerek azonosítása sikertelen.");
        return;
    }
    appPanel.hidden = true;
    appPanel.style.display = "none";
    loginPanel.hidden = false;
    let logoutButton = document.getElementById("logoutButton") || document.getElementById("logoutBtn");
    if (!logoutButton) {
        logoutButton = document.createElement("button");
        logoutButton.type = "button";
        logoutButton.textContent = "Kijelentkezés";
        document.querySelector(".sidebar nav").appendChild(logoutButton);
    }
    logoutButton.addEventListener("click", logout);
    loginForm.addEventListener("submit", async event => {
        event.preventDefault();
        const username = (document.getElementById("loginUsername") || loginForm.querySelector('input[type="text"], input:not([type])')).value.trim();
        const passwordInput = loginForm.querySelector('input[type="password"]');
        const button = loginForm.querySelector('button[type="submit"]');
        if (button) button.disabled = true;
        const errorBox = document.getElementById("loginError");
        if (errorBox) { errorBox.textContent = ""; errorBox.hidden = true; }
        try {
            const response = await fetch(`${API_URL}/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password: passwordInput.value })
            });
            if (!response.ok) {
    switch (response.status) {
        case 400:
            throw new Error(
                "Érvénytelen bejelentkezési adatok."
            );

        case 401:
            throw new Error(
                "Hibás felhasználónév vagy jelszó."
            );

        case 429:
            throw new Error(
                "Túl sok bejelentkezési próbálkozás. Kérjük, várj egy percet!"
            );

        default:
            throw new Error(
                "A bejelentkezés sikertelen. Próbáld újra később!"
            );
    }
}
            const data = await response.json();
            if (!data.token) throw new Error("A szerver nem küldött tokent.");
            const expires = Date.parse(data.expiresAt);
            if (!Number.isFinite(expires) || expires <= Date.now()) throw new Error("Érvénytelen tokenlejárat.");
            authToken = data.token;
            expirationTimer = setTimeout(logout, expires - Date.now());
            loginForm.reset();
            loginPanel.hidden = true;
            loginPanel.style.display = "none";
            appPanel.hidden = false;
            appPanel.style.removeProperty("display");
            showPage("dashboard");
        } catch (error) {
            if (errorBox) { errorBox.textContent = error.message; errorBox.hidden = false; }
            else alert(error.message);
        } finally {
            passwordInput.value = "";
            if (button) button.disabled = false;
        }
    });
});


async function fetchData(endpoint) {
    const response = await authenticatedFetch(`${API_URL}/${endpoint}`);

    if (!response.ok) {
        throw new Error(`HTTP hiba: ${response.status}`);
    }

    return await response.json();
}

async function loadDashboard() {
    try {
        const [clients, tasks] = await Promise.all([
            fetchData("clients"),
            fetchData("tasks")
        ]);

        const activeClients = clients.filter(
            client => client.isActive
        );

        const pendingTasks = tasks.filter(
            task => task.status !== "Completed"
        );

        const monthlyRevenue = activeClients.reduce(
            (sum, client) => sum + Number(client.monthlyFee || 0),
            0
        );

        document.getElementById("totalClients").textContent =
            clients.length;

        document.getElementById("activeClients").textContent =
            activeClients.length;

        document.getElementById("pendingTasks").textContent =
            pendingTasks.length;

        document.getElementById("monthlyRevenue").textContent =
            monthlyRevenue.toLocaleString("hu-HU") + " Ft";

        const upcomingTasks = pendingTasks
            .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
            .slice(0, 5);

        const tableBody = document.getElementById("upcomingTasks");

        tableBody.replaceChildren();

        const priorities = {
            Low: "Alacsony",
            Normal: "Normál",
            High: "Magas"
        };

        const statuses = {
            Pending: "Függőben",
            InProgress: "Folyamatban",
            Completed: "Elkészült"
        };

        upcomingTasks.forEach(task => {
            const client = clients.find(
                client => client.id === task.clientId
            );

            const row = document.createElement("tr");

            const values = [
                task.title,
                client ? client.name : "Ismeretlen ügyfél",
                new Date(task.dueDate).toLocaleDateString("hu-HU"),
                priorities[task.priority] || task.priority,
                statuses[task.status] || task.status
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            tableBody.appendChild(row);
        });

        if (upcomingTasks.length === 0) {
            const row = tableBody.insertRow();
            const cell = row.insertCell();

            cell.colSpan = 5;
            cell.textContent = "Nincs nyitott feladat.";
        }

    } catch (error) {
        console.error("Adatbetöltési hiba:", error);

        alert("Nem sikerült betölteni az adatokat. Ellenőrizd a backendet!");
    }
}




// Ügyféladatok tárolása

let allClients = [];

// Ügyfelek betöltése

async function loadClients() {
    try {
        allClients = await fetchData("clients");
        renderClients();
    } catch (error) {
        console.error("Ügyfélbetöltési hiba:", error);
        alert("Nem sikerült betölteni az ügyfeleket.");
    }
}

// Ügyfelek megjelenítése és szűrése

function renderClients() {
    const search = document
        .getElementById("clientSearch")
        .value.trim().toLowerCase();

    const status = document
        .getElementById("clientStatusFilter").value;

    const filteredClients = allClients.filter(client => {
        const matchesSearch =
            client.name.toLowerCase().includes(search) ||
            (client.taxNumber || "").toLowerCase().includes(search);

        const matchesStatus =
            status === "all" ||
            (status === "active" && client.isActive) ||
            (status === "inactive" && !client.isActive);

        return matchesSearch && matchesStatus;
    });

    const tableBody = document.getElementById("clientsTable");

    tableBody.replaceChildren();

    filteredClients.forEach(client => {
        const row = tableBody.insertRow();

        const values = [
            client.name,
            client.taxNumber || "–",
            client.businessType,
            client.taxType,
            Number(client.monthlyFee || 0)
                .toLocaleString("hu-HU") + " Ft"
        ];

        values.forEach(value => {
            const cell = row.insertCell();
            cell.textContent = value;
        });

        // Ügyfél állapota

        const statusCell = row.insertCell();
        const badge = document.createElement("span");

        badge.className = client.isActive
            ? "status-badge status-active"
            : "status-badge status-inactive";

        badge.textContent = client.isActive
            ? "Aktív"
            : "Inaktív";

        statusCell.appendChild(badge);

        // Műveleti gombok előkészítése

        const actionCell = row.insertCell();

        const editButton = document.createElement("button");

        editButton.className = "action-button edit-button";
        editButton.textContent = "Szerkesztés";
        editButton.addEventListener("click", () => {
    editClient(client);
});

        const deleteButton = document.createElement("button");

        deleteButton.className = "action-button delete-button";
        deleteButton.textContent = "Törlés";
        deleteButton.addEventListener("click", () => {
    deleteClient(client);
});

        actionCell.appendChild(editButton);
        actionCell.appendChild(deleteButton);
    });

    if (filteredClients.length === 0) {
        const row = tableBody.insertRow();
        const cell = row.insertCell();

        cell.colSpan = 7;
        cell.textContent = "Nincs találat.";
    }

    document.getElementById("clientCount").textContent =
        filteredClients.length + " ügyfél megjelenítve";
}

// Oldalak közötti navigáció

function showPage(pageId) {
    document.querySelectorAll(".page").forEach(page => {
        page.hidden = page.id !== pageId;
    });

    document.querySelectorAll(".sidebar nav button").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === pageId
        );
    });

    if (pageId === "dashboard") loadDashboard();

    if (pageId === "clients") {
        loadClients();
    }

if (pageId === "tasks") {
    loadTasks();
}

   if (pageId === "deadlines") {
    loadDeadlines();
}
}

// Eseménykezelők

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".sidebar nav button[data-page]")
        .forEach(button => {
            button.addEventListener("click", () => {
                showPage(button.dataset.page);
            });
        });

    document.getElementById("clientSearch")
        ?.addEventListener("input", renderClients);

    document.getElementById("clientStatusFilter")
        ?.addEventListener("change", renderClients);
});

// Új ügyfél felvételére szolgáló ablak

function openClientModal() {
    document.getElementById("clientForm").reset();

    document.getElementById("clientId").value = "";

    document.getElementById("clientModalTitle").textContent =
        "Új ügyfél felvétele";

    document.getElementById("clientModal").showModal();
}

// Felugró ablak bezárása

function closeClientModal() {
    document.getElementById("clientModal").close();
}

// Ügyfélűrlap eseménykezelői

document.addEventListener("DOMContentLoaded", () => {

    document.getElementById("addClientButton")
        .addEventListener("click", openClientModal);

    document.getElementById("closeClientModal")
        .addEventListener("click", closeClientModal);

    document.getElementById("cancelClientModal")
        .addEventListener("click", closeClientModal);

    document.getElementById("clientForm")
    .addEventListener("submit", saveClient);

});

// Új ügyfél mentése az adatbázisba

async function saveClient(event) {
    event.preventDefault();

    const clientId = document.getElementById("clientId").value;
    const isEditing = clientId !== "";

    const client = {
        name: document.getElementById("clientName").value.trim(),
        taxNumber: document.getElementById("clientTaxNumber").value.trim() || null,
        phone: document.getElementById("clientPhone").value.trim() || null,
        email: document.getElementById("clientEmail").value.trim() || null,
        address: document.getElementById("clientAddress").value.trim() || null,
        businessType: document.getElementById("clientBusinessType").value,
        taxType: document.getElementById("clientTaxType").value,
        monthlyFee: Number(document.getElementById("clientMonthlyFee").value),
        isActive: document.getElementById("clientIsActive").checked
    };

    if (!client.name) {
        alert("Az ügyfél neve kötelező!");
        return;
    }

    const submitButton = event.target.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;

    try {
const url = isEditing
    ? `${API_URL}/clients/${clientId}`
    : `${API_URL}/clients`;

const response = await authenticatedFetch(url, {
    method: isEditing ? "PUT" : "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(client)
        });

        if (!response.ok) {
            throw new Error(`HTTP hiba: ${response.status}`);
        }

        closeClientModal();

        await loadClients();
        await loadDashboard();

        alert(isEditing
    ? "Az ügyfél sikeresen módosítva!"
    : "Az ügyfél sikeresen rögzítve!");

    } catch (error) {
        console.error("Mentési hiba:", error);
        alert("Nem sikerült menteni az ügyfelet.");
    } finally {
        submitButton.disabled = false;
    }
}

// Meglévő ügyfél szerkesztése

function editClient(client) {

    document.getElementById("clientForm").reset();

    document.getElementById("clientModalTitle").textContent =
        "Ügyfél szerkesztése";

    document.getElementById("clientId").value = client.id;

    document.getElementById("clientName").value = client.name;

    document.getElementById("clientTaxNumber").value =
        client.taxNumber || "";

    document.getElementById("clientPhone").value =
        client.phone || "";

    document.getElementById("clientEmail").value =
        client.email || "";

    document.getElementById("clientAddress").value =
        client.address || "";

    document.getElementById("clientBusinessType").value =
        client.businessType;

    document.getElementById("clientTaxType").value =
        client.taxType;

    document.getElementById("clientMonthlyFee").value =
        client.monthlyFee;

    document.getElementById("clientIsActive").checked =
        client.isActive;

    document.getElementById("clientModal").showModal();
}

// Ügyfél törlése

async function deleteClient(client) {

    const confirmed = confirm(
        `Biztosan törölni szeretnéd a következő ügyfelet?\n\n${client.name}\n\nEz a művelet nem vonható vissza!`
    );

    if (!confirmed) {
        return;
    }

    try {
        const response = await authenticatedFetch(
            `${API_URL}/clients/${client.id}`,
            {
                method: "DELETE"
            }
        );

        if (!response.ok) {
            throw new Error(`HTTP hiba: ${response.status}`);
        }

        await loadClients();
        await loadDashboard();

        alert("Az ügyfél sikeresen törölve!");

    } catch (error) {
        console.error("Törlési hiba:", error);
        alert("Nem sikerült törölni az ügyfelet.");
    }
}

// Feladatkezelő

let allTasks = [];
let taskClients = [];

const taskPriorities = {
    Low: "Alacsony",
    Normal: "Normál",
    High: "Magas"
};

const taskStatuses = {
    Pending: "Függőben",
    InProgress: "Folyamatban",
    Completed: "Elkészült"
};

// Feladatok és ügyfelek betöltése

async function loadTasks() {
    try {
        [allTasks, taskClients] = await Promise.all([
            fetchData("tasks"),
            fetchData("clients")
        ]);

        renderTasks();
document.getElementById("addTaskButton").disabled = false;

    } catch (error) {
        console.error("Feladatbetöltési hiba:", error);
        alert("Nem sikerült betölteni a feladatokat.");
    }
}

// Feladatok megjelenítése és szűrése

function renderTasks() {

    const search = document.getElementById("taskSearch")
        .value.trim().toLowerCase();

    const status = document.getElementById("taskStatusFilter").value;

    const priority = document.getElementById("taskPriorityFilter").value;

    const filteredTasks = allTasks.filter(task => {

        const client = taskClients.find(
            client => client.id === task.clientId
        );

        const clientName = client ? client.name : "";

        const matchesSearch =
            task.title.toLowerCase().includes(search) ||
            clientName.toLowerCase().includes(search);

        const matchesStatus =
            status === "all" || task.status === status;

        const matchesPriority =
            priority === "all" || task.priority === priority;

        return matchesSearch && matchesStatus && matchesPriority;
    });

    const tableBody = document.getElementById("tasksTable");

    tableBody.replaceChildren();

    filteredTasks.sort(
        (a, b) => new Date(a.dueDate) - new Date(b.dueDate)
    );

    filteredTasks.forEach(task => {

        const client = taskClients.find(
            client => client.id === task.clientId
        );

        const row = tableBody.insertRow();

        const values = [
            task.title,
            client ? client.name : "Ismeretlen ügyfél",
            new Date(task.dueDate).toLocaleDateString("hu-HU"),
            taskPriorities[task.priority] || task.priority,
            taskStatuses[task.status] || task.status
        ];

        values.forEach(value => {
            const cell = row.insertCell();
            cell.textContent = value;
        });

        const actionCell = row.insertCell();

        const editButton = document.createElement("button");
        editButton.className = "action-button edit-button";
        editButton.textContent = "Szerkesztés";
        editButton.addEventListener("click", () => {
    editTask(task);
});

        const deleteButton = document.createElement("button");
        deleteButton.className = "action-button delete-button";
        deleteButton.textContent = "Törlés";
        deleteButton.addEventListener("click", () => {
    deleteTask(task);
});

        actionCell.appendChild(editButton);
        actionCell.appendChild(deleteButton);
    });

    if (filteredTasks.length === 0) {
        const row = tableBody.insertRow();
        const cell = row.insertCell();

        cell.colSpan = 6;
        cell.textContent = "Nincs találat.";
    }

    document.getElementById("taskCount").textContent =
        filteredTasks.length + " feladat megjelenítve";
}

// Feladatkereső és szűrők eseménykezelése

document.addEventListener("DOMContentLoaded", () => {

    document.getElementById("taskSearch")
        .addEventListener("input", renderTasks);

    document.getElementById("taskStatusFilter")
        .addEventListener("change", renderTasks);

    document.getElementById("taskPriorityFilter")
        .addEventListener("change", renderTasks);

});

// Ügyfelek betöltése a feladatűrlapba

function populateTaskClients() {

    const select = document.getElementById("taskClient");

    select.replaceChildren();

    const placeholder = document.createElement("option");

    placeholder.value = "";
    placeholder.textContent = "Válassz ügyfelet!";

    select.appendChild(placeholder);

    taskClients.forEach(client => {

        const option = document.createElement("option");

        option.value = client.id;
        option.textContent = client.name;

        select.appendChild(option);
    });
}

// Új feladat ablak megnyitása

function openTaskModal() {

    document.getElementById("taskForm").reset();

    document.getElementById("taskId").value = "";

    document.getElementById("taskModalTitle").textContent =
        "Új feladat létrehozása";

    populateTaskClients();

    document.getElementById("taskModal").showModal();
}

// Feladatablak bezárása

function closeTaskModal() {

    document.getElementById("taskModal").close();
}

// Feladatűrlap eseménykezelői

document.addEventListener("DOMContentLoaded", () => {

    document.getElementById("addTaskButton")
        .addEventListener("click", openTaskModal);

    document.getElementById("closeTaskModal")
        .addEventListener("click", closeTaskModal);

    document.getElementById("cancelTaskModal")
        .addEventListener("click", closeTaskModal);

  document.getElementById("taskForm")
    .addEventListener("submit", saveTask);
        

});

// Feladat mentése az adatbázisba

async function saveTask(event) {

    event.preventDefault();

    const task = {
        clientId: Number(
            document.getElementById("taskClient").value
        ),

        title: document.getElementById("taskTitle")
            .value.trim(),

        description: document.getElementById("taskDescription")
            .value.trim() || null,

        dueDate: document.getElementById("taskDueDate").value,

        priority: document.getElementById("taskPriority").value,

        status: document.getElementById("taskStatus").value
    };

    if (!task.title || task.title.length > 150) {
        alert("A feladat neve 1–150 karakter lehet!");
        return;
    }

    if (!task.clientId || !task.dueDate) {
        alert("Az ügyfél és a határidő megadása kötelező!");
        return;
    }

    const submitButton = event.target.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;

    try {

        const taskId = document.getElementById("taskId").value;

const isEditing = taskId !== "";

const url = isEditing
    ? `${API_URL}/tasks/${taskId}`
    : `${API_URL}/tasks`;

const response = await authenticatedFetch(url, {
    method: isEditing ? "PUT" : "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(task)
        });

        if (!response.ok) {
            const errorDetails = await response.text();

            throw new Error(
                `HTTP hiba: ${response.status} - ${errorDetails}`
            );
        }

        closeTaskModal();

        await loadTasks();
        await loadDashboard();

        alert(isEditing
    ? "A feladat sikeresen módosítva!"
    : "A feladat sikeresen rögzítve!");

    } catch (error) {

        console.error("Feladatmentési hiba:", error);

        alert("Nem sikerült menteni a feladatot.");

    } finally {

        submitButton.disabled = false;
    }
}

// Meglévő feladat szerkesztése

function editTask(task) {

    document.getElementById("taskForm").reset();

    populateTaskClients();

    document.getElementById("taskModalTitle").textContent =
        "Feladat szerkesztése";

    document.getElementById("taskId").value = task.id;

    document.getElementById("taskTitle").value = task.title;

    document.getElementById("taskClient").value = task.clientId;

    document.getElementById("taskDescription").value =
        task.description || "";

    document.getElementById("taskDueDate").value =
        task.dueDate.substring(0, 10);

    document.getElementById("taskPriority").value =
        task.priority;

    document.getElementById("taskStatus").value =
        task.status;

    document.getElementById("taskModal").showModal();
}

// Feladat törlése

async function deleteTask(task) {

    const confirmed = confirm(
        `Biztosan törölni szeretnéd a következő feladatot?\n\n${task.title}`
    );

    if (!confirmed) {
        return;
    }

    try {

        const response = await authenticatedFetch(
            `${API_URL}/tasks/${task.id}`,
            {
                method: "DELETE"
            }
        );

        if (!response.ok) {
            throw new Error(`HTTP hiba: ${response.status}`);
        }

        await loadTasks();
        await loadDashboard();

        alert("A feladat sikeresen törölve!");

    } catch (error) {

        console.error("Feladattörlési hiba:", error);

        alert("Nem sikerült törölni a feladatot.");
    }
}

// Határidőkezelés

let deadlineTasks = [];

// Hátralévő napok kiszámítása

function getRemainingDays(dueDate) {

    const today = new Date();

    const currentDay = Date.UTC(
        today.getFullYear(),
        today.getMonth(),
        today.getDate()
    );

    const dueDay = Date.parse(
        dueDate.substring(0, 10)
    );

    return Math.round(
        (dueDay - currentDay) / 86400000
    );
}

// Határidők kategorizálása

function getDeadlineCategory(days) {

    if (days < 0) return "overdue";
    if (days <= 7) return "urgent";
    if (days <= 30) return "upcoming";

    return "later";
}

// Határidők betöltése

async function loadDeadlines() {

    try {

        const [clients, tasks] = await Promise.all([
            fetchData("clients"),
            fetchData("tasks")
        ]);

        deadlineTasks = tasks
            .filter(task =>
                task.status !== "Completed" && task.dueDate
            )
            .map(task => {

                const client = clients.find(
                    client => client.id === task.clientId
                );

                const days = getRemainingDays(task.dueDate);

                return {
                    ...task,
                    clientName: client
                        ? client.name
                        : "Ismeretlen ügyfél",
                    remainingDays: days,
                    category: getDeadlineCategory(days)
                };
            })
            .sort((a, b) =>
                a.remainingDays - b.remainingDays
            );

        document.getElementById("overdueCount").textContent =
            deadlineTasks.filter(t => t.category === "overdue").length;

        document.getElementById("urgentCount").textContent =
            deadlineTasks.filter(t => t.category === "urgent").length;

        document.getElementById("upcomingCount").textContent =
            deadlineTasks.filter(t => t.category === "upcoming").length;

        document.getElementById("laterCount").textContent =
            deadlineTasks.filter(t => t.category === "later").length;

        renderDeadlines();

    } catch (error) {

        console.error("Határidőbetöltési hiba:", error);

        alert("Nem sikerült betölteni a határidőket.");
    }
}

// Határidők megjelenítése

function renderDeadlines() {

    const search = document.getElementById("deadlineSearch")
        .value.trim().toLowerCase();

    const filter = document.getElementById("deadlineFilter").value;

    const filtered = deadlineTasks.filter(task => {

        const matchesSearch =
            task.title.toLowerCase().includes(search) ||
            task.clientName.toLowerCase().includes(search);

        const matchesCategory =
            filter === "all" || task.category === filter;

        return matchesSearch && matchesCategory;
    });

    const tableBody = document.getElementById("deadlinesTable");

    tableBody.replaceChildren();

    const priorities = {
        Low: "Alacsony",
        Normal: "Normál",
        High: "Magas"
    };

    const statuses = {
        Pending: "Függőben",
        InProgress: "Folyamatban",
        Completed: "Elkészült"
    };

    filtered.forEach(task => {

        const row = tableBody.insertRow();

        let remainingText;

        if (task.remainingDays < 0) {
            remainingText =
                Math.abs(task.remainingDays) + " napja lejárt";
        } else if (task.remainingDays === 0) {
            remainingText = "Ma esedékes";
        } else {
            remainingText = task.remainingDays + " nap";
        }

        const values = [
            task.title,
            task.clientName,
            new Date(task.dueDate).toLocaleDateString("hu-HU"),
            remainingText,
            priorities[task.priority] || task.priority,
            statuses[task.status] || task.status
        ];

        values.forEach((value, index) => {

            const cell = row.insertCell();

            cell.textContent = value;

            if (index === 3) {
                cell.className =
                    "deadline-" + task.category;
            }
        });
    });

    if (filtered.length === 0) {

        const row = tableBody.insertRow();
        const cell = row.insertCell();

        cell.colSpan = 6;
        cell.textContent = "Nincs találat.";
    }

    document.getElementById("deadlineCount").textContent =
        filtered.length + " határidő megjelenítve";
}

// Határidőszűrők eseménykezelői

document.addEventListener("DOMContentLoaded", () => {

    document.getElementById("deadlineSearch")
        .addEventListener("input", renderDeadlines);

    document.getElementById("deadlineFilter")
        .addEventListener("change", renderDeadlines);

});