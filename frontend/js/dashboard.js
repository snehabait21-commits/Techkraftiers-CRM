
const API_URL = "https://techkraftiers-crm-backend.onrender.com/api";

let leadGrowthChart = null;
let leadStatusChart = null;
let revenueTrendChart = null;
let dealConversionChart = null;
let teamPerformanceChart = null;
let currentUser = null;


// =====================================
// HELPER FUNCTIONS
// =====================================

async function fetchAPI(endpoint) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        method: "GET",
        credentials: "include"
    });

    if (!response.ok) {
        throw new Error(`API error: ${endpoint} (${response.status})`);
    }

    const data = await response.json();

    if (data.success === false) {
        throw new Error(data.message || "Unable to load data.");
    }

    return data;
}


function formatCurrency(amount) {
    return Number(amount || 0).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    });
}


function formatDate(date) {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}


function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}


function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


function getStatusClass(status) {
    return String(status || "")
        .toLowerCase()
        .replace(/\s+/g, "-");
}



function setupRoleDashboard() {

    const isAdmin = currentUser?.role === "Admin";

    // Dashboard section headings
    setText(
        "businessOverviewHeading",
        isAdmin ? "Business Overview" : "My Business Overview"
    );

    setText(
        "financialOverviewHeading",
        isAdmin ? "Financial Overview" : "My Financial Overview"
    );

    setText(
        "salesAnalyticsHeading",
        isAdmin ? "Sales Analytics" : "My Sales Analytics"
    );

    // Team performance is Admin-only
    const teamPanel = document.getElementById("teamPerformancePanel");

    if (teamPanel) {
        teamPanel.style.display = isAdmin ? "" : "none";
    }

    // Dynamic KPI descriptions
    const descriptions = {

        leadsDescription: isAdmin
            ? "All business enquiries"
            : "Your assigned enquiries",

        newLeadsDescription: isAdmin
            ? "Recently received enquiries"
            : "Your recently received enquiries",

        activeDealsDescription: isAdmin
            ? "Deals currently in progress"
            : "Your active deals",

        wonDealsDescription: isAdmin
            ? "Successfully closed deals"
            : "Your successfully closed deals",

        clientsDescription: isAdmin
            ? "Registered clients"
            : "Your registered clients",

        dealValueDescription: isAdmin
            ? "Value of all recorded deals"
            : "Value of your recorded deals",

        billedDescription: isAdmin
            ? "Total invoice amount"
            : "Total amount of your invoices",

        receivedDescription: isAdmin
            ? "Payments collected"
            : "Payments received from your invoices",

        pendingDescription: isAdmin
            ? "Outstanding invoice balance"
            : "Your pending invoice balance",

        overdueDescription: isAdmin
            ? "Invoices past their due date"
            : "Your overdue invoices"
    };

    Object.entries(descriptions).forEach(([id, description]) => {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = description;
        }
    });

}



// =====================================
// AUTHENTICATION
// =====================================

async function verifyDashboardLogin() {

    try {

        const data = await fetchAPI("/auth/me");

        if (!data.user) {
            throw new Error("User information not found.");
        }

        currentUser = data.user;

        const userName = currentUser.name || "User";
        const userRole = currentUser.role || "";

        setText("userName", `${userName} (${userRole})`);
        setText("welcomeName", userName);

        setupRoleDashboard();

        return true;

    } catch (error) {

        console.error("Authentication error:", error);

        alert("Your session has expired. Please log in again.");

        window.location.href = "index.html";

        return false;
    }
}


// =====================================
// LOAD DASHBOARD
// =====================================

