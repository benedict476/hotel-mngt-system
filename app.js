const STORAGE_KEY = "novotel-hotel-booking-v1";
const SESSION_KEY = "novotel-hotel-session-v1";
const THEME_KEY = "novotel-hotel-theme-v1";
const ADMIN_ACCESS_CODE = "Admin@novotel.org.ac.ke";
const roomCatalog = [
  { type: "Standard Courtyard Room", prefix: "SCR", price: 9500, description: "A calm courtyard-facing retreat with soft natural light and all the essentials for a restful stay." },
  { type: "Standard City Room", prefix: "SCT", price: 10500, description: "A comfortable city-facing room with considered details and a lively Nairobi outlook." },
  { type: "Studio City King Room", prefix: "SCK", price: 14500, description: "A generous king studio with an open-plan layout and room to settle in." },
  { type: "Executive Studio", prefix: "EST", price: 18500, description: "A polished studio stay with extra space, thoughtful comforts, and refined finishes." },
  { type: "One Bedroom Apartment", prefix: "OBA", price: 25000, description: "A separate bedroom and living area make this apartment ideal for longer stays." },
  { type: "Two Bedroom Apartment", prefix: "TBA", price: 36000, description: "A spacious apartment with two private bedrooms and room for everyone to unwind." },
  { type: "Three Bedroom Apartment", prefix: "THA", price: 48000, description: "A generous three-bedroom home base for family trips and longer Nairobi stays." },
  { type: "Superior Suite", prefix: "SPS", price: 28500, description: "A beautifully appointed suite with extra room to relax and recharge." },
  { type: "Executive Suite", prefix: "EXS", price: 38000, description: "An elevated suite pairing generous living space with executive-level comfort." },
  { type: "Penthouse", prefix: "PTH", price: 65000, description: "A distinctive, spacious top-floor stay for an occasion worth remembering." }
];
const galleryPhotoIds = [
  "1618773928121-c32242e63f39", "1781572725438-ac8c41476752", "1611892440504-42a792e24d32",
  "1629140727571-9b5c6f6267b4", "1759328257280-28bdb3050be3", "1631049307264-da0ec9d70304",
  "1765547090903-348b711f0eee", "1711059985570-4c32ed12a12c", "1778205015308-1ed324aea202",
  "1631049552057-403cdb8f0658", "1583847268964-b28dc8f51f92", "1578683010236-d716f9a3f461",
  "1522708323590-d24dbb6b0267", "1757524503555-b62633f47670", "1502672260266-1c1ef2d93688",
  "1773578978637-c9771e7a9913", "1560448204-e02f11c3d0e2", "1759691555393-60cd5355d840",
  "1586023492125-27b2c045efd7", "1763827513396-5917fc6c84f3", "1564078516393-cf04bd966897",
  "1774311237295-a65a4c1ff38a", "1484154218962-a197022b5858", "1628592102751-ba83b0314276",
  "1613575831056-0acd5da8f085", "1512918728675-ed5a9ecdebfd", "1616486338812-3dadae4b4ace",
  "1600210492486-724fe5c67fb0", "1600607687939-ce8a6c25118c", "1600566753086-00f18fb6b3ea"
];
const galleryPhotos = galleryPhotoIds.map((id, index) => ({
  src: `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1000&q=80`,
  alt: `Novotel room and apartment inspiration ${index + 1}`
}));
const roomPhotos = Object.fromEntries(roomCatalog.map((room, roomIndex) => [
  room.type,
  Array.from({ length: 6 }, (_, index) => galleryPhotos[(roomIndex * 3 + index) % galleryPhotos.length])
]));
const ROOM_ORDER = Object.fromEntries(roomCatalog.map((room, index) => [room.type, index]));

const initialState = {
  users: [],
  rooms: roomCatalog.map((room, index) => ({ id: `${room.prefix}-${String(index + 1).padStart(3, "0")}`, type: room.type, price: room.price })),
  bookings: []
};

let state = loadState();
let activeUser = null;
let adminActive = false;
let authMode = "signin";
let selectedRoomId = null;
let galleryFilter = "All photos";
let adminBookingFilter = "All";
let toastTimer;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const dateInput = (date) => {
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return adjusted.toISOString().slice(0, 10);
};
const today = dateInput(new Date());
const currency = new Intl.NumberFormat("en-KE", {
  style: "currency", currency: "KES", maximumFractionDigits: 0
});

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return structuredClone(initialState);
    const parsed = JSON.parse(saved);
    if (!parsed || !Array.isArray(parsed.rooms) || !Array.isArray(parsed.users) || !Array.isArray(parsed.bookings)) {
      throw new Error("Saved booking data has an unexpected format.");
    }
    return migrateState(parsed);
  } catch (error) {
    console.error("Could not load saved booking data.", error);
    return structuredClone(initialState);
  }
}

function migrateState(savedState) {
  const result = {
    users: savedState.users,
    rooms: savedState.rooms.map((room, index) => {
      const legacyType = {
        Standard: index === 1 ? "Standard City Room" : "Standard Courtyard Room",
        Deluxe: "Studio City King Room",
        Executive: "Executive Studio"
      }[room.type];
      return legacyType ? { ...room, type: legacyType } : room;
    }),
    bookings: savedState.bookings
  };
  roomCatalog.forEach((catalogRoom, index) => {
    if (!result.rooms.some((room) => room.type === catalogRoom.type)) {
      result.rooms.push({
        id: `${catalogRoom.prefix}-${String(index + 1).padStart(3, "0")}`,
        type: catalogRoom.type,
        price: catalogRoom.price
      });
    }
  });
  return result;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("Could not save booking data.", error);
    showToast("Your changes could not be saved in this browser.");
  }
}

