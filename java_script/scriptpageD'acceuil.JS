// =========================
// Effet curseur personnalisé
// =========================
const mousemove = document.querySelector(".mousemove");
window.addEventListener("mousemove", (e) => {
  mousemove.style.left = e.pageX + "px";
  mousemove.style.top = e.pageY + "px";
});

window.addEventListener("mousedown", () => {
  mousemove.style.transform = "scale(2) translate(-25%, -25%)";
});
window.addEventListener("mouseup", () => {
  mousemove.style.transform = "scale(1) translate(-25%, -50%)";
});

// =========================
// Animation du logo au démarrage
// =========================
window.addEventListener("load", () => {
  const logoContainer = document.querySelector(".logo-container");
  const mainContent = document.getElementById("main-content");

  // Assure que le contenu est masqué au début
  if (mainContent) mainContent.classList.remove("visible");

  // Lancer l’animation du logo
  if (logoContainer) {
    logoContainer.classList.add("animate-logo");
  }

  // Après 4 secondes, cacher le logo et afficher le contenu
  setTimeout(() => {
    if (logoContainer) logoContainer.style.display = "none";
    if (mainContent) mainContent.classList.add("visible");
  }, 3000); // durée de l’animation
});

// =========================
// Gestion du tableau et du modal
// =========================
(function () {
  const searchInput = document.getElementById("searchInput");
  const tbody = document.getElementById("studentsBody");
  const addBtn = document.getElementById("addBtn");
  const modal = document.getElementById("addModal");
  const cancelAdd = document.getElementById("cancelAdd");
  const form = document.getElementById("studentForm");

  // Filtrage par recherche
  searchInput.addEventListener("input", function () {
    const q = this.value.trim().toLowerCase();
    Array.from(tbody.rows).forEach((row) => {
      const text = row.textContent.toLowerCase();
      row.style.display = text.includes(q) ? "" : "none";
    });
  });

  // Ouvrir / Fermer le modal
  addBtn.addEventListener("click", function () {
    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");
  });
  cancelAdd.addEventListener("click", function () {
    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");
  });
  modal.addEventListener("click", function (e) {
    if (e.target === modal) {
      modal.classList.remove("show");
      modal.setAttribute("aria-hidden", "true");
    }
  });

  // Ajouter un étudiant
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const fd = new FormData(form);
    const values = {
      name: fd.get("name") || "—",
      id: fd.get("id") || "—",
      age: fd.get("age") || "—",
      gender: fd.get("gender") || "—",
      level: fd.get("level") || "—",
      city: fd.get("city") || "—",
      univ: fd.get("univ") || "—",
    };
    const tr = document.createElement("tr");
    tr.innerHTML = [
      `<td>${escapeHtml(values.name)}</td>`,
      `<td>${escapeHtml(values.id)}</td>`,
      `<td>${escapeHtml(values.age)}</td>`,
      `<td>${escapeHtml(values.gender)}</td>`,
      `<td>${escapeHtml(values.level)}</td>`,
      `<td>${escapeHtml(values.city)}</td>`,
      `<td>${escapeHtml(values.univ)}</td>`,
      `<td><span class="badge-paid" role="button" title="Basculer statut">Payé</span></td>`,
    ].join("");
    tbody.appendChild(tr);
    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");
    form.reset();
  });

  // Basculer Soldé/ Insoldé/ Impayé
  tbody.addEventListener("click", function (e) {
    const el = e.target;
    if (el.classList.contains("badge-paid")) {
      if (el.textContent.trim() === "Soldé") {
        el.textContent = "Insoldé";
        el.style.background = "#d9534f";
      } else if(el.textContent.trim() === "Insoldé") {
        el.textContent = "Impayé";
        el.style.background = "#e6c63aff";
      } else if(el.textContent.trim() === "Impayé"){
        el.textContent = "Soldé";
        el.style.background = "";
      }
    }
  });

  // Protection contre le code HTML injecté
  function escapeHtml(s) {
    return (s + "").replace(/[&<>"']/g, function (m) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[m];
    });
  }
})();
