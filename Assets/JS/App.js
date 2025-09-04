/* ================== PURE FRONT-END + AUTO PREVIEW + INTERACTIONS ==================
   - No backend. LocalStorage only.
   - Open user.html -> auto preview as "user"
     Open admin.html -> auto preview as "admin"
   - Interactions: Ripple, Slide-in, Toasts, Expandable notes, Copy, Dark Mode (moon/sun),
     and Sign Out + Theme grouped on the right of topbar.
==================================================================================== */

const KEYS = {
  users: "DEMO_USERS",
  session: "DEMO_SESSION", // { userId }
  notes: (uid) => `DEMO_NOTES_${uid}`, // per-user notes
};

// ---------- Utilities ----------
const $ = (s) => document.querySelector(s);
const now = () => Date.now();
const uuid = () =>
  crypto?.randomUUID?.() ||
  "id_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
const esc = (s = "") =>
  s.replace(
    /[&<>"']/g,
    (m) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[
        m
      ])
  );
function showError(scopeEl, msg) {
  let box = scopeEl.querySelector?.('[role="alert"]');
  if (!box) {
    box = document.createElement("div");
    box.setAttribute("role", "alert");
    box.style.color = "crimson";
    box.style.marginBottom = "10px";
    scopeEl.prepend(box);
  }
  box.textContent = msg;
}

// ---------- Interactions ----------
function addRipples(scope = document) {
  scope.querySelectorAll(".btn, .icon-btn").forEach((btn) => {
    if (btn.dataset.rippleBound === "1") return;
    btn.dataset.rippleBound = "1";
    btn.classList.add("ripple-wrap", "pressable");
    btn.addEventListener("click", (e) => {
      const r = document.createElement("span");
      r.className = "ripple";
      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      r.style.width = r.style.height = size + "px";
      r.style.left = e.clientX - rect.left - size / 2 + "px";
      r.style.top = e.clientY - rect.top - size / 2 + "px";
      btn.appendChild(r);
      setTimeout(() => r.remove(), 450);
    });
  });
}
function toast(msg, kind = "ok", timeout = 2200) {
  let box = document.getElementById("toasts");
  if (!box) {
    box = Object.assign(document.createElement("div"), { id: "toasts" });
    document.body.appendChild(box);
  }
  const t = document.createElement("div");
  t.className = `toast ${kind}`;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.classList.add("leaving"), timeout);
  setTimeout(() => t.remove(), timeout + 220);
}
function toggleTheme() {
  const root = document.documentElement;
  const next = root.dataset.theme === "dark" ? "" : "dark";
  if (next) root.dataset.theme = next;
  else root.removeAttribute("data-theme");
  localStorage.setItem("THEME_DARK", next ? "1" : "0");
}
(function bootTheme() {
  if (localStorage.getItem("THEME_DARK") === "1")
    document.documentElement.dataset.theme = "dark";
})();
function moonSvg() {
  return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"></path>
  </svg>`;
}
function sunSvg() {
  return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.8 1.42-1.42zM1 13h3v-2H1v2zm10 10h2v-3h-2v3zm9.04-3.54l1.41-1.41-1.79-1.8-1.41 1.42 1.79 1.79zM20 13h3v-2h-3v2zM17.24 4.84l1.42 1.42 1.79-1.8-1.41-1.41-1.8 1.79zM12 7a5 5 0 100 10 5 5 0 000-10zM4.22 17.66l1.79-1.79-1.41-1.42-1.8 1.8 1.42 1.41z"></path>
  </svg>`;
}
function syncThemeIcon(btn) {
  const isDark = document.documentElement.dataset.theme === "dark";
  btn.innerHTML = isDark ? sunSvg() : moonSvg();
  btn.title = isDark ? "Light mode" : "Dark mode";
}
function ensureTopbar() {
  let tb = document.querySelector(".topbar");
  if (!tb) {
    tb = document.createElement("div");
    tb.className = "topbar";
    const host =
      document.querySelector(".card-auth, .card-page, main") || document.body;
    host.prepend(tb);
  }
  return tb;
}
function injectThemeToggle(topbar) {
  if (!topbar) return;
  // create or reuse actions container on the right
  let actions = topbar.querySelector(".actions");
  const logout = topbar.querySelector("#logoutBtn");
  if (!actions) {
    actions = document.createElement("div");
    actions.className = "actions";
    if (logout) {
      topbar.replaceChild(actions, logout);
      actions.appendChild(logout);
    } else {
      topbar.appendChild(actions);
    }
  } else if (logout && logout.parentElement !== actions) {
    actions.appendChild(logout);
  }
  // theme icon button
  let themeBtn = document.getElementById("themeBtn");
  if (!themeBtn) {
    themeBtn = document.createElement("button");
    themeBtn.className = "icon-btn";
    themeBtn.id = "themeBtn";
    themeBtn.setAttribute("aria-label", "Toggle theme");
    themeBtn.addEventListener("click", () => {
      toggleTheme();
      syncThemeIcon(themeBtn);
    });
    actions.appendChild(themeBtn);
  }
  syncThemeIcon(themeBtn);
  addRipples(actions);
}
function attachExpandableNotes(scope = document) {
  scope.querySelectorAll(".note-text").forEach((el) => {
    if (!el.classList.contains("clamp-3")) el.classList.add("clamp-3");
    el.addEventListener("click", () => el.classList.toggle("clamp-3"));
    el.title = "Click to expand/collapse";
  });
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied");
  } catch {
    /* ignore */
  }
}