function saveSession() {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      role: adminActive ? "admin" : activeUser ? "guest" : null,
      email: activeUser?.email || null,
      checkIn: $("#check-in").value,
      checkOut: $("#check-out").value
    }));
  } catch (error) {
    console.error("Could not save the current page session.", error);
    showToast("Your page position and selected dates could not be saved.");
  }
}

function restoreSession() {
  try {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (!saved) return;
    const session = JSON.parse(saved);
    if (validDateRange(session.checkIn, session.checkOut)) {
      $("#check-in").value = session.checkIn;
      $("#check-out").value = session.checkOut;
      $("#check-out").min = addDays(session.checkIn, 1);
    }
    if (session.role === "admin") {
      adminActive = true;
    } else if (session.role === "guest" && typeof session.email === "string") {
      const user = state.users.find((item) => item.email === session.email);
      if (user) activeUser = { firstName: user.firstName, lastName: user.lastName, email: user.email };
    }
  } catch (error) {
    console.error("Could not restore the current page session.", error);
  }
}

async function derivePassword(password, saltHex) {
  const salt = saltHex
    ? Uint8Array.from(saltHex.match(/.{2}/g), (byte) => Number.parseInt(byte, 16))
    : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" },
    key,
    256
  );
  const passwordHash = [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const passwordSalt = [...salt].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return { passwordHash, passwordSalt };
}

function nightsBetween(checkIn, checkOut) {
  return Math.round((Date.parse(`${checkOut}T00:00:00`) - Date.parse(`${checkIn}T00:00:00`)) / 86400000);
}

function addDays(date, days) {
  const result = new Date(`${date}T00:00:00`);
  result.setDate(result.getDate() + days);
  return dateInput(result);
}

function findNextAvailableRange(roomId, startDate, nights) {
  const firstNight = startDate >= today ? startDate : today;
  for (let offset = 0; offset < 366; offset += 1) {
    const checkIn = addDays(firstNight, offset);
    const checkOut = addDays(checkIn, nights);
    if (roomIsAvailable(roomId, checkIn, checkOut)) return { checkIn, checkOut };
  }
  return null;
}

function bookingNightlyRate(booking, room) {
  const savedRate = Number(booking.pricePerNight);
  if (Number.isFinite(savedRate) && savedRate > 0) return savedRate;
  const nights = Number(booking.nights) || nightsBetween(booking.checkIn, booking.checkOut);
  return nights > 0 && Number(booking.total) > 0
    ? Number(booking.total) / nights
    : Number(room?.price) || 0;
}

function validDateRange(checkIn, checkOut) {
  return Boolean(checkIn && checkOut && checkIn >= today && checkOut > checkIn);
}

function roomIsAvailable(roomId, checkIn, checkOut, excludingId = null) {
  return !state.bookings.some((booking) =>
    booking.roomId === roomId &&
    booking.status === "Confirmed" &&
    booking.id !== excludingId &&
    checkIn < booking.checkOut &&
    checkOut > booking.checkIn
  );
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 3200);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function renderRooms() {
  const checkIn = $("#check-in").value;
  const checkOut = $("#check-out").value;
  const hasRange = validDateRange(checkIn, checkOut);
  const rooms = [...state.rooms].sort((a, b) =>
    (ROOM_ORDER[a.type] ?? roomCatalog.length) - (ROOM_ORDER[b.type] ?? roomCatalog.length)
  );
  $("#room-grid").innerHTML = rooms.map((room) => {
    const available = !hasRange || roomIsAvailable(room.id, checkIn, checkOut);
    const photos = roomPhotos[room.type] || roomPhotos[roomCatalog[0].type];
    const imageIndex = 0;
    const image = photos[imageIndex];
    return `<article class="room-card ${available ? "" : "unavailable"}">
      <div class="room-photo-wrap">
        <button class="open-photo room-photo-trigger" type="button" data-room-id="${escapeHtml(room.id)}" data-photo-index="${imageIndex}" aria-label="View ${escapeHtml(room.type)} photo 1 of 6">
          <img class="room-photo" src="${image.src}" alt="${escapeHtml(room.type)} — photo ${imageIndex + 1} of 6" loading="lazy">
        </button>
        <button class="room-photo-control previous-room-photo" type="button" data-room-id="${escapeHtml(room.id)}" aria-label="Previous ${escapeHtml(room.type)} photo">‹</button>
        <button class="room-photo-control next-room-photo" type="button" data-room-id="${escapeHtml(room.id)}" aria-label="Next ${escapeHtml(room.type)} photo">›</button>
        <span class="room-photo-count">${imageIndex + 1} / 6</span>
        <span class="room-badge">${available ? "A place to unwind" : "Dates unavailable"}</span>
      </div>
      <div class="room-copy">
        <p class="room-type">${escapeHtml(room.type)}</p>
        <div class="room-title-row"><h3>${escapeHtml(room.type)}</h3><span class="room-id">ROOM ${escapeHtml(room.id)}</span></div>
        <p class="room-description">${escapeHtml(roomCatalog[ROOM_ORDER[room.type]]?.description || "A comfortable room, thoughtfully prepared for your stay.")}</p>
        <div class="room-card-bottom">
          <span class="room-price">${currency.format(room.price)}<small>per night</small></span>
          ${available
            ? `<button class="button button-dark book-room" data-room-id="${escapeHtml(room.id)}" type="button">Book this room <span aria-hidden="true">→</span></button>`
            : `<button class="small-button find-room-dates" data-room-id="${escapeHtml(room.id)}" type="button">Find available dates</button>`}
        </div>
      </div>
    </article>`;
  }).join("");
  $("#availability-message").textContent = hasRange
    ? `All room types are listed. Showing availability for ${checkIn} to ${checkOut}; choose an available room or find other dates.`
    : "Select your check-in and check-out dates to check availability.";
}

