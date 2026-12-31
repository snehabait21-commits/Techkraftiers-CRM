
const API_URL = "https://techkraftiers-crm-backend.onrender.com/api";

let allDeals = [];
let editingDealId = null;
let currentUserRole = "";

// CHECK LOGIN
async function checkLogin() {
    try {
        const response = await fetch(`${API_URL}/auth/me`, {
            credentials: "include"
        });

        if (!response.ok) {
            window.location.href = "index.html";
            return false;
        }

        const data = await response.json();

        if (!data.success) {
            window.location.href = "index.html";
            return false;
        }

        currentUserRole = data.user.role;
        return true;

    } catch (error) {
        console.error("Login error:", error);
        window.location.href = "index.html";
        return false;
    }
}

// LOAD SALES EXECUTIVES
async function loadSalesExecutives() {
    const group = document.getElementById("assignedToGroup");
    const dropdown = document.getElementById("assignedTo");

    if (currentUserRole !== "Admin") {
        group.style.display = "none";
        return;
    }

    group.style.display = "flex";

    try {
        const response = await fetch(`${API_URL}/team`, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load team.");
        }

        dropdown.innerHTML =
            '<option value="">Select Sales Executive</option>';

        (data.executives || [])
            .filter(person => person.isActive)
            .forEach(person => {
                const option = document.createElement("option");
                option.value = person._id;
                option.textContent = person.name;
                dropdown.appendChild(option);
            });

    } catch (error) {
        console.error("Team loading error:", error);
    }
}

// LOAD DEALS
async function loadDeals() {
    const tbody = document.getElementById("dealTableBody");

    try {
        const response = await fetch(`${API_URL}/deals`, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load deals.");
        }

        allDeals = data.deals || [];

        displayDeals(allDeals);
        updateDealStatistics();

    } catch (error) {
        console.error("Deals loading error:", error);

        tbody.innerHTML = `
            <tr>
                <td colspan="7">
                    Unable to load deals: ${escapeHTML(error.message)}
                </td>
            </tr>
        `;
    }
}

// CURRENCY FORMAT
function formatCurrency(value) {
    return Number(value || 0).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    });
}

