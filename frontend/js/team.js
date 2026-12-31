
const API_URL = "https://techkraftiers-crm-backend.onrender.com/api";

let executives = [];

const teamModal = document.getElementById("teamModal");


// CHECK ADMIN LOGIN
async function checkAdmin() {
    try {
        const response = await fetch(`${API_URL}/auth/me`, {
            credentials: "include"
        });

        if (!response.ok) {
            window.location.href = "index.html";
            return false;
        }

        const data = await response.json();

        if (!data.success || data.user.role !== "Admin") {
            alert("Admin access required.");
            window.location.href = "dashboard.html";
            return false;
        }

        document.getElementById("userName").textContent =
            data.user.name + " (Admin)";

        document.querySelector(".profile-avatar").textContent =
            data.user.name.charAt(0).toUpperCase();

        return true;

    } catch (error) {
        window.location.href = "index.html";
        return false;
    }
}


// LOAD TEAM MEMBERS
async function loadTeam() {
    try {
        const response = await fetch(`${API_URL}/team`, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load team.");
        }

        executives = data.executives;

        displayTeam();
        updateTeamStatistics();

    } catch (error) {
        console.error("Team loading error:", error);

        document.getElementById("teamTableBody").innerHTML =
            `<tr><td colspan="6">Unable to load team members.</td></tr>`;
    }
}


// DISPLAY TEAM MEMBERS
function displayTeam() {
    const tableBody = document.getElementById("teamTableBody");

    tableBody.innerHTML = "";

    document.getElementById("teamCount").textContent =
        `${executives.length} Members`;

    if (executives.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    No sales executives added yet.
                </td>
            </tr>
        `;
        return;
    }

    executives.forEach(executive => {
        const row = document.createElement("tr");

        // Employee
        const employeeCell = document.createElement("td");

        const employeeInfo = document.createElement("div");
        employeeInfo.className = "employee-info";

        const avatar = document.createElement("div");
        avatar.className = "employee-avatar";
        avatar.textContent = executive.name.charAt(0).toUpperCase();

        const employeeText = document.createElement("div");

        const name = document.createElement("div");
        name.className = "employee-name";
        name.textContent = executive.name;

        const role = document.createElement("div");
        role.className = "employee-role";
        role.textContent = executive.role;

        employeeText.append(name, role);
        employeeInfo.append(avatar, employeeText);
        employeeCell.appendChild(employeeInfo);

        // Email
        const emailCell = document.createElement("td");
        emailCell.textContent = executive.email;

        // Role
        const roleCell = document.createElement("td");
        roleCell.textContent = executive.role;

        // Status
        const statusCell = document.createElement("td");

        const status = document.createElement("span");
        status.className = executive.isActive
            ? "account-status active"
            : "account-status inactive";

        status.textContent = executive.isActive ? "Active" : "Inactive";

        statusCell.appendChild(status);

        // Joined Date
        const dateCell = document.createElement("td");
        dateCell.textContent = new Date(executive.createdAt)
            .toLocaleDateString("en-IN");

        // Action
        const actionCell = document.createElement("td");

        const actionButton = document.createElement("button");

        actionButton.className = executive.isActive
            ? "team-action-btn deactivate"
            : "team-action-btn activate";

        actionButton.textContent = executive.isActive
            ? "Deactivate"
            : "Activate";

        actionButton.dataset.id = executive._id;
        actionButton.dataset.active = executive.isActive;

        actionCell.appendChild(actionButton);

        row.append(
            employeeCell,
            emailCell,
            roleCell,
            statusCell,
            dateCell,
            actionCell
        );

        tableBody.appendChild(row);
    });
}


// UPDATE STATISTICS
function updateTeamStatistics() {
    const total = executives.length;

    const active = executives.filter(
        executive => executive.isActive
    ).length;

    const inactive = total - active;

    document.getElementById("totalExecutives").textContent = total;
    document.getElementById("activeExecutives").textContent = active;
    document.getElementById("inactiveExecutives").textContent = inactive;
}


// OPEN MODAL
document.getElementById("openTeamModal").addEventListener("click", () => {
    teamModal.classList.add("show");
});


// CLOSE MODAL
function closeTeamModal() {
    teamModal.classList.remove("show");
    document.getElementById("teamForm").reset();
    document.getElementById("teamFormMessage").textContent = "";
}

document.getElementById("closeTeamModal").addEventListener("click", closeTeamModal);
document.getElementById("cancelTeamModal").addEventListener("click", closeTeamModal);


// ADD SALES EXECUTIVE
document.getElementById("teamForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const message = document.getElementById("teamFormMessage");
    const saveButton = document.getElementById("saveExecutiveBtn");

    const name = document.getElementById("executiveName").value.trim();
    const email = document.getElementById("executiveEmail").value.trim();
    const password = document.getElementById("executivePassword").value;

    if (password.length < 8) {
        message.textContent = "Password must contain at least 8 characters.";
        message.style.color = "red";
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "Creating...";

    try {
        const response = await fetch(`${API_URL}/team`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify({ name, email, password })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to create account.");
        }

        alert("Sales Executive account created successfully!");

        closeTeamModal();
        await loadTeam();

    } catch (error) {
        message.textContent = error.message;
        message.style.color = "red";

    } finally {
        saveButton.disabled = false;
        saveButton.textContent = "Create Account";
    }
});


// ACTIVATE / DEACTIVATE ACCOUNT
document.getElementById("teamTableBody").addEventListener("click", async function(event) {
    const button = event.target.closest("button[data-id]");

    if (!button) return;

    const executiveId = button.dataset.id;

    const executive = executives.find(
        item => item._id === executiveId
    );

    if (!executive) return;

    const newStatus = !executive.isActive;

    const confirmed = confirm(
        `Are you sure you want to ${newStatus ? "activate" : "deactivate"} ${executive.name}'s account?`
    );

    if (!confirmed) return;

    try {
        const response = await fetch(
            `${API_URL}/team/${executiveId}/status`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify({ isActive: newStatus })
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to update account.");
        }

        alert(data.message);
        await loadTeam();

    } catch (error) {
        alert(error.message);
    }
});


// LOGOUT
document.getElementById("logoutBtn").addEventListener("click", async () => {
    await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include"
    });

    window.location.href = "index.html";
});


// MOBILE SIDEBAR
document.getElementById("menuBtn").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
});


// INITIALIZE PAGE
async function initializeTeamPage() {
    const authenticated = await checkAdmin();

    if (authenticated) {
        await loadTeam();
    }
}

initializeTeamPage();