function renderGallery() {
  const filters = ["All photos", ...roomCatalog.map((room) => room.type)];
  $("#gallery-filters").innerHTML = filters.map((filter) =>
    `<button class="gallery-filter ${galleryFilter === filter ? "active" : ""}" type="button" data-filter="${escapeHtml(filter)}" aria-pressed="${galleryFilter === filter}">${escapeHtml(filter)}</button>`
  ).join("");
  const photos = galleryPhotos.map((photo, index) => ({
    ...photo,
    roomType: roomCatalog[index % roomCatalog.length].type,
    number: index + 1
  })).filter((photo) => galleryFilter === "All photos" || photo.roomType === galleryFilter);
  $("#photo-gallery-grid").innerHTML = photos.map((photo) => `
    <figure class="gallery-photo">
      <button class="open-photo" type="button" data-photo-index="${photo.number - 1}" aria-label="View ${escapeHtml(photo.roomType)} gallery photo ${photo.number}">
        <img src="${photo.src}" alt="${escapeHtml(photo.roomType)} interior inspiration" loading="lazy">
      </button>
      <figcaption><span>${escapeHtml(photo.roomType)}</span><small>PHOTO ${String(photo.number).padStart(2, "0")}</small></figcaption>
    </figure>`).join("");
}

function renderGuestBookings() {
  const section = $("#guest-area");
  if (!activeUser || adminActive) {
    section.hidden = true;
    $("#history-link").hidden = true;
    return;
  }
  section.hidden = false;
  $("#history-link").hidden = false;
  const bookings = state.bookings.filter((booking) => booking.userEmail === activeUser.email)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  $("#guest-bookings").innerHTML = bookings.length ? bookings.map((booking) => {
    const room = state.rooms.find((item) => item.id === booking.roomId);
    const statusClass = booking.status === "Cancelled" ? "status-cancelled" : "";
    return `<article class="booking-row">
      <div><h4>${escapeHtml(room?.type || "Room")} · ${escapeHtml(booking.roomId)}</h4>
      <p>${escapeHtml(booking.checkIn)} — ${escapeHtml(booking.checkOut)} · ${booking.nights} night${booking.nights === 1 ? "" : "s"} · ${currency.format(booking.total)}</p></div>
      <div class="booking-row-actions"><span class="status-pill ${statusClass}">${escapeHtml(booking.status)}</span>
      ${booking.status === "Confirmed" ? `<button class="small-button cancel-booking" data-booking-id="${escapeHtml(booking.id)}" type="button">Cancel booking</button>` : ""}</div>
    </article>`;
  }).join("") : `<p class="section-aside">No bookings yet. Your next stay is waiting.</p>`;
}

