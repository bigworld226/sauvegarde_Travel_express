import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import { 
    getFirestore, collection, addDoc, onSnapshot, query, orderBy, 
    serverTimestamp, doc, getDocs, where, setDoc, updateDoc, deleteDoc, arrayUnion 
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";

// --- CONFIGURATION FIREBASE ---
const firebaseConfig = { 
    apiKey: "AIzaSyBry73jG370W3OdmZBqEd-6w-BWaHwjtwg", 
    authDomain: "discussion-web-travel-express.firebaseapp.com", 
    projectId: "discussion-web-travel-express", 
    storageBucket: "discussion-web-travel-express.appspot.com", 
    messagingSenderId: "678997422000", 
    appId: "1:678997422000:web:4786a85770f4a8dd8cf075" 
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const CL_URL = "https://api.cloudinary.com/v1_1/daec8eyaj/upload";
const CL_PRESET = "travel_express_preset";
const DEFAULT_IMG = "https://cdn-icons-png.flaticon.com/512/149/149071.png";
const NOTIF_SOUND = "https://assets.mixkit.co/active_storage/sfx/2357/2357-preview.mp3";
const ADMIN_EMAIL = "boromamadou3@gmail.com";
const ADMIN_NAME = "Mamadou"; 

// --- VARIABLES D'ÉTAT ---
let currentUser = null;
let currentSalon = null;
let activeMainTab = "discussions"; 
let adminSubTab = "parents"; 
let replyData = null;
let msgContextId = null;
let msgTimestamp = null; 
let salonContextId = null; 
let currentDeleteTarget = ""; 
let isEditing = false;
let configMode = ""; 
let selectedUids = []; 
let mediaRecorder = null;
let audioChunks = [];
let isSignUpMode = false;
let firstLoad = true;
let unreadListeners = {};

// --- STYLE DYNAMIQUE (FIX MOBILE, ONGLETS & BADGES) ---
const style = document.createElement('style');
style.innerHTML = `
    #configPanel { z-index: 10000 !important; }
    .tab-main.active, .sub-tab.active { background-color: #f39c12 !important; color: white !important; border-color: #f39c12 !important; }
    .read-status { font-size: 0.8em; margin-left: 4px; }
    .unread-badge {
        background-color: #25d366;
        color: white;
        border-radius: 50%;
        padding: 2px 7px;
        font-size: 0.75rem;
        font-weight: bold;
        margin-left: auto;
        min-width: 18px;
        text-align: center;
        box-shadow: 0 2px 4px rgba(0,0,0,0.2);
    }
    .list-item { display: flex; align-items: center; position: relative; padding: 12px; cursor: pointer; }
    .list-item b { flex: 1; }
`;
document.head.appendChild(style);

const sanitizeHTML = (str) => {
    const temp = document.createElement('div');
    temp.textContent = str;
    return temp.innerHTML;
};

// --- API NOTIFICATION ---
async function requestNotifPermission() {
    if ("Notification" in window && Notification.permission !== "granted") {
        await Notification.requestPermission();
    }
}

function sendPushNotif(title, body, icon) {
    new Audio(NOTIF_SOUND).play().catch(() => {});
    if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
    
    if (Notification.permission === "granted") {
        new Notification(title, {
            body: body,
            icon: icon || DEFAULT_IMG,
            badge: DEFAULT_IMG
        });
    }
}

// --- GESTION DES BADGES (POINTS) ---
function listenUnreadCount(salonId, isGroup = false) {
    if (unreadListeners[salonId]) return; 
    const path = isGroup ? collection(db, "groups", salonId, "messages") : collection(db, "chats", salonId, "messages");
    const myName = (currentUser.email === ADMIN_EMAIL) ? ADMIN_NAME : currentUser.nom;

    const unsubscribe = onSnapshot(path, (snap) => {
        let unread = 0;
        snap.forEach(d => {
            const m = d.data();
            if (m.sender !== myName && (!m.luPar || !m.luPar.includes(myName))) {
                unread++;
            }
        });
        const badge = document.getElementById(`badge-${salonId}`);
        if (badge) {
            if (unread > 0) { badge.innerText = unread; badge.style.display = "block"; }
            else { badge.style.display = "none"; }
        }
    });
    unreadListeners[salonId] = unsubscribe;
}

// --- GESTION DU MODE MOBILE ---
window.toggleMobileView = (showChat) => {
    const sidebar = document.getElementById("sidebar");
    if (showChat) sidebar.classList.add("mobile-hidden");
    else {
        sidebar.classList.remove("mobile-hidden");
        currentSalon = null;
    }
};

// --- GESTION DU THÈME ---
window.changerTheme = (themeClass) => {
    if (themeClass === "theme-light") {
        document.body.classList.add("theme-light");
        localStorage.setItem("travelTheme", "light");
    } else {
        document.body.classList.remove("theme-light");
        localStorage.setItem("travelTheme", "dark");
    }
};

function applySavedTheme() {
    const savedTheme = localStorage.getItem("travelTheme");
    const themeSelector = document.getElementById("themeSelector");
    if (savedTheme === "light") {
        document.body.classList.add("theme-light");
        if(themeSelector) themeSelector.value = "theme-light";
    } else {
        document.body.classList.remove("theme-light");
        if(themeSelector) themeSelector.value = "theme-dark";
    }
}

// --- NAVIGATION ---
window.switchTab = (tabName) => {
    activeMainTab = tabName;
    currentSalon = null;
    window.toggleMobileView(false);

    document.querySelectorAll('.tab-main').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('onclick')?.includes(tabName));
    });

    const isAdmin = currentUser?.email === ADMIN_EMAIL;
    
    document.querySelectorAll('.tab-main').forEach(tab => {
        const action = tab.getAttribute('onclick');
        if (action && (action.includes('groupes') || action.includes('diffusions'))) {
            tab.style.display = isAdmin ? "flex" : "none";
        }
    });

    document.querySelectorAll('[onclick*="ouvrirConfig"]').forEach(el => {
        const isGroupBtn = el.getAttribute('onclick').includes("'groupe'");
        if (isAdmin) {
            if (isGroupBtn) el.style.display = (tabName === "groupes") ? "inline-block" : "none";
            else el.style.display = (tabName === "diffusions") ? "inline-block" : "none";
        } else {
            el.style.display = "none";
        }
    });

    const adminControls = document.getElementById("adminControls");
    if (adminControls) {
        adminControls.style.display = (tabName === "discussions" && isAdmin) ? "block" : "none";
        updateAdminSubTabUI();
    }

    document.getElementById("chatList").innerHTML = "";
    if (tabName === "discussions") chargerContacts();
    else if (tabName === "groupes") chargerGroupes();
    else if (tabName === "diffusions") chargerDiffusions();
};

