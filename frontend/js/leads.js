
const API_URL = "https://techkraftiers-crm-backend.onrender.com/api";

let allLeads = [];
let editingLeadId = null;

// =====================================
// ACTIVITY TIMELINE
// =====================================

let currentActivityLeadId = null;


// LOAD ACTIVITIES FOR SELECTED LEAD
async function loadLeadActivities(leadId) {

    const timeline = document.getElementById("activityTimeline");

    timeline.innerHTML = `
        <p class="activity-empty">Loading activities...</p>
    `;

    try {

        const response = await fetch(
            `${API_URL}/activities/lead/${leadId}`,
            {
                credentials: "include"
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load activities.");
        }

        displayLeadActivities(data.activities || []);

    } catch (error) {

        console.error("Activity loading error:", error);

        timeline.innerHTML = `
            <p class="activity-empty">
                Unable to load activities. Please try again.
            </p>
        `;

    }

}


// DISPLAY ACTIVITIES
function displayLeadActivities(activities) {

    const timeline = document.getElementById("activityTimeline");

    if (!activities.length) {

        timeline.innerHTML = `
            <p class="activity-empty">
                No activities recorded yet. Add your first activity above.
            </p>
        `;

        return;
    }

    timeline.innerHTML = activities.map(activity => {

        const date = activity.activityDate
            ? new Date(activity.activityDate).toLocaleString("en-IN")
            : "Date unavailable";

        const createdBy = activity.createdBy?.name || "Unknown user";

        return `
            <div class="activity-item">

                <div class="activity-marker activity-${escapeHTML(
                    activity.type.toLowerCase().replace(/\s+/g, "-")
                )}">
                    ${escapeHTML(activity.type)}
                </div>

                <div class="activity-content">

                    <h4>${escapeHTML(activity.title)}</h4>

                    <p>${escapeHTML(activity.description || "No description added.")}</p>

                    <div class="activity-meta">
                        <span>${escapeHTML(date)}</span>
                        <span>By ${escapeHTML(createdBy)}</span>
                    </div>

                </div>

            </div>
        `;

    }).join("");

}


// ADD NEW ACTIVITY
document.getElementById("activityForm").addEventListener(
    "submit",
    async function (event) {

        event.preventDefault();

        if (!currentActivityLeadId) {
            alert("Please select a lead first.");
            return;
        }

        const saveButton = document.getElementById("saveActivityBtn");
        const message = document.getElementById("activityMessage");

        const activityData = {

            lead: currentActivityLeadId,

            type: document.getElementById("activityType").value,

            title: document.getElementById("activityTitle").value.trim(),

            description: document.getElementById("activityDescription").value.trim()

        };

        saveButton.disabled = true;
        message.textContent = "Saving activity...";

        try {

            const response = await fetch(`${API_URL}/activities`, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                credentials: "include",

                body: JSON.stringify(activityData)

            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to save activity.");
            }

            this.reset();

            message.textContent = "Activity added successfully!";

            await loadLeadActivities(currentActivityLeadId);

        } catch (error) {

            message.textContent = error.message;
            console.error("Add activity error:", error);

        } finally {

            saveButton.disabled = false;

        }

    }
);



// =====================================
// CHECK LOGIN SESSION
// =====================================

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

        const userName = document.getElementById("userName");

        userName.textContent = data.user.name + " (" + data.user.role + ")";

        document.getElementById("profileAvatar").textContent =
            data.user.name.charAt(0).toUpperCase();

        return true;

    } catch (error) {

        console.error("Login verification error:", error);
        window.location.href = "index.html";
        return false;

    }

}

// LOAD ACTIVE SALES EXECUTIVES
async function loadSalesExecutives() {

    const assignmentGroup = document.getElementById("assignmentGroup");
    const assignedTo = document.getElementById("assignedTo");

    try {
        // Check current user's role
        const response = await fetch(`${API_URL}/auth/me`, {
            credentials: "include"
        });

        const data = await response.json();

        // Only Admin can assign leads
        if (!data.success || data.user.role !== "Admin") {
            assignmentGroup.style.display = "none";
            return;
        }

        assignmentGroup.style.display = "block";

        // Fetch team members
        const teamResponse = await fetch(`${API_URL}/team`, {
            credentials: "include"
        });

        const teamData = await teamResponse.json();

        if (!teamResponse.ok || !teamData.success) {
            throw new Error(teamData.message || "Unable to load sales team.");
        }

        // Keep only active executives
        const activeExecutives = teamData.executives.filter(
            executive => executive.isActive
        );

        assignedTo.innerHTML =
            '<option value="">Select Sales Executive</option>';

        activeExecutives.forEach(executive => {
            const option = document.createElement("option");

            option.value = executive._id;
            option.textContent = executive.name;

            assignedTo.appendChild(option);
        });

    } catch (error) {
        console.error("Sales Executive loading error:", error);
    }
}


