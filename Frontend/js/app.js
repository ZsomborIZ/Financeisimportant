const API_URL = "https://localhost:7123/api";

async function fetchData(endpoint) {
    const response = await fetch(`${API_URL}/${endpoint}`);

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

document.addEventListener("DOMContentLoaded", loadDashboard);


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

    if (pageId === "clients") {
        loadClients();
    }

    if (pageId === "dashboard") {
        loadDashboard();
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

const response = await fetch(url, {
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
        const response = await fetch(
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