function renderAdmin() {
  $("#admin-area").hidden = !adminActive || Boolean(activeUser);
  if (!adminActive || activeUser) return;
  const todayBookings = state.bookings.filter((booking) =>
    booking.status === "Confirmed" && booking.checkIn <= today && booking.checkOut > today
  ).length;
  const confirmed = state.bookings.filter((booking) => booking.status === "Confirmed").length;
  const cancelled = state.bookings.filter((booking) => booking.status === "Cancelled").length;
  $("#admin-stats").innerHTML = `
    <div class="stat-card"><span>Rooms in property</span><strong>${state.rooms.length}</strong></div>
    <div class="stat-card"><span>Active reservations today</span><strong>${todayBookings}</strong></div>
    <div class="stat-card"><span>Confirmed bookings</span><strong>${confirmed}</strong></div>`;
  $("#admin-rooms").innerHTML = state.rooms.map((room) => `
    <div class="admin-room-row"><div><strong>${escapeHtml(room.id)}</strong><br><small>${escapeHtml(room.type)} room</small></div>
    <div class="admin-room-price"><input type="number" min="100" step="100" value="${Number(room.price)}" aria-label="Price for ${escapeHtml(room.id)}">
    <button class="small-button save-room-price" data-room-id="${escapeHtml(room.id)}" type="button">Save</button>
    <button class="small-button remove-room" data-room-id="${escapeHtml(room.id)}" type="button" aria-label="Remove ${escapeHtml(room.id)}">Remove</button></div></div>`
  ).join("");
  const filters = [
    { name: "All", count: state.bookings.length },
    { name: "Confirmed", count: confirmed },
    { name: "Cancelled", count: cancelled }
  ];
  $("#admin-booking-filters").innerHTML = filters.map((filter) =>
    `<button class="reservation-filter ${adminBookingFilter === filter.name ? "active" : ""}" type="button" data-filter="${filter.name}" aria-pressed="${adminBookingFilter === filter.name}">${filter.name}<span>${filter.count}</span></button>`
  ).join("");
  const bookings = [...state.bookings]
    .filter((booking) => adminBookingFilter === "All" || booking.status === adminBookingFilter)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  $("#admin-bookings").innerHTML = bookings.length ? bookings.map((booking) => {
    const user = state.users.find((item) => item.email === booking.userEmail);
    const guestFirstName = booking.guestFirstName || user?.firstName || "";
    const guestLastName = booking.guestLastName || user?.lastName || "";
    const room = state.rooms.find((item) => item.id === booking.roomId);
    const roomType = room?.type || "Room";
    const pricePerNight = bookingNightlyRate(booking, room);
    const statusClass = booking.status === "Cancelled" ? "status-cancelled" : "";
    const roomOptions = state.rooms.map((item) =>
      `<option value="${escapeHtml(item.id)}" ${item.id === booking.roomId ? "selected" : ""}>${escapeHtml(item.type)} · ${escapeHtml(item.id)}</option>`
    ).join("");
    const missingRoomOption = room
      ? ""
      : `<option value="${escapeHtml(booking.roomId)}" selected>Room · ${escapeHtml(booking.roomId)} (not in inventory)</option>`;
    return `<article class="booking-row admin-booking-row">
      <div class="booking-details">
        <h4>${escapeHtml(guestFirstName)} ${escapeHtml(guestLastName)}</h4>
        <p>${escapeHtml(booking.userEmail)}<br>${escapeHtml(roomType)} · Room ${escapeHtml(booking.roomId)}<br>
        ${currency.format(pricePerNight)} per night · ${escapeHtml(booking.checkIn)} — ${escapeHtml(booking.checkOut)}<br>
        Total: ${currency.format(booking.total)}</p>
        <form class="booking-edit-form" data-booking-id="${escapeHtml(booking.id)}" hidden>
          <label>First name<input name="firstName" required value="${escapeHtml(guestFirstName)}"></label>
          <label>Second name<input name="lastName" required value="${escapeHtml(guestLastName)}"></label>
          <label>Email<input name="email" type="email" required value="${escapeHtml(booking.userEmail)}"></label>
          <label>Room type and ID<select name="roomId" required>${missingRoomOption}${roomOptions}</select></label>
          <label>Price per night (KSh)<input name="pricePerNight" type="number" min="1" step="1" required value="${pricePerNight}"></label>
          <label>Check in<input name="checkIn" type="date" min="${today}" required value="${escapeHtml(booking.checkIn)}"></label>
          <label>Check out<input name="checkOut" type="date" min="${addDays(booking.checkIn, 1)}" required value="${escapeHtml(booking.checkOut)}"></label>
          <label>Booking status<select name="status"><option ${booking.status === "Confirmed" ? "selected" : ""}>Confirmed</option><option ${booking.status === "Cancelled" ? "selected" : ""}>Cancelled</option></select></label>
          <p class="form-error edit-booking-error" role="alert"></p>
          <div class="edit-form-actions"><button class="button button-dark" type="submit">Save changes</button>
          <button class="small-button close-booking-edit" type="button">Cancel edit</button></div>
        </form>
      </div>
      <div class="booking-row-actions"><span class="status-pill ${statusClass}">${escapeHtml(booking.status)}</span>
      <button class="small-button edit-booking" data-booking-id="${escapeHtml(booking.id)}" type="button">Edit details</button>
      ${booking.status === "Confirmed" ? `<button class="small-button cancel-booking" data-booking-id="${escapeHtml(booking.id)}" type="button">Cancel booking</button>` : ""}</div>
    </article>`;
  }).join("") : `<p class="section-aside">No reservations have been made yet.</p>`;
  $("#admin-users").innerHTML = state.users.length ? state.users.map((user) => `
    <div class="user-row"><div><strong>${escapeHtml(user.firstName)} ${escapeHtml(user.lastName)}</strong><br><small>${escapeHtml(user.email)}</small></div>
    <div><small>${state.bookings.filter((booking) => booking.userEmail === user.email).length} booking(s)</small>
    <button class="small-button remove-user" data-user-email="${escapeHtml(user.email)}" type="button">Remove</button></div></div>`
  ).join("") : `<p class="section-aside">No guest accounts yet.</p>`;
}

function render() {
  renderRooms();
  renderGallery();
  renderGuestBookings();
  renderAdmin();
}

function applyTheme(theme) {
  const dark = theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("#theme-toggle").innerHTML = `<span aria-hidden="true">${dark ? "☀" : "☾"}</span>`;
  $("#theme-toggle").setAttribute("aria-label", dark ? "Switch to bright mode" : "Switch to dark mode");
  $("#theme-toggle").title = dark ? "Switch to bright mode" : "Switch to dark mode";
  $("#theme-toggle").setAttribute("aria-pressed", String(dark));
}

function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    console.error("Could not save the selected color theme.", error);
    showToast("Your theme preference could not be saved.");
  }
}

