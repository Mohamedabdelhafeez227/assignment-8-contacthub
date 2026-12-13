// ================= State & Storage =================
const STORAGE_KEY = "contactHub_contacts_v1";

// Gradient palette for initials avatars (starts with the exact warm orange from the design)
const AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #fb923c 0%, #ea580c 100%)",
  "linear-gradient(135deg, #818cf8 0%, #4f46e5 100%)",
  "linear-gradient(135deg, #34d399 0%, #059669 100%)",
  "linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)",
  "linear-gradient(135deg, #f472b6 0%, #db2777 100%)",
  "linear-gradient(135deg, #a78bfa 0%, #7c3aed 100%)"
];

let contacts = loadContacts();
let currentPhotoData = "";

// ================= DOM Elements =================
const openModalBtn = document.getElementById("openModalBtn");
const closeModalBtn = document.getElementById("closeModalBtn");
const cancelModalBtn = document.getElementById("cancelModalBtn");
const contactModal = document.getElementById("contactModal");
const modalTitle = document.getElementById("modalTitle");
const saveContactBtn = document.getElementById("saveContactBtn");

const contactForm = document.getElementById("contactForm");
const contactIdInput = document.getElementById("contactId");
const fullNameInput = document.getElementById("fullName");
const phoneNumberInput = document.getElementById("phoneNumber");
const emailAddressInput = document.getElementById("emailAddress");
const addressInput = document.getElementById("address");
const groupSelect = document.getElementById("groupSelect");
const notesInput = document.getElementById("notes");
const isFavoriteInput = document.getElementById("isFavorite");
const isEmergencyInput = document.getElementById("isEmergency");

const fullNameError = document.getElementById("fullNameError");
const phoneNumberError = document.getElementById("phoneNumberError");
const emailAddressError = document.getElementById("emailAddressError");

const avatarPreview = document.getElementById("avatarPreview");
const photoInput = document.getElementById("photoInput");
const changePhotoBtn = document.getElementById("changePhotoBtn");
const removePhotoBtn = document.getElementById("removePhotoBtn");

const searchInput = document.getElementById("searchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");
const contactsGrid = document.getElementById("contactsGrid");
const emptyState = document.getElementById("emptyState");
const emptyTitle = document.getElementById("emptyTitle");
const emptySubtitle = document.getElementById("emptySubtitle");

const totalCountEl = document.getElementById("totalCount");
const favoritesCountEl = document.getElementById("favoritesCount");
const emergencyCountEl = document.getElementById("emergencyCount");
const contactsSubtitleCount = document.getElementById("contactsSubtitleCount");

const favoritesList = document.getElementById("favoritesList");
const emergencyList = document.getElementById("emergencyList");

// ================= Storage Helpers =================
function loadContacts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error("Failed to load contacts:", err);
    return [];
  }
}

function saveContacts() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
  } catch (err) {
    Swal.fire({
      icon: "warning",
      title: "Storage Almost Full",
      text: "Try using a smaller profile photo."
    });
  }
}

