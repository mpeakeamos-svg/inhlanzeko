const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

const token = localStorage.getItem("inhlanzekoToken") || sessionStorage.getItem("inhlanzekoToken");
let currentUser = JSON.parse(localStorage.getItem("inhlanzekoUser") || sessionStorage.getItem("inhlanzekoUser") || "null");
let privateStores = [];

if (!token || !currentUser) {
  window.location.href = "index.html#account";
}

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${token}`
});

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { ...authHeaders(), ...(options.headers || {}) }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function money(value) {
  return `R ${Number(value || 0).toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fileToRecord(file) {
  return new Promise((resolve) => {
    if (!file || !file.name) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, type: file.type, data: reader.result });
    reader.readAsDataURL(file);
  });
}

function requireAdminMessage(statusElement) {
  if (currentUser.role === "admin") return true;
  statusElement.textContent = "Admin login required.";
  return false;
}

function recordCard(record) {
  return `
    <article class="record-card">
      <strong>${record.plan}</strong>
      <span>${record.clientName} - ${record.phone}</span>
      <small>${record.serviceDate} | ${record.frequency} | ${record.status || "New request"}</small>
      <small>${record.address}</small>
      <small>${record.notes || "No extra notes"}</small>
    </article>
  `;
}

function fileLink(file, label) {
  if (!file) return `<small>${label}: not uploaded</small>`;
  const href = file.url || file.data;
  return href ? `<a href="${href}" download="${file.name || label}">${label}: ${file.name || "download"}</a>` : `<small>${label}: not uploaded</small>`;
}