function updateBookingReview() {
  const form = $("#booking-form");
  const room = state.rooms.find((item) => item.id === selectedRoomId);
  const checkIn = form.elements.checkIn.value;
  const checkOut = form.elements.checkOut.value;
  if (!room || !activeUser) {
    $("#review-booking").textContent = "";
    return;
  }
  if (!validDateRange(checkIn, checkOut)) {
    $("#review-booking").textContent = "Choose a check-in date from today onward and a later check-out date.";
    return;
  }
  const nights = nightsBetween(checkIn, checkOut);
  $("#review-booking").innerHTML = `
    <strong>Please review your booking details</strong>
    <span>Guest: ${escapeHtml(activeUser.firstName)} ${escapeHtml(activeUser.lastName)} · ${escapeHtml(activeUser.email)}</span>
    <span>Room: ${escapeHtml(room.type)} · ${escapeHtml(room.id)}</span>
    <span>Check in: ${escapeHtml(checkIn)} · Check out: ${escapeHtml(checkOut)}</span>
    <span>${nights} night${nights === 1 ? "" : "s"} × ${currency.format(room.price)} = <b>${currency.format(room.price * nights)}</b></span>`;
}

function setAuthMode(mode) {
  authMode = mode;
  $$(".auth-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.mode === mode));
  $$(".auth-signup-only").forEach((field) => {
    field.hidden = mode !== "signup";
    const input = $("input", field);
    input.required = mode === "signup";
  });
  $("#auth-title").innerHTML = mode === "signup" ? "Create your <em>account.</em>" : "Welcome <em>back.</em>";
  $("#auth-submit").textContent = mode === "signup" ? "Create account" : "Sign in";
  $("#auth-error").textContent = "";
}

function openBooking(roomId) {
  if (!validDateRange($("#check-in").value, $("#check-out").value)) {
    showToast("Choose a valid check-in and check-out date first.");
    $("#check-in").focus();
    return;
  }
  const room = state.rooms.find((item) => item.id === roomId);
  if (!room || !roomIsAvailable(roomId, $("#check-in").value, $("#check-out").value)) {
    showToast("That room is no longer available for your selected dates.");
    render();
    return;
  }
  selectedRoomId = roomId;
  if (!activeUser) {
    showToast("Sign in or create an account to book a room.");
    $("#auth-modal").showModal();
    setAuthMode("signin");
    return;
  }
  const checkIn = $("#check-in").value;
  const checkOut = $("#check-out").value;
  const nights = nightsBetween(checkIn, checkOut);
  $("#booking-summary").innerHTML = `<strong>${escapeHtml(room.type)} room · ${escapeHtml(room.id)}</strong><br>${nights} night${nights === 1 ? "" : "s"} · ${currency.format(room.price)} per night · Total ${currency.format(room.price * nights)}`;
  const form = $("#booking-form");
  form.reset();
  form.elements.checkIn.min = today;
  form.elements.checkIn.value = checkIn;
  form.elements.checkOut.min = addDays(checkIn, 1);
  form.elements.checkOut.value = checkOut;
  $("#booking-error").textContent = "";
  updateBookingReview();
  $("#booking-modal").showModal();
}

$("#year").textContent = new Date().getFullYear();
$("#check-in").min = today;
$("#check-out").min = today;
$("#check-in").value = today;
$("#check-out").value = addDays(today, 1);
$("#add-room-type").innerHTML = roomCatalog.map((room) =>
  `<option value="${escapeHtml(room.type)}">${escapeHtml(room.type)}</option>`
).join("");
restoreSession();
applyTheme(localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light");
$("#account-button").textContent = activeUser?.firstName || "Sign in";
$("#admin-button").textContent = adminActive ? "Dashboard" : "Admin";
render();
if (activeUser || adminActive) {
  history.replaceState(null, "", `${location.pathname}${location.search}`);
  requestAnimationFrame(() => {
    $(`#${adminActive ? "admin-area" : "guest-area"}`).scrollIntoView();
  });
}

$("#check-in").addEventListener("change", () => {
  if (!$("#check-in").value) {
    saveSession();
    renderRooms();
    return;
  }
  const next = addDays($("#check-in").value, 1);
  $("#check-out").min = next;
  if ($("#check-out").value <= $("#check-in").value) $("#check-out").value = next;
  saveSession();
  renderRooms();
});
$("#check-out").addEventListener("change", () => {
  saveSession();
  renderRooms();
});
$("#check-availability").addEventListener("click", () => {
  if (!validDateRange($("#check-in").value, $("#check-out").value)) {
    showToast("Please choose a check-in date and a later check-out date.");
    return;
  }
  renderRooms();
  $("#rooms").scrollIntoView({ behavior: "smooth" });
  history.replaceState(null, "", `${location.pathname}${location.search}#rooms`);
});

$("#theme-toggle").addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(theme);
  saveTheme(theme);
});

$("#rooms-tab").addEventListener("click", () => {
  $("#rooms-tab").classList.add("active");
  $("#rooms-tab").setAttribute("aria-selected", "true");
  $("#gallery-tab").classList.remove("active");
  $("#gallery-tab").setAttribute("aria-selected", "false");
  $("#rooms-view").hidden = false;
  $("#gallery-view").hidden = true;
});
$("#gallery-tab").addEventListener("click", () => {
  $("#gallery-tab").classList.add("active");
  $("#gallery-tab").setAttribute("aria-selected", "true");
  $("#rooms-tab").classList.remove("active");
  $("#rooms-tab").setAttribute("aria-selected", "false");
  $("#gallery-view").hidden = false;
  $("#rooms-view").hidden = true;
  renderGallery();
});
$("#gallery-filters").addEventListener("click", (event) => {
  const button = event.target.closest(".gallery-filter");
  if (!button) return;
  galleryFilter = button.dataset.filter;
  renderGallery();
});
$("#photo-gallery-grid").addEventListener("click", (event) => {
  const button = event.target.closest(".open-photo");
  if (button) openPhoto(null, Number(button.dataset.photoIndex));
});

