const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
    const win = new BrowserWindow({
        width: 1200,
        height: 800,
        title: "Travel Express",
        backgroundColor: '#121212', // Couleur de fond pendant le chargement
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
        }
    });

    // On charge directement le fichier index.html qui est à la racine
    win.loadFile('index.html');

    // Supprimer la barre de menu (Fichier, Édition, etc.)
    win.setMenu(null);
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});