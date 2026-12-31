const API_URL = "https://techkraftiers-crm-backend.onrender.com/api/invoices";

let allInvoices = [];


let allAcceptedQuotations = [];
let editingInvoiceId = null;

const QUOTATIONS_API_URL = "https://techkraftiers-crm-backend.onrender.com/api/quotations";



// Load accepted quotations
async function loadAcceptedQuotations() {

    const dropdown = document.getElementById("invoiceQuotation");

    if (!dropdown) {
        console.error("Quotation dropdown not found.");
        return;
    }

    try {
        dropdown.innerHTML = `<option value="">Loading quotations...</option>`;

        const response = await fetch(QUOTATIONS_API_URL, {
            method: "GET",
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load quotations.");
        }

        const quotations = Array.isArray(data.quotations)
            ? data.quotations
            : [];

        console.table(quotations.map(q => ({
            quotationNumber: q.quotationNumber,
            companyName: q.companyName,
            status: q.status
        })));

        allAcceptedQuotations = quotations.filter(
            quotation =>
                String(quotation.status).toLowerCase() === "accepted"
        );

        dropdown.innerHTML = `
            <option value="">Create Invoice Manually</option>
        `;

        if (allAcceptedQuotations.length === 0) {
            dropdown.innerHTML += `
                <option value="" disabled>No accepted quotations available</option>
            `;
            return;
        }

        allAcceptedQuotations.forEach(quotation => {
            const option = document.createElement("option");

            option.value = quotation._id;
            option.textContent =
                `${quotation.quotationNumber} - ${quotation.companyName}`;

            dropdown.appendChild(option);
        });

        console.log("Accepted quotations loaded:", allAcceptedQuotations);

    } catch (error) {
        console.error("Accepted quotations loading error:", error);

        dropdown.innerHTML = `
            <option value="">Unable to load quotations</option>
        `;

        alert("Unable to load accepted quotations: " + error.message);
    }
}



// Currency format
function formatInvoiceCurrency(amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    }).format(Number(amount) || 0);
}


// Automatic invoice total calculation
function calculateInvoicePreview() {
    const itemsContainer = document.getElementById("invoiceItemsContainer");

    if (!itemsContainer) return;

    let subtotal = 0;

    const itemRows = itemsContainer.querySelectorAll(".invoice-item-row");

    itemRows.forEach(row => {
        const quantity = Number(row.querySelector(".item-quantity").value) || 0;
        const price = Number(row.querySelector(".item-price").value) || 0;

        subtotal += quantity * price;
    });

    const discount = Number(document.getElementById("invoiceDiscount").value) || 0;
    const tax = Number(document.getElementById("invoiceTax").value) || 0;

    const taxableAmount = Math.max(0, subtotal - discount);
    const taxAmount = taxableAmount * tax / 100;
    const grandTotal = taxableAmount + taxAmount;

    document.getElementById("invoiceGrandTotal").textContent =
        formatInvoiceCurrency(grandTotal);
}



// Date format
function formatInvoiceDate(date) {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}


// Escape HTML
function escapeInvoiceHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}


// Check whether invoice is overdue
function getInvoiceStatus(invoice) {

    if (invoice.status === "Paid" ||
        invoice.status === "Cancelled") {
        return invoice.status;
    }

    const dueDate = new Date(invoice.dueDate);
    const today = new Date();

    today.setHours(0, 0, 0, 0);
    dueDate.setHours(0, 0, 0, 0);

    if (dueDate < today && Number(invoice.balanceDue) > 0) {
        return "Overdue";
    }

    return invoice.status;
}


// Status styling
function getInvoiceStatusClass(status) {

    const classes = {
        "Draft": "draft",
        "Sent": "sent",
        "Partially Paid": "partial",
        "Paid": "paid",
        "Overdue": "overdue",
        "Cancelled": "cancelled"
    };

    return classes[status] || "draft";
}