function updateAdminSubTabUI() {
    const btnParents = document.getElementById("tabParents");
    const btnEnfants = document.getElementById("tabEnfants");
    if (btnParents && btnEnfants) {
        btnParents.classList.toggle("active", adminSubTab === "parents");
        btnEnfants.classList.toggle("active", adminSubTab === "enf");
    }
}

// --- AUTHENTIFICATION ---
window.toggleAuthMode = () => {
    isSignUpMode = !isSignUpMode;
    const groupNom = document.getElementById("groupNom");
    const groupAge = document.getElementById("groupAge");
    document.getElementById("authTitle").innerText = isSignUpMode ? "INSCRIPTION" : "TRAVEL EXPRESS";
    document.getElementById("mainAuthBtn").innerText = isSignUpMode ? "S'INSCRIRE" : "SE CONNECTER";
    if (groupNom) groupNom.style.display = isSignUpMode ? "flex" : "none";
    if (groupAge) groupAge.style.display = isSignUpMode ? "flex" : "none";
};

window.handleAuthAction = async () => {
    const email = document.getElementById("authEmail").value.trim().toLowerCase();
    const password = document.getElementById("authPassword").value;
    
    if (isSignUpMode) {
        const nom = document.getElementById("authNom").value.trim();
        const age = document.getElementById("authAge").value;
        if (!nom || !email || !password || !age) return alert("Champs vides");
        try {
            await addDoc(collection(db, "users"), {
                nom, email, password, age: parseInt(age), photo: DEFAULT_IMG, createdAt: serverTimestamp()
            });
            alert("Compte créé !"); window.toggleAuthMode();
        } catch (e) { alert("Erreur lors de l'inscription"); }
    } else {
        if (!email || !password) return;
        if (email === ADMIN_EMAIL && password === "Travel2026") {
            loginSuccess({ nom: ADMIN_NAME, email: email, photo: DEFAULT_IMG, role: "admin" }, true);
        } else {
            const q = query(collection(db, "users"), where("email", "==", email));
            const snap = await getDocs(q);
            if (!snap.empty && snap.docs[0].data().password === password) {
                loginSuccess(snap.docs[0].data(), document.getElementById("rememberMe").checked);
            } else alert("Identifiants incorrects");
        }
    }
};