// ---------- Local storage helpers ----------
const read = (k, def) =>
  JSON.parse(localStorage.getItem(k) || JSON.stringify(def));
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

// Seed admin + 2 demo users if empty
(() => {
  const users = read(KEYS.users, []);
  if (!users.length) {
    const admin = {
      id: uuid(),
      first: "Demo",
      last: "Admin",
      email: "admin@example.com",
      password: "admin123",
      role: "admin",
      createdAt: now(),
    };
    const u1 = {
      id: uuid(),
      first: "Alice",
      last: "Brown",
      email: "alice@example.com",
      password: "alice123",
      role: "user",
      createdAt: now(),
    };
    const u2 = {
      id: uuid(),
      first: "Bob",
      last: "Green",
      email: "bob@example.com",
      password: "bob123",
      role: "user",
      createdAt: now(),
    };
    write(KEYS.users, [admin, u1, u2]);

    write(KEYS.notes(u1.id), [
      {
        id: uuid(),
        text: "This is a sample note.",
        createdAt: now() - 7200000,
        updatedAt: now() - 7200000,
      },
      {
        id: uuid(),
        text: "You can add more notes to preview layout.",
        createdAt: now() - 3600000,
        updatedAt: now() - 3600000,
      },
    ]);
    write(KEYS.notes(u2.id), [
      {
        id: uuid(),
        text: "Bob’s first note.",
        createdAt: now() - 5400000,
        updatedAt: now() - 5400000,
      },
    ]);
  }
})();

// ---------- Domain (auth + notes) ----------
function getUsers() {
  return read(KEYS.users, []);
}
function saveUsers(arr) {
  write(KEYS.users, arr);
}
function findUserByEmail(e) {
  return getUsers().find(
    (u) => u.email.toLowerCase() === String(e).toLowerCase()
  );
}

function setSession(userId) {
  write(KEYS.session, { userId });
}
function clearSession() {
  localStorage.removeItem(KEYS.session);
}
function currentUser() {
  const sess = read(KEYS.session, null);
  if (!sess) return null;
  return getUsers().find((u) => u.id === sess.userId) || null;
}

/* ---- AUTO PREVIEW: create a temp session if none ---- */
function ensurePreviewSession(role = "user") {
  let me = currentUser();
  if (me && me.role === role) return me;

  const users = getUsers();
  if (role === "admin") {
    let admin = users.find((u) => u.role === "admin");
    if (!admin) {
      admin = {
        id: uuid(),
        first: "Demo",
        last: "Admin",
        email: "admin@example.com",
        password: "admin123",
        role: "admin",
        createdAt: now(),
      };
      users.push(admin);
      saveUsers(users);
    }
    setSession(admin.id);
    return admin;
  } else {
    let u = users.find((u) => u.role === "user");
    if (!u) {
      u = {
        id: uuid(),
        first: "Preview",
        last: "User",
        email: "preview@example.com",
        password: "",
        role: "user",
        createdAt: now(),
      };
      users.push(u);
      saveUsers(users);
    }
    setSession(u.id);
    return u;
  }
}