// Load invoices
async function loadInvoices() {

    const tableBody = document.getElementById("invoiceTableBody");

    try {

        const response = await fetch(API_URL, {
            method: "GET",
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load invoices.");
        }

        allInvoices = data.invoices || [];

        displayInvoices(allInvoices);
        updateInvoiceStats();

    } catch (error) {

        console.error("Invoice loading error:", error);

        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="8" class="empty-message">
                        ${escapeInvoiceHTML(error.message)}
                    </td>
                </tr>
            `;
        }
    }
}



// Display invoices
function displayInvoices(invoices) {

    const tableBody = document.getElementById("invoiceTableBody");

    if (!tableBody) return;

    if (!invoices.length) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="8" class="empty-message">
                    No invoices found. Create your first invoice!
                </td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = invoices.map(invoice => {

        const status = getInvoiceStatus(invoice);

        return `
            <tr>
                <td>
                    <strong>${escapeInvoiceHTML(invoice.invoiceNumber)}</strong>
                </td>

                <td>${escapeInvoiceHTML(invoice.companyName)}</td>

                <td>${formatInvoiceDate(invoice.issueDate)}</td>

                <td>${formatInvoiceDate(invoice.dueDate)}</td>

                <td>
                    <strong>${formatInvoiceCurrency(invoice.totalAmount)}</strong>
                </td>

                <td>${formatInvoiceCurrency(invoice.balanceDue)}</td>

                <td>
                    <span class="invoice-status ${getInvoiceStatusClass(status)}">
                        ${escapeInvoiceHTML(status)}
                    </span>
                </td>

                <td>
                    <div class="invoice-action-group">

                        <button class="invoice-action-btn view-action"
                            onclick="viewInvoice('${invoice._id}')"
                            title="View Invoice">
                            <i class="fa-solid fa-eye"></i>
                        </button>

                        <button class="invoice-action-btn edit-action"
                            onclick="editInvoice('${invoice._id}')"
                            title="Edit Invoice">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>

                        <button class="invoice-action-btn delete-action"
                            onclick="deleteInvoice('${invoice._id}')"
                            title="Delete Invoice">
                            <i class="fa-solid fa-trash"></i>
                        </button>

                    </div>
                </td>
            </tr>
        `;

    }).join("");
}


// Update dashboard statistics
function updateInvoiceStats() {

    const total = allInvoices.length;

    let paid = 0;
    let unpaid = 0;
    let overdue = 0;

    allInvoices.forEach(invoice => {

        const status = getInvoiceStatus(invoice);

        if (status === "Paid") {
            paid++;
        } else if (status === "Overdue") {
            overdue++;
        } else if (
            status === "Draft" ||
            status === "Sent" ||
            status === "Partially Paid"
        ) {
            unpaid++;
        }
    });

    document.getElementById("totalInvoices").textContent = total;
    document.getElementById("paidInvoices").textContent = paid;
    document.getElementById("unpaidInvoices").textContent = unpaid;
    document.getElementById("overdueInvoices").textContent = overdue;
}


// Search invoices
document.getElementById("invoiceSearch").addEventListener("input", function () {

    const searchText = this.value.toLowerCase().trim();

    const filteredInvoices = allInvoices.filter(invoice => {

        return (
            String(invoice.invoiceNumber || "").toLowerCase().includes(searchText) ||
            String(invoice.companyName || "").toLowerCase().includes(searchText) ||
            String(invoice.contactPerson || "").toLowerCase().includes(searchText) ||
            String(getInvoiceStatus(invoice)).toLowerCase().includes(searchText)
        );

    });

    displayInvoices(filteredInvoices);
});



function viewInvoice(invoiceId) {
    const invoice = allInvoices.find(item => item._id === invoiceId);

    if (!invoice) {
        alert("Invoice not found.");
        return;
    }

    const itemsHTML = (invoice.items || []).map((item, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${escapeInvoiceHTML(item.description || "")}</td>
            <td>${Number(item.quantity) || 0}</td>
            <td>${formatInvoiceCurrency(item.unitPrice)}</td>
            <td>${formatInvoiceCurrency(item.amount)}</td>
        </tr>
    `).join("");

    document.getElementById("invoicePreviewContent").innerHTML = `
        <div class="invoice-document">

            <div class="invoice-document-header">
                <div>
                    <h1>TECHKRAFTIERS</h1>
                    <p>BUSINESS & DIGITAL SOLUTIONS</p>
                </div>
                <div class="invoice-document-title">
                    <h2>INVOICE</h2>
                    <strong>${escapeInvoiceHTML(invoice.invoiceNumber)}</strong>
                </div>
            </div>

            <hr>

            <div class="invoice-parties">
                <div>
                    <h4>INVOICE TO</h4>
                    <h3>${escapeInvoiceHTML(invoice.companyName)}</h3>
                    <p>${escapeInvoiceHTML(invoice.contactPerson || "")}</p>
                    <p>${escapeInvoiceHTML(invoice.email || "")}</p>
                    <p>${escapeInvoiceHTML(invoice.phone || "")}</p>
                </div>

                <div class="invoice-date-details">
                    <p><strong>Issue Date:</strong> ${formatInvoiceDate(invoice.issueDate)}</p>
                    <p><strong>Due Date:</strong> ${formatInvoiceDate(invoice.dueDate)}</p>
                    <p><strong>Status:</strong> ${escapeInvoiceHTML(invoice.status)}</p>
                </div>
            </div>

            <table class="invoice-document-table">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Description</th>
                        <th>Qty</th>
                        <th>Unit Price</th>
                        <th>Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemsHTML}
                </tbody>
            </table>

            <div class="invoice-document-totals">
                <p>Subtotal: <strong>${formatInvoiceCurrency(invoice.subtotal)}</strong></p>
                <p>Discount: <strong>${formatInvoiceCurrency(invoice.discount)}</strong></p>
                <p>GST: <strong>${Number(invoice.tax) || 0}%</strong></p>
                <h3>Grand Total: ${formatInvoiceCurrency(invoice.totalAmount)}</h3>
                <p>Amount Paid: <strong>${formatInvoiceCurrency(invoice.amountPaid)}</strong></p>
                <h3 class="invoice-balance">Balance Due: ${formatInvoiceCurrency(invoice.balanceDue)}</h3>
            </div>

            ${invoice.notes ? `
                <div class="invoice-document-notes">
                    <strong>Notes:</strong>
                    <p>${escapeInvoiceHTML(invoice.notes)}</p>
                </div>
            ` : ""}

            <div class="invoice-document-footer">
                <p>Thank you for your business!</p>
                <strong>TECHKRAFTIERS</strong>
            </div>

        </div>
    `;

    document.getElementById("invoiceViewModal").style.display = "flex";
}

// EDIT EXISTING INVOICE
function editInvoice(invoiceId) {

    const invoice = allInvoices.find(item => item._id === invoiceId);

    if (!invoice) {
        alert("Invoice not found.");
        return;
    }

    // Open existing invoice form
    const modal = document.getElementById("invoiceModal");
    const form = document.getElementById("invoiceForm");

    form.reset();

    document.getElementById("invoiceModalTitle").textContent = "Edit Invoice";
    document.getElementById("saveInvoiceBtn").textContent = "Update Invoice";

    document.getElementById("invoiceQuotation").value =
        invoice.quotation?._id || invoice.quotation || "";

    document.getElementById("invoiceCompany").value = invoice.companyName || "";
    document.getElementById("invoiceContact").value = invoice.contactPerson || "";
    document.getElementById("invoiceEmail").value = invoice.email || "";
    document.getElementById("invoicePhone").value = invoice.phone || "";

    document.getElementById("invoiceDiscount").value = invoice.discount || 0;
    document.getElementById("invoiceTax").value = invoice.tax || 0;

    document.getElementById("invoiceIssueDate").value =
        invoice.issueDate ? new Date(invoice.issueDate).toISOString().split("T")[0] : "";

    document.getElementById("invoiceDueDate").value =
        invoice.dueDate ? new Date(invoice.dueDate).toISOString().split("T")[0] : "";

    document.getElementById("invoiceAmountPaid").value = invoice.amountPaid || 0;
    document.getElementById("invoiceNotes").value = invoice.notes || "";

    const itemsContainer = document.getElementById("invoiceItemsContainer");
    itemsContainer.innerHTML = "";

    invoice.items.forEach(item => {

        const itemHTML = `
            <div class="invoice-item-row">
                <div class="form-group">
                    <label>Service / Item</label>
                    <input type="text" class="item-description"
                        value="${escapeInvoiceHTML(item.description || "")}" required>
                </div>

                <div class="form-group">
                    <label>Quantity</label>
                    <input type="number" class="item-quantity"
                        value="${Number(item.quantity) || 1}" min="1" required>
                </div>

                <div class="form-group">
                    <label>Unit Price (₹)</label>
                    <input type="number" class="item-price"
                        value="${Number(item.unitPrice) || 0}" min="0" required>
                </div>

                <button type="button" class="remove-invoice-item">Remove</button>
            </div>
        `;

        itemsContainer.insertAdjacentHTML("beforeend", itemHTML);
    });

    calculateInvoicePreview();

    modal.style.display = "flex";

    // Remember which invoice is being edited
    editingInvoiceId = invoiceId;
}




document.addEventListener("DOMContentLoaded", function () {
    loadAcceptedQuotations();

    
async function loadAcceptedQuotations() {
    try {
        const response = await fetch(QUOTATIONS_API_URL, {
            method: "GET",
            credentials: "include"
        });

        const data = await response.json();

        console.log("Quotations API response:", data);

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load quotations.");
        }

        allAcceptedQuotations = (data.quotations || []).filter(
            quotation => quotation.status === "Accepted"
        );

        const quotationDropdown = document.getElementById("invoiceQuotation");

        if (!quotationDropdown) return;

        quotationDropdown.innerHTML =
            '<option value="">Select Accepted Quotation</option>';

        allAcceptedQuotations.forEach(quotation => {
            const option = document.createElement("option");

            option.value = quotation._id;
            option.textContent =
                `${quotation.quotationNumber} - ${quotation.companyName}`;

            quotationDropdown.appendChild(option);
        });

    } catch (error) {
        console.error("Unable to load accepted quotations:", error);
    }
}


    
// Open invoice popup
const createBtn = document.getElementById("addInvoiceBtn");
const closeBtn = document.getElementById("closeInvoiceModal");

if (createBtn && invoiceModal) {
    createBtn.addEventListener("click", function () {
        invoiceModal.style.display = "flex";
    });
}

// Close invoice popup
if (closeBtn && invoiceModal) {
    closeBtn.addEventListener("click", function () {
        invoiceModal.style.display = "none";
    });
}

// Close popup when clicking outside
if (invoiceModal) {
    invoiceModal.addEventListener("click", function (event) {
        if (event.target === invoiceModal) {
            invoiceModal.style.display = "none";
        }
    });
}
// Automatic invoice total calculation
const itemsContainer = document.getElementById("invoiceItemsContainer");

itemsContainer.addEventListener("input", calculateInvoicePreview);

document.getElementById("invoiceDiscount").addEventListener("input", calculateInvoicePreview);

document.getElementById("invoiceTax").addEventListener("input", calculateInvoicePreview);

// Add new invoice item
const addItemBtn = document.getElementById("addInvoiceItem");

addItemBtn.addEventListener("click", function () {

    const itemHTML = `
        <div class="invoice-item-row">

            <div class="form-group">
                <label>Service / Item</label>
                <input type="text"
                    class="item-description"
                    placeholder="Enter service name"
                    required>
            </div>

            <div class="form-group">
                <label>Quantity</label>
                <input type="number"
                    class="item-quantity"
                    value="1"
                    min="1"
                    required>
            </div>

            <div class="form-group">
                <label>Unit Price (₹)</label>
                <input type="number"
                    class="item-price"
                    value="0"
                    min="0"
                    required>
            </div>

            <button type="button" class="remove-invoice-item">
                Remove
            </button>

        </div>
    `;

    itemsContainer.insertAdjacentHTML("beforeend", itemHTML);

    calculateInvoicePreview();
});


// Remove invoice item
itemsContainer.addEventListener("click", function (event) {

    if (event.target.classList.contains("remove-invoice-item")) {

        event.target.closest(".invoice-item-row").remove();

        calculateInvoicePreview();
    }

});

    // Auto-fill invoice details when quotation is selected
    const quotationDropdown = document.getElementById("invoiceQuotation");
    console.log("Quotation dropdown:", quotationDropdown);

    if (quotationDropdown) {

        quotationDropdown.addEventListener("change", function () {

            const quotationId = this.value;

            if (!quotationId) {
                return;
            }

            const quotation = allAcceptedQuotations.find(
                item => item._id === quotationId
            );

            if (!quotation) {
                return;
            }

            document.getElementById("invoiceCompany").value =
                quotation.companyName || "";

            document.getElementById("invoiceContact").value =
                quotation.contactPerson || "";

            document.getElementById("invoiceEmail").value =
                quotation.email || "";

            document.getElementById("invoicePhone").value =
                quotation.phone || "";
// Automatically load quotation items
const itemsContainer = document.getElementById("invoiceItemsContainer");

itemsContainer.innerHTML = "";

quotation.items.forEach(item => {

    const itemHTML = `
        <div class="invoice-item-row">

            <div class="form-group">
                <label>Service / Item</label>
                <input type="text"
                    class="item-description"
                    value="${escapeInvoiceHTML(item.description)}"
                    required>
            </div>

            <div class="form-group">
                <label>Quantity</label>
                <input type="number"
                    class="item-quantity"
                    value="${Number(item.quantity) || 1}"
                    min="1"
                    required>
            </div>

            <div class="form-group">
                <label>Unit Price (₹)</label>
                <input type="number"
                    class="item-price"
                    value="${Number(item.unitPrice) || 0}"
                    min="0"
                    required>
            </div>

        </div>
    `;

    itemsContainer.insertAdjacentHTML("beforeend", itemHTML);
    calculateInvoicePreview();

});
calculateInvoicePreview();
            console.log("Quotation details loaded:", quotation);
        });

    }

  
// CREATE OR UPDATE INVOICE
const invoiceForm = document.getElementById("invoiceForm");

invoiceForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const saveBtn = document.getElementById("saveInvoiceBtn");
    const quotationId = document.getElementById("invoiceQuotation").value;

    const items = [];

    document.querySelectorAll(".invoice-item-row").forEach(row => {
        items.push({
            description: row.querySelector(".item-description").value.trim(),
            quantity: Number(row.querySelector(".item-quantity").value),
            unitPrice: Number(row.querySelector(".item-price").value)
        });
    });

    const invoiceData = {
        quotation: quotationId || null,
        companyName: document.getElementById("invoiceCompany").value.trim(),
        contactPerson: document.getElementById("invoiceContact").value.trim(),
        email: document.getElementById("invoiceEmail").value.trim(),
        phone: document.getElementById("invoicePhone").value.trim(),
        items: items,
        discount: Number(document.getElementById("invoiceDiscount").value) || 0,
        tax: Number(document.getElementById("invoiceTax").value) || 0,
        issueDate: document.getElementById("invoiceIssueDate").value,
        dueDate: document.getElementById("invoiceDueDate").value,
        amountPaid: Number(document.getElementById("invoiceAmountPaid").value) || 0,
        notes: document.getElementById("invoiceNotes").value.trim()
    };

    const isEditing = Boolean(editingInvoiceId);

    try {
        saveBtn.disabled = true;
        saveBtn.textContent = isEditing ? "Updating..." : "Saving...";

        const response = await fetch(
            isEditing ? `${API_URL}/${editingInvoiceId}` : API_URL,
            {
                method: isEditing ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify(invoiceData)
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to save invoice.");
        }

        alert(isEditing
            ? "Invoice updated successfully!"
            : "Invoice created successfully! Invoice Number: " + data.invoice.invoiceNumber
        );

        editingInvoiceId = null;

        invoiceForm.reset();
        document.getElementById("invoiceItemsContainer").innerHTML = "";
        document.getElementById("invoiceModal").style.display = "none";
        document.getElementById("invoiceModalTitle").textContent = "Create New Invoice";
        document.getElementById("invoiceGrandTotal").textContent = "0.00";

        await loadInvoices();

    } catch (error) {
        console.error("Invoice saving error:", error);
        alert(error.message);

    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Invoice";
    }
});


// CLOSE INVOICE PREVIEW
document.getElementById("closeInvoiceView").addEventListener("click", function () {
    document.getElementById("invoiceViewModal").style.display = "none";
});

// CLOSE PREVIEW WHEN CLICKING OUTSIDE
document.getElementById("invoiceViewModal").addEventListener("click", function (event) {
    if (event.target === this) {
        this.style.display = "none";
    }
});

// PRINT INVOICE
document.getElementById("printInvoiceBtn").addEventListener("click", function () {
    window.print();
});

// SAVE INVOICE AS PDF
document.getElementById("saveInvoicePDFBtn").addEventListener("click", function () {
    window.print();
});

// DELETE INVOICE
async function deleteInvoice(invoiceId) {

    const invoice = allInvoices.find(item => item._id === invoiceId);

    if (!invoice) {
        alert("Invoice not found.");
        return;
    }

    const confirmDelete = confirm(
        `Are you sure you want to delete invoice ${invoice.invoiceNumber}?`
    );

    if (!confirmDelete) return;

    try {

        const response = await fetch(`${API_URL}/${invoiceId}`, {
            method: "DELETE",
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to delete invoice.");
        }

        alert("Invoice deleted successfully!");

        await loadInvoices();

    } catch (error) {

        console.error("Invoice deletion error:", error);
        alert(error.message);

    }
}

});