function loginSuccess(user, remember) {
    currentUser = user;
    if (remember) localStorage.setItem("travelExpressUser", JSON.stringify(user));
    document.getElementById("loginScreen").style.display = "none";
    document.getElementById("appMain").style.display = "flex";
    document.getElementById("myAvatar").src = user.photo || DEFAULT_IMG;
    applySavedTheme();
    requestNotifPermission();
    window.switchTab("discussions");
}

window.logout = () => {
    localStorage.removeItem("travelExpressUser");
    location.reload();
};

// --- CHARGEMENT CONTACTS ---
function chargerContacts() {
    const list = document.getElementById("chatList");
    const isAdmin = currentUser?.email === ADMIN_EMAIL;
    const myName = isAdmin ? ADMIN_NAME : currentUser.nom;

    onSnapshot(collection(db, "users"), (snapshot) => {
        if (activeMainTab !== "discussions") return;
        list.querySelectorAll('.item-user').forEach(el => el.remove());
        let adminAlreadyAdded = false;

        snapshot.forEach(d => {
            const u = d.data();
            if (!u.email || u.email === currentUser?.email) return;

            if (isAdmin) {
                const age = parseInt(u.age) || 0;
                if (adminSubTab === "parents" && age < 30) return;
                if (adminSubTab === "enf" && age >= 30) return;
            } else {
                if (u.email !== ADMIN_EMAIL || adminAlreadyAdded) return;
                adminAlreadyAdded = true;
            }

            const displayName = (u.email === ADMIN_EMAIL) ? ADMIN_NAME : u.nom;
            const salonId = [myName, displayName].sort().join("_");
            const item = document.createElement("div");
            item.className = "list-item item-user";
            item.innerHTML = `
                <img src="${u.photo || DEFAULT_IMG}" class="contact-avatar">
                <div><b>${displayName}</b></div>
                <span id="badge-${salonId}" class="unread-badge" style="display:none;"></span>
            `;
            item.onclick = () => window.ouvrirChat(salonId, displayName);
            list.prepend(item); 
            listenUnreadCount(salonId, false);
        });
    });

    if (!isAdmin) {
        onSnapshot(collection(db, "groups"), (snap) => {
            if (activeMainTab !== "discussions") return;
            list.querySelectorAll('.item-group').forEach(el => el.remove());
            snap.forEach(d => {
                const g = d.data();
                if (g.membres?.includes(currentUser.nom)) {
                    const item = document.createElement("div");
                    item.className = "list-item item-group";
                    item.innerHTML = `
                        <i class="fas fa-users" style="margin-right:12px; color:#f39c12;"></i>
                        <div><b>${g.nom}</b></div>
                        <span id="badge-${d.id}" class="unread-badge" style="display:none;"></span>
                    `;
                    item.onclick = () => window.ouvrirChat(d.id, g.nom, true);
                    list.appendChild(item); 
                    listenUnreadCount(d.id, true);
                }
            });
        });
    }
}