async function loadRecords() {
  const [bookings, staff, photos, clocking, inventory, invoices, expenses, payments] = await Promise.all([
    api("/api/bookings").then((r) => r.records),
    api("/api/staff").then((r) => r.records),
    api("/api/photos").then((r) => r.records),
    api("/api/clocking").then((r) => r.records),
    api("/api/inventory").then((r) => r.records),
    api("/api/invoices").then((r) => r.records),
    api("/api/expenses").then((r) => r.records),
    api("/api/payments").then((r) => r.records)
  ]);

  window.inhlanzekoRecords = { bookings, staff, photos, clocking, inventory, invoices, expenses, payments };

  $("#bookingCount").textContent = bookings.length;
  $("#staffCount").textContent = staff.length;
  $("#photoCount").textContent = photos.length;
  const invoiceSum = invoices.reduce((sum, item) => sum + Number(item.total || 0), 0);
  const expenseSum = expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const paymentSum = payments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const unpaidSum = invoices.filter((item) => item.status !== "Paid").reduce((sum, item) => sum + Number(item.total || 0), 0);
  $("#invoiceTotal").textContent = money(invoiceSum);
  $("#incomeTotal").textContent = money(invoiceSum + paymentSum);
  $("#expenseTotal").textContent = money(expenseSum);
  $("#profitTotal").textContent = money(invoiceSum + paymentSum - expenseSum);
  $("#balanceDue").textContent = money(unpaidSum);

  $("#managerBookings").innerHTML = bookings.length ? bookings.map(recordCard).join("") : `<p class="empty-state">No service bookings saved yet.</p>`;
  $("#clientBookings").innerHTML = bookings.length ? bookings.map(recordCard).join("") : `<p class="empty-state">No bookings available yet.</p>`;

  $("#staffList").innerHTML = staff.length ? staff.map((item) => `
    <article class="record-card">
      <strong>${item.fullName}</strong>
      <span>ID: ${item.idNumber}</span>
      <small>${item.position} | ${item.store}</small>
      ${fileLink(item.idFile, "ID document")}
      ${fileLink(item.cvFile, "CV")}
    </article>
  `).join("") : `<p class="empty-state">No staff records saved yet.</p>`;

  $("#clockStaff").innerHTML = staff.length
    ? staff.map((item) => `<option value="${item.id}">${item.fullName} - ${item.store}</option>`).join("")
    : `<option value="">Add staff first</option>`;

  const photoMarkup = photos.length ? photos.map((item) => `
      <article class="photo-card">
      <img src="${item.photo.url || item.photo.data}" alt="${item.store} cleaning upload">
      <strong>${item.store}</strong>
      <span>${item.photoDate}</span>
      <small>Uploaded ${new Date(item.createdAt).toLocaleString()} by ${item.createdBy}</small>
      <p>${item.notes || "No notes"}</p>
    </article>
  `).join("") : `<p class="empty-state">No store cleaning photos uploaded yet.</p>`;
  $("#storePhotoList").innerHTML = photoMarkup;
  $("#supervisorPhotoList").innerHTML = photoMarkup;

  $("#clockList").innerHTML = clocking.length ? clocking.map((item) => {
    const person = staff.find((staffItem) => staffItem.id === item.staffId);
    return `
      <article class="record-card">
        <strong>${person ? person.fullName : "Unknown staff"}</strong>
        <span>${item.workDate}</span>
        <small>Arrival: ${item.arrival || "-"} | Lunch: ${item.lunch || "-"} | Knockoff: ${item.knockoff || "-"}</small>
      </article>
    `;
  }).join("") : `<p class="empty-state">No clocking records saved yet.</p>`;

  $("#inventoryList").innerHTML = inventory.length ? inventory.map((item) => `
    <article class="record-card">
      <strong>${item.item}</strong>
      <span>${item.quantity} ${item.unit}</span>
      <small>${item.store} | Updated ${new Date(item.createdAt).toLocaleString()}</small>
    </article>
  `).join("") : `<p class="empty-state">No inventory items saved yet.</p>`;

  $("#invoiceList").innerHTML = invoices.length ? invoices.map((item) => `
    <article class="record-card invoice-card">
      <strong>${item.invoiceNo} - ${item.client}</strong>
      <span>${item.description}</span>
      <small>${item.invoiceDate} | ${item.quantity} x ${money(item.rate)} | ${item.status}</small>
      <b>${money(item.total)}</b>
    </article>
  `).join("") : `<p class="empty-state">No invoices created yet.</p>`;

  $("#expenseList").innerHTML = expenses.length ? expenses.map((item) => `
    <article class="record-card">
      <strong>${item.supplier} - ${money(item.amount)}</strong>
      <span>${item.category}</span>
      <small>${item.expenseDate} | ${item.notes || "No notes"}</small>
    </article>
  `).join("") : `<p class="empty-state">No expenses saved yet.</p>`;

  $("#paymentList").innerHTML = payments.length ? payments.map((item) => `
    <article class="record-card">
      <strong>${item.payer} - ${money(item.amount)}</strong>
      <span>${item.method}</span>
      <small>${item.paymentDate} | ${item.reference || "No reference"}</small>
    </article>
  `).join("") : `<p class="empty-state">No payments saved yet.</p>`;
}

function pdfEscape(value) {
  return String(value ?? "").replace(/[\\()]/g, "\\$&");
}

