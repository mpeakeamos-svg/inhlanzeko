const API = "";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

const menuToggle = $("#menuToggle");
const mainMenu = $("#mainMenu");
const serviceSearch = $("#serviceSearch");
const serviceCards = $$(".service-card");
const serviceEmpty = $("#serviceEmpty");
const categoryButtons = $$("[data-category]");
const planButtons = $$("[data-plan]");
const planSelect = $("#planSelect");
const quickQuoteButton = $("#quickQuoteButton");
const bookingForm = $("#bookingForm");
const formStatus = $("#formStatus");
const authTabs = $$("[data-auth-tab]");
const loginForm = $("#loginForm");
const registerForm = $("#registerForm");
const authStatus = $("#authStatus");
const callButton = $("#callButton");
const whatsappButton = $("#whatsappButton");
const supportCallButton = $("#supportCallButton");

let selectedCategory = "all";

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function filterServices() {
  const query = serviceSearch.value.trim().toLowerCase();
  let visibleCount = 0;
  serviceCards.forEach((card) => {
    const visible = (selectedCategory === "all" || card.dataset.category === selectedCategory)
      && (card.dataset.title.toLowerCase().includes(query) || card.textContent.toLowerCase().includes(query));
    card.classList.toggle("hidden", !visible);
    if (visible) visibleCount += 1;
  });
  serviceEmpty.classList.toggle("hidden", visibleCount > 0);
}

menuToggle.addEventListener("click", () => mainMenu.classList.toggle("open"));
categoryButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectedCategory = button.dataset.category;
    categoryButtons.forEach((item) => item.classList.toggle("active", item === button));
    filterServices();
  });
});
serviceSearch.addEventListener("input", filterServices);
planButtons.forEach((button) => {
  button.addEventListener("click", () => {
    planSelect.value = button.dataset.plan;
    $("#booking").scrollIntoView({ behavior: "smooth" });
  });
});
quickQuoteButton.addEventListener("click", () => $("#booking").scrollIntoView({ behavior: "smooth" }));

authTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    authTabs.forEach((item) => item.classList.toggle("active", item === tab));
    loginForm.classList.toggle("hidden", tab.dataset.authTab !== "login");
    registerForm.classList.toggle("hidden", tab.dataset.authTab !== "register");
    authStatus.textContent = "";
  });
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(loginForm);
  try {
    const result = await api("/api/login", {
      method: "POST",
      body: JSON.stringify({ username: data.get("username"), password: data.get("password") })
    });
    localStorage.setItem("inhlanzekoToken", result.token);
    localStorage.setItem("inhlanzekoUser", JSON.stringify(result.user));
    const dashboardTab = window.open("dashboard.html", "_blank");
    authStatus.textContent = dashboardTab ? "Dashboard opened in a new tab." : "Allow pop-ups to open the dashboard.";
  } catch (error) {
    authStatus.textContent = error.message;
  }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(registerForm);
  try {
    await api("/api/register", {
      method: "POST",
      body: JSON.stringify({
        username: data.get("username"),
        password: data.get("password"),
        role: data.get("role")
      })
    });
    authStatus.textContent = "Account created. You can login now.";
    registerForm.reset();
  } catch (error) {
    authStatus.textContent = error.message;
  }
});

bookingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(bookingForm);
  try {
    await api("/api/bookings", {
      method: "POST",
      headers: { Authorization: `Bearer ${sessionStorage.getItem("inhlanzekoToken") || ""}` },
      body: JSON.stringify({
        clientName: data.get("clientName"),
        phone: data.get("phone"),
        address: data.get("address"),
        serviceDate: data.get("serviceDate"),
        plan: data.get("plan"),
        frequency: data.get("frequency"),
        notes: data.get("notes"),
        status: "New request"
      })
    });
    formStatus.textContent = "Booking saved.";
    bookingForm.reset();
  } catch {
    formStatus.textContent = "Please login first, then save the booking request.";
    $("#account").scrollIntoView({ behavior: "smooth" });
  }
});

callButton.addEventListener("click", () => window.location.href = "tel:0616596897");
supportCallButton.addEventListener("click", () => window.location.href = "tel:0616596897");
whatsappButton.addEventListener("click", () => {
  const text = encodeURIComponent("Hello INHLANZEKO WASTE COLLECTION AND TRANSPORT, I need assistance.");
  window.open(`https://wa.me/27616596897?text=${text}`, "_blank");
});

filterServices();
