
const API_URL = "https://techkraftiers-crm-backend.onrender.com/api";

let allMeetings = [];
let allLeads = [];
let allClients = [];
let allExecutives = [];
let currentUser = null;
let editingMeetingId = null;


// =====================================
// API HELPER
// =====================================

async function apiRequest(endpoint, method = "GET", body = null) {

    const options = {
        method,
        credentials: "include",
        headers: {}
    };

    if (body) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    const response = await fetch(`${API_URL}${endpoint}`, options);
    const data = await response.json();

    if (!response.ok || data.success === false) {
        throw new Error(data.message || "Something went wrong.");
    }

    return data;
}


// =====================================
// HELPER FUNCTIONS
// =====================================

function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


function formatDate(date) {

    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}


// Display database time in AM/PM format
function formatTime(time) {

    if (!time) return "-";

    const [hours, minutes] = time.split(":").map(Number);

    const date = new Date();
    date.setHours(hours, minutes, 0, 0);

    return date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });
}


// Convert 12-hour time to 24-hour format for database
function convertTo24Hour(time, period) {

    if (!time || !/^(0[1-9]|1[0-2]):[0-5][0-9]$/.test(time)) {
        return null;
    }

    let [hours, minutes] = time.split(":").map(Number);

    if (period === "AM" && hours === 12) {
        hours = 0;
    } else if (period === "PM" && hours !== 12) {
        hours += 12;
    }

    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}


// Convert database 24-hour time to 12-hour time for editing
function convertTo12Hour(time) {

    if (!time) {
        return { time: "", period: "AM" };
    }

    const [hours, minutes] = time.split(":").map(Number);

    const period = hours >= 12 ? "PM" : "AM";

    let displayHours = hours % 12;

    if (displayHours === 0) {
        displayHours = 12;
    }

    return {
        time: `${String(displayHours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
        period
    };
}


function getId(value) {

    if (!value) return "";

    return typeof value === "object" ? value._id : value;
}


function showMessage(message, isError = false) {

    const element = document.getElementById("meetingMessage");

    if (!element) return;

    element.textContent = message;
    element.style.color = isError ? "#C04444" : "#0E7041";

    if (message) {
        setTimeout(() => {
            element.textContent = "";
        }, 4000);
    }
}


// =====================================
// AUTHENTICATION
// =====================================

async function checkMeetingLogin() {

    try {

        const data = await apiRequest("/auth/me");

        if (!data.user) {
            throw new Error("User information not found.");
        }

        currentUser = data.user;

        document.getElementById("userName").textContent =
            `${currentUser.name} (${currentUser.role})`;

        const sidebarUser = document.getElementById("sidebarUserName");

        if (sidebarUser) {
            sidebarUser.textContent = currentUser.name;
        }

        if (currentUser.role !== "Admin") {

            document.getElementById("meetingAssignedTo")
                .closest(".form-group").style.display = "none";
        }

        return true;

    } catch (error) {

        console.error("Login error:", error);

        alert("Please log in to access Meetings.");

        window.location.href = "index.html";

        return false;
    }
}


// =====================================
// LOAD LEADS, CLIENTS AND TEAM
// =====================================

async function loadDropdownData() {

    try {

        const [leadData, clientData] = await Promise.all([
            apiRequest("/leads"),
            apiRequest("/clients")
        ]);

        allLeads = leadData.leads || [];
        allClients = clientData.clients || [];

        populateLeadDropdown();
        populateClientDropdown();

    } catch (error) {

        console.error("Dropdown loading error:", error);
        showMessage("Unable to load leads or clients.", true);
    }

    if (currentUser.role === "Admin") {

        try {

            const teamData = await apiRequest("/team");

            allExecutives = teamData.executives || [];

            populateExecutiveDropdown();

        } catch (error) {

            console.error("Team loading error:", error);
        }
    }
}


// =====================================
// POPULATE LEAD DROPDOWN
// =====================================

function populateLeadDropdown() {

    const select = document.getElementById("meetingLead");

    select.innerHTML = `<option value="">No Lead Selected</option>`;

    allLeads.forEach(lead => {

        const option = document.createElement("option");

        option.value = lead._id;
        option.textContent =
            `${lead.companyName || "Lead"} - ${lead.contactPerson || ""}`;

        select.appendChild(option);
    });
}


// =====================================
// POPULATE CLIENT DROPDOWN
// =====================================

function populateClientDropdown() {

    const select = document.getElementById("meetingClient");

    select.innerHTML = `<option value="">No Client Selected</option>`;

    allClients.forEach(client => {

        const option = document.createElement("option");

        option.value = client._id;
        option.textContent =
            `${client.companyName || client.name || "Client"} - ${client.contactPerson || ""}`;

        select.appendChild(option);
    });
}


// =====================================
// POPULATE EXECUTIVE DROPDOWN
// =====================================

function populateExecutiveDropdown() {

    const select = document.getElementById("meetingAssignedTo");

    select.innerHTML = `<option value="">Assign to yourself</option>`;

    allExecutives
        .filter(executive => executive.isActive !== false)
        .forEach(executive => {

            const option = document.createElement("option");

            option.value = executive._id;
            option.textContent = executive.name;

            select.appendChild(option);
        });
}


// =====================================
// LOAD MEETINGS
// =====================================

async function loadMeetings() {

    const tbody = document.getElementById("meetingsTableBody");

    tbody.innerHTML = `
        <tr>
            <td colspan="7" class="empty-cell">Loading meetings...</td>
        </tr>
    `;

    try {

        const data = await apiRequest("/meetings");

        allMeetings = data.meetings || [];

        updateMeetingStatistics();
        renderMeetings();

    } catch (error) {

        console.error("Meetings loading error:", error);

        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-cell">
                    Unable to load meetings.
                </td>
            </tr>
        `;

        showMessage(error.message, true);
    }
}


