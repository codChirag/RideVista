const PLACES = {
  "Current location": [19.076, 72.8777],
  "Bandra West": [19.0607, 72.8362],
  "Mumbai Airport": [19.0896, 72.8656],
  Powai: [19.1176, 72.906],
  "Gateway of India": [18.922, 72.8347],
  Andheri: [19.1197, 72.8468],
  "Lower Parel": [18.9988, 72.8258],
  BKC: [19.0728, 72.8826],
  Thane: [19.2183, 72.9781]
};

const MAP_CONFIG = Object.assign({ mapProvider: "leaflet", googleMapsApiKey: "" }, window.RIDEVISTA_CONFIG || {});

const VEHICLES = [
  { type: "go", name: "RideVista Go", detail: "Affordable everyday rides", icon: "🚗", base: 72, rate: 14, eta: "3 min", capacity: "4" },
  { type: "comfort", name: "Comfort", detail: "Newer cars with extra space", icon: "🚘", base: 105, rate: 18, eta: "5 min", capacity: "4" },
  { type: "auto", name: "Auto", detail: "Quick rides through traffic", icon: "🛺", base: 38, rate: 10, eta: "2 min", capacity: "3" },
  { type: "moto", name: "Moto", detail: "Beat traffic, ride light", icon: "🏍", base: 39, rate: 8, eta: "1 min", capacity: "1" },
  { type: "xl", name: "RideVista XL", detail: "Room for the whole crew", icon: "🚙", base: 145, rate: 25, eta: "7 min", capacity: "6" },
  { type: "premium", name: "Premier", detail: "Premium cars and top drivers", icon: "✦", base: 205, rate: 34, eta: "9 min", capacity: "4" }
];

const DEMO_ACCOUNTS = {
  rider: { role: "rider", name: "Chirag Puthran", email: "rider@ridevista.app", password: "rider123" },
  driver: { role: "driver", name: "Arjun Mehta", email: "driver@ridevista.app", password: "driver123" }
};
const state = { vehicle: "go", pickup: "Current location", destination: "", balance: read("ridevista-balance", 1250), selectedPanel: "ride" };
let session = readSession();
let driverOnline = read("ridevista-driver-online", false);
const rideChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("ridevista-demo") : null;
let map;
let mapProvider = "leaflet";
let googleMapsReady;
let routeLayer;
let driverMarkers = [];
let rideTimer;
let selectedPayment = "wallet";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));
function read(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Storage is optional for the demo. */ } }
function toast(message) { const node = $("#toast"); node.textContent = message; node.classList.add("show"); clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove("show"), 2800); }
function readSession() { try { return JSON.parse(sessionStorage.getItem("ridevista-session")) || null; } catch { return null; } }
function saveSession(user) { session = user; try { sessionStorage.setItem("ridevista-session", JSON.stringify(user)); } catch { /* Session storage is optional for the demo. */ } }
function clearSession() { session = null; try { sessionStorage.removeItem("ridevista-session"); } catch { /* Session storage is optional for the demo. */ } }
function initials(name) { return name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase(); }
function currentRide() { return read("ridevista-current-ride", null); }
function publishRide(ride) { write("ridevista-current-ride", ride); if (rideChannel) rideChannel.postMessage({ type: "ride-updated", ride }); renderDriverConsole(); renderRiderRide(); }
function publishDriverOnline(value) { driverOnline = value; write("ridevista-driver-online", value); if (rideChannel) rideChannel.postMessage({ type: "driver-online", value }); renderDriverConsole(); }

function coordinates(place) {
  if (PLACES[place]) return PLACES[place];
  const seed = [...place].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return [19.03 + (seed % 150) / 10000, 72.82 + (seed % 170) / 10000];
}

function showAuthGate(message = "") {
  $("#authGate").hidden = false;
  $("#authError").textContent = message;
  $("#authEmail").focus();
}

function hideAuthGate() {
  $("#authGate").hidden = true;
  $("#authError").textContent = "";
}

function setRoleChrome(isDriver) {
  $(".app-shell").classList.toggle("driver-mode", isDriver);
  $$(".rider-only").forEach((element) => { element.hidden = isDriver; });
  $$(".driver-only").forEach((element) => { element.hidden = !isDriver; });
  $$(".rider-role-only").forEach((element) => { element.hidden = isDriver; });
  $$(".driver-role-only").forEach((element) => { element.hidden = !isDriver; });
  if (isDriver) $("#driverCallout").hidden = true;
}