async function loadDashboard() {

    const refreshButton = document.getElementById("refreshDashboard");
    const message = document.getElementById("dashboardMessage");

    if (refreshButton) {
        refreshButton.disabled = true;
        refreshButton.textContent = "Loading...";
    }

    if (message) {
        message.textContent = "";
    }

    try {

        const [
    leadStatsResponse,
    leadAnalyticsResponse,
    dealStatsResponse,
    dealsResponse,
    leadsResponse,
    invoicesResponse,
    clientsResponse
] = await Promise.all([
    fetchAPI("/leads/stats"),
    fetchAPI("/leads/analytics"),
    fetchAPI("/deals/stats"),
    fetchAPI("/deals"),
    fetchAPI("/leads"),
    fetchAPI("/invoices"),
    fetchAPI("/clients")
]);

        const leadStats = leadStatsResponse.stats || {};
        const leadAnalytics = leadAnalyticsResponse.analytics || {};
        const dealStats = dealStatsResponse.stats || {};
        const deals = dealsResponse.deals || [];

        const leads = leadsResponse.leads || [];
        const invoices = invoicesResponse.invoices || [];
        const clients = clientsResponse.clients || [];

        updateBusinessStats(leadStats, dealStats, clients);
updateFinancialStats(invoices);
updateRevenueTrendChart(invoices);
updateDealConversionChart(deals);
updateRecentLeads(leads);
        updateRecentInvoices(invoices);
        updateLeadCharts(leadAnalytics);
        updateLeadConversionFunnel(leadAnalytics);

        // Only Admin can see team performance
        if (currentUser && currentUser.role === "Admin") {
            await loadTeamPerformance(leadAnalytics);
        }

    } catch (error) {

        console.error("Dashboard loading error:", error);

        if (message) {
            message.textContent =
                "Some dashboard information could not be loaded. Please check the backend APIs and refresh.";
        }

    } finally {

        if (refreshButton) {
            refreshButton.disabled = false;
            refreshButton.textContent = "↻ Refresh";
        }
    }
}


// =====================================
// BUSINESS STATISTICS
// =====================================

function updateBusinessStats(leadStats, dealStats, clients) {

    setText("totalLeads", leadStats.totalLeads || 0);
    setText("newLeads", leadStats.newLeads || 0);

    setText("activeDeals", dealStats.openDeals || 0);
    setText("wonDeals", dealStats.wonDeals || 0);

    setText("totalClients", clients.length);

    setText(
        "totalDealValue",
        formatCurrency(dealStats.totalDealValue || 0)
    );
}


// =====================================
// FINANCIAL STATISTICS
// =====================================

function updateFinancialStats(invoices) {

    let totalBilled = 0;
    let amountReceived = 0;
    let pendingPayments = 0;
    let overdueInvoices = 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    invoices.forEach(invoice => {

        totalBilled += Number(invoice.totalAmount || 0);
        amountReceived += Number(invoice.amountPaid || 0);

        const balance = Number(invoice.balanceDue || 0);

        if (balance > 0) {

            pendingPayments += balance;

            const dueDate = invoice.dueDate
                ? new Date(invoice.dueDate)
                : null;

            if (
                dueDate &&
                !Number.isNaN(dueDate.getTime()) &&
                dueDate < today &&
                invoice.status !== "Cancelled"
            ) {
                overdueInvoices++;
            }
        }
    });

    setText("totalBilled", formatCurrency(totalBilled));
    setText("amountReceived", formatCurrency(amountReceived));
    setText("pendingPayments", formatCurrency(pendingPayments));
    setText("overdueInvoices", overdueInvoices);
}


// =====================================
// REVENUE TRENDS CHART
// =====================================