function openPhoto(roomId, index) {
  const room = roomId && state.rooms.find((item) => item.id === roomId);
  const photo = room
    ? roomPhotos[room.type]?.[index]
    : galleryPhotos[index];
  if (!photo) return;
  $("#photo-modal-image").src = photo.src;
  $("#photo-modal-image").alt = `${room?.type || "Novotel"} interior, photo ${index + 1}`;
  $("#photo-modal-caption").textContent = `${room?.type || "Novotel room collection"} · Photo ${index + 1}`;
  $("#photo-modal").showModal();
}

$("#room-grid").addEventListener("click", (event) => {
  const button = event.target.closest(".book-room");
  if (button) {
    openBooking(button.dataset.roomId);
    return;
  }
  const photoButton = event.target.closest(".open-photo");
  if (photoButton) {
    openPhoto(photoButton.dataset.roomId, Number(photoButton.dataset.photoIndex));
    return;
  }
  const photoControl = event.target.closest(".room-photo-control");
  if (photoControl) {
    const room = state.rooms.find((item) => item.id === photoControl.dataset.roomId);
    if (!room) return;
    const photos = roomPhotos[room.type] || roomPhotos[roomCatalog[0].type];
    const wrap = photoControl.closest(".room-photo-wrap");
    const imageButton = $(".room-photo-trigger", wrap);
    const image = $(".room-photo", wrap);
    const count = $(".room-photo-count", wrap);
    const currentIndex = Number(imageButton.dataset.photoIndex) || 0;
    const nextIndex = (currentIndex + (photoControl.classList.contains("next-room-photo") ? 1 : -1) + photos.length) % photos.length;
    imageButton.dataset.photoIndex = String(nextIndex);
    imageButton.setAttribute("aria-label", `View ${room.type} photo ${nextIndex + 1} of ${photos.length}`);
    image.src = photos[nextIndex].src;
    image.alt = `${room.type} — photo ${nextIndex + 1} of ${photos.length}`;
    count.textContent = `${nextIndex + 1} / ${photos.length}`;
    return;
  }
  const findDates = event.target.closest(".find-room-dates");
  if (!findDates) return;
  const nights = validDateRange($("#check-in").value, $("#check-out").value)
    ? nightsBetween($("#check-in").value, $("#check-out").value)
    : 1;
  const range = findNextAvailableRange(findDates.dataset.roomId, addDays($("#check-in").value || today, 1), nights);
  if (!range) {
    showToast("No dates are available for this room in the next 12 months.");
    return;
  }
  $("#check-in").value = range.checkIn;
  $("#check-out").value = range.checkOut;
  $("#check-out").min = addDays(range.checkIn, 1);
  saveSession();
  renderRooms();
  showToast(`Next available stay: ${range.checkIn} to ${range.checkOut}.`);
});
$("#account-button").addEventListener("click", () => {
  if (adminActive) {
    adminActive = false;
    selectedRoomId = null;
    $("#admin-button").textContent = "Admin";
    saveSession();
    render();
  }
  $("#auth-modal").showModal();
  setAuthMode("signin");
});
$("#history-link").addEventListener("click", () => $("#guest-area").scrollIntoView({ behavior: "smooth" }));
$("#admin-button").addEventListener("click", () => {
  if (adminActive) {
    $("#admin-area").scrollIntoView({ behavior: "smooth" });
    return;
  }
  if (activeUser) {
    activeUser = null;
    selectedRoomId = null;
    $("#account-button").textContent = "Sign in";
    saveSession();
    render();
  }
  $("#admin-error").textContent = "";
  $("#admin-form").reset();
  $("#admin-modal").showModal();
});
$$(".auth-tab").forEach((tab) => tab.addEventListener("click", () => setAuthMode(tab.dataset.mode)));
$("#show-password").addEventListener("change", (event) => {
  $("#auth-form").elements.password.type = event.target.checked ? "text" : "password";
});
$("#show-admin-password").addEventListener("change", (event) => {
  $("#admin-form").elements.code.type = event.target.checked ? "text" : "password";
});

