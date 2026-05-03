/**
 * NoteKeeper — script.js
 * Handles all CRUD operations via fetch() and manages UI state.
 */

// ── State ──────────────────────────────────────────────────────────────────
let allNotes   = [];     // Master list fetched from the server
let editingId  = null;   // null = "Add" mode, number = "Edit" mode

// ── DOM References ─────────────────────────────────────────────────────────
const titleInput  = document.getElementById("noteTitle");
const descInput   = document.getElementById("noteDesc");
const submitBtn   = document.getElementById("submitBtn");
const cancelBtn   = document.getElementById("cancelBtn");
const formTitle   = document.getElementById("formTitle");
const notesGrid   = document.getElementById("notesGrid");
const emptyState  = document.getElementById("emptyState");
const notesCount  = document.getElementById("notesCount");
const searchInput = document.getElementById("searchInput");


// ── Toast Notification ─────────────────────────────────────────────────────
/**
 * Show a temporary toast message.
 * @param {string} msg   - Message text
 * @param {"success"|"error"} type - Visual style
 */
function showToast(msg, type = "success") {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.className   = `toast ${type}`;  // removes "hidden"

  // Auto-hide after 3 seconds
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.className = "toast hidden";
  }, 3000);
}


// ── Fetch All Notes ────────────────────────────────────────────────────────
async function loadNotes() {
  try {
    const res  = await fetch("/notes");
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || "Failed to load notes.");

    allNotes = data;
    renderNotes(allNotes);

  } catch (err) {
    showToast("Could not load notes: " + err.message, "error");
  }
}


// ── Render Notes to Grid ───────────────────────────────────────────────────
/**
 * Render a list of note objects into the notes grid.
 * @param {Array} notes - Array of note objects
 */
function renderNotes(notes) {
  notesGrid.innerHTML = "";  // Clear existing cards

  // Update count label
  notesCount.textContent = notes.length === 1
    ? "1 note"
    : `${notes.length} notes`;

  if (notes.length === 0) {
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");

  notes.forEach(note => {
    const card = document.createElement("div");
    card.className  = "note-card";
    card.dataset.id = note.id;

    // Format date nicely
    const dateStr = new Date(note.created_at).toLocaleDateString("en-IN", {
      day: "numeric", month: "short", year: "numeric"
    });

    card.innerHTML = `
      <div class="note-card-title">${escapeHtml(note.title)}</div>
      <div class="note-card-desc">${escapeHtml(note.description)}</div>
      <div class="note-card-meta">📅 ${dateStr}</div>
      <div class="note-card-actions">
        <button class="btn-edit"   onclick="startEdit(${note.id})">✎ Edit</button>
        <button class="btn-delete" onclick="deleteNote(${note.id})">✕ Delete</button>
      </div>
    `;

    notesGrid.appendChild(card);
  });
}


// ── Submit Note (Add or Update) ────────────────────────────────────────────
async function submitNote() {
  const title = titleInput.value.trim();
  const desc  = descInput.value.trim();

  // Client-side validation
  if (!title) {
    showToast("Title cannot be empty.", "error");
    titleInput.focus();
    return;
  }
  if (!desc) {
    showToast("Description cannot be empty.", "error");
    descInput.focus();
    return;
  }

  const payload = { title, description: desc };

  try {
    let res;

    if (editingId === null) {
      // ── ADD ──
      res = await fetch("/add", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(payload)
      });
    } else {
      // ── UPDATE ──
      res = await fetch(`/update/${editingId}`, {
        method:  "PUT",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(payload)
      });
    }

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Something went wrong.");

    showToast(data.message, "success");
    resetForm();
    loadNotes();  // Refresh the list

  } catch (err) {
    showToast(err.message, "error");
  }
}


// ── Start Edit Mode ────────────────────────────────────────────────────────
function startEdit(id) {
  const note = allNotes.find(n => n.id === id);
  if (!note) return;

  editingId = id;

  // Populate form
  titleInput.value = note.title;
  descInput.value  = note.description;

  // Switch UI
  formTitle.textContent = "Edit Note";
  submitBtn.textContent = "Update Note";
  cancelBtn.classList.remove("hidden");

  // Scroll form into view on mobile
  document.getElementById("formPanel").scrollIntoView({ behavior: "smooth" });
  titleInput.focus();
}


// ── Cancel Edit ────────────────────────────────────────────────────────────
function cancelEdit() {
  resetForm();
}


// ── Reset Form to "Add" State ──────────────────────────────────────────────
function resetForm() {
  editingId             = null;
  titleInput.value      = "";
  descInput.value       = "";
  formTitle.textContent = "New Note";
  submitBtn.textContent = "Add Note";
  cancelBtn.classList.add("hidden");
}


// ── Delete a Note ──────────────────────────────────────────────────────────
async function deleteNote(id) {
  // Confirmation before deleting
  if (!confirm("Are you sure you want to delete this note? This cannot be undone.")) return;

  try {
    const res  = await fetch(`/delete/${id}`, { method: "DELETE" });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || "Delete failed.");

    showToast(data.message, "success");
    if (editingId === id) resetForm();  // Cancel edit if deleted note was open
    loadNotes();

  } catch (err) {
    showToast(err.message, "error");
  }
}


// ── Search / Filter Notes ──────────────────────────────────────────────────
/**
 * Filter allNotes by title (client-side) and re-render.
 */
function searchNotes() {
  const query = searchInput.value.trim().toLowerCase();

  if (!query) {
    renderNotes(allNotes);
    return;
  }

  const filtered = allNotes.filter(note =>
    note.title.toLowerCase().includes(query)
  );

  renderNotes(filtered);
}


// ── Utility: Escape HTML (XSS prevention) ─────────────────────────────────
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}


// ── Keyboard shortcut: Ctrl+Enter to submit ───────────────────────────────
descInput.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key === "Enter") submitNote();
});


// ── Init: Load notes on page load ─────────────────────────────────────────
loadNotes();