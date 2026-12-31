
const API_URL = "https://techkraftiers-crm-backend.onrender.com/api";

let allFollowups = [];
let currentFilter = "today";


// GET LOCAL DATE
function getLocalDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


// CHECK LOGIN
async function checkFollowupLogin() {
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

        document.getElementById("userName").textContent =
            `${data.user.name} (${data.user.role})`;

        document.getElementById("profileAvatar").textContent =
            data.user.name.charAt(0).toUpperCase();

        return true;

    } catch (error) {
        console.error("Login error:", error);
        window.location.href = "index.html";
        return false;
    }
}


// LOAD LEADS
async function loadFollowups() {
    try {
        const response = await fetch(`${API_URL}/leads`, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load follow-ups.");
        }

        // Only leads with a follow-up date
        allFollowups = data.leads;

        updateFollowupStatistics();
        displayFollowups();

    } catch (error) {
        console.error("Follow-up loading error:", error);

        document.getElementById("followupTableBody").innerHTML =
            `<tr><td colspan="8">Unable to load follow-ups.</td></tr>`;
    }
}


// GET FOLLOW-UP CATEGORY
function getFollowupCategory(lead) {
    if (!lead.nextFollowUp) return "no-date";

    const today = getLocalDate(new Date());
    const followupDate = getLocalDate(new Date(lead.nextFollowUp));

    if (followupDate < today) return "overdue";
    if (followupDate === today) return "today";

    return "upcoming";
}


// UPDATE SUMMARY CARDS
function updateFollowupStatistics() {
    let today = 0;
    let upcoming = 0;
    let overdue = 0;
    let noDate = 0;

    const leadsResponse = allFollowups;

    leadsResponse.forEach(lead => {
        const category = getFollowupCategory(lead);

        if (category === "today") today++;
        if (category === "upcoming") upcoming++;
        if (category === "overdue") overdue++;
        if (category === "no-date") noDate++;
    });

    document.getElementById("todayCount").textContent = today;
    document.getElementById("upcomingCount").textContent = upcoming;
    document.getElementById("overdueCount").textContent = overdue;

    document.getElementById("noDateCount").textContent =
        noDate;
}


// DISPLAY FOLLOW-UPS
function displayFollowups() {
    const tbody = document.getElementById("followupTableBody");
    const search = document.getElementById("followupSearch")
        .value.trim().toLowerCase();

    let filteredLeads = allFollowups.filter(lead => {
        const category = getFollowupCategory(lead);

        const matchesFilter =
            currentFilter === "all" || category === currentFilter;

        const searchableText = [
            lead.contactPerson,
            lead.companyName,
            lead.phone
        ].join(" ").toLowerCase();

        return matchesFilter && searchableText.includes(search);
    });

    // Sort by follow-up date
    filteredLeads.sort((a, b) => {
        return new Date(a.nextFollowUp) - new Date(b.nextFollowUp);
    });

    document.getElementById("followupTotal").textContent =
        `${filteredLeads.length} Records`;

    const titles = {
    today: "Today's Follow-ups",
    upcoming: "Upcoming Follow-ups",
    overdue: "Overdue Follow-ups",
    "no-date": "Leads Without Follow-up Dates",
    all: "All Follow-ups"
};

    document.getElementById("followupTableTitle").textContent =
        titles[currentFilter];

    tbody.innerHTML = "";

    if (filteredLeads.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align:center;padding:30px;">
                    No follow-ups found.
                </td>
            </tr>
        `;
        return;
    }

    filteredLeads.forEach(lead => {
        const row = document.createElement("tr");

        // CUSTOMER
        const customerCell = document.createElement("td");
        customerCell.textContent = lead.contactPerson || "N/A";

        // PHONE
        const phoneCell = document.createElement("td");
        phoneCell.textContent = lead.phone || "N/A";

        // COMPANY
        const companyCell = document.createElement("td");
        companyCell.textContent = lead.companyName || "Individual Client";

        // SERVICE
        const serviceCell = document.createElement("td");
        serviceCell.textContent = lead.serviceInterested || "N/A";

        // FOLLOW-UP DATE
        const dateCell = document.createElement("td");
        dateCell.textContent = new Date(lead.nextFollowUp)
            .toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric"
            });

        // ASSIGNED EXECUTIVE
        const assignedCell = document.createElement("td");
        assignedCell.textContent = lead.assignedTo
            ? lead.assignedTo.name
            : "Unassigned";

        // CATEGORY BADGE
        const statusCell = document.createElement("td");
        const category = getFollowupCategory(lead);

        const badge = document.createElement("span");
        badge.className = `followup-status ${category}`;

        const labels = {
            today: "Today",
            upcoming: "Upcoming",
            overdue: "Overdue",
            "no-date": "No Date"
        };

        badge.textContent = labels[category];
        statusCell.appendChild(badge);

        // ACTION
        const actionCell = document.createElement("td");

        const manageLink = document.createElement("a");
        manageLink.href = "leads.html";
        manageLink.className = "followup-action-btn";
        manageLink.textContent = "Manage Lead";
        manageLink.style.textDecoration = "none";

        actionCell.appendChild(manageLink);

        row.append(
            customerCell,
            phoneCell,
            companyCell,
            serviceCell,
            dateCell,
            assignedCell,
            statusCell,
            actionCell
        );

        tbody.appendChild(row);
    });
}


// FILTER BUTTONS
document.querySelectorAll(".followup-filter").forEach(button => {
    button.addEventListener("click", () => {

        document.querySelectorAll(".followup-filter").forEach(btn => {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        currentFilter = button.dataset.filter;

        displayFollowups();
    });
});


// SEARCH
document.getElementById("followupSearch")
    .addEventListener("input", displayFollowups);


// LOGOUT
document.getElementById("logoutBtn").addEventListener("click", async () => {
    try {
        await fetch(`${API_URL}/auth/logout`, {
            method: "POST",
            credentials: "include"
        });
    } finally {
        window.location.href = "index.html";
    }
});


// MOBILE SIDEBAR
document.getElementById("menuBtn").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
});


// INITIALIZE
async function initializeFollowups() {
    const authenticated = await checkFollowupLogin();

    if (authenticated) {
        await loadFollowups();
    }
}

initializeFollowups();