$("#auth-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const email = form.elements.email.value.trim().toLowerCase();
  const password = form.elements.password.value;
  const error = $("#auth-error");
  const submitButton = $("#auth-submit");
  error.textContent = "";
  if (authMode === "signup") {
    const firstName = form.elements.firstName.value.trim();
    const lastName = form.elements.lastName.value.trim();
    if (!firstName || !lastName) {
      error.textContent = "Please enter your first and second names.";
      return;
    }
    if (state.users.some((user) => user.email === email)) {
      error.textContent = "An account with this email already exists. Please sign in.";
      return;
    }
  }
  submitButton.disabled = true;
  try {
    if (authMode === "signup") {
      const credential = await derivePassword(password);
      state.users.push({
        firstName: form.elements.firstName.value.trim(),
        lastName: form.elements.lastName.value.trim(),
        email,
        ...credential
      });
      activeUser = { firstName: form.elements.firstName.value.trim(), lastName: form.elements.lastName.value.trim(), email };
      saveState();
    } else {
      const user = state.users.find((item) => item.email === email);
      let passwordMatches = false;
      if (user?.passwordHash && user.passwordSalt) {
        passwordMatches = (await derivePassword(password, user.passwordSalt)).passwordHash === user.passwordHash;
      } else if (user && typeof user.password === "string" && user.password === password) {
        const credential = await derivePassword(password);
        delete user.password;
        Object.assign(user, credential);
        saveState();
        passwordMatches = true;
      }
      if (!user || !passwordMatches) {
        error.textContent = "We couldn't find an account with those details.";
        return;
      }
      activeUser = { firstName: user.firstName, lastName: user.lastName, email: user.email };
    }
  } catch (cryptoError) {
    console.error("Could not verify or store account credentials.", cryptoError);
    error.textContent = "Account security could not be verified. Please try again.";
    return;
  } finally {
    submitButton.disabled = false;
  }
  adminActive = false;
  $("#admin-button").textContent = "Admin";
  saveSession();
  form.reset();
  form.elements.password.type = "password";
  $("#auth-modal").close();
  $("#account-button").textContent = activeUser.firstName;
  render();
  showToast(`Welcome${authMode === "signup" ? "" : " back"}, ${activeUser.firstName}.`);
  if (selectedRoomId) {
    openBooking(selectedRoomId);
  } else {
    $("#guest-area").scrollIntoView({ behavior: "smooth" });
  }
});

$("#admin-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (event.currentTarget.elements.code.value !== ADMIN_ACCESS_CODE) {
    $("#admin-error").textContent = "That access code isn't correct.";
    return;
  }
  activeUser = null;
  $("#account-button").textContent = "Sign in";
  adminActive = true;
  saveSession();
  $("#admin-modal").close();
  $("#admin-button").textContent = "Dashboard";
  render();
  $("#admin-area").scrollIntoView({ behavior: "smooth" });
});

$("#booking-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const checkIn = form.elements.checkIn.value;
  const checkOut = form.elements.checkOut.value;
  const error = $("#booking-error");
  if (!form.elements.confirmDetails.checked) {
    error.textContent = "Please review and confirm the booking details before continuing.";
    return;
  }
  if (!validDateRange(checkIn, checkOut)) {
    error.textContent = "Check-out must be later than check-in, and check-in cannot be in the past.";
    return;
  }
  if (!activeUser) {
    error.textContent = "Please sign in before confirming your booking.";
    return;
  }
  const room = state.rooms.find((item) => item.id === selectedRoomId);
  if (!room || !roomIsAvailable(selectedRoomId, checkIn, checkOut)) {
    error.textContent = "This room is no longer available for those dates. Please choose another.";
    renderRooms();
    return;
  }
  const nights = nightsBetween(checkIn, checkOut);
  state.bookings.push({
    id: crypto.randomUUID(),
    roomId: room.id,
    userEmail: activeUser.email,
    guestFirstName: activeUser.firstName,
    guestLastName: activeUser.lastName,
    checkIn,
    checkOut,
    nights,
    pricePerNight: room.price,
    total: room.price * nights,
    status: "Confirmed",
    createdAt: new Date().toISOString()
  });
  saveState();
  saveSession();
  $("#booking-modal").close();
  selectedRoomId = null;
  render();
  showToast("Your room is confirmed. We look forward to welcoming you.");
});

$("#booking-form").addEventListener("change", (event) => {
  const form = event.currentTarget;
  if (event.target.name === "checkIn" && form.elements.checkIn.value) {
    const earliestCheckOut = addDays(form.elements.checkIn.value, 1);
    form.elements.checkOut.min = earliestCheckOut;
    if (form.elements.checkOut.value < earliestCheckOut) form.elements.checkOut.value = earliestCheckOut;
  }
  if (event.target.name === "checkIn" || event.target.name === "checkOut") {
    form.elements.confirmDetails.checked = false;
    $("#booking-error").textContent = "";
    updateBookingReview();
  }
});

function cancelBooking(id) {
  const booking = state.bookings.find((item) => item.id === id);
  if (!booking || booking.status !== "Confirmed") return;
  booking.status = "Cancelled";
  saveState();
  render();
  showToast("The booking has been cancelled.");
}

$("#guest-bookings").addEventListener("click", (event) => {
  const button = event.target.closest(".cancel-booking");
  if (button) cancelBooking(button.dataset.bookingId);
});
$("#admin-bookings").addEventListener("click", (event) => {
  const edit = event.target.closest(".edit-booking");
  if (edit) {
    const form = $(`.booking-edit-form[data-booking-id="${CSS.escape(edit.dataset.bookingId)}"]`, $("#admin-bookings"));
    if (form) {
      form.hidden = false;
      edit.hidden = true;
    }
    return;
  }
  const closeEdit = event.target.closest(".close-booking-edit");
  if (closeEdit) {
    const form = closeEdit.closest(".booking-edit-form");
    form.hidden = true;
    $(".edit-booking", form.closest(".booking-row")).hidden = false;
    return;
  }
  const cancel = event.target.closest(".cancel-booking");
  if (cancel) {
    cancelBooking(cancel.dataset.bookingId);
    return;
  }
});

$("#admin-booking-filters").addEventListener("click", (event) => {
  const button = event.target.closest(".reservation-filter");
  if (!button) return;
  adminBookingFilter = button.dataset.filter;
  renderAdmin();
});