// --- GESTION MESSAGES (OUVRIR / ACTIONS) ---
window.ouvrirChat = (salonId, titre, isGroup = false) => {
    currentSalon = salonId; isEditing = false;
    document.getElementById("chatHeaderTitle").innerHTML = `<b>${titre}</b>`;
    window.toggleMobileView(true);
    const path = isGroup ? collection(db, "groups", salonId, "messages") : collection(db, "chats", salonId, "messages");
    
    firstLoad = true;
    onSnapshot(query(path, orderBy("createdAt", "asc")), (snap) => {
        const container = document.getElementById("messages");
        const myName = (currentUser.email === ADMIN_EMAIL) ? ADMIN_NAME : currentUser.nom;

        if (!firstLoad && snap.docChanges().some(c => c.type === "added")) {
            const lastDoc = snap.docs[snap.docs.length - 1].data();
            if (lastDoc.sender !== myName) {
                sendPushNotif(lastDoc.sender, lastDoc.text || "Fichier reçu");
            }
        }

        container.innerHTML = "";
        snap.forEach(async d => {
            const m = d.data();
            if (m.sender !== myName && (!m.luPar || !m.luPar.includes(myName))) {
                const collType = (salonId.includes("_") || !isGroup) ? "chats" : "groups";
                updateDoc(doc(db, collType, salonId, "messages", d.id), { luPar: arrayUnion(myName) });
            }

            const div = document.createElement("div");
            div.className = `message ${m.sender === myName ? 'sent' : 'received'}`;
            div.oncontextmenu = (e) => {
                e.preventDefault();
                msgContextId = d.id;
                msgTimestamp = m.createdAt?.toDate();
                replyData = { text: m.text || "Média", sender: m.sender };
                const menu = document.getElementById("contextMenu");
                if (menu) {
                    menu.style.display = "block"; menu.style.top = e.pageY + "px"; menu.style.left = e.pageX + "px";
                    const now = new Date();
                    const diff = msgTimestamp ? (now - msgTimestamp) : 0;
                    const canEdit = msgTimestamp && (diff < 900000);
                    const canDelete = msgTimestamp && (diff < 86400000);
                    const editBtn = menu.querySelector('[onclick*="prepEdit"]');
                    const deleteBtn = menu.querySelector('[onclick*="confirmSuppression"]');
                    if(editBtn) editBtn.style.display = (canEdit && m.sender === myName) ? "block" : "none";
                    if(deleteBtn) deleteBtn.style.display = (canDelete && m.sender === myName) ? "block" : "none";
                }
            };

            let content = "";
            if (m.replyTo) content += `<div class="reply-quote"><b>${m.replyTo.sender}</b>: ${m.replyTo.text}</div>`;
            if (m.fileUrl) {
                if(m.fileType?.includes("image")) content += `<img src="${m.fileUrl}" style="max-width:200px; border-radius:10px;">`;
                else content += `<audio src="${m.fileUrl}" controls></audio>`;
            } else {
                content += `<div>${sanitizeHTML(m.text || "")} ${m.edited ? '<small>(modifié)</small>' : ''}</div>`;
            }

            const isRead = m.luPar && m.luPar.length > 0;
            const checkmark = m.sender === myName ? `<span class="read-status" style="color:${isRead ? '#34B7F1' : '#999'}">${isRead ? '✓✓' : '✓'}</span>` : '';
            div.innerHTML = content + `<div class="status-meta">${m.createdAt ? new Date(m.createdAt.toDate()).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) : ''} ${checkmark}</div>`;
            container.appendChild(div);
        });
        container.scrollTop = container.scrollHeight;
        firstLoad = false;
    });
};

window.prepReply = () => {
    document.getElementById("replyPreview").style.display = "flex";
    document.getElementById("replySender").innerText = replyData.sender;
    document.getElementById("replyText").innerText = replyData.text;
};

window.prepEdit = () => {
    const input = document.getElementById("msgInput");
    input.value = replyData.text; isEditing = true; input.focus();
};

window.annulerReponse = () => {
    replyData = null; document.getElementById("replyPreview").style.display = "none";
};

window.confirmSuppression = async () => {
    if(!confirm("Supprimer ce message ?")) return;
    const path = currentSalon.includes("_") ? "chats" : "groups";
    await deleteDoc(doc(db, path, currentSalon, "messages", msgContextId));
};

window.envoyerMessageAction = async () => {
    const input = document.getElementById("msgInput");
    const texte = input.value.trim();
    if (!texte || !currentSalon) return;
    const senderName = (currentUser.email === ADMIN_EMAIL) ? ADMIN_NAME : currentUser.nom;

    if (currentSalon.startsWith("diff_")) {
        for (const destName of selectedUids) {
            const pairId = [senderName, destName].sort().join("_");
            await addDoc(collection(db, "chats", pairId, "messages"), { text: texte, sender: senderName, createdAt: serverTimestamp(), luPar: [] });
        }
        input.value = ""; return;
    }

    const collPath = currentSalon.includes("_") ? "chats" : "groups";
    if (isEditing) {
        await updateDoc(doc(db, collPath, currentSalon, "messages", msgContextId), { text: texte, edited: true });
        isEditing = false;
    } else {
        const msg = { text: texte, sender: senderName, createdAt: serverTimestamp(), luPar: [] };
        if (document.getElementById("replyPreview").style.display === "flex") { msg.replyTo = replyData; window.annulerReponse(); }
        await addDoc(collection(db, collPath, currentSalon, "messages"), msg);
    }
    input.value = ""; 
    document.getElementById("btnEnvoyer").style.display = "none";
    document.getElementById("micBtn").style.display = "block";
};