// ================= Utilities =================
function escapeHTML(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatTelHref(phone = "") {
  return String(phone).replace(/[^\d+]/g, "");
}

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getGroupClass(group) {
  const map = {
    Family: "tag-family",
    Friends: "tag-friends",
    Work: "tag-work",
    School: "tag-school",
    Other: "tag-other"
  };
  return map[group] || "tag-other";
}

// Resize uploaded image so it stays crisp and lightweight in LocalStorage
function compressImage(file, maxSize = 220) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;
        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ================= Validation =================
function validateFullName() {
  const value = fullNameInput.value.trim();
  if (!value) {
    setFieldError(fullNameInput, fullNameError, "Full name is required.");
    return false;
  }
  if (value.length < 2) {
    setFieldError(fullNameInput, fullNameError, "Name must be at least 2 characters.");
    return false;
  }
  clearFieldError(fullNameInput, fullNameError);
  return true;
}

function validatePhoneNumber() {
  const value = phoneNumberInput.value.trim();
  // Accepts Egyptian numbers (010/011/012/015 + 8 digits) or standard international numbers (7-15 digits)
  const phoneRegex = /^(\+?\d{1,3}[\s-]?)?(\d[\s-]?){7,14}\d$/;

  if (!value) {
    setFieldError(phoneNumberInput, phoneNumberError, "Phone number is required.");
    return false;
  }
  if (!phoneRegex.test(value)) {
    setFieldError(
      phoneNumberInput,
      phoneNumberError,
      "Please enter a valid phone number (e.g., 01012345678)."
    );
    return false;
  }

  // Prevent duplicate phone number for another contact
  const editingId = contactIdInput.value;
  const normalized = value.replace(/[\s-]/g, "");
  const isDuplicate = contacts.some(
    (c) => c.phone.replace(/[\s-]/g, "") === normalized && c.id !== editingId
  );
  if (isDuplicate) {
    setFieldError(
      phoneNumberInput,
      phoneNumberError,
      "This phone number already exists in your contacts."
    );
    return false;
  }

  clearFieldError(phoneNumberInput, phoneNumberError);
  return true;
}

function validateEmailAddress() {
  const value = emailAddressInput.value.trim();
  if (!value) {
    clearFieldError(emailAddressInput, emailAddressError);
    return true; // Email is optional
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(value)) {
    setFieldError(
      emailAddressInput,
      emailAddressError,
      "Please enter a valid email address."
    );
    return false;
  }
  clearFieldError(emailAddressInput, emailAddressError);
  return true;
}

function setFieldError(input, errorEl, message) {
  input.classList.add("invalid");
  errorEl.textContent = message;
}

function clearFieldError(input, errorEl) {
  input.classList.remove("invalid");
  errorEl.textContent = "";
}

function clearAllErrors() {
  clearFieldError(fullNameInput, fullNameError);
  clearFieldError(phoneNumberInput, phoneNumberError);
  clearFieldError(emailAddressInput, emailAddressError);
}

// ================= Modal Handling =================
function openModal(contact = null) {
  contactForm.reset();
  clearAllErrors();

  if (contact) {
    modalTitle.textContent = "Edit Contact";
    saveContactBtn.innerHTML = `<i class="fa-solid fa-check"></i><span>Update Contact</span>`;
    contactIdInput.value = contact.id;
    fullNameInput.value = contact.name;
    phoneNumberInput.value = contact.phone;
    emailAddressInput.value = contact.email || "";
    addressInput.value = contact.address || "";
    groupSelect.value = contact.group || "";
    notesInput.value = contact.notes || "";
    isFavoriteInput.checked = Boolean(contact.isFavorite);
    isEmergencyInput.checked = Boolean(contact.isEmergency);
    currentPhotoData = contact.photo || "";
  } else {
    modalTitle.textContent = "Add New Contact";
    saveContactBtn.innerHTML = `<i class="fa-solid fa-check"></i><span>Save Contact</span>`;
    contactIdInput.value = "";
    currentPhotoData = "";
  }

  renderAvatarPreview();
  contactModal.classList.add("show");
  contactModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  setTimeout(() => fullNameInput.focus(), 100);
}

function closeModal() {
  contactModal.classList.remove("show");
  contactModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function renderAvatarPreview() {
  if (currentPhotoData) {
    avatarPreview.innerHTML = `<img src="${currentPhotoData}" alt="Preview" />`;
    removePhotoBtn.classList.remove("hidden");
  } else {
    avatarPreview.innerHTML = `<i class="fa-solid fa-user"></i>`;
    removePhotoBtn.classList.add("hidden");
  }
}

// ================= Rendering UI =================
function renderAll() {
  renderStats();
  renderContactsGrid();
  renderSidebarPanels();
}

function renderStats() {
  const total = contacts.length;
  const favCount = contacts.filter((c) => c.isFavorite).length;
  const emergCount = contacts.filter((c) => c.isEmergency).length;

  totalCountEl.textContent = total;
  favoritesCountEl.textContent = favCount;
  emergencyCountEl.textContent = emergCount;
  contactsSubtitleCount.textContent = total;
}

function renderContactsGrid() {
  const query = searchInput.value.trim().toLowerCase();
  clearSearchBtn.classList.toggle("hidden", query.length === 0);

  const filtered = contacts.filter((c) => {
    if (!query) return true;
    return (
      c.name.toLowerCase().includes(query) ||
      c.phone.toLowerCase().includes(query) ||
      (c.email && c.email.toLowerCase().includes(query))
    );
  });

  if (filtered.length === 0) {
    contactsGrid.innerHTML = "";
    emptyState.classList.remove("hidden");
    if (contacts.length === 0) {
      emptyTitle.textContent = "No contacts found";
      emptySubtitle.textContent = 'Click "Add Contact" to get started';
    } else {
      emptyTitle.textContent = "No matching contacts";
      emptySubtitle.textContent = `No results found for "${searchInput.value.trim()}"`;
    }
    return;
  }

  emptyState.classList.add("hidden");

  contactsGrid.innerHTML = filtered
    .map((contact) => {
      const safeName = escapeHTML(contact.name);
      const safePhone = escapeHTML(contact.phone);
      const telHref = formatTelHref(contact.phone);
      const safeEmail = escapeHTML(contact.email);
      const safeAddress = escapeHTML(contact.address);
      const safeNotes = escapeHTML(contact.notes);
      const safeGroup = escapeHTML(contact.group);

      const avatarContent = contact.photo
        ? `<img src="${contact.photo}" alt="${safeName}" />`
        : escapeHTML(getInitials(contact.name));

      const avatarBg = contact.photo
        ? ""
        : `style="background: ${contact.avatarGradient || AVATAR_GRADIENTS[0]}"`;

      return `
        <article class="contact-card" data-id="${contact.id}">
          <div class="contact-card-body">
            <!-- Top Avatar + Name + Phone -->
            <div class="contact-top">
              <div class="contact-avatar-wrap">
                <div class="contact-avatar" ${avatarBg}>
                  ${avatarContent}
                </div>
                ${
                  contact.isFavorite
                    ? `<span class="avatar-badge avatar-badge-favorite" title="Favorite">
                        <i class="fa-solid fa-star"></i>
                      </span>`
                    : ""
                }
                ${
                  contact.isEmergency
                    ? `<span class="avatar-badge avatar-badge-emergency" title="Emergency">
                        <i class="fa-solid fa-heart-pulse"></i>
                      </span>`
                    : ""
                }
              </div>

              <div class="contact-primary-info">
                <h3 class="contact-name" title="${safeName}">${safeName}</h3>
                <div class="contact-phone-inline">
                  <span class="mini-icon mini-icon-blue">
                    <i class="fa-solid fa-phone"></i>
                  </span>
                  <span>${safePhone}</span>
                </div>
              </div>
            </div>

            <!-- Email / Address / Notes -->
            <div class="contact-details">
              ${
                contact.email
                  ? `<div class="detail-row">
                      <span class="mini-icon mini-icon-purple">
                        <i class="fa-solid fa-envelope"></i>
                      </span>
                      <span title="${safeEmail}">${safeEmail}</span>
                    </div>`
                  : ""
              }

              ${
                contact.address
                  ? `<div class="detail-row">
                      <span class="mini-icon mini-icon-green">
                        <i class="fa-solid fa-location-dot"></i>
                      </span>
                      <span title="${safeAddress}">${safeAddress}</span>
                    </div>`
                  : ""
              }

              ${
                contact.notes
                  ? `<div class="detail-row">
                      <span class="mini-icon mini-icon-gray">
                        <i class="fa-solid fa-note-sticky"></i>
                      </span>
                      <span title="${safeNotes}">${safeNotes}</span>
                    </div>`
                  : ""
              }
            </div>

            <!-- Group & Emergency Tags -->
            <div class="contact-tags">
              ${
                contact.group
                  ? `<span class="tag-pill ${getGroupClass(contact.group)}">${safeGroup}</span>`
                  : ""
              }
              ${
                contact.isEmergency
                  ? `<span class="tag-pill tag-emergency">
                      <i class="fa-solid fa-heart-pulse"></i> Emergency
                    </span>`
                  : ""
              }
            </div>
          </div>

          <!-- Footer Action Buttons -->
          <div class="contact-card-footer">
            <div class="footer-left">
              <a
                href="tel:${telHref}"
                class="action-btn btn-call"
                title="Call ${safeName}"
              >
                <i class="fa-solid fa-phone"></i>
              </a>

              ${
                contact.email
                  ? `<a
                      href="mailto:${safeEmail}"
                      class="action-btn btn-email"
                      title="Email ${safeName}"
                    >
                      <i class="fa-solid fa-envelope"></i>
                    </a>`
                  : `<button
                      type="button"
                      class="action-btn btn-email disabled"
                      title="No email added"
                      disabled
                    >
                      <i class="fa-solid fa-envelope"></i>
                    </button>`
              }
            </div>

            <div class="footer-right">
              <button
                type="button"
                class="action-btn btn-fav ${contact.isFavorite ? "active" : ""}"
                data-action="favorite"
                title="${contact.isFavorite ? "Remove from Favorites" : "Add to Favorites"}"
              >
                <i class="${contact.isFavorite ? "fa-solid" : "fa-regular"} fa-star"></i>
              </button>

              <button
                type="button"
                class="action-btn btn-emerg ${contact.isEmergency ? "active" : ""}"
                data-action="emergency"
                title="${contact.isEmergency ? "Remove from Emergency" : "Mark as Emergency"}"
              >
                <i class="${contact.isEmergency ? "fa-solid fa-heart-pulse" : "fa-regular fa-heart"}"></i>
              </button>

              <button
                type="button"
                class="action-btn btn-edit"
                data-action="edit"
                title="Edit Contact"
              >
                <i class="fa-solid fa-pen"></i>
              </button>

              <button
                type="button"
                class="action-btn btn-delete"
                data-action="delete"
                title="Delete Contact"
              >
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderSidebarPanels() {
  const favorites = contacts.filter((c) => c.isFavorite);
  const emergencies = contacts.filter((c) => c.isEmergency);

  // Favorites Panel
  if (favorites.length === 0) {
    favoritesList.innerHTML = `<p class="side-empty">No favorites yet</p>`;
  } else {
    favoritesList.innerHTML = favorites
      .map((c) => buildSideContactItem(c, "side-call-green"))
      .join("");
  }

  // Emergency Panel
  if (emergencies.length === 0) {
    emergencyList.innerHTML = `<p class="side-empty">No emergency contacts</p>`;
  } else {
    emergencyList.innerHTML = emergencies
      .map((c) => buildSideContactItem(c, "side-call-rose"))
      .join("");
  }
}

function buildSideContactItem(contact, callBtnClass) {
  const safeName = escapeHTML(contact.name);
  const safePhone = escapeHTML(contact.phone);
  const telHref = formatTelHref(contact.phone);
  const avatarContent = contact.photo
    ? `<img src="${contact.photo}" alt="${safeName}" />`
    : escapeHTML(getInitials(contact.name));
  const avatarBg = contact.photo
    ? ""
    : `style="background: ${contact.avatarGradient || AVATAR_GRADIENTS[0]}"`;

  return `
    <div class="side-contact-item">
      <div class="side-contact-left">
        <div class="side-avatar" ${avatarBg}>${avatarContent}</div>
        <div class="side-contact-info">
          <h4 title="${safeName}">${safeName}</h4>
          <p>${safePhone}</p>
        </div>
      </div>
      <a
        href="tel:${telHref}"
        class="side-call-btn ${callBtnClass}"
        title="Call ${safeName}"
      >
        <i class="fa-solid fa-phone"></i>
      </a>
    </div>
  `;
}

// ================= CRUD Actions =================
function handleFormSubmit(e) {
  e.preventDefault();

  const isNameValid = validateFullName();
  const isPhoneValid = validatePhoneNumber();
  const isEmailValid = validateEmailAddress();

  if (!isNameValid || !isPhoneValid || !isEmailValid) {
    Swal.fire({
      icon: "error",
      title: "Invalid Input",
      text: "Please check the highlighted fields and try again.",
      confirmButtonColor: "#6339f5"
    });
    return;
  }

  const editingId = contactIdInput.value;

  const payload = {
    name: fullNameInput.value.trim(),
    phone: phoneNumberInput.value.trim(),
    email: emailAddressInput.value.trim(),
    address: addressInput.value.trim(),
    group: groupSelect.value,
    notes: notesInput.value.trim(),
    isFavorite: isFavoriteInput.checked,
    isEmergency: isEmergencyInput.checked,
    photo: currentPhotoData
  };

  if (editingId) {
    // Update existing contact
    const index = contacts.findIndex((c) => c.id === editingId);
    if (index !== -1) {
      contacts[index] = {
        ...contacts[index],
        ...payload
      };
      saveContacts();
      renderAll();
      closeModal();

      Swal.fire({
        icon: "success",
        title: "Updated!",
        text: `${payload.name} has been updated successfully.`,
        timer: 1800,
        showConfirmButton: false
      });
    }
  } else {
    // Add new contact
    const newContact = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      ...payload,
      avatarGradient: AVATAR_GRADIENTS[contacts.length % AVATAR_GRADIENTS.length]
    };

    contacts.unshift(newContact);
    saveContacts();
    renderAll();
    closeModal();

    Swal.fire({
      icon: "success",
      title: "Contact Added!",
      text: `${newContact.name} has been saved to ContactHub.`,
      timer: 1800,
      showConfirmButton: false
    });
  }
}

function toggleFavorite(id) {
  const contact = contacts.find((c) => c.id === id);
  if (!contact) return;
  contact.isFavorite = !contact.isFavorite;
  saveContacts();
  renderAll();
}

function toggleEmergency(id) {
  const contact = contacts.find((c) => c.id === id);
  if (!contact) return;
  contact.isEmergency = !contact.isEmergency;
  saveContacts();
  renderAll();
}

function deleteContact(id) {
  const contact = contacts.find((c) => c.id === id);
  if (!contact) return;

  Swal.fire({
    title: "Delete Contact?",
    text: `Are you sure you want to delete "${contact.name}"? This action cannot be undone.`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#e11d48",
    cancelButtonColor: "#64748b",
    confirmButtonText: "Yes, delete it!",
    cancelButtonText: "Cancel"
  }).then((result) => {
    if (result.isConfirmed) {
      contacts = contacts.filter((c) => c.id !== id);
      saveContacts();
      renderAll();

      Swal.fire({
        icon: "success",
        title: "Deleted!",
        text: `${contact.name} has been deleted.`,
        timer: 1600,
        showConfirmButton: false
      });
    }
  });
}

// ================= Event Listeners =================
openModalBtn.addEventListener("click", () => openModal());
closeModalBtn.addEventListener("click", closeModal);
cancelModalBtn.addEventListener("click", closeModal);

// Close modal on backdrop click or Escape key
contactModal.addEventListener("click", (e) => {
  if (e.target === contactModal) closeModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && contactModal.classList.contains("show")) {
    closeModal();
  }
});

// Live Validation
fullNameInput.addEventListener("input", validateFullName);
phoneNumberInput.addEventListener("input", validatePhoneNumber);
emailAddressInput.addEventListener("input", validateEmailAddress);

// Form Submit
contactForm.addEventListener("submit", handleFormSubmit);

// Photo Upload & Remove
changePhotoBtn.addEventListener("click", () => photoInput.click());

photoInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    Swal.fire({
      icon: "error",
      title: "Invalid File",
      text: "Please select a valid image file."
    });
    return;
  }

  try {
    currentPhotoData = await compressImage(file);
    renderAvatarPreview();
  } catch {
    Swal.fire({
      icon: "error",
      title: "Upload Error",
      text: "Could not read the selected image."
    });
  }
  photoInput.value = "";
});

removePhotoBtn.addEventListener("click", () => {
  currentPhotoData = "";
  renderAvatarPreview();
});

// Live Search
searchInput.addEventListener("input", renderContactsGrid);

clearSearchBtn.addEventListener("click", () => {
  searchInput.value = "";
  renderContactsGrid();
  searchInput.focus();
});

// Event Delegation for Contact Card Buttons
contactsGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const card = btn.closest(".contact-card");
  if (!card) return;

  const id = card.dataset.id;
  const action = btn.dataset.action;

  if (action === "favorite") toggleFavorite(id);
  if (action === "emergency") toggleEmergency(id);
  if (action === "edit") {
    const contact = contacts.find((c) => c.id === id);
    if (contact) openModal(contact);
  }
  if (action === "delete") deleteContact(id);
});

// ================= Initial Render =================
renderAll();