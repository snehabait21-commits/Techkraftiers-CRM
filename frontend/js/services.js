
const API_URL = "https://techkraftiers-crm-backend.onrender.com/api/services";

let allServices = [];
let editingServiceId = null;


// =====================================
// LOAD SERVICES
// =====================================

async function loadServices() {
    try {
        const response = await fetch(API_URL, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load services.");
        }

        allServices = data.services || [];

        displayServices(allServices);
        loadServiceStats();

    } catch (error) {
        console.error("Load services error:", error);

        document.getElementById("servicesTableBody").innerHTML = `
            <tr>
                <td colspan="6">${error.message}</td>
            </tr>
        `;
    }
}


// =====================================
// DISPLAY SERVICES
// =====================================

function displayServices(services) {

    const tableBody = document.getElementById("servicesTableBody");

    if (!services.length) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align:center;padding:30px;">
                    No services found.
                </td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = services.map(service => `
        <tr>
            <td><strong>${escapeHTML(service.serviceName)}</strong></td>

            <td>${escapeHTML(service.category)}</td>

            <td>₹${Number(service.price || 0).toLocaleString("en-IN")}</td>

            <td>${escapeHTML(service.billingType || "One Time")}</td>

            <td>
                <span class="status-badge ${service.status === "Active" ? "status-active" : "status-inactive"}">
                    ${escapeHTML(service.status)}
                </span>
            </td>

            <td>
                <button class="action-btn" title="Edit"
                    onclick="editService('${service._id}')">
                    <i class="fa-solid fa-pen"></i>
                </button>

                <button class="action-btn delete" title="Delete"
                    onclick="deleteService('${service._id}')">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join("");
}


// =====================================
// ESCAPE HTML
// =====================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}


// =====================================
// LOAD STATISTICS
// =====================================

async function loadServiceStats() {

    try {
        const response = await fetch(`${API_URL}/stats`, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load statistics.");
        }

        const stats = data.stats || {};

        document.getElementById("totalServices").textContent =
            stats.totalServices || 0;

        document.getElementById("activeServices").textContent =
            stats.activeServices || 0;

        document.getElementById("inactiveServices").textContent =
            stats.inactiveServices || 0;

        document.getElementById("totalServiceValue").textContent =
            "₹" + Number(stats.totalServiceValue || 0).toLocaleString("en-IN");

    } catch (error) {
        console.error("Service statistics error:", error);
    }
}


// =====================================
// OPEN MODAL
// =====================================

function openServiceModal() {

    editingServiceId = null;

    document.getElementById("serviceForm").reset();

    document.getElementById("modalTitle").textContent = "Add New Service";

    document.getElementById("saveServiceBtn").textContent = "Save Service";

    document.getElementById("serviceModal").classList.add("show");
}


// =====================================
// CLOSE MODAL
// =====================================

function closeServiceModal() {

    document.getElementById("serviceModal").classList.remove("show");

    document.getElementById("serviceForm").reset();

    editingServiceId = null;
}


// =====================================
// EDIT SERVICE
// =====================================

function editService(id) {

    const service = allServices.find(item => item._id === id);

    if (!service) {
        alert("Service not found.");
        return;
    }

    editingServiceId = id;

    document.getElementById("modalTitle").textContent = "Edit Service";

    document.getElementById("saveServiceBtn").textContent = "Update Service";

    document.getElementById("serviceName").value = service.serviceName || "";

    document.getElementById("serviceCategory").value = service.category || "";

    document.getElementById("servicePrice").value = service.price || 0;

    document.getElementById("serviceDescription").value = service.description || "";

    document.getElementById("billingType").value = service.billingType || "One Time";

    document.getElementById("serviceStatus").value = service.status || "Active";

    document.getElementById("serviceModal").classList.add("show");
}


// =====================================
// SAVE / UPDATE SERVICE
// =====================================

async function saveService(event) {

    event.preventDefault();

    const serviceData = {
        serviceName: document.getElementById("serviceName").value.trim(),

        category: document.getElementById("serviceCategory").value,

        price: Number(document.getElementById("servicePrice").value),

        description: document.getElementById("serviceDescription").value.trim(),

        billingType: document.getElementById("billingType").value,

        status: document.getElementById("serviceStatus").value
    };

    if (!serviceData.serviceName || !serviceData.category ||
        !Number.isFinite(serviceData.price) || serviceData.price < 0) {
        alert("Please enter valid service details.");
        return;
    }

    const saveBtn = document.getElementById("saveServiceBtn");

    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {

        const url = editingServiceId
            ? `${API_URL}/${editingServiceId}`
            : API_URL;

        const method = editingServiceId ? "PUT" : "POST";

        const response = await fetch(url, {
            method,
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(serviceData)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to save service.");
        }

        alert(data.message || "Service saved successfully.");

        closeServiceModal();

        await loadServices();

    } catch (error) {

        console.error("Save service error:", error);

        alert(error.message);

    } finally {

        saveBtn.disabled = false;

        saveBtn.textContent = editingServiceId
            ? "Update Service"
            : "Save Service";
    }
}


// =====================================
// DELETE SERVICE
// =====================================

async function deleteService(id) {

    const confirmed = confirm(
        "Are you sure you want to delete this service?"
    );

    if (!confirmed) return;

    try {

        const response = await fetch(`${API_URL}/${id}`, {
            method: "DELETE",
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to delete service.");
        }

        alert(data.message || "Service deleted successfully.");

        await loadServices();

    } catch (error) {

        console.error("Delete service error:", error);

        alert(error.message);
    }
}


// =====================================
// SEARCH SERVICES
// =====================================

function searchServices() {

    const searchValue = document
        .getElementById("serviceSearch")
        .value
        .toLowerCase()
        .trim();

    const filteredServices = allServices.filter(service => {

        return (
            (service.serviceName || "").toLowerCase().includes(searchValue) ||
            (service.category || "").toLowerCase().includes(searchValue) ||
            (service.billingType || "").toLowerCase().includes(searchValue) ||
            (service.status || "").toLowerCase().includes(searchValue)
        );

    });

    displayServices(filteredServices);
}


// =====================================
// EVENT LISTENERS
// =====================================

document.addEventListener("DOMContentLoaded", function () {

    document.getElementById("addServiceBtn")
        .addEventListener("click", openServiceModal);

    document.getElementById("closeServiceModal")
        .addEventListener("click", closeServiceModal);

    document.getElementById("cancelServiceBtn")
        .addEventListener("click", closeServiceModal);

    document.getElementById("serviceForm")
        .addEventListener("submit", saveService);

    document.getElementById("serviceSearch")
        .addEventListener("input", searchServices);

    document.getElementById("serviceModal")
        .addEventListener("click", function (event) {
            if (event.target === this) {
                closeServiceModal();
            }
        });

    loadServices();

});