function downloadPdf(filename, title, lines) {
  const cleanLines = [title, `Generated: ${new Date().toLocaleString()}`, "", ...lines].slice(0, 55);
  const content = [
    "BT",
    "/F1 16 Tf",
    "50 790 Td",
    `(${pdfEscape(cleanLines[0])}) Tj`,
    "/F1 10 Tf",
    ...cleanLines.slice(1).flatMap((line) => ["0 -16 Td", `(${pdfEscape(line)}) Tj`]),
    "ET"
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const blob = new Blob([pdf], { type: "application/pdf" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function buildPdf(type) {
  const records = window.inhlanzekoRecords || {};
  const lines = [];
  if (type === "invoices") {
    records.invoices.forEach((item) => lines.push(`${item.invoiceNo} | ${item.client} | ${item.description} | ${money(item.total)} | ${item.status}`));
    return downloadPdf("inhlanzeko-invoices.pdf", "INHLANZEKO Invoice Report", lines);
  }
  if (type === "accounting") {
    records.expenses.forEach((item) => lines.push(`EXPENSE | ${item.expenseDate} | ${item.supplier} | ${item.category} | ${money(item.amount)}`));
    records.payments.forEach((item) => lines.push(`PAYMENT | ${item.paymentDate} | ${item.payer} | ${item.method} | ${money(item.amount)}`));
    return downloadPdf("inhlanzeko-accounting.pdf", "INHLANZEKO Accounting Report", lines);
  }
  if (type === "staff") {
    records.staff.forEach((item) => lines.push(`${item.fullName} | ID ${item.idNumber} | ${item.position} | ${item.store}`));
    return downloadPdf("inhlanzeko-staff.pdf", "INHLANZEKO Staff Records", lines);
  }
  if (type === "clocking") {
    records.clocking.forEach((item) => lines.push(`${item.workDate} | Staff ${item.staffId} | Arrival ${item.arrival} | Lunch ${item.lunch || "-"} | Knockoff ${item.knockoff || "-"}`));
    return downloadPdf("inhlanzeko-clocking.pdf", "INHLANZEKO Clocking Report", lines);
  }
  if (type === "inventory") {
    records.inventory.forEach((item) => lines.push(`${item.item} | ${item.quantity} ${item.unit} | ${item.store}`));
    return downloadPdf("inhlanzeko-inventory.pdf", "INHLANZEKO Inventory Report", lines);
  }
  records.photos.forEach((item) => lines.push(`${item.photoDate} | ${item.store} | ${item.notes || "No notes"} | Uploaded ${new Date(item.createdAt).toLocaleString()}`));
  downloadPdf("inhlanzeko-store-photos.pdf", "INHLANZEKO Store Photo Report", lines);
}

async function loadStores() {
  const result = await api("/api/stores");
  privateStores = result.stores;
  $$("[data-store-select]").forEach((select) => {
    const options = select.dataset.includeMainStock ? ["Main Stock", ...privateStores] : privateStores;
    select.innerHTML = options.map((store) => `<option>${store}</option>`).join("");
  });
}

async function setupDashboard() {
  $("#sessionName").textContent = currentUser.username;
  $("#sessionRole").textContent = `${currentUser.role} account`;
  $("#logoutButton").hidden = false;

  ["#services", "#booking", "#account", "#support"].forEach((selector) => {
    const section = $(selector);
    if (section) section.classList.add("hidden");
  });

  $("#manager").classList.toggle("hidden", currentUser.role !== "admin");
  $("#client").classList.toggle("hidden", currentUser.role === "admin");
  $$("[data-manager-link]").forEach((link) => link.hidden = currentUser.role !== "admin");
  $$("[data-client-link]").forEach((link) => link.hidden = currentUser.role === "admin");
  $$(".main-menu a").forEach((link) => {
    const href = link.getAttribute("href");
    const allowed = currentUser.role === "admin" ? href === "#manager" : href === "#client";
    link.hidden = !allowed;
    link.classList.toggle("active", allowed);
  });

  await loadStores();
  const target = currentUser.role === "admin" ? "#manager" : "#client";
  $(target).scrollIntoView({ behavior: "auto" });
}

async function save(path, payload, statusElement, message) {
  try {
    await api(path, { method: "POST", body: JSON.stringify(payload) });
    statusElement.textContent = message;
    await loadRecords();
  } catch (error) {
    statusElement.textContent = error.message;
  }
}

$("#menuToggle").addEventListener("click", () => $("#mainMenu").classList.toggle("open"));
$("#logoutButton").addEventListener("click", () => {
  sessionStorage.removeItem("inhlanzekoToken");
  sessionStorage.removeItem("inhlanzekoUser");
  localStorage.removeItem("inhlanzekoToken");
  localStorage.removeItem("inhlanzekoUser");
  window.location.href = "index.html";
});

$("#staffForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requireAdminMessage($("#staffStatus"))) return;
  const data = new FormData(event.currentTarget);
  await save("/api/staff", {
    fullName: data.get("fullName"),
    idNumber: data.get("idNumber"),
    position: data.get("position"),
    store: data.get("store"),
    idFile: await fileToRecord(data.get("idFile")),
    cvFile: await fileToRecord(data.get("cvFile"))
  }, $("#staffStatus"), "Staff record saved.");
  event.currentTarget.reset();
});

$("#photoForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requireAdminMessage($("#photoStatus"))) return;
  const data = new FormData(event.currentTarget);
  await save("/api/photos", {
    store: data.get("store"),
    photoDate: data.get("photoDate"),
    photo: await fileToRecord(data.get("photoFile")),
    notes: data.get("notes")
  }, $("#photoStatus"), "Store cleaning photo uploaded.");
  event.currentTarget.reset();
});

$("#clockForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requireAdminMessage($("#clockStatus"))) return;
  const data = new FormData(event.currentTarget);
  await save("/api/clocking", {
    staffId: data.get("staffId"),
    workDate: data.get("workDate"),
    arrival: data.get("arrival"),
    lunch: data.get("lunch"),
    knockoff: data.get("knockoff")
  }, $("#clockStatus"), "Clocking record saved.");
  event.currentTarget.reset();
});

$("#inventoryForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requireAdminMessage($("#inventoryStatus"))) return;
  const data = new FormData(event.currentTarget);
  await save("/api/inventory", {
    item: data.get("item"),
    quantity: data.get("quantity"),
    unit: data.get("unit"),
    store: data.get("store")
  }, $("#inventoryStatus"), "Inventory item saved.");
  event.currentTarget.reset();
});