// --- CONFIGURATION ---
window.ouvrirConfig = async (mode) => {
    window.toggleMobileView(false); 
    configMode = mode; selectedUids = [];
    document.getElementById("configPanel").style.display = "flex";
    document.getElementById("configTitle").innerText = mode === "groupe" ? "Nouveau Groupe" : "Nouvelle Diffusion";
    const grid = document.getElementById("configGrid");
    grid.innerHTML = "Chargement...";
    const snap = await getDocs(collection(db, "users"));
    grid.innerHTML = "";
    snap.forEach(d => {
        const u = d.data();
        if (!u.email || u.email === ADMIN_EMAIL) return;
        const card = document.createElement("div");
        card.className = "contact-card";
        card.setAttribute("data-uid", u.nom);
        card.innerHTML = `<img src="${u.photo || DEFAULT_IMG}"><p>${u.nom}</p>`;
        card.onclick = () => {
            card.classList.toggle("selected");
            const uid = card.getAttribute("data-uid");
            if (card.classList.contains("selected")) selectedUids.push(uid);
            else selectedUids = selectedUids.filter(id => id !== uid);
        };
        grid.appendChild(card);
    });
};

window.toggleSelectAll = () => {
    const cards = document.querySelectorAll(".contact-card");
    const allSelected = Array.from(cards).every(c => c.classList.contains("selected"));
    selectedUids = [];
    cards.forEach(c => {
        const uid = c.getAttribute("data-uid");
        if (!allSelected) { c.classList.add("selected"); selectedUids.push(uid); }
        else c.classList.remove("selected");
    });
};

window.validerConfig = async () => {
    const nom = document.getElementById("groupNameInput").value.trim();
    if (!nom || selectedUids.length === 0) return alert("Champs manquants");
    if (configMode === "groupe") {
        await setDoc(doc(db, "groups", nom), { nom, membres: [...selectedUids, ADMIN_NAME], admin: ADMIN_NAME, createdAt: serverTimestamp() });
    } else {
        await addDoc(collection(db, "diffusions"), { nom, createur: ADMIN_NAME, destinataires: selectedUids, createdAt: serverTimestamp() });
    }
    window.fermerConfig();
};

window.fermerConfig = () => {
    document.getElementById("configPanel").style.display = "none";
    document.getElementById("groupNameInput").value = "";
};

// --- MÉDIAS ---
window.triggerFileUpload = () => document.getElementById("fileInput").click();
window.handleFileUpload = async (e) => {
    const file = e.target.files[0]; if (!file || !currentSalon) return;
    const form = new FormData(); form.append("file", file); form.append("upload_preset", CL_PRESET);
    const res = await fetch(CL_URL, { method: "POST", body: form });
    const d = await res.json();
    const collPath = currentSalon.includes("_") ? "chats" : "groups";
    const senderName = (currentUser.email === ADMIN_EMAIL) ? ADMIN_NAME : currentUser.nom;
    await addDoc(collection(db, collPath, currentSalon, "messages"), { fileUrl: d.secure_url, fileType: file.type, sender: senderName, createdAt: serverTimestamp(), luPar: [] });
};

// --- CHARGEMENT LISTES ADMIN ---
function chargerGroupes() {
    onSnapshot(collection(db, "groups"), (snap) => {
        if (activeMainTab !== "groupes") return;
        const list = document.getElementById("chatList"); list.innerHTML = "";
        snap.forEach(d => {
            const g = d.data();
            const item = document.createElement("div");
            item.className = "list-item";
            item.innerHTML = `<i class="fas fa-users" style="margin-right:12px;"></i><div><b>${g.nom}</b></div><span id="badge-${d.id}" class="unread-badge" style="display:none;"></span>`;
            item.onclick = () => window.ouvrirChat(d.id, g.nom, true);
            item.oncontextmenu = (e) => {
                e.preventDefault(); salonContextId = d.id; currentDeleteTarget = "groups";
                const menu = document.getElementById("salonContextMenu");
                if(menu) { menu.style.display = "block"; menu.style.top = e.pageY + "px"; menu.style.left = e.pageX + "px"; }
            };
            list.appendChild(item);
            listenUnreadCount(d.id, true);
        });
    });
}

