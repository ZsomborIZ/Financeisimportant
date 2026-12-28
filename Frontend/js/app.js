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