function updateRevenueTrendChart(invoices) {

    if (typeof Chart === "undefined") {
        console.error("Chart.js is not loaded.");
        return;
    }

    const canvas = document.getElementById("revenueTrendChart");

    if (!canvas) return;

    // Prepare the last six months
    const months = [];

    const today = new Date();

    for (let i = 5; i >= 0; i--) {

        const date = new Date(
            today.getFullYear(),
            today.getMonth() - i,
            1
        );

        months.push({
            year: date.getFullYear(),
            month: date.getMonth(),
            label: date.toLocaleDateString("en-IN", {
                month: "short",
                year: "numeric"
            }),
            billed: 0,
            paid: 0
        });
    }

    // Match invoices to their creation month
    invoices.forEach(invoice => {

        if (!invoice.createdAt) return;

        const invoiceDate = new Date(invoice.createdAt);

        if (Number.isNaN(invoiceDate.getTime())) return;

        const monthData = months.find(month =>
            month.year === invoiceDate.getFullYear() &&
            month.month === invoiceDate.getMonth()
        );

        if (monthData) {

            monthData.billed += Number(invoice.totalAmount || 0);

            monthData.paid += Number(invoice.amountPaid || 0);
        }
    });

    // Remove the previous chart before creating a new one
    if (revenueTrendChart) {
        revenueTrendChart.destroy();
    }

    revenueTrendChart = new Chart(canvas, {

        type: "line",

        data: {

            labels: months.map(month => month.label),

            datasets: [

                {
                    label: "Invoice Value",

                    data: months.map(month => month.billed),

                    borderColor: "#0E4935",
                    backgroundColor: "rgba(14, 73, 53, 0.12)",

                    fill: true,
                    tension: 0.4,
                    borderWidth: 3,

                    pointRadius: 4,
                    pointBackgroundColor: "#0E4935"
                },

                {
                    label: "Amount Paid",

                    data: months.map(month => month.paid),

                    borderColor: "#B7F34A",
                    backgroundColor: "rgba(183, 243, 74, 0.15)",

                    fill: false,
                    tension: 0.4,
                    borderWidth: 3,

                    pointRadius: 4,
                    pointBackgroundColor: "#B7F34A"
                }

            ]
        },

        options: {

            responsive: true,
            maintainAspectRatio: false,

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {

                legend: {
                    position: "bottom"
                },

                tooltip: {

                    callbacks: {

                        label: function(context) {

                            return context.dataset.label + ": " +
                                formatCurrency(context.raw);
                        }
                    }
                }
            },

            scales: {

                y: {

                    beginAtZero: true,

                    ticks: {

                        callback: function(value) {
                            return "₹" + Number(value).toLocaleString("en-IN");
                        }
                    }
                }
            }
        }
    });
}

// =====================================
// DEAL CONVERSION ANALYTICS
// =====================================

function updateDealConversionChart(deals) {

    const canvas = document.getElementById("dealConversionChart");

    if (!canvas || typeof Chart === "undefined") return;

    const stages = [
        "Qualification",
        "Proposal",
        "Negotiation",
        "Won",
        "Lost"
    ];

    const stageCounts = stages.map(stage => {
        return deals.filter(deal => deal.stage === stage).length;
    });

    if (dealConversionChart) {
        dealConversionChart.destroy();
    }

    dealConversionChart = new Chart(canvas, {

        type: "doughnut",

        data: {
            labels: stages,

            datasets: [{
                label: "Number of Deals",
                data: stageCounts,

                backgroundColor: [
                    "#0E4935",
                    "#B7F34A",
                    "#F59E0B",
                    "#16A34A",
                    "#DC2626"
                ],

                borderWidth: 2,
                borderColor: "#FFFFFF"
            }]
        },

        options: {

            responsive: true,
            maintainAspectRatio: false,

            plugins: {

                legend: {
                    position: "bottom"
                },

                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return context.label + ": " + context.raw + " deals";
                        }
                    }
                }
            }
        }
    });
}

// =====================================
// RECENT LEADS
// =====================================

function updateRecentLeads(leads) {

    const tbody = document.getElementById("recentLeadsTable");

    if (!tbody) return;

    if (!leads.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="empty-cell">
                    No leads available yet.
                </td>
            </tr>
        `;
        return;
    }

    const recentLeads = [...leads]
        .sort((a, b) =>
            new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        )
        .slice(0, 5);

    tbody.innerHTML = recentLeads.map(lead => {

        const status = lead.status || "New";
        const statusClass = getStatusClass(status);

        return `
            <tr>
                <td>${escapeHTML(lead.companyName || "-")}</td>
                <td>${escapeHTML(lead.contactPerson || "-")}</td>
                <td>${escapeHTML(lead.serviceInterested || "-")}</td>
                <td>
                    <span class="status-badge status-${statusClass}">
                        ${escapeHTML(status)}
                    </span>
                </td>
                <td>${formatDate(lead.createdAt)}</td>
            </tr>
        `;

    }).join("");
}


// =====================================
// RECENT INVOICES
// =====================================

function updateRecentInvoices(invoices) {

    const tbody = document.getElementById("recentInvoicesTable");

    if (!tbody) return;

    if (!invoices.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="empty-cell">
                    No invoices available yet.
                </td>
            </tr>
        `;
        return;
    }

    const recentInvoices = [...invoices]
        .sort((a, b) =>
            new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        )
        .slice(0, 5);

    tbody.innerHTML = recentInvoices.map(invoice => {

        const status = invoice.status || "Draft";
        const statusClass = getStatusClass(status);

        return `
            <tr>
                <td>${escapeHTML(invoice.invoiceNumber || "-")}</td>
                <td>${escapeHTML(invoice.companyName || "-")}</td>
                <td>${formatCurrency(invoice.totalAmount)}</td>
                <td>${formatCurrency(invoice.balanceDue)}</td>
                <td>
                    <span class="status-badge status-${statusClass}">
                        ${escapeHTML(status)}
                    </span>
                </td>
            </tr>
        `;

    }).join("");
}


