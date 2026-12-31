
const API_URL = "https://techkraftiers-crm-backend.onrender.com/api/quotations";
const LEADS_API_URL = "https://techkraftiers-crm-backend.onrender.com/api/leads";
const SERVICES_API_URL = "https://techkraftiers-crm-backend.onrender.com/api/services";

let allQuotations = [];
let allQuotationLeads = [];
let allQuotationServices = [];
let editingQuotationId = null;


// =====================================
// PAGE INITIALIZATION
// =====================================

document.addEventListener("DOMContentLoaded", () => {
    loadQuotations();
    loadQuotationLeads();
    loadQuotationServices();

    const searchInput = document.getElementById("quotationSearch");

    if (searchInput) {
        searchInput.addEventListener("input", displayQuotations);
    }
});


// =====================================
// LOAD QUOTATIONS
// =====================================

async function loadQuotations() {
    try {
        const response = await fetch(API_URL, {
            method: "GET",
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load quotations.");
        }

        allQuotations = data.quotations || [];

        updateQuotationStats();
        displayQuotations();

    } catch (error) {
        console.error("Quotation loading error:", error);

        const tableBody = document.getElementById("quotationTableBody");

        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-message">
                        ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;
        }
    }
}


// =====================================
// UPDATE QUOTATION STATISTICS
// =====================================

function updateQuotationStats() {
    document.getElementById("totalQuotations").textContent =
        allQuotations.length;

    document.getElementById("draftQuotations").textContent =
        allQuotations.filter(q => q.status === "Draft").length;

    document.getElementById("sentQuotations").textContent =
        allQuotations.filter(q => q.status === "Sent").length;

    document.getElementById("acceptedQuotations").textContent =
        allQuotations.filter(q => q.status === "Accepted").length;
}


// =====================================
// DISPLAY QUOTATIONS
// =====================================

