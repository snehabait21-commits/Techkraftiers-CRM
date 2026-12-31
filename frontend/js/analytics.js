
/* =====================================
   ANALYTICS DASHBOARD
===================================== */
document.addEventListener("DOMContentLoaded", async () => {
    await loadAnalytics();
    await loadActivityAnalytics();
});

let statusChartInstance;
let monthlyChartInstance;
let serviceChartInstance;
let sourceChartInstance;
let teamChartInstance;
let activityTypeChartInstance;
let activityMonthlyChartInstance;


// Currency formatter
function formatCurrency(value) {
    return Number(value || 0).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    });
}


// Fetch analytics data
async function loadAnalytics() {
    try {
        const response = await fetch(
            "https://techkraftiers-crm-backend.onrender.com/api/leads/analytics",
            {
                method: "GET",
                credentials: "include"
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Unable to load analytics.");
        }

        const data = result.analytics;

        // Update KPI cards
        document.getElementById("totalLeads").textContent =
            data.totalLeads;

        document.getElementById("convertedLeads").textContent =
            data.convertedLeads;

        document.getElementById("conversionRate").textContent =
            data.conversionRate + "%";

        document.getElementById("pipelineValue").textContent =
            formatCurrency(data.pipelineValue);

        // Render charts
        createStatusChart(data.statusData);
        createMonthlyChart(data.monthlyData);
        createServiceChart(data.serviceData);
        createSourceChart(data.sourceData);
        createTeamChart(data.teamData);

    } catch (error) {
        console.error("Analytics loading error:", error);
        alert("Unable to load analytics. Please check your backend connection and login session.");
    }
}


// =====================================
// LOAD ACTIVITY ANALYTICS
// =====================================

async function loadActivityAnalytics() {

    try {

        const response = await fetch(
            "https://techkraftiers-crm-backend.onrender.com/api/activities/analytics",
            {
                method: "GET",
                credentials: "include"
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Unable to load activity analytics.");
        }

        const stats = result.stats || {};

        // Update activity KPI cards
        document.getElementById("analyticsTotalActivities").textContent =
            stats.totalActivities || 0;

        document.getElementById("analyticsTotalCalls").textContent =
            stats.calls || 0;

        document.getElementById("analyticsTotalEmails").textContent =
            stats.emails || 0;

        document.getElementById("analyticsTotalMeetings").textContent =
            stats.meetings || 0;

        document.getElementById("analyticsTotalFollowUps").textContent =
            stats.followUps || 0;

        document.getElementById("analyticsTotalNotes").textContent =
            stats.notes || 0;

        // Render activity charts
        createActivityTypeChart(result.activityTypeData || []);

        createActivityMonthlyChart(result.monthlyData || {
            labels: [],
            counts: []
        });

    } catch (error) {

        console.error("Activity analytics error:", error);

    }
}

// Chart 1: Leads by Status
function createStatusChart(data) {
    const ctx = document.getElementById("statusChart");

    if (statusChartInstance) {
        statusChartInstance.destroy();
    }

    statusChartInstance = new Chart(ctx, {
        type: "doughnut",

        data: {
            labels: data.map(item => item._id || "Unknown"),

            datasets: [{
                data: data.map(item => item.count),

                backgroundColor: [
                    "#B7F34A",
                    "#0E4935",
                    "#E9B949",
                    "#36A2A2",
                    "#7C83FD",
                    "#E76F51"
                ],

                borderWidth: 0,
                hoverOffset: 8
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: "bottom"
                }
            }
        }
    });
}


// Chart 2: Monthly Lead Growth
function createMonthlyChart(data) {
    const ctx = document.getElementById("monthlyChart");

    if (monthlyChartInstance) {
        monthlyChartInstance.destroy();
    }

    monthlyChartInstance = new Chart(ctx, {
        type: "line",

        data: {
            labels: data.labels,

            datasets: [{
                label: "New Leads",
                data: data.counts,

                borderColor: "#0E4935",
                backgroundColor: "rgba(14, 73, 53, 0.12)",

                fill: true,
                tension: 0.4,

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


// Chart 3: Leads by Service
function createServiceChart(data) {
    const ctx = document.getElementById("serviceChart");

    if (serviceChartInstance) {
        serviceChartInstance.destroy();
    }

    serviceChartInstance = new Chart(ctx, {
        type: "bar",

        data: {
            labels: data.map(item => item._id || "Unknown"),

            datasets: [{
                label: "Leads",
                data: data.map(item => item.count),

                backgroundColor: "#0E4935",
                borderRadius: 7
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


// Chart 4: Leads by Source
function createSourceChart(data) {
    const ctx = document.getElementById("sourceChart");

    if (sourceChartInstance) {
        sourceChartInstance.destroy();
    }

    sourceChartInstance = new Chart(ctx, {
        type: "bar",

        data: {
            labels: data.map(item => item._id || "Unknown"),

            datasets: [{
                label: "Leads",
                data: data.map(item => item.count),

                backgroundColor: "#B7F34A",
                borderRadius: 7
            }]
        },

        options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    display: false
                }
            },

            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            }
        }
    });
}


// Chart 5: Sales Team Performance
function createTeamChart(data) {
    const ctx = document.getElementById("teamChart");

    if (teamChartInstance) {
        teamChartInstance.destroy();
    }

    teamChartInstance = new Chart(ctx, {
        type: "bar",

        data: {
            labels: data.map(item => item.name),

            datasets: [
                {
                    label: "Assigned Leads",
                    data: data.map(item => item.assigned),
                    backgroundColor: "#0E4935",
                    borderRadius: 6
                },
                {
                    label: "Converted Leads",
                    data: data.map(item => item.converted),
                    backgroundColor: "#B7F34A",
                    borderRadius: 6
                }
            ]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: "bottom"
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

 
// =====================================
// CHART 6: ACTIVITIES BY TYPE
// =====================================

function createActivityTypeChart(data) {

    const ctx = document.getElementById("activityTypeChart");

    if (!ctx) return;

    if (activityTypeChartInstance) {
        activityTypeChartInstance.destroy();
    }

    const activityTypes = ["Call", "Email", "Meeting", "Follow-up", "Note"];

    const counts = activityTypes.map(type => {
        const record = data.find(item => item._id === type);
        return record ? record.count : 0;
    });

    activityTypeChartInstance = new Chart(ctx, {

        type: "doughnut",

        data: {
            labels: activityTypes,

            datasets: [{
                data: counts,

                backgroundColor: [
                    "#0E4935",
                    "#B7F34A",
                    "#E9B949",
                    "#36A2A2",
                    "#9775C8"
                ],

                borderWidth: 2,
                borderColor: "#FFFFFF",
                hoverOffset: 8
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: "bottom"
                }
            },

            cutout: "65%"
        }
    });
}


// =====================================
// CHART 7: MONTHLY ACTIVITY GROWTH
// =====================================

function createActivityMonthlyChart(data) {

    const ctx = document.getElementById("activityMonthlyChart");

    if (!ctx) return;

    if (activityMonthlyChartInstance) {
        activityMonthlyChartInstance.destroy();
    }

    activityMonthlyChartInstance = new Chart(ctx, {

        type: "line",

        data: {
            labels: data.labels || [],

            datasets: [{
                label: "Activities",
                data: data.counts || [],

                borderColor: "#0E4935",
                backgroundColor: "rgba(183, 243, 74, 0.20)",

                fill: true,
                tension: 0.4,
                borderWidth: 3,

                pointRadius: 5,
                pointBackgroundColor: "#B7F34A",
                pointBorderColor: "#0E4935"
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

}