// =====================================
// LEAD ANALYTICS CHARTS
// =====================================

function updateLeadCharts(analytics) {

    if (typeof Chart === "undefined") {
        console.error("Chart.js is not loaded.");
        return;
    }

    const monthly = analytics.monthlyData || {
        labels: [],
        counts: []
    };

    const monthlyCanvas = document.getElementById("leadGrowthChart");

    if (monthlyCanvas) {

        if (leadGrowthChart) {
            leadGrowthChart.destroy();
        }

        leadGrowthChart = new Chart(monthlyCanvas, {

            type: "line",

            data: {
                labels: monthly.labels || [],

                datasets: [{
                    label: "New Leads",
                    data: monthly.counts || [],
                    borderColor: "#0E4935",
                    backgroundColor: "rgba(183, 243, 74, 0.18)",
                    fill: true,
                    tension: 0.4,
                    borderWidth: 3,
                    pointRadius: 4,
                    pointBackgroundColor: "#B7F34A"
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                plugins: {
                    legend: {
                        display: false
                    }
                },

                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        }
                    }
                }
            }
        });
    }


    const statusCanvas = document.getElementById("leadStatusChart");

    if (statusCanvas) {

        if (leadStatusChart) {
            leadStatusChart.destroy();
        }

        const statusData = analytics.statusData || [];

        leadStatusChart = new Chart(statusCanvas, {

            type: "doughnut",

            data: {
                labels: statusData.map(item => item._id || "Unknown"),

                datasets: [{
                    data: statusData.map(item => item.count || 0),

                    backgroundColor: [
                        "#B7F34A",
                        "#0E4935",
                        "#72A98B",
                        "#E8B75A",
                        "#9775C8",
                        "#D9796D"
                    ],

                    borderWidth: 2,
                    borderColor: "#FFFFFF"
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                plugins: {
                    legend: {
                        position: "bottom",
                        labels: {
                            usePointStyle: true,
                            padding: 15
                        }
                    }
                },

                cutout: "65%"
            }
        });
    }
}
// =====================================
// LEAD CONVERSION FUNNEL
// =====================================

function updateLeadConversionFunnel(analytics) {

    const container = document.getElementById("leadConversionFunnel");

    if (!container) return;

    const statusData = analytics.statusData || [];

    const stages = [
        { name: "New", color: "#B7F34A" },
        { name: "Contacted", color: "#72A98B" },
        { name: "Interested", color: "#0E4935" },
        { name: "Follow-up", color: "#E8B75A" },
        { name: "Converted", color: "#16A34A" }
    ];

    const stageCounts = stages.map(stage => {

        const found = statusData.find(item =>
            String(item._id || "").toLowerCase() ===
            stage.name.toLowerCase()
        );

        return found ? Number(found.count || 0) : 0;
    });

    const maxCount = Math.max(...stageCounts, 1);

    container.innerHTML = stages.map((stage, index) => {

        const count = stageCounts[index];

        const width = count === 0
    ? 0
    : Math.max(8, (count / maxCount) * 100);

        return `
            <div class="funnel-stage">

                <div class="funnel-stage-info">
                    <span>${stage.name}</span>
                    <strong>${count} ${count === 1 ? "Lead" : "Leads"}</strong>
                </div>

                <div class="funnel-stage-track">
                    <div
                        class="funnel-stage-bar"
                        style="
                            width: ${width}%;
                            background: ${stage.color};
                        "
                    ></div>
                </div>

            </div>
        `;

    }).join("");
}

// =====================================
// TEAM PERFORMANCE HORIZONTAL BAR CHART
// =====================================

function updateTeamPerformanceChart(executives, teamData) {

    const canvas = document.getElementById("teamPerformanceChart");

    if (!canvas || typeof Chart === "undefined") return;

    const names = executives.map(executive =>
        executive.name || "Unknown"
    );

    const assignedLeads = executives.map(executive => {

        const stats = teamData.find(item =>
            item._id &&
            String(item._id) === String(executive._id)
        );

        return stats ? stats.assigned : 0;
    });

    const convertedLeads = executives.map(executive => {

        const stats = teamData.find(item =>
            item._id &&
            String(item._id) === String(executive._id)
        );

        return stats ? stats.converted : 0;
    });

    if (teamPerformanceChart) {
        teamPerformanceChart.destroy();
    }

    teamPerformanceChart = new Chart(canvas, {

        type: "bar",

        data: {

            labels: names,

            datasets: [

                {
                    label: "Assigned Leads",
                    data: assignedLeads,
                    backgroundColor: "#0E4935",
                    borderRadius: 6,
                    barThickness: 18
                },

                {
                    label: "Converted Leads",
                    data: convertedLeads,
                    backgroundColor: "#B7F34A",
                    borderRadius: 6,
                    barThickness: 18
                }

            ]
        },

        options: {

            indexAxis: "y",

            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: "bottom"
                }
            },

            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                },

                y: {
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// =====================================
// SALES TEAM PERFORMANCE
// =====================================

async function loadTeamPerformance(leadAnalytics) {

    const tbody = document.getElementById("teamPerformanceTable");

    if (!tbody) return;

    try {

        const data = await fetchAPI("/team");

        const executives = data.executives || [];
        const teamData = leadAnalytics.teamData || [];
        updateTeamPerformanceChart(executives, teamData);

        if (!executives.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" class="empty-cell">
                        No sales executives found.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = executives.map(executive => {

            const stats = teamData.find(item =>
                item._id &&
                String(item._id) === String(executive._id)
            );

            const assigned = stats ? stats.assigned : 0;
            const converted = stats ? stats.converted : 0;

            const conversionRate = assigned
                ? ((converted / assigned) * 100).toFixed(1)
                : "0.0";

            return `
                <tr>
                    <td>${escapeHTML(executive.name || "-")}</td>
                    <td>${assigned}</td>
                    <td>${converted}</td>
                    <td class="conversion-rate">${conversionRate}%</td>
                </tr>
            `;

        }).join("");

    } catch (error) {

        console.error("Team performance error:", error);

        tbody.innerHTML = `
            <tr>
                <td colspan="4" class="empty-cell">
                    Unable to load team performance.
                </td>
            </tr>
        `;
    }
}


// =====================================
// DASHBOARD UPCOMING MEETINGS
// =====================================

async function loadDashboardMeetings() {

    try {

        const data = await fetchAPI("/meetings");
        const meetings = data.meetings || [];

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const scheduledMeetings = meetings.filter(meeting =>
            meeting.status === "Scheduled"
        );

        const todayMeetings = scheduledMeetings.filter(meeting => {

            const meetingDate = new Date(meeting.meetingDate);
            meetingDate.setHours(0, 0, 0, 0);

            return meetingDate.getTime() === today.getTime();
        });

        const upcomingMeetings = scheduledMeetings.filter(meeting => {

            const meetingDate = new Date(meeting.meetingDate);
            meetingDate.setHours(0, 0, 0, 0);

            return meetingDate >= today;
        });

        setText("dashboardTodayMeetings", todayMeetings.length);
        setText("dashboardUpcomingMeetings", upcomingMeetings.length);

        const nextMeetingElement =
            document.getElementById("dashboardNextMeeting");

        if (!nextMeetingElement) return;

        const contentElement =
            nextMeetingElement.querySelector(".next-meeting-content");

        if (!contentElement) return;

        if (!upcomingMeetings.length) {

            contentElement.innerHTML = `
                <h3>No Upcoming Meetings</h3>
                <p>Your scheduled meetings will appear here.</p>
            `;

            return;
        }

        upcomingMeetings.sort((a, b) => {

            const dateA = new Date(a.meetingDate);
            const dateB = new Date(b.meetingDate);

            if (dateA.getTime() !== dateB.getTime()) {
                return dateA - dateB;
            }

            return String(a.startTime || "")
                .localeCompare(String(b.startTime || ""));
        });

        const nextMeeting = upcomingMeetings[0];

        const formattedDate = formatDate(nextMeeting.meetingDate);

        contentElement.innerHTML = `
            <h3>${escapeHTML(nextMeeting.title || "Untitled Meeting")}</h3>
            <p>
                ${escapeHTML(formattedDate)}
                |
                ${escapeHTML(nextMeeting.startTime || "")}
                |
                ${escapeHTML(nextMeeting.meetingType || "Meeting")}
            </p>
        `;

    } catch (error) {

        console.error("Dashboard meetings error:", error);
    }
}


// =====================================
// DASHBOARD RECENT ACTIVITY
// =====================================

async function loadDashboardActivities() {

    const container = document.getElementById("dashboardRecentActivities");

    if (!container) return;

    try {

        const data = await fetchAPI("/activities/dashboard");

        const stats = data.stats || {};
        const activities = data.recentActivities || [];

        setText("dashboardTotalActivities", stats.totalActivities || 0);
        setText("dashboardCalls", stats.calls || 0);
        setText("dashboardEmails", stats.emails || 0);
        setText("dashboardActivityMeetings", stats.meetings || 0);
        setText("dashboardFollowUps", stats.followUps || 0);
        setText("dashboardNotes", stats.notes || 0);

        if (!activities.length) {

            container.innerHTML = `
                <p class="activity-empty">
                    No activities recorded yet.
                </p>
            `;

            return;
        }

        const activityTypes = {
            "Call": {
                icon: "fa-phone",
                className: "call"
            },
            "Email": {
                icon: "fa-envelope",
                className: "email"
            },
            "Meeting": {
                icon: "fa-handshake",
                className: "meeting"
            },
            "Follow-up": {
                icon: "fa-clock",
                className: "follow-up"
            },
            "Note": {
                icon: "fa-sticky-note",
                className: "note"
            }
        };

        container.innerHTML = activities.map(activity => {

            const type = activity.type || "Note";

            const typeInfo = activityTypes[type] || {
                icon: "fa-circle-info",
                className: "note"
            };

            const leadName =
                activity.lead?.companyName ||
                activity.lead?.contactPerson ||
                "Lead";

            const createdBy =
                activity.createdBy?.name || "Team Member";

            const activityDate = activity.activityDate
                ? new Date(activity.activityDate).toLocaleString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit"
                })
                : "-";

            return `
                <div class="dashboard-activity-row">

                    <div class="dashboard-activity-icon ${typeInfo.className}">
                        <i class="fas ${typeInfo.icon}"></i>
                    </div>

                    <div class="dashboard-activity-info">

                        <h4>${escapeHTML(activity.title || "Untitled Activity")}</h4>

                        <p>
                            ${escapeHTML(type)}
                            &nbsp;•&nbsp;
                            ${escapeHTML(leadName)}
                        </p>

                        <small>
                            Recorded by ${escapeHTML(createdBy)}
                        </small>

                    </div>

                    <div class="dashboard-activity-date">
                        ${escapeHTML(activityDate)}
                    </div>

                </div>
            `;

        }).join("");

    } catch (error) {

        console.error("Dashboard activities error:", error);

        container.innerHTML = `
            <p class="activity-empty">
                Unable to load recent activities.
            </p>
        `;
    }
}


// =====================================
// LOGOUT
// =====================================

async function logoutUser() {

    try {

        await fetch(`${API_URL}/auth/logout`, {
            method: "POST",
            credentials: "include"
        });

    } catch (error) {

        console.error("Logout error:", error);
    }

    window.location.href = "index.html";
}


// =====================================
// INITIALIZE DASHBOARD
// =====================================

document.addEventListener("DOMContentLoaded", async () => {

    setText(
        "currentDate",
        new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "2-digit",
            month: "short",
            year: "numeric"
        })
    );

    document.getElementById("logoutBtn")
        ?.addEventListener("click", logoutUser);

    document.getElementById("refreshDashboard")
        ?.addEventListener("click", async () => {
            await loadDashboard();
            await loadDashboardMeetings();
            await loadDashboardActivities();
        });

    const isLoggedIn = await verifyDashboardLogin();

    if (!isLoggedIn) return;

    await loadDashboard();
    await loadDashboardMeetings();
    await loadDashboardActivities();

});