$("#invoiceForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requireAdminMessage($("#invoiceStatus"))) return;
  const data = new FormData(event.currentTarget);
  const quantity = Number(data.get("quantity"));
  const rate = Number(data.get("rate"));
  await save("/api/invoices", {
    invoiceNo: `INV-${Date.now()}`,
    client: data.get("client"),
    invoiceDate: data.get("invoiceDate"),
    description: data.get("description"),
    quantity,
    rate,
    total: quantity * rate,
    status: data.get("status")
  }, $("#invoiceStatus"), "Invoice created.");
  event.currentTarget.reset();
});

$("#expenseForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requireAdminMessage($("#accountingStatus"))) return;
  const data = new FormData(event.currentTarget);
  await save("/api/expenses", {
    expenseDate: data.get("expenseDate"),
    supplier: data.get("supplier"),
    category: data.get("category"),
    amount: Number(data.get("amount")),
    notes: data.get("notes")
  }, $("#accountingStatus"), "Expense saved.");
  event.currentTarget.reset();
});

$("#paymentForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requireAdminMessage($("#accountingStatus"))) return;
  const data = new FormData(event.currentTarget);
  await save("/api/payments", {
    paymentDate: data.get("paymentDate"),
    payer: data.get("payer"),
    reference: data.get("reference"),
    amount: Number(data.get("amount")),
    method: data.get("method")
  }, $("#accountingStatus"), "Payment saved.");
  event.currentTarget.reset();
});

$$("[data-pdf]").forEach((button) => {
  button.addEventListener("click", () => buildPdf(button.dataset.pdf));
});

$("#sendMessageButton").addEventListener("click", async () => {
  const message = $("#clientMessage").value.trim();
  if (!message) {
    $("#messageStatus").textContent = "Type a message first.";
    return;
  }
  await save("/api/messages", { message }, $("#messageStatus"), "Message saved for the coordinator.");
  $("#clientMessage").value = "";
});

$("#bookingForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  await save("/api/bookings", {
    clientName: data.get("clientName"),
    phone: data.get("phone"),
    address: data.get("address"),
    serviceDate: data.get("serviceDate"),
    plan: data.get("plan"),
    frequency: data.get("frequency"),
    notes: data.get("notes"),
    status: "New request"
  }, $("#formStatus"), "Booking saved.");
  event.currentTarget.reset();
});

$("#callButton").addEventListener("click", () => window.location.href = "tel:0616596897");
$("#whatsappButton").addEventListener("click", () => {
  const text = encodeURIComponent("Hello INHLANZEKO WASTE COLLECTION AND TRANSPORT, I need assistance.");
  window.open(`https://wa.me/27616596897?text=${text}`, "_blank");
});

setupDashboard()
  .then(loadRecords)
  .catch((error) => {
  if (error.message === "unauthorized") window.location.href = "index.html#account";
});