// SAFE TEXT
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// DISPLAY DEALS
function displayDeals(deals) {
    const tbody = document.getElementById("dealTableBody");
    tbody.innerHTML = "";

    if (!deals.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7">No deals found. Add your first deal!</td>
            </tr>
        `;
        return;
    }

    deals.forEach(deal => {
        const row = document.createElement("tr");

        const values = [
            deal.dealName || "N/A",
            deal.companyName || "N/A",
            formatCurrency(deal.dealValue),
            deal.stage || "Qualification",
            deal.closingDate
                ? new Date(deal.closingDate).toLocaleDateString("en-IN")
                : "Not set",
            deal.assignedTo?.name || "Unassigned"
        ];

        values.forEach((value, index) => {
            const cell = document.createElement("td");

            if (index === 3) {
                const badge = document.createElement("span");
                badge.className =
                    "status-badge status-" +
                    String(value).toLowerCase();
                badge.textContent = value;
                cell.appendChild(badge);
            } else {
                cell.textContent = value;
            }

            row.appendChild(cell);
        });

        const actionCell = document.createElement("td");
        const actions = document.createElement("div");
        actions.className = "action-buttons";

        const editButton = document.createElement("button");
        editButton.className = "action-btn edit-btn";
        editButton.innerHTML = '<i class="fa-solid fa-pen"></i>';
        editButton.title = "Edit Deal";
        editButton.dataset.action = "edit";
        editButton.dataset.id = deal._id;

        actions.appendChild(editButton);

        if (currentUserRole === "Admin") {
            const deleteButton = document.createElement("button");
            deleteButton.className = "action-btn delete-btn";
            deleteButton.innerHTML = '<i class="fa-solid fa-trash"></i>';
            deleteButton.title = "Delete Deal";
            deleteButton.dataset.action = "delete";
            deleteButton.dataset.id = deal._id;
            actions.appendChild(deleteButton);
        }

        actionCell.appendChild(actions);
        row.appendChild(actionCell);
        tbody.appendChild(row);
    });
}

// STATISTICS
function updateDealStatistics() {
    document.getElementById("totalDeals").textContent =
        allDeals.length;

    document.getElementById("openDeals").textContent =
        allDeals.filter(d => !["Won", "Lost"].includes(d.stage)).length;

    document.getElementById("wonDeals").textContent =
        allDeals.filter(d => d.stage === "Won").length;

    const total = allDeals.reduce(
        (sum, deal) => sum + Number(deal.dealValue || 0), 0
    );

    document.getElementById("totalDealValue").textContent =
        formatCurrency(total);
}

// OPEN MODAL
const dealModal = document.getElementById("dealModal");
const dealForm = document.getElementById("dealForm");

function openDealModal() {
    editingDealId = null;
    dealForm.reset();

    document.getElementById("dealModalTitle").textContent =
        "Add New Deal";

    document.getElementById("saveDealBtn").textContent =
        "Save Deal";

    dealModal.classList.add("active");
}

// CLOSE MODAL
function closeDealModal() {
    dealModal.classList.remove("active");
    dealForm.reset();
    editingDealId = null;
}

document.getElementById("addDealBtn").addEventListener("click", openDealModal);
document.getElementById("closeDealModal").addEventListener("click", closeDealModal);
document.getElementById("cancelDealBtn").addEventListener("click", closeDealModal);

dealModal.addEventListener("click", event => {
    if (event.target === dealModal) closeDealModal();
});

// SAVE DEAL
dealForm.addEventListener("submit", async event => {
    event.preventDefault();

    const saveButton = document.getElementById("saveDealBtn");

    const dealData = {
        dealName: document.getElementById("dealName").value.trim(),
        companyName: document.getElementById("companyName").value.trim(),
        contactPerson: document.getElementById("contactPerson").value.trim(),
        email: document.getElementById("dealEmail").value.trim(),
        phone: document.getElementById("dealPhone").value.trim(),
        serviceInterested: document.getElementById("serviceInterested").value.trim(),
        dealValue: Number(document.getElementById("dealValue").value),
        stage: document.getElementById("dealStage").value,
        closingDate: document.getElementById("closingDate").value || null,
        notes: document.getElementById("dealNotes").value.trim(),
        assignedTo: document.getElementById("assignedTo").value || null
    };

    if (!dealData.dealName || !dealData.companyName ||
        !Number.isFinite(dealData.dealValue) || dealData.dealValue < 0) {
        alert("Please enter valid deal details.");
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    try {
        const url = editingDealId
            ? `${API_URL}/deals/${editingDealId}`
            : `${API_URL}/deals`;

        const response = await fetch(url, {
            method: editingDealId ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(dealData)
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to save deal.");
        }

        alert(editingDealId
            ? "Deal updated successfully!"
            : "Deal added successfully!");

        closeDealModal();
        await loadDeals();

    } catch (error) {
        alert(error.message);
    } finally {
        saveButton.disabled = false;
        saveButton.textContent = editingDealId
            ? "Update Deal"
            : "Save Deal";
    }
});

// EDIT AND DELETE
document.getElementById("dealTableBody").addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const dealId = button.dataset.id;
    const action = button.dataset.action;
    const deal = allDeals.find(item => item._id === dealId);

    if (!deal) return;

    if (action === "edit") {
        editingDealId = dealId;

        document.getElementById("dealModalTitle").textContent = "Edit Deal";
        document.getElementById("saveDealBtn").textContent = "Update Deal";

        document.getElementById("dealName").value = deal.dealName || "";
        document.getElementById("companyName").value = deal.companyName || "";
        document.getElementById("contactPerson").value = deal.contactPerson || "";
        document.getElementById("dealEmail").value = deal.email || "";
        document.getElementById("dealPhone").value = deal.phone || "";
        document.getElementById("serviceInterested").value = deal.serviceInterested || "";
        document.getElementById("dealValue").value = deal.dealValue ?? "";
        document.getElementById("dealStage").value = deal.stage || "Qualification";

        document.getElementById("closingDate").value =
            deal.closingDate
                ? new Date(deal.closingDate).toISOString().split("T")[0]
                : "";

        document.getElementById("dealNotes").value = deal.notes || "";
        document.getElementById("assignedTo").value =
            deal.assignedTo?._id || "";

        dealModal.classList.add("active");
    }

    if (action === "delete") {
        if (!confirm(`Delete deal "${deal.dealName}"?`)) return;

        try {
            const response = await fetch(`${API_URL}/deals/${dealId}`, {
                method: "DELETE",
                credentials: "include"
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to delete deal.");
            }

            alert("Deal deleted successfully!");
            await loadDeals();

        } catch (error) {
            alert(error.message);
        }
    }
});

// SEARCH
document.getElementById("dealSearch").addEventListener("input", function() {
    const search = this.value.toLowerCase().trim();

    const filtered = allDeals.filter(deal => [
        deal.dealName,
        deal.companyName,
        deal.contactPerson,
        deal.serviceInterested,
        deal.stage
    ].join(" ").toLowerCase().includes(search));

    displayDeals(filtered);
});

// INITIALIZE
async function initializeDealsPage() {
    const authenticated = await checkLogin();

    if (authenticated) {
        await loadSalesExecutives();
        await loadDeals();
    }
}

initializeDealsPage();