function applySession() {
  if (!session) { setRoleChrome(false); showAuthGate(); return; }
  $("#profileButton").textContent = initials(session.name);
  $("#accountAvatar").textContent = initials(session.name);
  $("#accountName").textContent = session.name;
  $("#accountRole").textContent = session.role === "driver" ? "Driver account" : "Rider account";
  const isDriver = session.role === "driver";
  setRoleChrome(isDriver);
  hideAuthGate();
  switchPanel(isDriver ? "driver" : "ride");
  renderDriverConsole();
  renderRiderRide();
}

function signInAs(role) {
  const account = DEMO_ACCOUNTS[role];
  saveSession({ role: account.role, name: account.name, email: account.email });
  applySession();
  toast(role === "driver" ? "Driver mode opened" : "Rider mode opened");
}

function submitLogin(event) {
  event.preventDefault();
  const email = $("#authEmail").value.trim().toLowerCase();
  const password = $("#authPassword").value;
  const account = Object.values(DEMO_ACCOUNTS).find((item) => item.email === email && item.password === password);
  if (!account) { $("#authError").textContent = "Use the Rider or Driver demo button, or check your email and password."; return; }
  signInAs(account.role);
}

function logout() {
  closeRide();
  clearSession();
  setRoleChrome(false);
  showAuthGate("You have been logged out.");
}

function renderDriverConsole() {
  if (!session || session.role !== "driver") return;
  const statusCard = $("#driverStatusCard");
  const empty = $("#driverEmptyState");
  const requestCard = $("#driverRequestCard");
  const activeCard = $("#driverActiveCard");
  const toggle = $("#driverOnlineToggle");
  const ride = currentRide();
  toggle.classList.toggle("online", driverOnline);
  toggle.setAttribute("aria-pressed", String(driverOnline));
  $("#driverOnlineLabel").textContent = driverOnline ? "Go offline" : "Go online";
  $("#driverStatusTitle").textContent = driverOnline ? "You are online" : "You are offline";
  $("#driverStatusText").textContent = driverOnline ? "New rider requests will appear in this panel." : "Go online to receive rider requests.";
  $("#driverOnlineDot").classList.toggle("online", driverOnline);
  statusCard.classList.toggle("online", driverOnline);
  requestCard.hidden = !(driverOnline && ride && ride.status === "requested");
  activeCard.hidden = !(driverOnline && ride && ["accepted", "arriving"].includes(ride.status));
  empty.hidden = requestCard.hidden === false || activeCard.hidden === false;
  if (ride) {
    $("#driverRequestTitle").textContent = `${ride.riderName || "Rider"} needs a ride`;
    $("#driverPickup").textContent = ride.pickup;
    $("#driverDrop").textContent = ride.destination;
    $("#driverRideVehicle").textContent = ride.vehicleName;
    $("#driverRideFare").textContent = `₹${ride.fare}`;
    $("#driverActiveTitle").textContent = ride.status === "arriving" ? "Rider has been notified" : "Ride accepted";
    $("#driverActiveText").textContent = ride.status === "arriving" ? "Complete the ride after the rider reaches the destination." : "Navigate to pickup and keep the rider updated.";
    $("#driverActiveVehicle").textContent = ride.vehicleName;
    $("#driverActiveFare").textContent = `₹${ride.fare}`;
    $("#driverProgressButton").textContent = ride.status === "arriving" ? "Complete ride" : "I have arrived";
  }
}

function showRideModal(kicker, title, text, assigned = false) {
  $("#modalBackdrop").hidden = false;
  $("#rideModal").hidden = false;
  $("#rideModalKicker").textContent = kicker;
  $("#rideModalTitle").textContent = title;
  $("#rideModalText").textContent = text;
  $("#rideStateIcon").textContent = assigned ? "✓" : "⌁";
  $("#rideStateIcon").className = assigned ? "ride-state assigned" : "ride-state searching";
  $("#driverMatch").hidden = !assigned;
  $("#cancelRide").textContent = assigned ? "Close" : "Cancel request";
  $(".ride-progress span").style.width = assigned ? "76%" : "28%";
}

