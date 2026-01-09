 // Animation de la barre de progression
    let progress = 65; // valeur à afficher
    let bar = document.getElementById("progressBar");

    setTimeout(() => {
        bar.style.width = progress + "%";
        bar.textContent = progress + "%";
    }, 300);