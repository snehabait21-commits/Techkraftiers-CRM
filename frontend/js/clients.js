
const API_URL = "https://techkraftiers-crm-backend.onrender.com/api/clients";

let allClients = [];
let editingClientId = null;

document.addEventListener("DOMContentLoaded", () => {
    checkLogin();
    loadClients();

    document.getElementById("addClientBtn").addEventListener("click", openAddClientModal);
    document.getElementById("closeClientModal").addEventListener("click", closeClientModal);
    document.getElementById("cancelClientBtn").addEventListener("click", closeClientModal);
    document.getElementById("clientForm").addEventListener("submit", saveClient);

    document.getElementById("clientSearch").addEventListener("input", function () {
        renderClients(this.value);
    });
});


async function checkLogin() {
    try {
        const response = await fetch("https://techkraftiers-crm-backend.onrender.com/api/auth/me", {
            credentials: "include"
        });

        if (!response.ok) {
            alert("Session expired. Please log in again.");
            return;
        }

    } catch (error) {
        console.error("Login check failed:", error);
    }
}


// LOAD CLIENTS
async function loadClients() {
    try {
        const response = await fetch(API_URL, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load clients.");
        }

        allClients = Array.isArray(data.clients) ? data.clients : [];

        renderClients();
        loadClientStats();

    } catch (error) {
        console.error("Error loading clients:", error);

        document.getElementById("clientsTableBody").innerHTML = `
            <tr>
                <td colspan="7" class="loading-cell">
                    ${escapeHTML(error.message)}
                </td>
            </tr>
        `;
    }
}


// LOAD STATISTICS
async function loadClientStats() {
    try {
        const response = await fetch(`${API_URL}/stats`, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load statistics.");
        }

        const stats = data.stats;

        document.getElementById("totalClients").textContent =
            stats.totalClients || 0;

        document.getElementById("activeClients").textContent =
            stats.activeClients || 0;

        document.getElementById("inactiveClients").textContent =
            stats.inactiveClients || 0;

        document.getElementById("totalBusinessValue").textContent =
            formatCurrency(stats.totalBusinessValue || 0);

    } catch (error) {
        console.error("Statistics error:", error);
    }
}


// RENDER CLIENTS
function renderClients(searchText = "") {
    const tableBody = document.getElementById("clientsTableBody");

    const search = searchText.toLowerCase().trim();

    const filteredClients = allClients.filter(client => {
        return (
            (client.companyName || "").toLowerCase().includes(search) ||
            (client.contactPerson || "").toLowerCase().includes(search) ||
            (client.phone || "").toLowerCase().includes(search) ||
            (client.clientType || "").toLowerCase().includes(search) ||
            (client.email || "").toLowerCase().includes(search)
        );
    });

    if (filteredClients.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="loading-cell">
                    No clients found.
                </td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = filteredClients.map(client => `
        <tr>
            <td>
                <strong>${escapeHTML(client.companyName)}</strong>
            </td>

            <td>${escapeHTML(client.contactPerson)}</td>

            <td>${escapeHTML(client.phone)}</td>

            <td>${escapeHTML(client.clientType)}</td>

            <td>${formatCurrency(client.totalBusinessValue || 0)}</td>

            <td>
                <span class="client-status ${client.status === "Active" ? "active" : "inactive"}">
                    ${escapeHTML(client.status)}
                </span>
            </td>

            <td>
                <div class="client-actions">
                    <button class="edit-client-btn"
                        title="Edit Client"
                        onclick="editClient('${client._id}')">
                        <i class="fas fa-pen"></i>
                    </button>

                    <button class="delete-client-btn"
                        title="Delete Client"
                        onclick="deleteClient('${client._id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join("");
}


// OPEN ADD CLIENT MODAL
function openAddClientModal() {
    editingClientId = null;

    document.getElementById("clientForm").reset();

    document.getElementById("totalBusinessValueInput").value = 0;
    document.getElementById("clientStatus").value = "Active";

    document.getElementById("clientModalTitle").textContent = "Add New Client";
    document.getElementById("saveClientBtn").textContent = "Save Client";

    document.getElementById("clientModal").classList.add("show");
}


// CLOSE MODAL
function closeClientModal() {
    document.getElementById("clientModal").classList.remove("show");
}


// EDIT CLIENT
function editClient(id) {
    const client = allClients.find(item => item._id === id);

    if (!client) {
        alert("Client not found.");
        return;
    }

    editingClientId = id;

    document.getElementById("companyName").value = client.companyName || "";
    document.getElementById("contactPerson").value = client.contactPerson || "";
    document.getElementById("clientEmail").value = client.email || "";
    document.getElementById("clientPhone").value = client.phone || "";
    document.getElementById("clientType").value = client.clientType || "";
    document.getElementById("totalBusinessValueInput").value =
        client.totalBusinessValue || 0;

    document.getElementById("clientStatus").value = client.status || "Active";
    document.getElementById("clientNotes").value = client.notes || "";

    document.getElementById("clientModalTitle").textContent = "Edit Client";
    document.getElementById("saveClientBtn").textContent = "Update Client";

    document.getElementById("clientModal").classList.add("show");
}


// SAVE CLIENT
async function saveClient(event) {
    event.preventDefault();

    const saveBtn = document.getElementById("saveClientBtn");

    const clientData = {
        companyName: document.getElementById("companyName").value.trim(),
        contactPerson: document.getElementById("contactPerson").value.trim(),
        email: document.getElementById("clientEmail").value.trim(),
        phone: document.getElementById("clientPhone").value.trim(),
        clientType: document.getElementById("clientType").value,
        totalBusinessValue: Number(
            document.getElementById("totalBusinessValueInput").value
        ),
        status: document.getElementById("clientStatus").value,
        notes: document.getElementById("clientNotes").value.trim()
    };

    if (!clientData.companyName ||
        !clientData.contactPerson ||
        !clientData.phone ||
        !clientData.clientType) {
        alert("Please fill all required fields.");
        return;
    }

    if (!Number.isFinite(clientData.totalBusinessValue) ||
        clientData.totalBusinessValue < 0) {
        alert("Please enter a valid business value.");
        return;
    }

    const isEditing = Boolean(editingClientId);

    const url = isEditing
        ? `${API_URL}/${editingClientId}`
        : API_URL;

    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {
        const response = await fetch(url, {
            method: isEditing ? "PUT" : "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(clientData)
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to save client.");
        }

        alert(isEditing
            ? "Client updated successfully!"
            : "Client added successfully!");

        closeClientModal();
        await loadClients();

    } catch (error) {
        console.error("Save client error:", error);
        alert(error.message);

    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = editingClientId
            ? "Update Client"
            : "Save Client";
    }
}


// DELETE CLIENT
async function deleteClient(id) {
    const confirmed = confirm(
        "Are you sure you want to delete this client?"
    );

    if (!confirmed) return;

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "DELETE",
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to delete client.");
        }

        alert("Client deleted successfully!");

        await loadClients();

    } catch (error) {
        console.error("Delete client error:", error);
        alert(error.message);
    }
}


// FORMAT CURRENCY
function formatCurrency(value) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
}


// ESCAPE HTML
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}