function signUpLocal({ first, last, email, password }) {
  if (!first || !last || !email || !password)
    throw new Error("Please fill all fields.");
  const users = getUsers();
  if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    throw new Error("Email already exists.");
  }
  const user = {
    id: uuid(),
    first,
    last,
    email,
    password,
    role: "user",
    createdAt: now(),
  };
  users.push(user);
  saveUsers(users);
  setSession(user.id);
  return user;
}
function signInLocal({ email, password }) {
  const u = findUserByEmail(email);
  if (!u || u.password !== password)
    throw new Error("Invalid email or password.");
  setSession(u.id);
  return u;
}
function signOutLocal() {
  clearSession();
  location.href = "signin.html";
}

function notesByUser(uid) {
  return read(KEYS.notes(uid), []).sort((a, b) => b.updatedAt - a.updatedAt);
}
function saveNotes(uid, arr) {
  write(KEYS.notes(uid), arr);
}
function addNoteLocal(uid, text) {
  const arr = notesByUser(uid);
  const n = {
    id: uuid(),
    text: String(text || ""),
    createdAt: now(),
    updatedAt: now(),
  };
  arr.unshift(n);
  saveNotes(uid, arr);
  return n;
}
function updateNoteLocal(uid, id, text) {
  const arr = notesByUser(uid);
  const i = arr.findIndex((n) => n.id === id);
  if (i >= 0) {
    arr[i].text = String(text || "");
    arr[i].updatedAt = now();
    saveNotes(uid, arr);
    return arr[i];
  }
  return null;
}
function deleteNoteLocal(uid, id) {
  const arr = notesByUser(uid).filter((n) => n.id !== id);
  saveNotes(uid, arr);
}
function listRegularUsers() {
  return getUsers().filter((u) => u.role === "user");
}