function renderRiderRide() {
  if (!session || session.role !== "rider") return;
  const ride = currentRide();
  if (!ride || ride.riderEmail !== session.email) return;
  if (ride.status === "requested") {
    showRideModal("REQUEST SENT", "Finding your driver", driverOnline ? "Your request is visible to the online driver." : "Waiting for a driver to go online.");
  } else if (ride.status === "accepted" || ride.status === "arriving") {
    showRideModal("DRIVER FOUND", ride.status === "arriving" ? "Your driver has arrived" : `${ride.driverName || "Your driver"} accepted`, ride.status === "arriving" ? "Meet your driver at the pickup point." : "Your driver is heading to the pickup point.", true);
    $("#driverCallout").hidden = false;
    toast(ride.status === "arriving" ? "Your driver has arrived" : "Your ride was accepted");
  } else if (ride.status === "rejected") {
    closeRide();
    toast("The driver declined this request. Try again when another driver is online.");
  } else if (ride.status === "completed") {
    closeRide();
    toast("Ride completed");
  } else if (ride.status === "cancelled") {
    closeRide();
    toast("Ride request cancelled");
  }
}

function acceptRide() {
  const ride = currentRide();
  if (!ride || ride.status !== "requested") return;
  ride.status = "accepted";
  ride.driverName = session.name;
  ride.acceptedAt = new Date().toISOString();
  publishRide(ride);
  toast("Ride accepted. The rider has been notified.");
}

function declineRide() {
  const ride = currentRide();
  if (!ride || ride.status !== "requested") return;
  ride.status = "rejected";
  ride.rejectedAt = new Date().toISOString();
  publishRide(ride);
  toast("Ride request declined");
}

function progressRide() {
  const ride = currentRide();
  if (!ride || !["accepted", "arriving"].includes(ride.status)) return;
  ride.status = ride.status === "accepted" ? "arriving" : "completed";
  ride.updatedAt = new Date().toISOString();
  publishRide(ride);
  if (ride.status === "completed") toast("Ride completed");
  else toast("Rider notified that you have arrived");
}

function handleSharedMessage(message) {
  if (!message) return;
  if (message.type === "ride-updated") { renderDriverConsole(); renderRiderRide(); }
  if (message.type === "driver-online") { driverOnline = message.value; renderDriverConsole(); renderRiderRide(); }
}