// =====================================
// MEETING STATISTICS
// =====================================

function updateMeetingStatistics() {

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const scheduled = allMeetings.filter(meeting =>
        meeting.status === "Scheduled"
    );

    const todayCount = scheduled.filter(meeting => {

        const date = new Date(meeting.meetingDate);

        return date >= today && date < tomorrow;

    }).length;

    const upcomingCount = scheduled.filter(meeting =>
        new Date(meeting.meetingDate) >= tomorrow
    ).length;

    const completedCount = allMeetings.filter(meeting =>
        meeting.status === "Completed"
    ).length;

    document.getElementById("totalMeetings").textContent =
        allMeetings.length;

    document.getElementById("todayMeetings").textContent =
        todayCount;

    document.getElementById("upcomingMeetings").textContent =
        upcomingCount;

    document.getElementById("completedMeetings").textContent =
        completedCount;
}


// =====================================
// RENDER MEETINGS TABLE
// =====================================

function renderMeetings() {

    const tbody = document.getElementById("meetingsTableBody");

    const search = document.getElementById("meetingSearch")
        .value.toLowerCase().trim();

    const statusFilter =
        document.getElementById("meetingStatusFilter").value;

    const typeFilter =
        document.getElementById("meetingTypeFilter").value;

    const filteredMeetings = allMeetings.filter(meeting => {

        const leadName = meeting.lead?.companyName || "";

        const clientName = meeting.client?.companyName ||
            meeting.client?.name || "";

        const assignedName = meeting.assignedTo?.name || "";

        const searchText = [
            meeting.title,
            leadName,
            clientName,
            assignedName,
            meeting.agenda
        ].join(" ").toLowerCase();

        const matchesSearch = searchText.includes(search);

        const matchesStatus =
            !statusFilter || meeting.status === statusFilter;

        const matchesType =
            !typeFilter || meeting.meetingType === typeFilter;

        return matchesSearch && matchesStatus && matchesType;
    });

    if (!filteredMeetings.length) {

        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-cell">
                    No meetings found.
                </td>
            </tr>
        `;

        return;
    }

    tbody.innerHTML = filteredMeetings.map(meeting => {

        const relatedName =
            meeting.lead?.companyName ||
            meeting.client?.companyName ||
            meeting.client?.name ||
            "No linked lead/client";

        const assignedName =
            meeting.assignedTo?.name || "-";

        const statusClass =
            String(meeting.status || "Scheduled").toLowerCase();

        let meetingIcon = "fa-video";

        if (meeting.meetingType === "In Person") {
            meetingIcon = "fa-location-dot";
        } else if (meeting.meetingType === "Phone") {
            meetingIcon = "fa-phone";
        }

        return `
            <tr>

                <td>
                    <div class="meeting-title-cell">
                        ${escapeHTML(meeting.title)}
                    </div>

                    <span class="meeting-subtext">
                        ${escapeHTML(meeting.agenda || "No agenda added")}
                    </span>
                </td>

                <td>
                    ${escapeHTML(relatedName)}
                </td>

                <td>
                    <div class="meeting-time-cell">
                        <strong>${formatDate(meeting.meetingDate)}</strong>
                        <br>
                        ${formatTime(meeting.startTime)}
                        -
                        ${formatTime(meeting.endTime)}
                    </div>
                </td>

                <td>
                    <span class="meeting-type-label">
                        <i class="fas ${meetingIcon}"></i>
                        ${escapeHTML(meeting.meetingType)}
                    </span>
                </td>

                <td>
                    ${escapeHTML(assignedName)}
                </td>

                <td>
                    <span class="meeting-status ${statusClass}">
                        ${escapeHTML(meeting.status)}
                    </span>
                </td>

                <td>
                    <div class="meeting-actions">

                        <button
                            class="meeting-action-btn"
                            title="Edit Meeting"
                            onclick="editMeeting('${meeting._id}')">
                            <i class="fas fa-pen"></i>
                        </button>

                        <button
                            class="meeting-action-btn delete"
                            title="Delete Meeting"
                            onclick="deleteMeeting('${meeting._id}')">
                            <i class="fas fa-trash"></i>
                        </button>

                    </div>
                </td>

            </tr>
        `;

    }).join("");
}


// =====================================
// OPEN MEETING MODAL
// =====================================

function openMeetingModal() {

    editingMeetingId = null;

    document.getElementById("meetingForm").reset();

    document.getElementById("meetingModalTitle").textContent =
        "Schedule Meeting";

    document.getElementById("saveMeetingBtn").innerHTML =
        `<i class="fas fa-calendar-check"></i> Save Meeting`;

    document.getElementById("meetingStatusGroup").style.display = "none";

    document.getElementById("meetingModal").classList.add("show");

    document.getElementById("meetingDate").min =
        new Date().toISOString().split("T")[0];
}


// =====================================
// CLOSE MEETING MODAL
// =====================================

function closeMeetingModal() {

    document.getElementById("meetingModal").classList.remove("show");

    document.getElementById("meetingForm").reset();

    editingMeetingId = null;
}


// =====================================
// EDIT MEETING
// =====================================

function editMeeting(id) {

    const meeting = allMeetings.find(item => item._id === id);

    if (!meeting) return;

    editingMeetingId = id;

    document.getElementById("meetingModalTitle").textContent =
        "Edit Meeting";

    document.getElementById("saveMeetingBtn").innerHTML =
        `<i class="fas fa-save"></i> Update Meeting`;

    document.getElementById("meetingTitle").value = meeting.title || "";

    document.getElementById("meetingLead").value =
        getId(meeting.lead);

    document.getElementById("meetingClient").value =
        getId(meeting.client);

    document.getElementById("meetingDate").value =
        new Date(meeting.meetingDate).toISOString().split("T")[0];

    document.getElementById("meetingType").value =
        meeting.meetingType || "Online";


    // Restore start time and AM/PM
    const startTimeData = convertTo12Hour(meeting.startTime);

    document.getElementById("meetingStartTime").value =
        startTimeData.time;

    document.getElementById("meetingStartPeriod").value =
        startTimeData.period;


    // Restore end time and AM/PM
    const endTimeData = convertTo12Hour(meeting.endTime);

    document.getElementById("meetingEndTime").value =
        endTimeData.time;

    document.getElementById("meetingEndPeriod").value =
        endTimeData.period;


    document.getElementById("meetingLink").value =
        meeting.meetingLink || "";

    document.getElementById("meetingLocation").value =
        meeting.location || "";

    document.getElementById("meetingAgenda").value =
        meeting.agenda || "";

    document.getElementById("meetingStatus").value =
        meeting.status || "Scheduled";

    document.getElementById("meetingStatusGroup").style.display = "flex";

    document.getElementById("meetingModal").classList.add("show");

    toggleMeetingTypeFields();
}


// =====================================
// TOGGLE MEETING TYPE FIELDS
// =====================================

function toggleMeetingTypeFields() {

    const type = document.getElementById("meetingType").value;

    document.getElementById("meetingLinkGroup").style.display =
        type === "Online" ? "flex" : "none";

    document.getElementById("meetingLocationGroup").style.display =
        type === "In Person" ? "flex" : "none";
}


// =====================================
// SAVE / UPDATE MEETING
// =====================================

async function saveMeeting(event) {

    event.preventDefault();

    const saveButton = document.getElementById("saveMeetingBtn");

    const startTimeInput =
        document.getElementById("meetingStartTime").value.trim();

    const startPeriod =
        document.getElementById("meetingStartPeriod").value;

    const endTimeInput =
        document.getElementById("meetingEndTime").value.trim();

    const endPeriod =
        document.getElementById("meetingEndPeriod").value;


    const payload = {

        title: document.getElementById("meetingTitle").value.trim(),

        lead: document.getElementById("meetingLead").value || null,

        client: document.getElementById("meetingClient").value || null,

        meetingDate: document.getElementById("meetingDate").value,

        startTime: convertTo24Hour(startTimeInput, startPeriod),

        endTime: convertTo24Hour(endTimeInput, endPeriod),

        meetingType: document.getElementById("meetingType").value,

        meetingLink: document.getElementById("meetingLink").value.trim(),

        location: document.getElementById("meetingLocation").value.trim(),

        agenda: document.getElementById("meetingAgenda").value.trim()
    };


    // Validate time format
    if (!payload.startTime || !payload.endTime) {

        showMessage(
            "Please enter valid times in HH:MM format, such as 03:30.",
            true
        );

        return;
    }


    // Validate chronological order
    if (payload.endTime <= payload.startTime) {

        showMessage(
            "End time must be after start time. Check your AM/PM selections.",
            true
        );

        return;
    }


    // Validate online meeting link
    if (
        payload.meetingType === "Online" &&
        payload.meetingLink &&
        !/^https?:\/\//i.test(payload.meetingLink)
    ) {

        showMessage(
            "Please enter a valid meeting link starting with http:// or https://.",
            true
        );

        return;
    }


    if (currentUser.role === "Admin" && !editingMeetingId) {

        payload.assignedTo =
            document.getElementById("meetingAssignedTo").value || null;
    }

    if (editingMeetingId) {

        payload.status =
            document.getElementById("meetingStatus").value;
    }


    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    try {

        if (editingMeetingId) {

            await apiRequest(
                `/meetings/${editingMeetingId}`,
                "PUT",
                payload
            );

            showMessage("Meeting updated successfully!");

        } else {

            await apiRequest(
                "/meetings",
                "POST",
                payload
            );

            showMessage("Meeting scheduled successfully!");
        }

        closeMeetingModal();

        await loadMeetings();

    } catch (error) {

        console.error("Save meeting error:", error);

        showMessage(error.message, true);

    } finally {

        saveButton.disabled = false;

        saveButton.innerHTML = editingMeetingId
            ? `<i class="fas fa-save"></i> Update Meeting`
            : `<i class="fas fa-calendar-check"></i> Save Meeting`;
    }
}


// =====================================
// DELETE MEETING
// =====================================

async function deleteMeeting(id) {

    const confirmed = confirm(
        "Are you sure you want to delete this meeting?"
    );

    if (!confirmed) return;

    try {

        await apiRequest(`/meetings/${id}`, "DELETE");

        showMessage("Meeting deleted successfully!");

        await loadMeetings();

    } catch (error) {

        console.error("Delete meeting error:", error);

        showMessage(error.message, true);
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
// INITIALIZE PAGE
// =====================================

document.addEventListener("DOMContentLoaded", async () => {

    document.getElementById("addMeetingBtn")
        .addEventListener("click", openMeetingModal);

    document.getElementById("closeMeetingModal")
        .addEventListener("click", closeMeetingModal);

    document.getElementById("cancelMeetingBtn")
        .addEventListener("click", closeMeetingModal);

    document.getElementById("meetingForm")
        .addEventListener("submit", saveMeeting);

    document.getElementById("meetingType")
        .addEventListener("change", toggleMeetingTypeFields);

    document.getElementById("meetingSearch")
        .addEventListener("input", renderMeetings);

    document.getElementById("meetingStatusFilter")
        .addEventListener("change", renderMeetings);

    document.getElementById("meetingTypeFilter")
        .addEventListener("change", renderMeetings);

    document.getElementById("refreshMeetingsBtn")
        .addEventListener("click", async () => {

            await loadDropdownData();
            await loadMeetings();
        });

    document.getElementById("logoutBtn")
        .addEventListener("click", logoutUser);


    const isLoggedIn = await checkMeetingLogin();

    if (!isLoggedIn) return;

    await loadDropdownData();
    await loadMeetings();

});
