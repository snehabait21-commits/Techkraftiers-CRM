
const API_URL = "https://techkraftiers-crm-backend.onrender.com/api";

const pipelineStages = [
    { status: "New", container: "cardsNew", count: "countNew" },
    { status: "Contacted", container: "cardsContacted", count: "countContacted" },
    { status: "Interested", container: "cardsInterested", count: "countInterested" },
    { status: "Follow-up", container: "cardsFollowUp", count: "countFollowUp" },
    { status: "Converted", container: "cardsConverted", count: "countConverted" },
    { status: "Lost", container: "cardsLost", count: "countLost" }
];

let pipelineLeads = [];


// CHECK LOGIN
async function checkPipelineLogin() {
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
async function loadPipelineLeads() {
    try {
        const response = await fetch(`${API_URL}/leads`, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load leads.");
        }

        pipelineLeads = data.leads;

        displayPipeline();
        updatePipelineStatistics();

    } catch (error) {
        console.error("Pipeline loading error:", error);

        document.getElementById("pipelineBoard").innerHTML =
            `<p class="pipeline-empty">Unable to load sales pipeline.</p>`;
    }
}


// DISPLAY PIPELINE
function displayPipeline() {

    pipelineStages.forEach(stage => {

        const container = document.getElementById(stage.container);

        container.innerHTML = "";

        const stageLeads = pipelineLeads.filter(
            lead => lead.status === stage.status
        );

        document.getElementById(stage.count).textContent =
            stageLeads.length;

        if (stageLeads.length === 0) {
            container.innerHTML =
                `<div class="pipeline-empty">No leads here yet</div>`;
            return;
        }

        stageLeads.forEach(lead => {

            const card = document.createElement("div");
            card.className = "pipeline-card";

            const name = document.createElement("h4");
            name.textContent = lead.contactPerson || "Unnamed Lead";

            const company = document.createElement("span");
            company.className = "pipeline-company";
            company.textContent = lead.companyName || "Individual Client";

            const service = document.createElement("div");
            service.className = "pipeline-card-detail";

            const serviceLabel = document.createElement("span");
            serviceLabel.textContent = "Service";

            const serviceValue = document.createElement("strong");
            serviceValue.textContent = lead.serviceInterested || "N/A";

            service.append(serviceLabel, serviceValue);

            const value = document.createElement("div");
            value.className = "pipeline-card-detail";

            const valueLabel = document.createElement("span");
            valueLabel.textContent = "Budget";

            const valueAmount = document.createElement("strong");
            valueAmount.className = "pipeline-value";

            valueAmount.textContent = Number(lead.estimatedValue || 0)
                .toLocaleString("en-IN", {
                    style: "currency",
                    currency: "INR",
                    maximumFractionDigits: 0
                });

            value.append(valueLabel, valueAmount);

            const executive = document.createElement("div");
            executive.className = "pipeline-card-detail";

            const executiveLabel = document.createElement("span");
            executiveLabel.textContent = "Assigned To";

            const executiveName = document.createElement("strong");

            executiveName.textContent = lead.assignedTo
                ? lead.assignedTo.name
                : "Unassigned";

            executive.append(executiveLabel, executiveName);

            
// CHANGE STATUS DROPDOWN
const statusSelect = document.createElement("select");
statusSelect.className = "pipeline-status-select";

pipelineStages.forEach(stage => {
    const option = document.createElement("option");
    option.value = stage.status;
    option.textContent = stage.status;

    if (lead.status === stage.status) {
        option.selected = true;
    }

    statusSelect.appendChild(option);
});

statusSelect.addEventListener("change", () => {
    updateLeadStatus(lead._id, statusSelect.value);
});

card.append(
    name,
    company,
    service,
    value,
    executive,
    statusSelect
);

container.appendChild(card);


        });

    });

}


// UPDATE LEAD STATUS
async function updateLeadStatus(leadId, newStatus) {
    try {
        const response = await fetch(`${API_URL}/leads/${leadId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify({
                status: newStatus
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to update lead status.");
        }

        alert("Lead status updated successfully!");

        await loadPipelineLeads();

    } catch (error) {
        alert(error.message);
        await loadPipelineLeads();
    }
}

// UPDATE STATISTICS
function updatePipelineStatistics() {

    const total = pipelineLeads.length;

    const converted = pipelineLeads.filter(
        lead => lead.status === "Converted"
    ).length;

    const lost = pipelineLeads.filter(
        lead => lead.status === "Lost"
    ).length;

    const progress = total - converted - lost;

    document.getElementById("pipelineTotal").textContent = total;

    document.getElementById("pipelineProgress").textContent = progress;

    document.getElementById("pipelineConverted").textContent = converted;

    document.getElementById("pipelineLost").textContent = lost;

}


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


// INITIALIZE
async function initializePipeline() {

    const authenticated = await checkPipelineLogin();

    if (authenticated) {
        await loadPipelineLeads();
    }

}

initializePipeline();