function chargerDiffusions() {
    onSnapshot(collection(db, "diffusions"), (snap) => {
        if (activeMainTab !== "diffusions") return;
        const list = document.getElementById("chatList"); list.innerHTML = "";
        snap.forEach(d => {
            const data = d.data();
            const item = document.createElement("div");
            item.className = "list-item";
            item.innerHTML = `<i class="fas fa-bullhorn" style="margin-right:12px; color:#f39c12;"></i><div><b>${data.nom}</b></div>`;
            item.onclick = () => { 
                currentSalon = "diff_" + d.id; 
                selectedUids = data.destinataires;
                document.getElementById("chatHeaderTitle").innerHTML = `<b>Diffusion: ${data.nom}</b>`; 
                window.toggleMobileView(true); 
                document.getElementById("messages").innerHTML = `<div style="text-align:center; padding:20px; color:#999;">Mode Diffusion activé.</div>`;
            };
            item.oncontextmenu = (e) => {
                e.preventDefault(); salonContextId = d.id; currentDeleteTarget = "diffusions";
                const menu = document.getElementById("salonContextMenu");
                if(menu) { menu.style.display = "block"; menu.style.top = e.pageY + "px"; menu.style.left = e.pageX + "px"; }
            };
            list.appendChild(item);
        });
    });
}

window.confirmDeleteSalon = async () => {
    if(!confirm("Supprimer ?")) return;
    await deleteDoc(doc(db, currentDeleteTarget, salonContextId));
};

// --- INITIALISATION ---
window.onload = () => {
    const saved = localStorage.getItem("travelExpressUser");
    if (saved) loginSuccess(JSON.parse(saved), true);
    applySavedTheme();

    const btnParents = document.getElementById("tabParents");
    const btnEnfants = document.getElementById("tabEnfants");
    if (btnParents) btnParents.onclick = () => { adminSubTab = "parents"; updateAdminSubTabUI(); chargerContacts(); };
    if (btnEnfants) btnEnfants.onclick = () => { adminSubTab = "enf"; updateAdminSubTabUI(); chargerContacts(); };

    const input = document.getElementById("msgInput");
    if(input) {
        input.oninput = (e) => {
            const hasText = e.target.value.trim().length > 0;
            document.getElementById("btnEnvoyer").style.display = hasText ? "block" : "none";
            document.getElementById("micBtn").style.display = hasText ? "none" : "block";
        };
        input.addEventListener("keypress", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); window.envoyerMessageAction(); } });
    }

    const micBtn = document.getElementById("micBtn");
    if(micBtn) {
        micBtn.onmousedown = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                mediaRecorder = new MediaRecorder(stream); audioChunks = [];
                mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
                mediaRecorder.onstart = () => document.getElementById("voiceOverlay").style.display = "flex";
                mediaRecorder.onstop = async () => {
                    document.getElementById("voiceOverlay").style.display = "none";
                    const blob = new Blob(audioChunks, { type: 'audio/webm' });
                    const form = new FormData(); form.append("file", blob); form.append("upload_preset", CL_PRESET);
                    const res = await fetch(CL_URL, { method: "POST", body: form });
                    const d = await res.json();
                    const collPath = currentSalon.includes("_") ? "chats" : "groups";
                    const senderName = (currentUser.email === ADMIN_EMAIL) ? ADMIN_NAME : currentUser.nom;
                    await addDoc(collection(db, collPath, currentSalon, "messages"), { fileUrl: d.secure_url, fileType: "audio/webm", sender: senderName, createdAt: serverTimestamp(), luPar: [] });
                };
                mediaRecorder.start();
            } catch(e) { alert("Micro inaccessible."); }
        };
        window.onmouseup = () => { if(mediaRecorder?.state === "recording") mediaRecorder.stop(); };
    }

    window.onclick = () => {
        const ctxMenu = document.getElementById("contextMenu");
        const slnMenu = document.getElementById("salonContextMenu");
        if(ctxMenu) ctxMenu.style.display = "none";
        if(slnMenu) slnMenu.style.display = "none";
    };
};