function loadGoogleMaps() {
  if (window.google?.maps) return Promise.resolve();
  if (googleMapsReady) return googleMapsReady;
  googleMapsReady = new Promise((resolve, reject) => {
    const callbackName = `rideVistaGoogleMaps_${Date.now()}`;
    window[callbackName] = () => { delete window[callbackName]; resolve(); };
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(MAP_CONFIG.googleMapsApiKey)}&v=weekly&loading=async&callback=${callbackName}`;
    script.async = true;
    script.defer = true;
    script.onerror = () => { delete window[callbackName]; reject(new Error("Google Maps failed to load")); };
    document.head.appendChild(script);
  });
  return googleMapsReady;
}

function handleMapClick(point) {
  state.destination = "Pinned location";
  $("#dropInput").value = state.destination;
  drawRoute(point);
  toast("Destination pinned on the map");
}

function initLeafletMap() {
  mapProvider = "leaflet";
  map = L.map("map", { zoomControl: false, attributionControl: true }).setView(PLACES["Current location"], 12.8);
  L.control.zoom({ position: "bottomleft" }).addTo(map);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
  renderDrivers();
  map.on("click", (event) => handleMapClick([event.latlng.lat, event.latlng.lng]));
}

function initGoogleMap() {
  mapProvider = "google";
  map = new google.maps.Map($("#map"), {
    center: { lat: PLACES["Current location"][0], lng: PLACES["Current location"][1] },
    zoom: 12,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: false,
    clickableIcons: false,
    gestureHandling: "greedy",
    styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }]
  });
  renderDrivers();
  map.addListener("click", (event) => handleMapClick([event.latLng.lat(), event.latLng.lng()]));
}

async function initMap() {
  if (MAP_CONFIG.mapProvider === "google" && MAP_CONFIG.googleMapsApiKey) {
    try {
      await loadGoogleMaps();
      initGoogleMap();
      return;
    } catch {
      toast("Google Maps was unavailable - using the backup map");
    }
  }
  initLeafletMap();
}

function markerIcon(vehicle, active = false) {
  return L.divIcon({ className: `vehicle-marker ${vehicle.type} ${active ? "active" : ""}`, html: `<span>${vehicle.icon}</span>`, iconSize: [31, 31], iconAnchor: [15, 15] });
}

function renderDrivers() {
  const samples = [
    [19.082, 72.870, "go"], [19.068, 72.853, "comfort"], [19.095, 72.890, "auto"],
    [19.052, 72.887, "moto"], [19.111, 72.872, "xl"], [19.035, 72.848, "premium"],
    [19.102, 72.914, "go"], [19.012, 72.839, "auto"]
  ];
  if (mapProvider === "google") {
    samples.forEach(([lat, lng, type]) => {
      const vehicle = VEHICLES.find((item) => item.type === type);
      const marker = new google.maps.Marker({
        position: { lat, lng },
        map,
        title: `${vehicle.name} · ${vehicle.eta}`,
        label: { text: vehicle.icon, fontSize: "15px" }
      });
      driverMarkers.push(marker);
    });
    return;
  }
  samples.forEach(([lat, lng, type]) => {
    const vehicle = VEHICLES.find((item) => item.type === type);
    const marker = L.marker([lat, lng], { icon: markerIcon(vehicle) }).addTo(map);
    marker.bindTooltip(`${vehicle.name} · ${vehicle.eta}`, { direction: "top", offset: [0, -10] });
    driverMarkers.push(marker);
  });
}

function routeDistance(from, to) {
  const [lat1, lon1] = from.map(Number); const [lat2, lon2] = to.map(Number);
  const earth = 6371; const dLat = (lat2 - lat1) * Math.PI / 180; const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return earth * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function drawRoute(destination = coordinates(state.destination || "Bandra West")) {
  const start = coordinates(state.pickup);
  const route = [start, [(start[0] + destination[0]) / 2 + .009, (start[1] + destination[1]) / 2 - .006], destination];
  if (routeLayer) {
    if (mapProvider === "google") routeLayer.setMap(null);
    else map.removeLayer(routeLayer);
  }
  if (mapProvider === "google") {
    const path = route.map(([lat, lng]) => ({ lat, lng }));
    routeLayer = new google.maps.Polyline({ path, geodesic: true, strokeColor: "#176b45", strokeOpacity: .9, strokeWeight: 5, map });
    const bounds = new google.maps.LatLngBounds();
    path.forEach((point) => bounds.extend(point));
    map.fitBounds(bounds, 75);
  } else {
    routeLayer = L.polyline(route, { color: "#176b45", weight: 5, opacity: .9, lineCap: "round", lineJoin: "round" }).addTo(map);
    map.fitBounds(routeLayer.getBounds(), { padding: [75, 75] });
  }
  const km = Math.max(2.2, routeDistance(start, destination) * 1.22);
  updateFare(km);
}

function updateFare(km = 6.4) {
  const vehicle = VEHICLES.find((item) => item.type === state.vehicle);
  const low = Math.round(vehicle.base + km * vehicle.rate);
  const high = Math.round(low * 1.25);
  $("#fareValue").textContent = `₹${low} – ₹${high}`;
  $("#paymentSummary").textContent = `₹${state.balance.toLocaleString("en-IN")} available`;
}

function renderVehicles() {
  $("#vehicleList").innerHTML = VEHICLES.map((vehicle) => {
    const active = vehicle.type === state.vehicle;
    const estimate = Math.round(vehicle.base + 6.4 * vehicle.rate);
    return `<button class="vehicle-card ${active ? "active" : ""}" data-type="${vehicle.type}"><span class="vehicle-icon">${vehicle.icon}</span><span class="vehicle-info"><strong>${vehicle.name}</strong><small>${vehicle.detail} · ${vehicle.capacity} seats</small></span><span class="vehicle-price"><strong>₹${estimate}+</strong><small>${vehicle.eta}</small></span></button>`;
  }).join("");
}

function searchPlaces(value) {
  const term = value.trim().toLowerCase();
  const names = Object.keys(PLACES).filter((name) => name !== "Current location" && name.toLowerCase().includes(term));
  const box = $("#suggestions");
  if (!term || !names.length) { box.hidden = true; return; }
  box.innerHTML = names.slice(0, 5).map((name) => `<button data-place="${name}"><span>⌖</span>&nbsp; ${name}</button>`).join("");
  box.hidden = false;
}

function renderActivity() {
  const rides = read("ridevista-rides", [
    { from: "Bandra West", to: "Mumbai Airport", fare: 612, date: "Today · 9:42 AM", icon: "↗" },
    { from: "Powai", to: "BKC", fare: 284, date: "Yesterday · 7:18 PM", icon: "↗" },
    { from: "Gateway of India", to: "Lower Parel", fare: 198, date: "12 Jun · 2:06 PM", icon: "↗" }
  ]);
  $("#activityList").innerHTML = rides.map((ride) => `<div class="activity-item"><span>${ride.icon}</span><div><strong>${ride.from} → ${ride.to}</strong><small>${ride.date} · RideVista Go</small></div><b>₹${ride.fare}</b></div>`).join("");
}

function renderTransactions() {
  const transactions = read("ridevista-transactions", [
    { label: "Wallet top-up", detail: "Today · UPI", amount: "+₹500", positive: true },
    { label: "RideVista Go", detail: "Today · Bandra to Airport", amount: "−₹612" },
    { label: "Wallet top-up", detail: "12 Jun · UPI", amount: "+₹1,000", positive: true }
  ]);
  $("#transactions").innerHTML = transactions.map((transaction) => `<div class="transaction"><span class="transaction-icon">${transaction.positive ? "+" : "↗"}</span><div><strong>${transaction.label}</strong><small>${transaction.detail}</small></div><b class="${transaction.positive ? "positive" : ""}">${transaction.amount}</b></div>`).join("");
}

function switchPanel(name) {
  if (name === "driver" && (!session || session.role !== "driver")) {
    showAuthGate("Driver mode requires a Driver account.");
    return;
  }
  if (session?.role === "driver" && ["ride", "activity", "wallet"].includes(name)) name = "driver";
  state.selectedPanel = name;
  $$(".nav-tab, .mobile-nav button").forEach((button) => button.classList.toggle("active", button.dataset.panel === name));
  $$(".panel-view").forEach((panel) => panel.classList.toggle("active", panel.dataset.panelView === name));
  $("#mobileNav").classList.remove("open");
  if (name === "activity") renderActivity();
  if (name === "wallet") { renderTransactions(); updateFare(); }
  if (name === "driver") renderDriverConsole();
}

function addMoney(amount) {
  state.balance += amount; write("ridevista-balance", state.balance);
  const transactions = read("ridevista-transactions", []);
  transactions.unshift({ label: "Wallet top-up", detail: "Just now · UPI", amount: `+₹${amount.toLocaleString("en-IN")}`, positive: true });
  write("ridevista-transactions", transactions.slice(0, 6));
  $("#walletBalance").textContent = `₹${state.balance.toLocaleString("en-IN")}`;
  updateFare(); renderTransactions(); toast(`₹${amount.toLocaleString("en-IN")} added to your wallet`);
}

function requestRide() {
  if (!state.destination) { toast("Add a destination before requesting a ride"); $("#dropInput").focus(); return; }
  const vehicle = VEHICLES.find((item) => item.type === state.vehicle);
  const km = Math.max(2.2, routeDistance(coordinates(state.pickup), coordinates(state.destination)) * 1.22);
  const fare = Math.round(vehicle.base + km * vehicle.rate);
  const ride = {
    id: (crypto.randomUUID ? crypto.randomUUID() : `ride-${Date.now()}`),
    status: "requested",
    riderName: session?.name || "Chirag Puthran",
    riderEmail: session?.email || "rider@ridevista.app",
    pickup: state.pickup,
    destination: state.destination,
    vehicleName: vehicle.name,
    fare,
    requestedAt: new Date().toISOString()
  };
  publishRide(ride);
  showRideModal("REQUEST SENT", "Finding your driver", driverOnline ? "Your request is visible to the online driver." : "Waiting for a driver to go online.");
  toast(driverOnline ? "Ride request sent to the driver" : "Ride request created - waiting for a driver");
}

function closeRide() { clearTimeout(rideTimer); $("#modalBackdrop").hidden = true; $("#rideModal").hidden = true; }

function cancelRideRequest() {
  const ride = currentRide();
  if (ride && session?.role === "rider" && ride.riderEmail === session.email && ride.status === "requested") {
    ride.status = "cancelled";
    ride.updatedAt = new Date().toISOString();
    publishRide(ride);
  }
  closeRide();
  toast("Ride request cancelled");
}

function locateUser() {
  if (!navigator.geolocation) { toast("Location access is not available in this browser"); return; }
  navigator.geolocation.getCurrentPosition((position) => {
    const point = [position.coords.latitude, position.coords.longitude];
    if (mapProvider === "google") { map.setCenter({ lat: point[0], lng: point[1] }); map.setZoom(14); }
    else map.setView(point, 14);
    state.pickup = "Current location";
    toast("Map centred on your location");
  }, () => toast("Location permission was unavailable - using Mumbai centre"));
}

$(".desktop-nav").addEventListener("click", (event) => { const tab = event.target.closest("[data-panel]"); if (tab) switchPanel(tab.dataset.panel); });
$("#mobileNav").addEventListener("click", (event) => { const tab = event.target.closest("[data-panel]"); if (tab) switchPanel(tab.dataset.panel); });
$("#mobileMenu").addEventListener("click", () => $("#mobileNav").classList.toggle("open"));
$("#profileButton").addEventListener("click", () => switchPanel("account"));
$("#authForm").addEventListener("submit", submitLogin);
$$('[data-demo-role]').forEach((button) => button.addEventListener("click", () => signInAs(button.dataset.demoRole)));
$("#switchRoleButton").addEventListener("click", () => signInAs(session?.role === "driver" ? "rider" : "driver"));
$("#logoutButton").addEventListener("click", logout);
$("#openDriverButton").addEventListener("click", () => signInAs("driver"));
$("#driverSwitchRoleButton").addEventListener("click", () => signInAs("rider"));
$("#driverLogoutButton").addEventListener("click", logout);
$("#driverOnlineToggle").addEventListener("click", () => publishDriverOnline(!driverOnline));
$("#acceptRide").addEventListener("click", acceptRide);
$("#declineRide").addEventListener("click", declineRide);
$("#driverProgressButton").addEventListener("click", progressRide);
$("#vehicleList").addEventListener("click", (event) => { const card = event.target.closest("[data-type]"); if (card) { state.vehicle = card.dataset.type; renderVehicles(); updateFare(); } });
$("#dropInput").addEventListener("input", (event) => { state.destination = event.target.value; searchPlaces(event.target.value); });
$("#dropInput").addEventListener("focus", (event) => searchPlaces(event.target.value));
$("#suggestions").addEventListener("click", (event) => { const button = event.target.closest("[data-place]"); if (!button) return; state.destination = button.dataset.place; $("#dropInput").value = state.destination; $("#suggestions").hidden = true; drawRoute(coordinates(state.destination)); });
$(".quick-destinations").addEventListener("click", (event) => { const button = event.target.closest("[data-destination]"); if (!button) return; state.destination = button.dataset.destination; $("#dropInput").value = state.destination; drawRoute(coordinates(state.destination)); });
$("#locateButton").addEventListener("click", locateUser); $("#mapLocate").addEventListener("click", locateUser); $("#requestRide").addEventListener("click", requestRide); $("#modalClose").addEventListener("click", closeRide); $("#cancelRide").addEventListener("click", () => { if ($("#cancelRide").textContent === "Close") closeRide(); else cancelRideRequest(); });
$("#paymentButton").addEventListener("click", () => { selectedPayment = selectedPayment === "wallet" ? "card" : "wallet"; $("#paymentSummary").textContent = selectedPayment === "wallet" ? `₹${state.balance.toLocaleString("en-IN")} available` : "Visa •••• 4242"; toast(selectedPayment === "wallet" ? "Wallet selected" : "Visa card selected"); });
$("#scheduleButton").addEventListener("click", () => toast("Schedule a ride is ready for date and time selection"));
$(".top-up-grid").addEventListener("click", (event) => { const button = event.target.closest("[data-add]"); if (button) addMoney(Number(button.dataset.add)); });
$$('[data-toast]').forEach((button) => button.addEventListener("click", () => toast(button.dataset.toast)));
document.addEventListener("click", (event) => { if (!event.target.closest(".route-card")) $("#suggestions").hidden = true; });
window.addEventListener("storage", (event) => {
  if (event.key === "ridevista-current-ride" || event.key === "ridevista-driver-online") {
    if (event.key === "ridevista-driver-online") driverOnline = read("ridevista-driver-online", false);
    renderDriverConsole();
    renderRiderRide();
  }
});
if (rideChannel) rideChannel.addEventListener("message", (event) => handleSharedMessage(event.data));

renderVehicles(); renderActivity(); renderTransactions(); applySession();
initMap().then(() => drawRoute(coordinates("Bandra West")));