// ---------- Page wiring ----------
document.addEventListener("DOMContentLoaded", () => {
  addRipples(); // enable ripple globally

  // SIGN IN
  const signinForm = $("#signinForm");
  if (signinForm) {
    const tb = ensureTopbar();
    tb.classList.add("is-floating");
    injectThemeToggle(tb);
    signinForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(signinForm);
      try {
        const user = signInLocal({
          email: fd.get("email").trim(),
          password: fd.get("password"),
        });
        location.href = user.role === "admin" ? "admin.html" : "user.html";
      } catch (err) {
        showError(signinForm, err.message);
      }
    });
  }

  // SIGN UP (always user)
  const signupForm = $("#signupForm");
  if (signupForm) {
    const tb = ensureTopbar();
    tb.classList.add("is-floating");
    injectThemeToggle(tb);
    signupForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(signupForm);
      try {
        signUpLocal({
          first: fd.get("first").trim(),
          last: fd.get("last").trim(),
          email: fd.get("email").trim(),
          password: fd.get("password"),
        });
        location.href = "user.html";
      } catch (err) {
        showError(signupForm, err.message);
      }
    });
  }

  // USER PAGE (auto preview as "user")
  const userPage = $("#userPage");
  if (userPage) {
    let me = currentUser();
    if (!me || me.role !== "user") me = ensurePreviewSession("user");

    $("#whoami").textContent = `${me.first} ${me.last}`;
    const listEl = $("#notesList");

    function render(items) {
      if (!items.length) {
        listEl.innerHTML = `<p class="helper">No notes yet.</p>`;
        return;
      }
      listEl.innerHTML = items
        .map(
          (n) => `
        <div class="note slide-in" data-id="${n.id}">
          <div class="note-head">
            <small class="text-muted">${new Date(
              n.updatedAt
            ).toLocaleString()}</small>
            <button class="icon-btn" data-action="copy" aria-label="Copy note">Copy</button>
          </div>
          <div class="note-text">${esc(n.text)}</div>
        </div>`
        )
        .join("");
      addRipples(listEl);
      attachExpandableNotes(listEl);
      listEl.querySelectorAll('[data-action="copy"]').forEach((b) => {
        b.addEventListener("click", (e) => {
          const text = b
            .closest(".note")
            .querySelector(".note-text").textContent;
          copyText(text);
          e.stopPropagation();
        });
      });
    }

    function refresh() {
      render(notesByUser(me.id));
    }
    refresh();

    const form = $("#noteForm");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = form.note.value.trim();
      if (!text) return;
      try {
        addNoteLocal(me.id, text);
        form.reset();
        refresh();
        toast("Note saved");
      } catch (err) {
        showError(form, err.message);
      }
    });

    injectThemeToggle(document.querySelector(".topbar"));
    $("#logoutBtn")?.addEventListener("click", signOutLocal);
  }

  // ADMIN PAGE (auto preview as "admin")
  const adminPage = $("#adminPage");
  if (adminPage) {
    let me = currentUser();
    if (!me || me.role !== "admin") me = ensurePreviewSession("admin");

    $("#whoami").textContent = `${me.first} ${me.last}`;
    const users = listRegularUsers();
    const sel = $("#userSelect");
    sel.innerHTML =
      `<option value="">Pick a user</option>` +
      users
        .map(
          (u) =>
            `<option value="${u.id}">${u.first} ${u.last} — ${u.email}</option>`
        )
        .join("");

    const listEl = $("#notesList");

    function render(uid, items) {
      if (!uid) {
        listEl.innerHTML = `<p class="helper">Select a user to view notes.</p>`;
        return;
      }
      if (!items.length) {
        listEl.innerHTML = `<p class="helper">No notes found.</p>`;
        return;
      }
      listEl.innerHTML = items
        .map(
          (n) => `
        <div class="note slide-in" data-id="${n.id}">
          <div class="note-head">
            <small class="text-muted">${new Date(
              n.updatedAt
            ).toLocaleString()}</small>
            <div>
              <button class="icon-btn" data-action="copy"  aria-label="Copy note">Copy</button>
              <button class="icon-btn" data-action="edit"  aria-label="Edit note">Edit</button>
              <button class="icon-btn" data-action="delete" aria-label="Delete note">Delete</button>
            </div>
          </div>
          <div class="note-text">${esc(n.text)}</div>
        </div>`
        )
        .join("");
      addRipples(listEl);
      attachExpandableNotes(listEl);
      listEl.querySelectorAll('[data-action="copy"]').forEach((b) => {
        b.addEventListener("click", (e) => {
          const text = b
            .closest(".note")
            .querySelector(".note-text").textContent;
          copyText(text);
          e.stopPropagation();
        });
      });
    }

    function load(uid) {
      render(uid, uid ? notesByUser(uid) : []);
    }
    sel.addEventListener("change", () => load(sel.value));

    listEl.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const note = btn.closest(".note");
      const id = note.dataset.id;
      const uid = sel.value;
      if (!uid) return;

      if (btn.dataset.action === "delete") {
        note.classList.add("leaving");
        setTimeout(() => {
          deleteNoteLocal(uid, id);
          load(uid);
          toast("Note deleted");
        }, 180);
      } else if (btn.dataset.action === "edit") {
        const textEl = note.querySelector(".note-text");
        const original = textEl.textContent;
        note.innerHTML = `
          <textarea class="note-edit">${original}</textarea>
          <div class="form-actions">
            <button class="btn" data-action="save">Save</button>
            <button class="icon-btn" data-action="cancel">Cancel</button>
          </div>`;
        addRipples(note);
      } else if (btn.dataset.action === "save") {
        const val = note.querySelector(".note-edit").value.trim();
        updateNoteLocal(uid, id, val);
        load(uid);
        toast("Note updated");
      } else if (btn.dataset.action === "cancel") {
        load(uid);
      }
    });

    injectThemeToggle(document.querySelector(".topbar"));
    $("#logoutBtn")?.addEventListener("click", signOutLocal);
  }
});