// =====================================
// LOAD ALL LEADS
// =====================================

async function loadLeads() {

    try {

        const response = await fetch(`${API_URL}/leads`, {
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Unable to load leads.");
        }

        const data = await response.json();

        if (data.success) {

            allLeads = data.leads || [];

            displayLeads(allLeads);
            updateLeadStatistics();

        }

    } catch (error) {

        console.error("Load leads error:", error);

        document.getElementById("leadsTableBody").innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    Unable to load leads. Please refresh the page.
                </td>
            </tr>
        `;

    }

}


// =====================================
// DISPLAY LEADS IN TABLE
// =====================================

function displayLeads(leads) {

    const tableBody = document.getElementById("leadsTableBody");

    tableBody.innerHTML = "";

    document.getElementById("leadCount").textContent =
        `${leads.length} Leads`;

    if (leads.length === 0) {

        tableBody.innerHTML = `
            <tr>
                <td colspan="8" class="empty-state">
                    <div class="empty-icon">♙</div>
                    <h3>No leads found</h3>
                    <p>Add your first business enquiry to get started.</p>
                </td>
            </tr>
        `;

        return;

    }

    leads.forEach(lead => {

        const row = document.createElement("tr");

        const companyCell = document.createElement("td");

        const leadName = document.createElement("span");
        leadName.className = "lead-name";
        leadName.textContent = lead.contactPerson || "N/A";

        const companyName = document.createElement("span");
        companyName.className = "lead-company";
        companyName.textContent = lead.companyName || "Individual Client";

        companyCell.append(leadName, companyName);


        const contactCell = document.createElement("td");

        const phone = document.createElement("span");
        phone.className = "contact-detail";
        phone.textContent = lead.phone || "N/A";

        const email = document.createElement("span");
        email.className = "contact-email";
        email.textContent = lead.email || "No email";

        contactCell.append(phone, email);


        const serviceCell = document.createElement("td");
        serviceCell.textContent = lead.serviceInterested || "N/A";


        const sourceCell = document.createElement("td");
        sourceCell.textContent = lead.leadSource || "Manual Entry";


        const statusCell = document.createElement("td");

        const statusBadge = document.createElement("span");

        const statusClass = (lead.status || "New")
            .toLowerCase()
            .replace(/\s+/g, "-");

        statusBadge.className = `status-badge status-${statusClass}`;
        statusBadge.textContent = lead.status || "New";

        statusCell.appendChild(statusBadge);


        const valueCell = document.createElement("td");

        valueCell.textContent = Number(lead.estimatedValue || 0)
            .toLocaleString("en-IN", {
                style: "currency",
                currency: "INR",
                maximumFractionDigits: 0
            });


// ASSIGNED EXECUTIVE
const assignedCell = document.createElement("td");

assignedCell.textContent = lead.assignedTo
    ? lead.assignedTo.name
    : "Unassigned";

        const actionCell = document.createElement("td");

        const actions = document.createElement("div");
        actions.className = "action-buttons";

        
const viewButton = document.createElement("button");
viewButton.className = "action-btn view-btn";
viewButton.textContent = "View";
viewButton.title = "View Lead Details";
viewButton.dataset.action = "view";
viewButton.dataset.id = lead._id;

const editButton = document.createElement("button");
editButton.className = "action-btn edit-btn";
editButton.textContent = "Edit";
editButton.title = "Edit Lead";
editButton.dataset.action = "edit";
editButton.dataset.id = lead._id;

const deleteButton = document.createElement("button");
deleteButton.className = "action-btn delete-btn";
deleteButton.textContent = "Delete";
deleteButton.title = "Delete Lead";
deleteButton.dataset.action = "delete";
deleteButton.dataset.id = lead._id;

actions.append(viewButton, editButton, deleteButton);

        actionCell.appendChild(actions);


      
row.append(
    companyCell,
    contactCell,
    serviceCell,
    sourceCell,
    statusCell,
    assignedCell,
    valueCell,
    actionCell
);


        tableBody.appendChild(row);

    });

}


// =====================================
// UPDATE STATISTICS
// =====================================

function updateLeadStatistics() {

    const total = allLeads.length;

    const newCount = allLeads.filter(
        lead => lead.status === "New"
    ).length;

    const contactedCount = allLeads.filter(
        lead => lead.status === "Contacted"
    ).length;

    const convertedCount = allLeads.filter(
        lead => lead.status === "Converted"
    ).length;

    document.getElementById("totalLeads").textContent = total;

    document.getElementById("newLeads").textContent = newCount;

    document.getElementById("contactedLeads").textContent = contactedCount;

    document.getElementById("convertedLeads").textContent = convertedCount;

}


// =====================================
// OPEN AND CLOSE MODAL
// =====================================

const leadModal = document.getElementById("leadModal");

document.getElementById("openLeadModal").addEventListener("click", () => {

    editingLeadId = null;

    document.getElementById("leadForm").reset();

    document.getElementById("modalTitle").textContent = "Add New Lead";

    document.getElementById("saveLeadBtn").textContent = "Save Lead";

    document.getElementById("formMessage").textContent = "";

    document.getElementById("serviceInterested").innerHTML =
        '<option value="">Select service</option>';

    leadModal.classList.add("show");

});


function closeLeadModal() {

    leadModal.classList.remove("show");

    document.getElementById("leadForm").reset();

    editingLeadId = null;

}


document.getElementById("closeLeadModal").addEventListener("click", closeLeadModal);

document.getElementById("cancelLead").addEventListener("click", closeLeadModal);


// Close modal when clicking outside

leadModal.addEventListener("click", function (event) {

    if (event.target === leadModal) {
        closeLeadModal();
    }

});


// =====================================
// SERVICE DROPDOWN
// =====================================

const services = {

    "IT Services": [
        "Website Development",
        "E-commerce Website",
        "Custom Software",
        "Web Application",
        "Mobile App Development",
        "UI/UX Design",
        "Website Maintenance",
        "Hosting"
    ],

    "Digital Marketing": [
        "SEO",
        "Social Media Management",
        "Social Media Marketing",
        "Google Ads",
        "Meta Ads",
        "Content Marketing",
        "Branding & Graphic Design",
        "Email Marketing",
        "Performance Marketing"
    ]

};


document.getElementById("serviceCategory").addEventListener("change", function () {

    const category = this.value;

    const serviceSelect = document.getElementById("serviceInterested");

    serviceSelect.innerHTML = '<option value="">Select service</option>';

    if (services[category]) {

        services[category].forEach(service => {

            const option = document.createElement("option");

            option.value = service;
            option.textContent = service;

            serviceSelect.appendChild(option);

        });

    }

});


// =====================================
// ADD OR UPDATE LEAD
// =====================================

document.getElementById("leadForm").addEventListener("submit", async function (event) {

    event.preventDefault();

    const message = document.getElementById("formMessage");

    const saveButton = document.getElementById("saveLeadBtn");

    message.textContent = "Saving lead...";
    message.style.color = "#3978d4";

    saveButton.disabled = true;

    const leadData = {

        companyName: document.getElementById("companyName").value.trim(),

        contactPerson: document.getElementById("contactPerson").value.trim(),

        email: document.getElementById("email").value.trim(),

        phone: document.getElementById("phone").value.trim(),

        designation: document.getElementById("designation").value.trim(),

address: document.getElementById("address").value.trim(),

callStatus: document.getElementById("callStatus").value,

whatsappSent: document.getElementById("whatsappSent").value,

websiteAvailable: document.getElementById("websiteAvailable").value,

requirement: document.getElementById("requirement").value.trim(),

        serviceCategory: document.getElementById("serviceCategory").value,

        clientIndustry: document.getElementById("clientIndustry").value,

        serviceInterested: document.getElementById("serviceInterested").value,

        assignedTo: document.getElementById("assignedTo").value || null,

        leadSource: document.getElementById("leadSource").value,

        estimatedValue: Number(document.getElementById("estimatedValue").value) || 0,

        status: document.getElementById("leadStatus").value,

        nextFollowUp: document.getElementById("nextFollowUp").value || null,

        notes: document.getElementById("notes").value.trim()

    };


    try {

        const url = editingLeadId
            ? `${API_URL}/leads/${editingLeadId}`
            : `${API_URL}/leads`;

        const response = await fetch(url, {

            method: editingLeadId ? "PUT" : "POST",

            headers: {
                "Content-Type": "application/json"
            },

            credentials: "include",

            body: JSON.stringify(leadData)

        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to save lead.");
        }

        message.textContent = editingLeadId
            ? "Lead updated successfully!"
            : "Lead added successfully!";

        message.style.color = "green";

        await loadLeads();

        setTimeout(() => {
            closeLeadModal();
        }, 700);


    } catch (error) {

        message.textContent = error.message;
        message.style.color = "red";

    } finally {

        saveButton.disabled = false;

    }

});


// SAFE TEXT HELPER
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[char];
    });
}

// CLOSE VIEW DETAILS POPUP
document.getElementById("closeViewModal").addEventListener("click", function () {
    document.getElementById("viewLeadModal").classList.remove("show");
});

document.getElementById("closeViewModalBtn").addEventListener("click", function () {
    document.getElementById("viewLeadModal").classList.remove("show");
});

// =====================================
// EDIT AND DELETE LEADS
// =====================================

document.getElementById("leadsTableBody").addEventListener("click", async function (event) {

    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const leadId = button.dataset.id;

    const action = button.dataset.action;

    const lead = allLeads.find(item => item._id === leadId);

    if (!lead) return;


    // VIEW LEAD DETAILS
    if (action === "view") {

        const details = `
            <div class="lead-detail-item">
                <span>Company Name</span>
                <strong>${escapeHTML(lead.companyName || "Individual Client")}</strong>
            </div>

            <div class="lead-detail-item">
                <span>Contact Person</span>
                <strong>${escapeHTML(lead.contactPerson || "N/A")}</strong>
            </div>

            <div class="lead-detail-item">
                <span>Email</span>
                <strong>${escapeHTML(lead.email || "N/A")}</strong>
            </div>

            <div class="lead-detail-item">
                <span>Phone</span>
                <strong>${escapeHTML(lead.phone || "N/A")}</strong>
            </div>

            <div class="lead-detail-item">
    <span>Designation</span>
    <strong>${escapeHTML(lead.designation || "N/A")}</strong>
</div>

<div class="lead-detail-item full-width">
    <span>Address</span>
    <strong>${escapeHTML(lead.address || "N/A")}</strong>
</div>

<div class="lead-detail-item">
    <span>Call Status</span>
    <strong>${escapeHTML(lead.callStatus || "N/A")}</strong>
</div>

<div class="lead-detail-item">
    <span>WhatsApp Message Sent</span>
    <strong>${escapeHTML(lead.whatsappSent || "N/A")}</strong>
</div>

<div class="lead-detail-item">
    <span>Website Available</span>
    <strong>${escapeHTML(lead.websiteAvailable || "N/A")}</strong>
</div>

<div class="lead-detail-item full-width">
    <span>Requirement</span>
    <strong>${escapeHTML(lead.requirement || "N/A")}</strong>
</div>

            <div class="lead-detail-item">
    <span>Client Industry</span>
    <strong>${escapeHTML(lead.clientIndustry || "N/A")}</strong>
</div>

<div class="lead-detail-item">
    <span>Business Category</span>
    <strong>${escapeHTML(lead.serviceCategory || "N/A")}</strong>
</div>

            <div class="lead-detail-item">
                <span>Service Interested</span>
                <strong>${escapeHTML(lead.serviceInterested || "N/A")}</strong>
            </div>

            <div class="lead-detail-item">
                <span>Lead Source</span>
                <strong>${escapeHTML(lead.leadSource || "N/A")}</strong>
            </div>

            <div class="lead-detail-item">
                <span>Status</span>
                <strong>${escapeHTML(lead.status || "New")}</strong>
            </div>

            <div class="lead-detail-item">
                <span>Estimated Value</span>
                <strong>₹${Number(lead.estimatedValue || 0).toLocaleString("en-IN")}</strong>
            </div>

            <div class="lead-detail-item">
                <span>Next Follow-up</span>
                <strong>${lead.nextFollowUp ? new Date(lead.nextFollowUp).toLocaleDateString("en-IN") : "Not scheduled"}</strong>
            </div>

            <div class="lead-detail-item full-width">
                <span>Notes</span>
                <strong>${escapeHTML(lead.notes || "No notes added")}</strong>
            </div>
        `;

        
currentActivityLeadId = leadId;

// Reset activity form
document.getElementById("activityForm").reset();

document.getElementById("activityMessage").textContent = "";

// Show lead details popup
document.getElementById("viewLeadContent").innerHTML = details;

document.getElementById("viewLeadModal").classList.add("show");

// Load this lead's activity timeline
await loadLeadActivities(leadId);

return;

    }

    // EDIT LEAD

    if (action === "edit") {

        editingLeadId = leadId;

        document.getElementById("modalTitle").textContent = "Edit Lead";

        document.getElementById("saveLeadBtn").textContent = "Update Lead";

        document.getElementById("companyName").value = lead.companyName || "";

        document.getElementById("contactPerson").value = lead.contactPerson || "";

        document.getElementById("email").value = lead.email || "";

        document.getElementById("phone").value = lead.phone || "";

        document.getElementById("designation").value =
    lead.designation || "";

document.getElementById("address").value =
    lead.address || "";

document.getElementById("callStatus").value =
    lead.callStatus || "";

document.getElementById("whatsappSent").value =
    lead.whatsappSent || "";

document.getElementById("websiteAvailable").value =
    lead.websiteAvailable || "";

document.getElementById("requirement").value =
    lead.requirement || "";

        document.getElementById("serviceCategory").value = lead.serviceCategory || "";

        document.getElementById("clientIndustry").value = lead.clientIndustry || "";

        document.getElementById("serviceCategory").dispatchEvent(
            new Event("change")
        );

        document.getElementById("serviceInterested").value =
            lead.serviceInterested || "";

            document.getElementById("assignedTo").value =
    lead.assignedTo || "";

        document.getElementById("leadSource").value =
            lead.leadSource || "Manual Entry";

        document.getElementById("estimatedValue").value =
            lead.estimatedValue || 0;

        document.getElementById("leadStatus").value =
            lead.status || "New";

        document.getElementById("nextFollowUp").value =
            lead.nextFollowUp
                ? new Date(lead.nextFollowUp).toISOString().split("T")[0]
                : "";

        document.getElementById("notes").value = lead.notes || "";

        document.getElementById("formMessage").textContent = "";

        leadModal.classList.add("show");

    }


    // DELETE LEAD

    if (action === "delete") {

        const confirmDelete = confirm(
            `Are you sure you want to delete the lead "${lead.contactPerson}"?`
        );

        if (!confirmDelete) return;

        try {

            const response = await fetch(`${API_URL}/leads/${leadId}`, {

                method: "DELETE",

                credentials: "include"

            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to delete lead.");
            }

            alert("Lead deleted successfully!");

            await loadLeads();

        } catch (error) {

            alert(error.message);

        }

    }

});


// =====================================
// SEARCH AND FILTER
// =====================================

function applyFilters() {

    const search = document.getElementById("searchInput")
        .value.toLowerCase().trim();

    const category = document.getElementById("categoryFilter").value;

    const status = document.getElementById("statusFilter").value;

    const filteredLeads = allLeads.filter(lead => {

        const searchableText = [

            lead.companyName,
            lead.contactPerson,
            lead.email,
            lead.phone,
            lead.serviceInterested,
            lead.clientIndustry

        ].join(" ").toLowerCase();

        const matchesSearch = searchableText.includes(search);

        const matchesCategory =
            !category || lead.serviceCategory === category;

        const matchesStatus =
            !status || lead.status === status;

        return matchesSearch && matchesCategory && matchesStatus;

    });

    displayLeads(filteredLeads);

}


document.getElementById("searchInput").addEventListener("input", applyFilters);

document.getElementById("categoryFilter").addEventListener("change", applyFilters);

document.getElementById("statusFilter").addEventListener("change", applyFilters);


// =====================================
// MOBILE SIDEBAR
// =====================================

document.getElementById("menuBtn").addEventListener("click", () => {

    document.getElementById("sidebar").classList.toggle("open");

});


// =====================================
// INITIALIZE PAGE
// =====================================

 
async function initializeLeadsPage() {

    const authenticated = await checkLogin();

    if (authenticated) {

        await loadSalesExecutives();

        await loadLeads();

    }

}

initializeLeadsPage();