$("#admin-bookings").addEventListener("change", (event) => {
  if (event.target.name !== "roomId") return;
  const room = state.rooms.find((item) => item.id === event.target.value);
  if (room) event.target.form.elements.pricePerNight.value = room.price;
});

$("#admin-bookings").addEventListener("submit", (event) => {
  const form = event.target.closest(".booking-edit-form");
  if (!form) return;
  event.preventDefault();
  const booking = state.bookings.find((item) => item.id === form.dataset.bookingId);
  const error = $(".edit-booking-error", form);
  const firstName = form.elements.firstName.value.trim();
  const lastName = form.elements.lastName.value.trim();
  const email = form.elements.email.value.trim().toLowerCase();
  const room = state.rooms.find((item) => item.id === form.elements.roomId.value);
  const checkIn = form.elements.checkIn.value;
  const checkOut = form.elements.checkOut.value;
  const pricePerNight = Number(form.elements.pricePerNight.value);
  const status = form.elements.status.value;
  error.textContent = "";
  if (!booking || !firstName || !lastName || !email || !room || !checkIn || !checkOut || checkOut <= checkIn) {
    error.textContent = "Enter the guest details, select a room, and choose a valid date range.";
    return;
  }
  if (!Number.isFinite(pricePerNight) || pricePerNight <= 0) {
    error.textContent = "Enter a valid nightly price.";
    return;
  }
  const existingUser = state.users.find((item) => item.email === booking.userEmail);
  const emailOwner = state.users.find((item) => item.email === email && item.email !== booking.userEmail);
  if (emailOwner) {
    error.textContent = "That email belongs to another guest account.";
    return;
  }
  if (status === "Confirmed" && !roomIsAvailable(room.id, checkIn, checkOut, booking.id)) {
    error.textContent = "That room is already booked for some of these dates.";
    return;
  }
  const nights = nightsBetween(checkIn, checkOut);
  if (existingUser) {
    const oldEmail = existingUser.email;
    existingUser.firstName = firstName;
    existingUser.lastName = lastName;
    existingUser.email = email;
    state.bookings.forEach((item) => {
      if (item.userEmail === oldEmail) {
        item.userEmail = email;
        item.guestFirstName = firstName;
        item.guestLastName = lastName;
      }
    });
  } else {
    booking.userEmail = email;
    booking.guestFirstName = firstName;
    booking.guestLastName = lastName;
  }
  booking.roomId = room.id;
  booking.checkIn = checkIn;
  booking.checkOut = checkOut;
  booking.nights = nights;
  booking.pricePerNight = pricePerNight;
  booking.total = nights * pricePerNight;
  booking.status = status;
  saveState();
  render();
  showToast("Guest and booking details updated.");
});

$("#admin-rooms").addEventListener("click", (event) => {
  const save = event.target.closest(".save-room-price");
  if (save) {
    const room = state.rooms.find((item) => item.id === save.dataset.roomId);
    const price = Number($("input", save.parentElement).value);
    if (!room || !Number.isFinite(price) || price <= 0) {
      showToast("Enter a valid nightly price.");
      return;
    }
    room.price = price;
    saveState();
    render();
    showToast("Room price updated.");
    return;
  }
  const remove = event.target.closest(".remove-room");
  if (remove) {
    const room = state.rooms.find((item) => item.id === remove.dataset.roomId);
    if (room && state.rooms.filter((item) => item.type === room.type).length <= 1) {
      showToast(`Keep at least one ${room.type} room in the catalog.`);
      return;
    }
    if (state.bookings.some((booking) => booking.roomId === remove.dataset.roomId && booking.status === "Confirmed")) {
      showToast("This room has a confirmed reservation and cannot be removed.");
      return;
    }
    state.rooms = state.rooms.filter((room) => room.id !== remove.dataset.roomId);
    saveState();
    render();
    showToast("Room removed.");
  }
});

$("#admin-users").addEventListener("click", (event) => {
  const button = event.target.closest(".remove-user");
  if (!button) return;
  const hasActiveBookings = state.bookings.some((booking) =>
    booking.userEmail === button.dataset.userEmail && booking.status === "Confirmed"
  );
  if (hasActiveBookings) {
    showToast("This guest has confirmed bookings and cannot be removed.");
    return;
  }
  state.users = state.users.filter((user) => user.email !== button.dataset.userEmail);
  saveState();
  render();
  showToast("Guest account removed.");
});

$("#add-room-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const id = form.elements.id.value.trim().toUpperCase();
  const type = form.elements.type.value;
  const price = Number(form.elements.price.value);
  if (state.rooms.some((room) => room.id.toLowerCase() === id.toLowerCase())) {
    showToast("A room with this ID already exists.");
    return;
  }
  if (!Number.isFinite(price) || price <= 0) {
    showToast("Enter a valid nightly price.");
    return;
  }
  state.rooms.push({ id, type, price });
  saveState();
  form.reset();
  render();
  showToast(`${type} room ${id} added.`);
});

$("#sign-out").addEventListener("click", () => {
  activeUser = null;
  $("#account-button").textContent = "Sign in";
  saveSession();
  render();
  showToast("You have signed out.");
});
$("#admin-sign-out").addEventListener("click", () => {
  adminActive = false;
  $("#admin-button").textContent = "Admin";
  saveSession();
  render();
  showToast("Administrator signed out.");
});