// =====================================
// NOTIFICATION CENTER
// =====================================

async function loadNotifications() {
    try {
        const response = await fetch(`${API_URL}/notifications`, {
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Unable to load notifications");
        }

        const data = await response.json();

        const notifications = data.notifications || [];

        const countElement = document.getElementById("notificationCount");
        const subtitle = document.getElementById("notificationSubtitle");
        const list = document.getElementById("notificationList");

        if (!countElement || !list) return;

        countElement.textContent = data.unreadCount || 0;

        if (subtitle) {
            subtitle.textContent =
                `${data.unreadCount || 0} unread notifications`;
        }

        if (notifications.length === 0) {
            list.innerHTML = `
                <div class="notification-empty">
                    <span>🔔</span>
                    <p>No notifications yet</p>
                </div>
            `;
            return;
        }

        list.innerHTML = notifications.map(notification => `
            <div class="notification-item ${notification.isRead ? "" : "unread"}"
                 data-id="${notification._id}">

                <div class="notification-item-content">
                    <strong>${escapeNotificationText(notification.title)}</strong>
                    <p>${escapeNotificationText(notification.message)}</p>
                    <small>${new Date(notification.createdAt).toLocaleString()}</small>
                </div>

                ${notification.isRead ? "" : `
                    <button class="notification-read-btn"
                            data-id="${notification._id}"
                            type="button">
                        Mark read
                    </button>
                `}

            </div>
        `).join("");

    } catch (error) {
        console.error("Notification loading error:", error);
    }
}


// Safely display notification text
function escapeNotificationText(value) {
    const div = document.createElement("div");
    div.textContent = value || "";
    return div.innerHTML;
}


// =====================================
// NOTIFICATION DROPDOWN
// =====================================

function setupNotificationDropdown() {

    const notificationBtn = document.getElementById("notificationBtn");
    const notificationDropdown = document.getElementById("notificationDropdown");
    const markAllReadBtn = document.getElementById("markAllReadBtn");
    const notificationList = document.getElementById("notificationList");

    if (!notificationBtn || !notificationDropdown) return;

    notificationBtn.addEventListener("click", function (event) {
        event.stopPropagation();
        notificationDropdown.classList.toggle("show");
    });

    notificationDropdown.addEventListener("click", function (event) {
        event.stopPropagation();
    });

    document.addEventListener("click", function () {
        notificationDropdown.classList.remove("show");
    });

    // Mark all notifications as read
    if (markAllReadBtn) {
        markAllReadBtn.addEventListener("click", async function () {
            try {
                const response = await fetch(`${API_URL}/notifications/mark-all-read`, {
                    method: "PATCH",
                    credentials: "include"
                });

                if (!response.ok) {
                    throw new Error("Unable to mark notifications as read");
                }

                await loadNotifications();

            } catch (error) {
                console.error(error);
                alert("Could not update notifications.");
            }
        });
    }

    // Mark individual notification as read
    if (notificationList) {
        notificationList.addEventListener("click", async function (event) {

            const button = event.target.closest(".notification-read-btn");

            if (!button) return;

            const notificationId = button.dataset.id;

            try {
                const response = await fetch(
                    `${API_URL}/notifications/${notificationId}/read`,
                    {
                        method: "PATCH",
                        credentials: "include"
                    }
                );

                if (!response.ok) {
                    throw new Error("Unable to update notification");
                }

                await loadNotifications();

            } catch (error) {
                console.error(error);
                alert("Could not mark notification as read.");
            }
        });
    }

}


// =====================================
// INITIALIZE NOTIFICATIONS
// =====================================

document.addEventListener("DOMContentLoaded", function () {
    setupNotificationDropdown();
    loadNotifications();
});