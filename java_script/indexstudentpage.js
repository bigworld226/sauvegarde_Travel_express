(function() {
    const modal = document.getElementById('editModal');
    const modalTitle = document.getElementById('modalTitle');
    const modalFields = document.getElementById('modalFields');
    const form = document.getElementById('editForm');
    const cancelBtn = form.querySelector('.btn-cancel');

    const sections = {
        name: ['nom','prenom'],
        personal: ['genre','dob','adresse'],
        id: ['studid','nationalite','tel'],
        health: ['taille','poids','antecedent']
    };

    // handle edit button click
    document.querySelectorAll('.btn-edit').forEach(btn => {
        btn.addEventListener('click', () => {
            const section = btn.closest('.section').dataset.section;
            openModal(section);
        });
    });

    cancelBtn.addEventListener('click', () => modal.classList.remove('show'));
    modal.addEventListener('click', e => { if(e.target === modal) modal.classList.remove('show') });

    form.addEventListener('submit', e => {
        e.preventDefault();
        const inputs = form.querySelectorAll('input, textarea');
        inputs.forEach(inp => {
            const target = document.getElementById(inp.name);
            if(target) target.textContent = inp.value;
        });
        modal.classList.remove('show');
    });

    function openModal(sectionKey){
        modalFields.innerHTML = '';
        const ids = sections[sectionKey];
        if(!ids) return;
        modalTitle.textContent = 'Modifier';
        ids.forEach(id => {
            const span = document.getElementById(id);
            const val = span ? span.textContent.trim() : '';
            const labelText = span ? span.previousElementSibling.textContent : id;
            const input = document.createElement('input');
            input.name = id;
            input.value = val;
            const labelEl = document.createElement('label');
            labelEl.textContent = labelText;
            modalFields.appendChild(labelEl);
            modalFields.appendChild(input);
        });
        modal.classList.add('show');
    }
})();

// --- ANIMATION LOGO ---
window.addEventListener("load", () => {
    const intro = document.getElementById("intro");
    const mainContent = document.getElementById("main-content");

    // après 2 secondes, lancer fade-out
    setTimeout(() => {
        if (intro) intro.classList.add("fade-out");
    }, 3000);

    // après 3 secondes, cacher intro et afficher contenu
    setTimeout(() => {
        if (intro) intro.style.display = "none";
        if (mainContent) mainContent.classList.add("visible");
    }, 4000);
});