function displayQuotations() {
    const tableBody = document.getElementById("quotationTableBody");
    const searchInput = document.getElementById("quotationSearch");

    if (!tableBody) return;

    const searchTerm = searchInput
        ? searchInput.value.toLowerCase().trim()
        : "";

    const filteredQuotations = allQuotations.filter(q => {
        return (
            (q.quotationNumber || "").toLowerCase().includes(searchTerm) ||
            (q.companyName || "").toLowerCase().includes(searchTerm) ||
            (q.contactPerson || "").toLowerCase().includes(searchTerm) ||
            (q.status || "").toLowerCase().includes(searchTerm)
        );
    });

    if (filteredQuotations.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-message">
                    No quotations found.
                </td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = "";

    filteredQuotations.forEach(quotation => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>
                <strong>${escapeHTML(quotation.quotationNumber)}</strong>
            </td>

            <td>
                <div class="client-name">
                    ${escapeHTML(quotation.companyName)}
                </div>
                <small>${escapeHTML(quotation.contactPerson)}</small>
            </td>

            <td>${formatDate(quotation.quotationDate)}</td>

            <td>${formatDate(quotation.validUntil)}</td>

            <td class="amount-cell">
                ${formatCurrency(quotation.totalAmount)}
            </td>

            <td>
                <select class="quotation-status-select"
                    onchange="updateQuotationStatus('${quotation._id}', this.value)">

                    <option value="Draft" ${quotation.status === "Draft" ? "selected" : ""}>Draft</option>
                    <option value="Sent" ${quotation.status === "Sent" ? "selected" : ""}>Sent</option>
                    <option value="Accepted" ${quotation.status === "Accepted" ? "selected" : ""}>Accepted</option>
                    <option value="Rejected" ${quotation.status === "Rejected" ? "selected" : ""}>Rejected</option>
                    <option value="Expired" ${quotation.status === "Expired" ? "selected" : ""}>Expired</option>

                </select>
            </td>

            <td>
                <button class="action-btn view-btn"
                    onclick="viewQuotation('${quotation._id}')">
                    View
                </button>

                <button class="action-btn edit-btn"
                    onclick="editQuotation('${quotation._id}')">
                    Edit
                </button>

                ${window.crmUserRole === "Admin" ? `
                    <button class="action-btn delete-btn"
                        onclick="deleteQuotation('${quotation._id}')">
                        Delete
                    </button>
                ` : ""}
            </td>
        `;

        tableBody.appendChild(row);
    });
}


// =====================================
// COMMON HELPERS
// =====================================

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


function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => {
        const characters = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return characters[char];
    });
}


// =====================================
// QUOTATION PREVIEW
// =====================================

function viewQuotation(id) {
    const quotation = allQuotations.find(q => q._id === id);

    if (!quotation) {
        alert("Quotation not found.");
        return;
    }

    document.getElementById("previewQuotationNumber").textContent =
        quotation.quotationNumber || "-";

    document.getElementById("previewCompany").textContent =
        quotation.companyName || "-";

    document.getElementById("previewContact").textContent =
        quotation.contactPerson || "-";

    document.getElementById("previewEmail").textContent =
        quotation.email || "";

    document.getElementById("previewPhone").textContent =
        quotation.phone || "";

    document.getElementById("previewDate").textContent =
        formatDate(quotation.quotationDate);

    document.getElementById("previewValidUntil").textContent =
        formatDate(quotation.validUntil);

    document.getElementById("previewStatus").textContent =
        quotation.status || "Draft";


    const itemsBody = document.getElementById("previewItemsBody");

    itemsBody.innerHTML = "";

    (quotation.items || []).forEach((item, index) => {
        const row = document.createElement("tr");

        const values = [
            index + 1,
            item.description || "-",
            item.quantity || 0,
            formatCurrency(item.unitPrice),
            formatCurrency(item.amount)
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        itemsBody.appendChild(row);
    });


    const subtotal = Number(quotation.subtotal || 0);
    const discount = Number(quotation.discount || 0);
    const taxRate = Number(quotation.tax || 0);

    const taxableAmount = Math.max(0, subtotal - discount);
    const gstAmount = taxableAmount * taxRate / 100;

    document.getElementById("previewSubtotal").textContent =
        formatCurrency(subtotal);

    document.getElementById("previewDiscount").textContent =
        formatCurrency(discount);

    document.getElementById("previewGST").textContent =
        `${formatCurrency(gstAmount)} (${taxRate}%)`;

    document.getElementById("previewTotal").textContent =
        formatCurrency(quotation.totalAmount);

    document.getElementById("previewNotes").textContent =
        quotation.notes || "No additional notes.";

    document.getElementById("quotationPreviewModal").classList.add("active");
}


// Close preview
document.getElementById("closePreviewModal").addEventListener("click", function() {
    document.getElementById("quotationPreviewModal").classList.remove("active");
});


// Close preview when clicking outside
document.getElementById("quotationPreviewModal").addEventListener("click", function(event) {
    if (event.target === this) {
        this.classList.remove("active");
    }
});


// Print / Save PDF
document.getElementById("printQuotationBtn").addEventListener("click", function() {
    window.print();
});


// =====================================
// LOAD LEADS
// =====================================

async function loadQuotationLeads() {
    const leadDropdown = document.getElementById("quotationLead");

    try {
        const response = await fetch(LEADS_API_URL, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load leads.");
        }

        allQuotationLeads = data.leads || [];

        leadDropdown.innerHTML =
            '<option value="">-- Enter client manually --</option>';

        allQuotationLeads.forEach(lead => {
            const option = document.createElement("option");

            option.value = lead._id;
            option.textContent =
                `${lead.companyName} - ${lead.contactPerson}`;

            leadDropdown.appendChild(option);
        });

    } catch (error) {
        console.error("Unable to load quotation leads:", error);
    }
}


// =====================================
// LOAD ACTIVE SERVICES
// =====================================

async function loadQuotationServices() {
    try {
        const response = await fetch(SERVICES_API_URL, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load services.");
        }

        allQuotationServices = (data.services || []).filter(
            service => service.status === "Active"
        );

        populateServiceDropdowns();

        console.log("Quotation services loaded:", allQuotationServices.length);

    } catch (error) {
        console.error("Error loading quotation services:", error);
    }
}


// =====================================
// POPULATE SERVICE DROPDOWNS
// =====================================

function populateServiceDropdowns() {
    const dropdowns = quotationItemsContainer.querySelectorAll(".item-service");

    dropdowns.forEach(dropdown => {
        const previousValue = dropdown.value;

        dropdown.innerHTML = "";

        const defaultOption = document.createElement("option");
        defaultOption.value = "";
        defaultOption.textContent = "Select a Service (Optional)";

        dropdown.appendChild(defaultOption);

        allQuotationServices.forEach(service => {
            const option = document.createElement("option");

            option.value = service._id;
            option.textContent =
                `${service.serviceName} (${formatCurrency(service.price)})`;

            dropdown.appendChild(option);
        });

        dropdown.value = previousValue;
    });
}


// =====================================
// AUTO-FILL SERVICE DESCRIPTION & PRICE
// =====================================

function handleQuotationServiceChange(event) {
    if (!event.target.classList.contains("item-service")) {
        return;
    }

    const selectedServiceId = event.target.value;

    const selectedService = allQuotationServices.find(
        service => service._id === selectedServiceId
    );

    if (!selectedService) {
        return;
    }

    const itemRow = event.target.closest(".quotation-item-row");

    itemRow.querySelector(".item-description").value =
        selectedService.serviceName;

    itemRow.querySelector(".item-price").value =
        selectedService.price;

    calculateQuotationTotal();
}


// =====================================
// CLIENT AUTO-FILL FROM LEAD
// =====================================

document.getElementById("quotationLead").addEventListener("change", function() {
    const leadId = this.value;

    const lead = allQuotationLeads.find(item => item._id === leadId);

    if (!lead) {
        document.getElementById("quotationCompany").value = "";
        document.getElementById("quotationContact").value = "";
        document.getElementById("quotationEmail").value = "";
        document.getElementById("quotationPhone").value = "";
        return;
    }

    document.getElementById("quotationCompany").value =
        lead.companyName || "";

    document.getElementById("quotationContact").value =
        lead.contactPerson || "";

    document.getElementById("quotationEmail").value =
        lead.email || "";

    document.getElementById("quotationPhone").value =
        lead.phone || "";
});


// =====================================
// QUOTATION MODAL
// =====================================

const quotationModal = document.getElementById("quotationModal");
const addQuotationBtn = document.getElementById("addQuotationBtn");
const closeQuotationModal = document.getElementById("closeQuotationModal");
const cancelQuotation = document.getElementById("cancelQuotation");

const quotationItemsContainer = document.getElementById("quotationItems");
const addQuotationItemBtn = document.getElementById("addQuotationItem");


function openQuotationModal() {
    quotationModal.classList.add("active");
}


function closeQuotationModalWindow() {
    quotationModal.classList.remove("active");

    editingQuotationId = null;

    document.querySelector("#quotationModal h2").textContent =
        "Create Quotation";

    document.getElementById("saveQuotationBtn").textContent =
        "Save Quotation";
}


// =====================================
// EMPTY QUOTATION ITEM ROW
// =====================================

function getEmptyQuotationItemHTML() {
    return `
        <div class="quotation-item-row">

            <select class="item-service">
                <option value="">Select a Service (Optional)</option>
            </select>

            <input type="text" class="item-description"
                placeholder="Service / Item description" required>

            <input type="number" class="item-quantity"
                placeholder="Qty" min="1" value="1" required>

            <input type="number" class="item-price"
                placeholder="Unit Price (₹)" min="0" step="0.01" required>

            <span class="item-total">₹0</span>

            <button type="button" class="remove-item" title="Remove item">
                &times;
            </button>

        </div>
    `;
}


// =====================================
// CREATE NEW QUOTATION
// =====================================

addQuotationBtn.addEventListener("click", function() {
    editingQuotationId = null;

    document.getElementById("quotationForm").reset();

    quotationItemsContainer.innerHTML = getEmptyQuotationItemHTML();

    populateServiceDropdowns();

    document.querySelector("#quotationModal h2").textContent =
        "Create Quotation";

    document.getElementById("saveQuotationBtn").textContent =
        "Save Quotation";

    calculateQuotationTotal();

    openQuotationModal();
});


closeQuotationModal.addEventListener("click", closeQuotationModalWindow);

cancelQuotation.addEventListener("click", closeQuotationModalWindow);


quotationModal.addEventListener("click", function(event) {
    if (event.target === quotationModal) {
        closeQuotationModalWindow();
    }
});


// =====================================
// EDIT QUOTATION
// =====================================

function editQuotation(id) {
    const quotation = allQuotations.find(q => q._id === id);

    if (!quotation) {
        alert("Quotation not found.");
        return;
    }

    editingQuotationId = id;

    document.querySelector("#quotationModal h2").textContent =
        "Edit Quotation";

    document.getElementById("saveQuotationBtn").textContent =
        "Update Quotation";


    // Client details
    document.getElementById("quotationLead").value =
        quotation.lead?._id || quotation.lead || "";

    document.getElementById("quotationCompany").value =
        quotation.companyName || "";

    document.getElementById("quotationContact").value =
        quotation.contactPerson || "";

    document.getElementById("quotationEmail").value =
        quotation.email || "";

    document.getElementById("quotationPhone").value =
        quotation.phone || "";


    // Quotation details
    document.getElementById("quotationDiscount").value =
        quotation.discount || 0;

    document.getElementById("quotationTax").value =
        quotation.tax || 0;

    document.getElementById("quotationValidUntil").value =
        quotation.validUntil
            ? new Date(quotation.validUntil).toISOString().split("T")[0]
            : "";

    document.getElementById("quotationStatus").value =
        quotation.status || "Draft";

    document.getElementById("quotationNotes").value =
        quotation.notes || "";


    // Rebuild quotation item rows
    quotationItemsContainer.innerHTML = "";

    (quotation.items || []).forEach(item => {
        const row = document.createElement("div");

        row.className = "quotation-item-row";

        row.innerHTML = `
            <select class="item-service">
                <option value="">Select a Service (Optional)</option>
            </select>

            <input type="text" class="item-description"
                placeholder="Service / Item description" required>

            <input type="number" class="item-quantity"
                placeholder="Qty" min="1" value="1" required>

            <input type="number" class="item-price"
                placeholder="Unit Price (₹)" min="0" step="0.01" required>

            <span class="item-total">₹0</span>

            <button type="button" class="remove-item" title="Remove item">
                &times;
            </button>
        `;

        row.querySelector(".item-description").value =
            item.description || "";

        row.querySelector(".item-quantity").value =
            item.quantity || 1;

        row.querySelector(".item-price").value =
            item.unitPrice || 0;

        quotationItemsContainer.appendChild(row);
    });

    populateServiceDropdowns();

    calculateQuotationTotal();

    openQuotationModal();
}


// =====================================
// DELETE QUOTATION
// =====================================

async function deleteQuotation(id) {
    const confirmed = confirm(
        "Are you sure you want to delete this quotation?"
    );

    if (!confirmed) return;

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "DELETE",
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to delete quotation.");
        }

        alert("Quotation deleted successfully.");

        await loadQuotations();

    } catch (error) {
        alert(error.message);
    }
}


// =====================================
// UPDATE QUOTATION STATUS
// =====================================

async function updateQuotationStatus(id, newStatus) {
    const quotation = allQuotations.find(q => q._id === id);

    if (!quotation) {
        alert("Quotation not found.");
        return;
    }

    const quotationData = {
        lead: quotation.lead?._id || quotation.lead || null,

        companyName: quotation.companyName,
        contactPerson: quotation.contactPerson,
        email: quotation.email || "",
        phone: quotation.phone || "",

        items: (quotation.items || []).map(item => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice
        })),

        discount: quotation.discount || 0,
        tax: quotation.tax || 0,
        validUntil: quotation.validUntil,
        status: newStatus,
        notes: quotation.notes || ""
    };

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(quotationData)
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to update quotation status.");
        }

        alert("Quotation status updated successfully!");

        await loadQuotations();

    } catch (error) {
        alert(error.message);
        console.error("Status update error:", error);

        await loadQuotations();
    }
}


// =====================================
// QUOTATION ITEMS
// =====================================


// Add new item
function addNewQuotationItem() {
    const itemRow = document.createElement("div");

    itemRow.className = "quotation-item-row";
    itemRow.innerHTML = getEmptyQuotationItemHTML()
        .replace('<div class="quotation-item-row">', "")
        .replace(/<\/div>\s*$/, "");

    quotationItemsContainer.appendChild(itemRow);

    populateServiceDropdowns();

    calculateQuotationTotal();
}


// Add item button
addQuotationItemBtn.addEventListener("click", addNewQuotationItem);


// Service selection listener
quotationItemsContainer.addEventListener("change", handleQuotationServiceChange);


// Remove item button
quotationItemsContainer.addEventListener("click", function(event) {
    if (event.target.classList.contains("remove-item")) {
        const rows = quotationItemsContainer.querySelectorAll(
            ".quotation-item-row"
        );

        if (rows.length > 1) {
            event.target.closest(".quotation-item-row").remove();
            calculateQuotationTotal();
        } else {
            alert("At least one quotation item is required.");
        }
    }
});


// =====================================
// CALCULATE QUOTATION TOTAL
// =====================================

function calculateQuotationTotal() {
    let subtotal = 0;

    const rows = quotationItemsContainer.querySelectorAll(
        ".quotation-item-row"
    );

    rows.forEach(row => {
        const quantity =
            Number(row.querySelector(".item-quantity").value) || 0;

        const price =
            Number(row.querySelector(".item-price").value) || 0;

        const amount = quantity * price;

        subtotal += amount;

        row.querySelector(".item-total").textContent =
            formatCurrency(amount);
    });

    const discount =
        Number(document.getElementById("quotationDiscount").value) || 0;

    const taxRate =
        Number(document.getElementById("quotationTax").value) || 0;

    const taxableAmount = Math.max(0, subtotal - discount);

    const gstAmount = taxableAmount * taxRate / 100;

    const grandTotal = taxableAmount + gstAmount;

    document.getElementById("quotationSubtotal").textContent =
        formatCurrency(subtotal);

    document.getElementById("quotationDiscountDisplay").textContent =
        formatCurrency(discount);

    document.getElementById("quotationGSTDisplay").textContent =
        formatCurrency(gstAmount);

    document.getElementById("quotationGrandTotal").textContent =
        formatCurrency(grandTotal);
}


// Recalculate when quantity or price changes
quotationItemsContainer.addEventListener("input", function(event) {
    if (
        event.target.classList.contains("item-quantity") ||
        event.target.classList.contains("item-price")
    ) {
        calculateQuotationTotal();
    }
});


// Recalculate when discount or GST changes
document.getElementById("quotationDiscount").addEventListener(
    "input",
    calculateQuotationTotal
);

document.getElementById("quotationTax").addEventListener(
    "input",
    calculateQuotationTotal
);


// =====================================
// CREATE / UPDATE QUOTATION
// =====================================

document.getElementById("quotationForm").addEventListener(
    "submit",
    async function(event) {
        event.preventDefault();

        const saveButton = document.getElementById("saveQuotationBtn");

        const items = [];

        document.querySelectorAll(".quotation-item-row").forEach(row => {
            items.push({
                description: row.querySelector(".item-description").value.trim(),
                quantity: Number(row.querySelector(".item-quantity").value),
                unitPrice: Number(row.querySelector(".item-price").value)
            });
        });

        const leadId = document.getElementById("quotationLead").value;

        const quotationData = {
            lead: leadId || null,

            companyName:
                document.getElementById("quotationCompany").value.trim(),

            contactPerson:
                document.getElementById("quotationContact").value.trim(),

            email:
                document.getElementById("quotationEmail").value.trim(),

            phone:
                document.getElementById("quotationPhone").value.trim(),

            items,

            discount:
                Number(document.getElementById("quotationDiscount").value) || 0,

            tax:
                Number(document.getElementById("quotationTax").value) || 0,

            validUntil:
                document.getElementById("quotationValidUntil").value,

            status:
                document.getElementById("quotationStatus").value,

            notes:
                document.getElementById("quotationNotes").value.trim()
        };

        const isEditing = Boolean(editingQuotationId);

        try {
            saveButton.disabled = true;

            saveButton.textContent = isEditing
                ? "Updating..."
                : "Saving...";

            const response = await fetch(
                isEditing
                    ? `${API_URL}/${editingQuotationId}`
                    : API_URL,
                {
                    method: isEditing ? "PUT" : "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    credentials: "include",

                    body: JSON.stringify(quotationData)
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to save quotation.");
            }

            alert(
                isEditing
                    ? "Quotation updated successfully!"
                    : "Quotation saved successfully!"
            );

            // Reset form
            document.getElementById("quotationForm").reset();

            quotationItemsContainer.innerHTML =
                getEmptyQuotationItemHTML();

            populateServiceDropdowns();

            editingQuotationId = null;

            document.querySelector("#quotationModal h2").textContent =
                "Create Quotation";

            saveButton.textContent = "Save Quotation";

            calculateQuotationTotal();

            closeQuotationModalWindow();

            await loadQuotations();

        } catch (error) {
            alert(error.message);

            console.error("Quotation save/update error:", error);

        } finally {
            saveButton.disabled = false;

            saveButton.textContent = editingQuotationId
                ? "Update Quotation"
                : "Save Quotation";
        }
    }
);


// =====================================
// INITIAL CALCULATION
// =====================================

calculateQuotationTotal();
