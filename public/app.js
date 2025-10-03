import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, onSnapshot, collection, query, where, getDocs, addDoc, serverTimestamp, limit, orderBy, deleteDoc, writeBatch, updateDoc } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import * as UI from './ui.js';

document.addEventListener('DOMContentLoaded', () => {
    // --- App State ---
    let userNames = [];
    let userEmails = {};
    let clients = [];
    let adminUsers = [];
    let masterData = {};
    let publicSummaryData = {};
    let timeConfig = {
        reviewer: { average: 3, clients: {} },
        validator: { average: 1.5, clients: {} },
        both: { average: 4, clients: {} }
    };
    const MODES = ['reviewer', 'validator', 'both'];
    let debounceTimers = {};
    let charts = { daily: null, weekly: null, monthly: null, analyticsPie: null, analyticsLine: null };
    let currentDate = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
    let currentUser = null;
    let monthlyGoal = 1000;
    let weeklyGoal = 250;
    let dataListeners = []; // Use an array to hold all active listeners
    let leaveData = {};
    let modalChanges = {}; // To hold temporary changes in the quick-entry modal

    // --- Firebase Config ---
    const firebaseConfig = {
        apiKey: "AIzaSyAd_PgTFVSNMPyQ1pQuyhf8aI5cxnmbhNM",
        authDomain: "team-nethra.firebaseapp.com",
        projectId: "team-nethra",
        storageBucket: "team-nethra.appspot.com",
        messagingSenderId: "78934450007",
        appId: "1:78934450007:web:20ed2e580d6d8873106812",
        measurementId: "G-CR14GVCBMD"
    };

    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getFirestore(app);

    // --- UI Elements ---
    const loadingSpinner = document.getElementById('loading-spinner');
    const loginScreen = document.getElementById('login-screen');
    const loginBtn = document.getElementById('login-btn');
    const goBackBtn = document.getElementById('go-back-btn');
    const mainContent = document.getElementById('main-content');
    const loginTitle = document.getElementById('login-title');
    const loginMessage = document.getElementById('login-message');
    const quickEntryModal = document.getElementById('quick-entry-modal');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const saveAllModalBtn = document.getElementById('save-all-modal-btn');
    const clientSearchInput = document.getElementById('client-search-input');
    const modalDatePicker = document.getElementById('modal-date-picker');
    const modalModeSelect = document.getElementById('modal-mode-select');
    const confirmationModal = document.getElementById('confirmation-modal');
    const notesModal = document.getElementById('notes-modal');
    const closeNotesModalBtn = document.getElementById('close-notes-modal-btn');
    const saveNotesBtn = document.getElementById('save-notes-btn');
    const notesTextarea = document.getElementById('notes-textarea');
    const leaveModal = document.getElementById('leave-modal');
    const backToTopButton = document.getElementById('back-to-top');

    // --- Helper Functions ---
    const createIdFromName = (name) => name ? name.replace(/[^a-zA-Z0-9]/g, '-') : '';
    const isUserAdmin = () => currentUser && adminUsers.includes(currentUser.displayName);

    function getTodayIST() {
        const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
        return now.toISOString().split('T')[0];
    }

    function getDatesForMonth(date) {
        const year = date.getUTCFullYear();
        const month = date.getUTCMonth();
        const numDays = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
        return Array.from({ length: numDays }, (_, i) => `${year}-${String(month + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`);
    }

    // --- Authentication Logic ---
    onAuthStateChanged(auth, async (user) => {
        loadingSpinner.style.display = 'flex';
        if (user) {
            const usersDocRef = doc(db, "config", "users");
            const usersDocSnap = await getDoc(usersDocRef);

            const usersData = usersDocSnap.exists() ? usersDocSnap.data() : { emails: {} };
            const authorizedEmailList = usersData.emails ? Object.values(usersData.emails) : [];

            if (authorizedEmailList.includes(user.email)) {
                currentUser = user;
                loginTitle.textContent = 'Success!';
                loginTitle.classList.add('text-green-600');
                loginMessage.textContent = `Welcome, ${user.displayName}. Loading dashboard...`;
                loginBtn.style.display = 'none';
                await loadConfig();
                document.getElementById('user-name').textContent = user.displayName || 'User';
                document.getElementById('user-photo').src = user.photoURL || 'https://placehold.co/32x32/E0E7FF/4338CA?text=U';

                const monthId = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
                const userId = createIdFromName(user.displayName);
                const docRef = doc(db, "monthlyReports", `${userId}-${monthId}`);
                await setDoc(docRef, { userId, userName: user.displayName, month: monthId }, { merge: true });

                loginScreen.style.opacity = '0';
                setTimeout(() => {
                    loginScreen.style.display = 'none';
                    mainContent.classList.remove('hidden');
                    loadInitialData();
                    loadingSpinner.style.display = 'none';
                }, 500);
            } else {
                loginTitle.textContent = 'Access Denied';
                loginTitle.classList.add('text-red-600');
                loginMessage.textContent = `Your account (${user.email}) is not authorized.`;
                loginBtn.style.display = 'none';
                goBackBtn.style.display = 'flex';
                loadingSpinner.style.display = 'none';
            }
        } else {
            UI.resetUIForLogout(loginTitle, loginMessage, loginBtn, goBackBtn, loginScreen, mainContent);
            currentUser = null;
            loadingSpinner.style.display = 'none';
        }
    });

    loginBtn.addEventListener('click', async () => {
        const provider = new GoogleAuthProvider();
        try { await signInWithPopup(auth, provider); }
        catch (error) {
            console.error("Login failed:", error);
            UI.resetUIForLogout(loginTitle, loginMessage, loginBtn, goBackBtn, loginScreen, mainContent);
        }
    });

    goBackBtn.addEventListener('click', () => signOut(auth));

    // --- Configuration Management ---
    async function loadConfig() {
        const [usersDoc, clientsDoc, adminsDoc, timeDoc] = await Promise.all([
            getDoc(doc(db, "config", "users")),
            getDoc(doc(db, "config", "clients")),
            getDoc(doc(db, "config", "admins")),
            getDoc(doc(db, "config", "time"))
        ]);

        const usersData = usersDoc.exists() ? usersDoc.data() : { names: [], emails: {} };
        userNames = usersData.names || ["Priyanshu Pathak", "Nethra V Prameya"];
        userEmails = usersData.emails || {};

        clients = clientsDoc.exists() ? clientsDoc.data().names : ["Bridge Port", "CONCORDIA HS & CLG", "NOVA CLG & HS"];
        adminUsers = adminsDoc.exists() ? adminsDoc.data().names : ["Priyanshu Pathak"];

        if (timeDoc.exists()) {
            const fetchedConfig = timeDoc.data();
            timeConfig.reviewer = { ...timeConfig.reviewer, ...fetchedConfig.reviewer };
            timeConfig.validator = { ...timeConfig.validator, ...fetchedConfig.validator };
            timeConfig.both = { ...timeConfig.both, ...fetchedConfig.both };
        }
    }

    async function updateConfigList(listName, newList, itemName = '', action = 'updated') {
        try {
            await setDoc(doc(db, "config", listName), { names: newList });
            const listTitle = listName.charAt(0).toUpperCase() + listName.slice(1, -1);
            let successMessage = `${listTitle} list updated successfully.`;
            if (action === 'added') successMessage = `${listTitle} '${itemName}' added successfully.`;
            if (action === 'removed') successMessage = `${listTitle} '${itemName}' removed successfully.`;
            UI.showNotification(successMessage, 'success');
            await loadConfig();
            generateUserTabsAndPanes();
        } catch (error) {
            console.error(`Error updating ${listName} list:`, error);
            UI.showNotification(`Permission Denied: Could not modify ${listName} list.`, 'error');
        }
    }

    async function saveUserEmailChanges() {
        document.querySelectorAll('#user-email-list .user-email-row').forEach(row => {
            const name = row.dataset.name;
            const emailInput = row.querySelector('.user-email-input');
            if (name && emailInput) {
                const email = emailInput.value.trim();
                if (email) {
                    userEmails[name] = email;
                } else {
                    delete userEmails[name];
                }
            }
        });

        try {
            await setDoc(doc(db, "config", "users"), { names: userNames, emails: userEmails }, { merge: true });
            UI.showNotification("User and email changes saved successfully!", "success");
            await loadConfig();
            UI.reRenderUserEmailList(document.getElementById('user-email-list'), userNames, userEmails);
        } catch (error) {
            console.error("Error updating user emails:", error);
            UI.showNotification("Could not save user changes.", "error");
        }
    }

    // --- Initial Data Loading ---
    async function loadInitialData() {
        generateUserTabsAndPanes();
        initializePickers();
        await fetchAndRenderMonthData();
        await Promise.all([loadGoal("monthly"), loadGoal("weekly")]);
        setupAuditLogListener();
    }

    function changeAndSyncMonth(monthString) {
        if (!monthString) return;
        const [year, month] = monthString.split('-').map(Number);
        currentDate = new Date(Date.UTC(year, month - 1, 2));
        const newMonthValue = `${year}-${String(month).padStart(2, '0')}`;

        ['month-search', 'analytics-month-picker'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = newMonthValue;
        });

        const dateSearchInput = document.getElementById('date-search');
        if (dateSearchInput) dateSearchInput.value = `${newMonthValue}-01`;

        const weekStartDate = document.getElementById('week-start-date');
        const weekEndDate = document.getElementById('week-end-date');
        if (weekStartDate && weekEndDate) {
            const firstDayOfMonth = new Date(Date.UTC(year, month - 1, 1));
            const dayOfWeek = firstDayOfMonth.getUTCDay();
            const firstMonday = new Date(firstDayOfMonth);
            firstMonday.setUTCDate(firstDayOfMonth.getUTCDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1));
            const endOfWeek = new Date(firstMonday);
            endOfWeek.setUTCDate(firstMonday.getUTCDate() + 6);
            weekStartDate.value = firstMonday.toISOString().split('T')[0];
            weekEndDate.value = endOfWeek.toISOString().split('T')[0];
        }

        fetchAndRenderMonthData();
    }

    // --- CORE DATA LOGIC ---
    async function fetchAndRenderMonthData() {
        dataListeners.forEach(unsub => unsub());
        dataListeners = [];

        const monthId = `${currentDate.getUTCFullYear()}-${String(currentDate.getUTCMonth() + 1).padStart(2, '0')}`;
        const prevMonthDate = new Date(currentDate);
        prevMonthDate.setUTCMonth(prevMonthDate.getUTCMonth() - 1);
        const prevMonthId = `${prevMonthDate.getUTCFullYear()}-${String(prevMonthDate.getUTCMonth() + 1).padStart(2, '0')}`;

        masterData = {};
        publicSummaryData = {};
        leaveData = {};

        document.querySelectorAll('.tab-pane[data-rendered="true"]').forEach(pane => {
            pane.innerHTML = '';
            pane.dataset.rendered = 'false';
        });

        const leaveQuery = query(collection(db, "leaveTracker"), where("month", "in", [monthId, prevMonthId]));
        const leaveSnapshot = await getDocs(leaveQuery);
        leaveSnapshot.forEach(doc => {
            const data = doc.data();
            if (!leaveData[data.userName]) leaveData[data.userName] = {};
            leaveData[data.userName][data.date] = data.type;
        });

        let currentMonthSummary = {};
        let prevMonthSummary = {};

        const mergeAndRender = () => {
            publicSummaryData = { ...prevMonthSummary, ...currentMonthSummary };
            if (currentMonthSummary.userNames) {
                publicSummaryData.userNames = currentMonthSummary.userNames;
            } else if (prevMonthSummary.userNames) {
                publicSummaryData.userNames = prevMonthSummary.userNames;
            }
            updateAllSummaries();
            updateAnalyticsView();
            updateLeaderboardView();
        };

        const publicSummaryRef = doc(db, "publicSummaries", monthId);
        const prevPublicSummaryRef = doc(db, "publicSummaries", prevMonthId);
        dataListeners.push(onSnapshot(publicSummaryRef, (snap) => {
            currentMonthSummary = snap.exists() ? snap.data() : { isEmpty: true };
            mergeAndRender();
        }));
        dataListeners.push(onSnapshot(prevPublicSummaryRef, (snap) => {
            prevMonthSummary = snap.exists() ? snap.data() : {};
            mergeAndRender();
        }));

        if (isUserAdmin()) {
            const processAdminSnapshot = (snapshot) => {
                if (snapshot.metadata.hasPendingWrites) return;
                let dataChanged = false;
                snapshot.docChanges().forEach((change) => {
                    if (change.type === "added" || change.type === "modified") {
                        const docData = change.doc.data();
                        const userId = docData.userId;
                        if (!masterData[userId]) masterData[userId] = {};
                        if (docData.data) {
                            for (const clientKey in docData.data) {
                                if (!masterData[userId][clientKey]) masterData[userId][clientKey] = {};
                                Object.assign(masterData[userId][clientKey], docData.data[clientKey]);
                            }
                        }
                        dataChanged = true;
                    }
                });

                if (dataChanged) {
                    const activeUserTab = document.querySelector('.tab-btn.active[data-user-name]');
                    if (activeUserTab?.dataset.userName) renderTableForUser(activeUserTab.dataset.userName);
                    updateAllSummaries(); updateAnalyticsView(); updateLeaderboardView();
                }
            };
            const currentMonthQuery = query(collection(db, "monthlyReports"), where("month", "==", monthId));
            const prevMonthQuery = query(collection(db, "monthlyReports"), where("month", "==", prevMonthId));
            dataListeners.push(onSnapshot(currentMonthQuery, processAdminSnapshot));
            dataListeners.push(onSnapshot(prevMonthQuery, processAdminSnapshot));
        }
    }

    async function updateFirestoreData(user, client, date, type, mode, value, oldValue, inputElement) {
        if (!currentUser) return;

        const userId = createIdFromName(user);
        const monthId = date.substring(0, 7);
        const docRef = doc(db, "monthlyReports", `${userId}-${monthId}`);
        const updatePayload = {
            userId: userId,
            userName: user,
            month: monthId,
            data: {}
        };
        const clientKey = client === 'Total Files (Validator)' ? 'unassigned' : createIdFromName(client);

        if (!updatePayload.data[clientKey]) updatePayload.data[clientKey] = {};
        if (!updatePayload.data[clientKey][date]) updatePayload.data[clientKey][date] = {};

        if (client === 'Total Files (Validator)') {
            updatePayload.data[clientKey][date][type] = value;
        } else {
            if (!updatePayload.data[clientKey][date].modes) updatePayload.data[clientKey][date].modes = {};
            if (!updatePayload.data[clientKey][date].modes[mode]) updatePayload.data[clientKey][date].modes[mode] = {};
            updatePayload.data[clientKey][date].modes[mode][type] = value;
        }

        try {
            await setDoc(docRef, updatePayload, { merge: true });
            await addDoc(collection(db, "auditLog"), {
                user: currentUser.displayName,
                action: `Updated ${mode} ${type} for ${client} on ${date} from ${oldValue} to ${value}.`,
                timestamp: serverTimestamp()
            });

            if (inputElement) {
                const indicator = inputElement.parentElement.querySelector('.saving-indicator');
                if (indicator) {
                    indicator.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-green-500" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" /></svg>`;
                    setTimeout(() => {
                        indicator.innerHTML = `<svg class="animate-spin h-4 w-4 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>`;
                        indicator.classList.remove('saving');
                    }, 1500);
                }
            }
        } catch (e) {
            console.error("Error saving data:", e);
            UI.showNotification(`Failed to save data for ${user}. Permission denied or network issue.`, 'error');
        }
    }

    async function loadGoal(type) {
        const goalRef = doc(db, "goals", type);
        const goalSnap = await getDoc(goalRef);
        if (goalSnap.exists()) {
            const target = goalSnap.data().fileTarget;
            if (type === 'monthly') {
                monthlyGoal = target || 1000;
                if (document.getElementById('goal-input')) document.getElementById('goal-input').value = monthlyGoal;
            } else if (type === 'weekly') {
                weeklyGoal = target || 250;
                if (document.getElementById('weekly-goal-input')) document.getElementById('weekly-goal-input').value = weeklyGoal;
            }
        }
    }

    async function saveGoal(newGoal, type) {
        const goalRef = doc(db, "goals", type);
        await setDoc(goalRef, { fileTarget: newGoal });
        if (type === 'monthly') monthlyGoal = newGoal;
        if (type === 'weekly') weeklyGoal = newGoal;
        UI.showNotification(`${type.charAt(0).toUpperCase() + type.slice(1)} goal updated to ${newGoal}.`, 'success');
        updateAllSummaries();
    }

    function setupAuditLogListener() {
        const q = query(collection(db, "auditLog"), orderBy("timestamp", "desc"), limit(10));
        onSnapshot(q, (querySnapshot) => {
            const logContainer = document.getElementById('audit-log');
            if (!logContainer) return;
            logContainer.innerHTML = '';
            querySnapshot.forEach(doc => {
                const log = doc.data();
                const li = document.createElement('li');
                const timeString = log.timestamp ? log.timestamp.toDate().toLocaleTimeString() : '...';
                li.textContent = `[${timeString}] ${log.user} ${log.action}`;
                logContainer.appendChild(li);
            });
        });
    }

    function generateUserTabsAndPanes() {
        const tabsContainer = document.getElementById('tabs');
        const tabContentContainer = document.getElementById('tab-content');

        tabsContainer.innerHTML = `
            <button data-target="Summary" class="tab-btn py-3 px-1 text-sm font-medium text-gray-500 hover:text-gray-700 active">Summary</button>
            <button data-target="Analytics" class="tab-btn analytics-tab py-3 px-1 text-sm font-medium text-gray-500 hover:text-gray-700">Analytics</button>
            <button data-target="Leaderboard" class="tab-btn py-3 px-1 text-sm font-medium text-gray-500 hover:text-gray-700">Leaderboard</button>
            <button data-target="Team-Hub" class="tab-btn py-3 px-1 text-sm font-medium text-gray-500 hover:text-gray-700">Team Hub</button>
        `;

        const usersToShow = isUserAdmin() ? userNames : [currentUser.displayName];

        usersToShow.forEach(userName => {
            const userId = createIdFromName(userName);
            const button = document.createElement('button');
            button.className = 'tab-btn py-3 px-1 text-sm font-medium text-gray-500 hover:text-gray-700';
            button.dataset.target = userId;
            button.dataset.userName = userName;
            button.textContent = userName;
            tabsContainer.appendChild(button);

            if (!document.getElementById(userId)) {
                const pane = document.createElement('div');
                pane.id = userId;
                pane.className = 'tab-pane hidden';
                pane.dataset.rendered = "false";
                tabContentContainer.appendChild(pane);
            }
        });

        if (isUserAdmin()) {
            const adminButton = document.createElement('button');
            adminButton.className = 'tab-btn admin-tab py-3 px-1 text-sm font-medium text-gray-500 hover:text-yellow-600';
            adminButton.dataset.target = 'Admin';
            adminButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 inline-block mr-1" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 8a6 6 0 01-7.743 5.743L10 14l-1 1-1 1H6v2H2v-4l4.257-4.257A6 6 0 1118 8zm-6-4a1 1 0 100 2 1 1 0 000-2z" clip-rule="evenodd" /></svg> Admin Panel`;
            tabsContainer.appendChild(adminButton);

            let adminPane = document.getElementById('Admin');
            if (!adminPane) {
                adminPane = document.createElement('div');
                adminPane.id = 'Admin';
                adminPane.className = 'tab-pane hidden';
                tabContentContainer.appendChild(adminPane);
            }
            adminPane.innerHTML = UI.getAdminPanelHTML(clients, adminUsers, timeConfig, MODES, userNames, userEmails, monthlyGoal, weeklyGoal, currentDate);
            attachAdminEventListeners();
        }

        const currentMonthValue = new Date().toISOString().slice(0, 7);
        document.getElementById('Analytics').innerHTML = UI.getAnalyticsPaneHTML(userNames, isUserAdmin(), MODES, currentMonthValue);
        document.getElementById('Leaderboard').innerHTML = UI.getLeaderboardPaneHTML();
        document.getElementById('Team-Hub').innerHTML = UI.getTeamHubPaneHTML(userNames);

        attachAnalyticsEventListeners();
        attachTeamHubEventListeners();
    }

    async function deleteUserAndData(nameToRemove) {
        const userIdToRemove = createIdFromName(nameToRemove);
        const monthId = `${currentDate.getUTCFullYear()}-${String(currentDate.getUTCMonth() + 1).padStart(2, '0')}`;
        const reportDocRef = doc(db, "monthlyReports", `${userIdToRemove}-${monthId}`);

        // Update config
        userNames = userNames.filter(name => name !== nameToRemove);
        delete userEmails[nameToRemove];
        await setDoc(doc(db, "config", "users"), { names: userNames, emails: userEmails }, { merge: true });

        // Delete associated data for the current month
        try {
            await deleteDoc(reportDocRef);
            // Optionally delete notes, etc.
            // const notesQuery = query(collection(db, "notes"), where("user", "==", nameToRemove), where("date", ">=", monthId + "-01"), where("date", "<=", monthId + "-31"));
            // const notesSnapshot = await getDocs(notesQuery);
            // const batch = writeBatch(db);
            // notesSnapshot.forEach(doc => batch.delete(doc.ref));
            // await batch.commit();

            UI.showNotification(`User '${nameToRemove}' and their data for this month have been deleted.`, 'success');
        } catch (error) {
            console.error("Error deleting user data:", error);
            UI.showNotification(`Could not delete data for '${nameToRemove}'.`, 'error');
        }
        
        // Refresh UI
        await loadConfig();
        generateUserTabsAndPanes();
        fetchAndRenderMonthData();
    }


    function attachAdminEventListeners() {
        document.getElementById('save-goal-btn')?.addEventListener('click', () => saveGoal(parseInt(document.getElementById('goal-input').value, 10), 'monthly'));
        document.getElementById('save-weekly-goal-btn')?.addEventListener('click', () => saveGoal(parseInt(document.getElementById('weekly-goal-input').value, 10), 'weekly'));
        document.getElementById('add-client-btn')?.addEventListener('click', () => { const newName = document.getElementById('new-client-input').value.trim(); if (newName && !clients.includes(newName)) { updateConfigList('clients', [...clients, newName], newName, 'added'); } document.getElementById('new-client-input').value = ''; });
        document.getElementById('add-admin-btn')?.addEventListener('click', () => { const newName = document.getElementById('new-admin-input').value.trim(); if (newName && !adminUsers.includes(newName)) { updateConfigList('admins', [...adminUsers, newName], newName, 'added'); } document.getElementById('new-admin-input').value = ''; });
        document.getElementById('client-list')?.addEventListener('click', e => { if (e.target.classList.contains('remove-client-btn')) { const nameToRemove = e.target.dataset.name; updateConfigList('clients', clients.filter(name => name !== nameToRemove), nameToRemove, 'removed'); } });
        document.getElementById('admin-list')?.addEventListener('click', e => { if (e.target.classList.contains('remove-admin-btn')) { const nameToRemove = e.target.dataset.name; updateConfigList('admins', adminUsers.filter(name => name !== nameToRemove), nameToRemove, 'removed'); } });

        document.getElementById('add-user-email-btn')?.addEventListener('click', () => {
            const newNameInput = document.getElementById('new-user-name-input');
            const newEmailInput = document.getElementById('new-user-email-input');
            const newName = newNameInput.value.trim();
            const newEmail = newEmailInput.value.trim();
            if (newName) {
                if (!userNames.includes(newName)) userNames.push(newName);
                if (newEmail) userEmails[newName] = newEmail;
                UI.reRenderUserEmailList(document.getElementById('user-email-list'), userNames, userEmails);
                newNameInput.value = '';
                newEmailInput.value = '';
            } else {
                UI.showNotification("Please provide a user name.", "error");
            }
        });

        document.getElementById('user-email-list')?.addEventListener('click', e => {
            if (e.target.classList.contains('remove-user-email-btn')) {
                const nameToRemove = e.target.closest('.user-email-row').dataset.name;
                openConfirmationModal(
                    `Delete User: ${nameToRemove}?`,
                    `This will remove the user's access and delete their performance data for the current month. This action cannot be undone.`,
                    () => {
                        deleteUserAndData(nameToRemove);
                    }
                );
            }
        });

        document.getElementById('save-user-email-changes-btn')?.addEventListener('click', saveUserEmailChanges);
        document.getElementById('save-time-settings-btn')?.addEventListener('click', saveTimeSettings);
        document.getElementById('delete-month-data-btn')?.addEventListener('click', handleDeleteMonthData);
        document.getElementById('mark-leave-btn')?.addEventListener('click', openLeaveModal);
    }
    
    function renderTableForUser(userName) {
        const userId = createIdFromName(userName);
        const container = document.getElementById(userId);
        if (!container) return;
        
        container.innerHTML = UI.generateTableHTMLForUser(userName, currentDate, clients, MODES, masterData, getTodayIST());
        container.dataset.rendered = "true";
    }

    document.getElementById('tabs').addEventListener('click', (e) => {
        const tabButton = e.target.closest('.tab-btn');
        if (tabButton) {
            document.getElementById('tabs').querySelectorAll('.tab-btn').forEach(tab => tab.classList.remove('active'));
            document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.add('hidden'));
            tabButton.classList.add('active');

            const targetPane = document.getElementById(tabButton.dataset.target);
            if (targetPane) {
                if (tabButton.dataset.userName && targetPane.dataset.rendered === 'false') {
                    renderTableForUser(tabButton.dataset.userName);
                }
                targetPane.classList.remove('hidden');
                if (tabButton.dataset.target === 'Leaderboard') {
                    updateLeaderboardView();
                }
            }
        }
    });

    document.getElementById('tab-content').addEventListener('click', (e) => {
        if (e.target.classList.contains('prev-month')) {
            currentDate.setUTCMonth(currentDate.getUTCMonth() - 1);
            const newMonthString = `${currentDate.getUTCFullYear()}-${String(currentDate.getUTCMonth() + 1).padStart(2, '0')}`;
            changeAndSyncMonth(newMonthString);
        }
        if (e.target.classList.contains('next-month')) {
            currentDate.setUTCMonth(currentDate.getUTCMonth() + 1);
            const newMonthString = `${currentDate.getUTCFullYear()}-${String(currentDate.getUTCMonth() + 1).padStart(2, '0')}`;
            changeAndSyncMonth(newMonthString);
        }
        if (e.target.classList.contains('quick-entry-btn')) { openQuickEntryModal(e.target.dataset.user); }
        if (e.target.classList.contains('add-note-btn')) {
            const { user, date } = e.target.dataset;
            openNotesModal(user, date);
        }
    });

    function calculateTimeSpent(periodDates, mode = 'all') {
        let totalMinutes = 0;
        const modesToProcess = mode === 'all' ? MODES : [mode];

        userNames.forEach(userName => {
            const userId = createIdFromName(userName);
            clients.forEach(client => {
                const clientId = createIdFromName(client);
                periodDates.forEach(date => {
                    modesToProcess.forEach(m => {
                        const files = masterData[userId]?.[clientId]?.[date]?.modes?.[m]?.files || 0;
                        if (files > 0) {
                            const modeConfig = timeConfig[m];
                            const timePerFile = modeConfig.clients?.[client] || modeConfig.average;
                            totalMinutes += files * timePerFile;
                        }
                    });
                });
            });
            if (modesToProcess.includes('validator') || modesToProcess.includes('both') || mode === 'all') {
                periodDates.forEach(date => {
                    const files = masterData[userId]?.unassigned?.[date]?.files || 0;
                    if (files > 0) {
                        totalMinutes += files * timeConfig.validator.average;
                    }
                });
            }
        });
        const hours = Math.floor(totalMinutes / 60);
        const minutes = Math.round(totalMinutes % 60);
        return `${hours}h ${minutes}m`;
    }

    function calculateSummaryForPeriod(periodDates, mode = 'all') {
        return isUserAdmin() ? calculateSummaryForAdmin(periodDates, mode) : calculateSummaryForUser(periodDates, mode);
    }

    function calculateSummaryForAdmin(periodDates, mode = 'all') {
        const userData = [];
        const modesToProcess = mode === 'all' ? MODES : [mode];
        let overallFilesTotal = 0,
            overallErrorsTotal = 0,
            overallDaysWorkedTotal = 0;

        userNames.forEach(userName => {
            const userId = createIdFromName(userName);
            const userReportData = masterData[userId] || {};

            let userFilesTotal = 0,
                userErrorsTotal = 0;
            const workedDays = new Set();
            
            Object.keys(userReportData).forEach(clientId => {
                if (clientId === 'unassigned') return; 

                const clientData = userReportData[clientId] || {};
                periodDates.forEach(date => {
                    const dateData = clientData[date];
                    if (!dateData) return;

                    let filesForDay = 0;
                    if (dateData.modes) {
                        modesToProcess.forEach(m => {
                            const files = dateData.modes[m]?.files || 0;
                            const errors = dateData.modes[m]?.errors || 0;
                            filesForDay += files;
                            userFilesTotal += files;
                            userErrorsTotal += errors;
                        });
                    }
                    else if (dateData.files !== undefined) {
                        if (modesToProcess.includes('reviewer')) {
                            const files = dateData.files || 0;
                            const errors = dateData.errors || 0;
                            filesForDay += files;
                            userFilesTotal += files;
                            userErrorsTotal += errors;
                        }
                    }
                    
                    if (filesForDay > 0) {
                        workedDays.add(date);
                    }
                });
            });

            if (modesToProcess.includes('validator') || modesToProcess.includes('both')) {
                const unassignedData = userReportData.unassigned || {};
                periodDates.forEach(date => {
                    const files = unassignedData[date]?.files || 0;
                    if (files > 0) {
                        workedDays.add(date);
                        userFilesTotal += files;
                    }
                });
            }

            const userDaysWorked = workedDays.size;
            userData.push({ name: userName, files: userFilesTotal, errors: userErrorsTotal, daysWorked: userDaysWorked });
            overallFilesTotal += userFilesTotal;
            overallErrorsTotal += userErrorsTotal;
            overallDaysWorkedTotal += userDaysWorked;
        });

        const overallErrorRate = overallFilesTotal > 0 ? (overallErrorsTotal / overallFilesTotal) * 100 : 0;
        return { userData, totals: { files: overallFilesTotal, errors: overallErrorsTotal, errorRate: overallErrorRate, daysWorked: overallDaysWorkedTotal } };
    }

    function calculateSummaryForUser(periodDates, mode = 'all') {
        const userData = [];
        let overallFilesTotal = 0, overallErrorsTotal = 0;
        const overallWorkedDays = new Set();
        const modesToProcess = mode === 'all' ? MODES : [mode];
        
        if (publicSummaryData.isEmpty && Object.keys(publicSummaryData).length <= 1) {
            return { userData: [], totals: { files: 0, errors: 0, errorRate: 0, daysWorked: 0 }, isPublicSummaryEmpty: true };
        }

        (publicSummaryData.userNames || []).forEach(userName => {
            const userId = createIdFromName(userName);
            const userSummary = publicSummaryData[userId];
            let userFilesTotal = 0, userErrorsTotal = 0;
            const workedDays = new Set();

            if (userSummary && userSummary.dailyData) {
                periodDates.forEach(date => {
                    if (userSummary.dailyData[date]) {
                        const dayData = userSummary.dailyData[date];
                        let dayFiles = 0;
                        let dayErrors = 0;
                        modesToProcess.forEach(m => {
                            dayFiles += dayData[m]?.files || 0;
                            dayErrors += dayData[m]?.errors || 0;
                        });

                        userFilesTotal += dayFiles;
                        userErrorsTotal += dayErrors;
                        if (dayFiles > 0) {
                            workedDays.add(date);
                            overallWorkedDays.add(date);
                        }
                    }
                });
            }
            userData.push({ name: userName, files: userFilesTotal, errors: userErrorsTotal, daysWorked: workedDays.size });
            overallFilesTotal += userFilesTotal;
            overallErrorsTotal += userErrorsTotal;
        });

        const overallErrorRate = overallFilesTotal > 0 ? (overallErrorsTotal / overallFilesTotal) * 100 : 0;
        return { userData, totals: { files: overallFilesTotal, errors: overallErrorsTotal, errorRate: overallErrorRate, daysWorked: overallWorkedDays.size } };
    }
    
    function updateAllSummaries() {
        updateDailySummary();
        updateWeeklySummary();
        updateMonthlySummary();
    }

    function updateDailySummary() {
        const searchDateStr = document.getElementById('date-search').value;
        const mode = document.getElementById('daily-mode-select').value;
        if (!searchDateStr) return;
        const dailyData = calculateSummaryForPeriod([searchDateStr], mode);
        document.getElementById('daily-summary-table').innerHTML = UI.generateSummaryTableHTML(dailyData);
        UI.renderChart('daily-chart', charts, 'daily', dailyData);
        document.getElementById('daily-total-time').textContent = calculateTimeSpent([searchDateStr], mode);
    }

    function getDatesBetween(startDateStr, endDateStr) {
        const dates = [];
        if (!startDateStr || !endDateStr) return dates;
        
        const startDateParts = startDateStr.split('-').map(Number);
        const endDateParts = endDateStr.split('-').map(Number);
        let currentDate = new Date(Date.UTC(startDateParts[0], startDateParts[1] - 1, startDateParts[2]));
        const endDate = new Date(Date.UTC(endDateParts[0], endDateParts[1] - 1, endDateParts[2]));
        
        if (currentDate > endDate) return [];

        while (currentDate <= endDate) {
            dates.push(currentDate.toISOString().split('T')[0]);
            currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        }
        return dates;
    }

    function updateWeeklySummary() {
        const startDateStr = document.getElementById('week-start-date').value;
        const endDateStr = document.getElementById('week-end-date').value;
        const mode = document.getElementById('weekly-mode-select').value;
        if (!startDateStr || !endDateStr) return;
        const weekDates = getDatesBetween(startDateStr, endDateStr);
        if (weekDates.length === 0) {
            document.getElementById('weekly-summary-table').innerHTML = UI.generateSummaryTableHTML({ userData: [], totals: { files: 0, errors: 0, errorRate: 0, daysWorked: 0 } });
            UI.renderChart('weekly-chart', charts, 'weekly', { userData: [], totals: {} });
            document.getElementById('weekly-total-time').textContent = '0h 0m';
            return;
        }
        const weeklyData = calculateSummaryForPeriod(weekDates, mode);
        document.getElementById('weekly-summary-table').innerHTML = UI.generateSummaryTableHTML(weeklyData, weeklyGoal);
        UI.renderChart('weekly-chart', charts, 'weekly', weeklyData);
        document.getElementById('weekly-total-time').textContent = calculateTimeSpent(weekDates, mode);
    }

    function updateMonthlySummary() {
        const monthString = document.getElementById('month-search').value;
        const mode = document.getElementById('monthly-mode-select').value;
        if (!monthString) return;
        const monthDates = getDatesForMonth(new Date(monthString + '-02T00:00:00Z'));
        const monthlyData = calculateSummaryForPeriod(monthDates, mode);
        document.getElementById('monthly-summary-table').innerHTML = UI.generateSummaryTableHTML(monthlyData, monthlyGoal);
        UI.renderChart('monthly-chart', charts, 'monthly', monthlyData);
        document.getElementById('monthly-total-time').textContent = calculateTimeSpent(monthDates, mode);
    }

    function exportToCSV(summaryData, filename) { let csvContent = "data:text/csv;charset=utf-8,"; csvContent += "Name,File Count,Error Count,Days Worked,Error Rate\r\n"; summaryData.userData.forEach(item => { const errorRate = item.files > 0 ? (item.errors / item.files) * 100 : 0; csvContent += `"${item.name}",${item.files},${item.errors},${item.daysWorked},${errorRate.toFixed(2)}%\r\n`; }); const encodedUri = encodeURI(csvContent); const link = document.createElement("a"); link.setAttribute("href", encodedUri); link.setAttribute("download", filename); document.body.appendChild(link); link.click(); document.body.removeChild(link); }

    document.getElementById('tab-content').addEventListener('input', (e) => {
        if (e.target.classList.contains('performance-data-input')) {
            const indicator = e.target.parentElement.querySelector('.saving-indicator');
            if (indicator) indicator.classList.add('saving');

            const { user, client, date, type, mode } = e.target.dataset;
            const value = parseInt(e.target.value, 10) || 0;
            const userId = createIdFromName(user);
            const clientId = createIdFromName(client);

            let oldValue = 0;
            if (client === 'Total Files (Validator)') {
                oldValue = masterData[userId]?.unassigned?.[date]?.[type] || 0;
                if (!masterData[userId]) masterData[userId] = {};
                if (!masterData[userId].unassigned) masterData[userId].unassigned = {};
                if (!masterData[userId].unassigned[date]) masterData[userId].unassigned[date] = { files: 0 };
                masterData[userId].unassigned[date][type] = value;
            } else {
                oldValue = masterData[userId]?.[clientId]?.[date]?.modes?.[mode]?.[type] || 0;
                if (!masterData[userId]) masterData[userId] = {};
                if (!masterData[userId][clientId]) masterData[userId][clientId] = {};
                if (!masterData[userId][clientId][date]) masterData[userId][clientId][date] = { modes: {} };
                if (!masterData[userId][clientId][date].modes[mode]) masterData[userId][clientId][date].modes[mode] = { files: 0, errors: 0 };
                masterData[userId][clientId][date].modes[mode][type] = value;
            }
            
            UI.updateUserTableValues(document.querySelector(`#${userId} table`), getDatesForMonth(currentDate), userId, clients, MODES, masterData);
            updateAllSummaries();

            const inputId = `${user}-${client}-${date}-${type}-${mode}`;
            if (debounceTimers[inputId]) { clearTimeout(debounceTimers[inputId]); }
            debounceTimers[inputId] = setTimeout(() => { updateFirestoreData(user, client, date, type, mode, value, oldValue, e.target); delete debounceTimers[inputId]; }, 1200);
        }
    });

    document.body.addEventListener('focusin', (e) => { if (e.target.classList.contains('data-input')) { if (e.target.value === '0') e.target.value = ''; } });
    document.body.addEventListener('focusout', (e) => { if (e.target.classList.contains('data-input') && e.target.type !== 'email') { if (e.target.value === '') e.target.value = '0'; } });

    function initializePickers() {
        const dateSearchInput = document.getElementById('date-search');
        const weekStartDateInput = document.getElementById('week-start-date');
        const weekEndDateInput = document.getElementById('week-end-date');
        const monthSearchInput = document.getElementById('month-search');
        const dailyModeSelect = document.getElementById('daily-mode-select');
        const weeklyModeSelect = document.getElementById('weekly-mode-select');
        const monthlyModeSelect = document.getElementById('monthly-mode-select');

        dailyModeSelect.value = 'all'; weeklyModeSelect.value = 'all'; monthlyModeSelect.value = 'all';

        monthSearchInput.addEventListener('change', () => changeAndSyncMonth(monthSearchInput.value));
        dateSearchInput.addEventListener('change', () => { const selectedDate = new Date(dateSearchInput.value + 'T00:00:00Z'); const selectedMonthString = `${selectedDate.getUTCFullYear()}-${String(selectedDate.getUTCMonth() + 1).padStart(2, '0')}`; const currentMonthString = `${currentDate.getUTCFullYear()}-${String(currentDate.getUTCMonth() + 1).padStart(2, '0')}`; if (selectedMonthString !== currentMonthString) { changeAndSyncMonth(selectedMonthString); } else { updateAllSummaries(); } });

        weekStartDateInput.addEventListener('change', updateWeeklySummary);
        weekEndDateInput.addEventListener('change', updateWeeklySummary);

        dailyModeSelect.addEventListener('change', updateDailySummary);
        weeklyModeSelect.addEventListener('change', updateWeeklySummary);
        monthlyModeSelect.addEventListener('change', updateMonthlySummary);

        document.getElementById('export-daily').addEventListener('click', () => { const data = calculateSummaryForPeriod([dateSearchInput.value], dailyModeSelect.value); exportToCSV(data, `daily_summary_${dateSearchInput.value}.csv`); });
        document.getElementById('export-weekly').addEventListener('click', () => {
            const startDate = weekStartDateInput.value;
            const endDate = weekEndDateInput.value;
            const weekDates = getDatesBetween(startDate, endDate);
            const data = calculateSummaryForPeriod(weekDates, weeklyModeSelect.value);
            exportToCSV(data, `summary_${startDate}_to_${endDate}.csv`);
        });
        document.getElementById('export-monthly').addEventListener('click', () => { const monthDates = getDatesForMonth(new Date(monthSearchInput.value + '-02T00:00:00Z')); const data = calculateSummaryForPeriod(monthDates, monthlyModeSelect.value); exportToCSV(data, `monthly_summary_${monthSearchInput.value}.csv`); });

        const defaultDate = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
        dateSearchInput.value = defaultDate.toISOString().split('T')[0];

        const dayOfWeek = defaultDate.getUTCDay();
        const startDate = new Date(defaultDate);
        startDate.setUTCDate(defaultDate.getUTCDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1));
        const endDate = new Date(startDate);
        endDate.setUTCDate(startDate.getUTCDate() + 6);
        weekStartDateInput.value = startDate.toISOString().split('T')[0];
        weekEndDateInput.value = endDate.toISOString().split('T')[0];

        const year = defaultDate.getFullYear(); const month = defaultDate.getMonth();
        monthSearchInput.value = `${year}-${String(month + 1).padStart(2, '0')}`;
    }

    // --- Quick Entry Modal Logic ---
    function openQuickEntryModal(userName) {
        modalChanges = {}; // Reset changes on open
        const today = getTodayIST();
        modalDatePicker.value = today;
        modalModeSelect.value = 'reviewer';
        quickEntryModal.dataset.user = userName;
        const formContainer = document.getElementById('quick-entry-form-container');
        formContainer.innerHTML = ''; // Clear previous
        UI.populateModalForm(formContainer, document.getElementById('modal-subtitle'), clientSearchInput, userName, today, 'reviewer', clients, masterData, modalChanges);
        clientSearchInput.value = '';
        quickEntryModal.classList.add('show');
        
        // Add a single delegated listener for inputs
        formContainer.addEventListener('input', handleModalInputChange);
    }

    function handleModalInputChange(e) {
        if (!e.target.classList.contains('modal-input')) return;

        const { client, type } = e.target.dataset;
        const value = parseInt(e.target.value, 10) || 0;
        const mode = modalModeSelect.value;
        
        if (!modalChanges[mode]) {
            modalChanges[mode] = {};
        }
        const clientKey = client; // Use the full client name as the key
        if (!modalChanges[mode][clientKey]) {
            modalChanges[mode][clientKey] = {};
        }
        modalChanges[mode][clientKey][type] = value;
    }

    function handleModalFormChange() {
        const userName = quickEntryModal.dataset.user;
        const selectedDate = modalDatePicker.value;
        const selectedMode = modalModeSelect.value;
        if (userName && selectedDate && selectedMode) {
            UI.populateModalForm(document.getElementById('quick-entry-form-container'), document.getElementById('modal-subtitle'), clientSearchInput, userName, selectedDate, selectedMode, clients, masterData, modalChanges);
        }
    }

    modalDatePicker.addEventListener('change', handleModalFormChange);
    modalModeSelect.addEventListener('change', handleModalFormChange);

    function closeQuickEntryModal() { 
        quickEntryModal.classList.remove('show'); 
        document.getElementById('quick-entry-form-container').removeEventListener('input', handleModalInputChange);
    }

    async function saveQuickEntryData() {
        const userName = quickEntryModal.dataset.user;
        const date = modalDatePicker.value;
        if (!userName || !date) {
            UI.showNotification("Could not save. User or date is missing.", "error");
            return;
        }

        const userId = createIdFromName(userName);
        const monthId = date.substring(0, 7);
        const docRef = doc(db, "monthlyReports", `${userId}-${monthId}`);
        
        let changesMade = 0;
        const batch = writeBatch(db);
        const payloadToMerge = {
            userId: userId,
            userName: userName,
            month: monthId,
            data: {}
        };

        for (const mode in modalChanges) {
            for (const client in modalChanges[mode]) {
                const clientKey = client === 'Total Files (Validator)' ? 'unassigned' : createIdFromName(client);
                
                for (const type in modalChanges[mode][client]) {
                    const value = modalChanges[mode][client][type];
                    let oldValue = 0;

                    if (client === 'Total Files (Validator)') {
                        oldValue = masterData[userId]?.unassigned?.[date]?.files || 0;
                    } else {
                        oldValue = masterData[userId]?.[clientKey]?.[date]?.modes?.[mode]?.[type] || 0;
                    }

                    if (value !== oldValue) {
                        changesMade++;
                        
                        if (!payloadToMerge.data[clientKey]) payloadToMerge.data[clientKey] = {};
                        if (!payloadToMerge.data[clientKey][date]) payloadToMerge.data[clientKey][date] = {};

                        if (client === 'Total Files (Validator)') {
                            payloadToMerge.data[clientKey][date][type] = value;
                        } else {
                            if (!payloadToMerge.data[clientKey][date].modes) payloadToMerge.data[clientKey][date].modes = {};
                            if (!payloadToMerge.data[clientKey][date].modes[mode]) payloadToMerge.data[clientKey][date].modes[mode] = {};
                            payloadToMerge.data[clientKey][date].modes[mode][type] = value;
                        }
                        
                        const logRef = doc(collection(db, "auditLog"));
                        batch.set(logRef, {
                            user: currentUser.displayName,
                            action: `Updated ${mode} ${type} for ${client} on ${date} from ${oldValue} to ${value} via Quick Entry.`,
                            timestamp: serverTimestamp()
                        });
                    }
                }
            }
        }
        
        closeQuickEntryModal();

        if (changesMade > 0) {
            try {
                batch.set(docRef, payloadToMerge, { merge: true });
                await batch.commit();
                
                for (const clientKey in payloadToMerge.data) {
                    for (const dateKey in payloadToMerge.data[clientKey]) {
                        if (!masterData[userId]) masterData[userId] = {};
                        if (!masterData[userId][clientKey]) masterData[userId][clientKey] = {};
                        if (!masterData[userId][clientKey][dateKey]) masterData[userId][clientKey][dateKey] = {};

                        const sourceData = payloadToMerge.data[clientKey][dateKey];
                        const targetData = masterData[userId][clientKey][dateKey];

                        if (sourceData.modes) {
                            if (!targetData.modes) targetData.modes = {};
                            for (const modeKey in sourceData.modes) {
                                if (!targetData.modes[modeKey]) targetData.modes[modeKey] = {};
                                Object.assign(targetData.modes[modeKey], sourceData.modes[modeKey]);
                            }
                        }
                        if (sourceData.files !== undefined) {
                            targetData.files = sourceData.files;
                        }
                    }
                }

                renderTableForUser(userName);
                updateAllSummaries();
                updateAnalyticsView();
                UI.showNotification(`${changesMade} value(s) saved successfully!`, 'success');
            } catch (error) {
                console.error("Batch save failed:", error);
                UI.showNotification("Error: Changes failed to save. Please check permissions.", "error");
            }
        } else {
            UI.showNotification('No changes were made.', 'success');
        }
    }

    clientSearchInput.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase();
        const clientRows = document.querySelectorAll('.client-row');
        const selectedMode = modalModeSelect.value;
        clientRows.forEach(row => {
            const clientName = row.dataset.clientName;
            const isTotalFilesRow = row.dataset.clientId === 'Total Files (Validator)';
            let isVisibleByMode = true;
            if (isTotalFilesRow && !(selectedMode === 'validator' || selectedMode === 'both')) { isVisibleByMode = false; }
            const isVisibleBySearch = clientName.includes(searchTerm);
            if (isVisibleByMode && isVisibleBySearch) { row.style.display = 'grid'; } else { row.style.display = 'none'; }
        });
    });

    closeModalBtn.addEventListener('click', closeQuickEntryModal);
    saveAllModalBtn.addEventListener('click', saveQuickEntryData);

    function openConfirmationModal(title, message, onConfirm) {
        document.getElementById('confirmation-title').textContent = title;
        document.getElementById('confirmation-message').textContent = message;
        const confirmBtn = document.getElementById('confirm-action-btn');
        const cancelBtn = document.getElementById('cancel-confirmation-btn');
        const newConfirmBtn = confirmBtn.cloneNode(true);
        confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
        newConfirmBtn.addEventListener('click', () => { onConfirm(); closeConfirmationModal(); });
        cancelBtn.onclick = closeConfirmationModal;
        confirmationModal.classList.add('show');
    }

    function closeConfirmationModal() { confirmationModal.classList.remove('show'); }

    async function openNotesModal(userName, date) {
        const userId = createIdFromName(userName);
        const noteId = `${userId}-${date}`;
        notesModal.dataset.noteId = noteId; notesModal.dataset.user = userName; notesModal.dataset.date = date;
        document.getElementById('notes-modal-subtitle').textContent = `For ${userName} on ${new Date(date + 'T00:00:00Z').toLocaleDateString()}`;
        notesTextarea.value = '';
        const noteRef = doc(db, "notes", noteId);
        const noteSnap = await getDoc(noteRef);
        if (noteSnap.exists()) { notesTextarea.value = noteSnap.data().note; }
        notesModal.classList.add('show');
    }

    function closeNotesModal() { notesModal.classList.remove('show'); }

    async function saveNote() {
        const { noteId, user, date } = notesModal.dataset;
        const noteText = notesTextarea.value.trim();
        if (!noteId) return;
        const noteRef = doc(db, "notes", noteId);
        try {
            await setDoc(noteRef, { note: noteText, user: user, date: date, lastUpdated: serverTimestamp() }, { merge: true });
            UI.showNotification("Note saved successfully!", "success");
            closeNotesModal();
        } catch (error) { console.error("Error saving note:", error); UI.showNotification("Failed to save note.", "error"); }
    }

    closeNotesModalBtn.addEventListener('click', closeNotesModal);
    saveNotesBtn.addEventListener('click', saveNote);

    async function saveTimeSettings() {
        const newTimeConfig = { reviewer: { average: 0, clients: {} }, validator: { average: 0, clients: {} }, both: { average: 0, clients: {} } };
        document.querySelectorAll('.avg-time-input').forEach(input => { const mode = input.dataset.mode; if (newTimeConfig[mode]) newTimeConfig[mode].average = parseFloat(input.value) || 0; });
        document.querySelectorAll('.time-input').forEach(input => { if (input.value) { const mode = input.dataset.mode; const client = input.dataset.client; if (newTimeConfig[mode]) newTimeConfig[mode].clients[client] = parseFloat(input.value); } });
        try {
            await setDoc(doc(db, "config", "time"), newTimeConfig);
            timeConfig = newTimeConfig;
            UI.showNotification("Time settings saved successfully!", "success");
            updateAllSummaries(); updateAnalyticsView();
        } catch (error) { console.error("Error saving time settings:", error); UI.showNotification("Error saving time settings.", "error"); }
    }

    function handleDeleteMonthData() {
        const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric', timeZone: 'UTC' });
        openConfirmationModal("Delete All Data for " + monthName + "?", "This is irreversible. All user entries for the current month will be permanently deleted.", async () => {
            const monthId = `${currentDate.getUTCFullYear()}-${String(currentDate.getUTCMonth() + 1).padStart(2, '0')}`;
            const q = query(collection(db, "monthlyReports"), where("month", "==", monthId));
            try {
                const snapshot = await getDocs(q);
                const batch = writeBatch(db);
                snapshot.forEach(doc => { batch.delete(doc.ref); });
                const logRef = doc(collection(db, "auditLog"));
                batch.set(logRef, { user: currentUser.displayName, action: `Deleted all data for month ${monthId}.`, timestamp: serverTimestamp() });
                await batch.commit();
                masterData = {};
                document.querySelectorAll('.tab-pane[data-rendered="true"]').forEach(p => { p.innerHTML = ''; p.dataset.rendered = 'false'; });
                updateAllSummaries(); updateAnalyticsView();
                UI.showNotification(`All data for ${monthName} has been deleted.`, "success");
            } catch (error) { console.error("Error deleting month data:", error); UI.showNotification("Failed to delete month data.", "error"); }
        }
        );
    }

    function calculateAnalyticsData(selectedUser, monthId, selectedMode) {
        if (isUserAdmin()) {
            return calculateAnalyticsForAdmin(selectedUser, monthId, selectedMode);
        } else {
            return calculateAnalyticsForUser(monthId, selectedMode);
        }
    }

    function calculateAnalyticsForAdmin(selectedUser, monthId, selectedMode) {
        const usersToProcess = selectedUser === 'Whole Team' ? userNames : [selectedUser];
        const modesToProcess = selectedMode === 'all' ? MODES : [selectedMode];
        let totalFiles = 0, totalErrors = 0, totalMinutes = 0;
        const clientFiles = {}; const dailyFiles = {};
        const datesForMonth = getDatesForMonth(new Date(monthId + '-02T00:00:00Z'));
        datesForMonth.forEach(date => { dailyFiles[date] = 0; });

        usersToProcess.forEach(userName => {
            const userId = createIdFromName(userName);
            const userData = masterData[userId] || {};
            clients.forEach(client => {
                const clientId = createIdFromName(client);
                if (!clientFiles[client]) clientFiles[client] = 0;
                if (userData[clientId]) {
                    datesForMonth.forEach(date => {
                        modesToProcess.forEach(mode => {
                            const dayData = userData[clientId][date]?.modes?.[mode];
                            if (dayData) {
                                const files = dayData.files || 0;
                                totalFiles += files; totalErrors += dayData.errors || 0; clientFiles[client] += files; dailyFiles[date] += files;
                                const modeConfig = timeConfig[mode] || timeConfig.reviewer;
                                const timePerFile = modeConfig.clients?.[client] || modeConfig.average;
                                totalMinutes += files * timePerFile;
                            }
                        });
                    });
                }
            });
            if (modesToProcess.includes('validator') || modesToProcess.includes('both') || selectedMode === 'all') {
                datesForMonth.forEach(date => {
                    const files = userData.unassigned?.[date]?.files || 0;
                    if (files > 0) {
                        totalFiles += files;
                        if (!clientFiles['Total Files (Validator)']) clientFiles['Total Files (Validator)'] = 0;
                        clientFiles['Total Files (Validator)'] += files; dailyFiles[date] += files;
                        const timePerFile = timeConfig.validator.average;
                        totalMinutes += files * timePerFile;
                    }
                });
            }
        });
        const lineChartLabels = datesForMonth.map(d => new Date(d + 'T00:00:00Z').getUTCDate());
        const lineChartData = datesForMonth.map(d => dailyFiles[d] || 0);
        return { totalFiles, totalErrors, totalMinutes, clientFiles, lineChartLabels, lineChartData };
    }

    function calculateAnalyticsForUser(monthId, selectedMode) {
        const usersToProcess = currentUser ? [currentUser.displayName] : [];
        let totalFiles = 0, totalErrors = 0;
        const dailyFiles = {};
        const datesForMonth = getDatesForMonth(new Date(monthId + '-02T00:00:00Z'));
        datesForMonth.forEach(date => { dailyFiles[date] = 0; });

        usersToProcess.forEach(userName => {
            const userId = createIdFromName(userName);
            const userSummary = publicSummaryData[userId];
            if (userSummary && userSummary.dailyData) {
                datesForMonth.forEach(date => {
                    if (userSummary.dailyData[date]) {
                        const dayData = userSummary.dailyData[date];
                        const modesToProcess = selectedMode === 'all' ? MODES : [selectedMode];
                        let filesForDay = 0;
                        let errorsForDay = 0;
                        modesToProcess.forEach(m => {
                            filesForDay += dayData[m]?.files || 0;
                            errorsForDay += dayData[m]?.errors || 0;
                        });
                        totalFiles += filesForDay;
                        totalErrors += errorsForDay;
                        dailyFiles[date] += filesForDay;
                    }
                });
            }
        });

        const lineChartLabels = datesForMonth.map(d => new Date(d + 'T00:00:00Z').getUTCDate());
        const lineChartData = datesForMonth.map(d => dailyFiles[d] || 0);
        return { totalFiles, totalErrors, totalMinutes: 0, clientFiles: {}, lineChartLabels, lineChartData };
    }

    function updateAnalyticsView() {
        const userSelect = document.getElementById('analytics-user-select');
        const monthPicker = document.getElementById('analytics-month-picker');
        const modeSelect = document.getElementById('analytics-mode-select');
        if (!monthPicker || !modeSelect) return;
        const selectedUser = isUserAdmin() ? userSelect.value : currentUser.displayName;
        const selectedMonth = monthPicker.value;
        const selectedMode = modeSelect.value;
        if (!selectedMonth) return;

        const data = calculateAnalyticsData(selectedUser, selectedMonth, selectedMode);
        UI.updateAnalyticsDOM(data, isUserAdmin());
        UI.renderAnalyticsCharts(charts, data, isUserAdmin(), selectedMonth);

        if (isUserAdmin()) {
            const attendanceData = calculateAttendanceData(selectedMonth);
            UI.renderAttendanceLog(document.getElementById('attendance-table-container'), attendanceData);
            const exportBtn = document.getElementById('export-attendance-btn');
            if(exportBtn){
                const newExportBtn = exportBtn.cloneNode(true); // a trick to remove old listeners
                exportBtn.parentNode.replaceChild(newExportBtn, exportBtn);
                newExportBtn.addEventListener('click', () => exportAttendanceToCSV(selectedMonth));
            }
        }
    }

    function calculateAttendanceData(monthId) {
        const dates = getDatesForMonth(new Date(monthId + '-02T00:00:00Z'));
        const userAttendance = {};
        const userTotals = {};

        userNames.forEach(userName => {
            const userId = createIdFromName(userName);
            userAttendance[userName] = {};
            userTotals[userName] = 0;
            const userData = masterData[userId] || {};

            dates.forEach(date => {
                let hasData = false;
                if (leaveData[userName] && leaveData[userName][date]) {
                    userAttendance[userName][date] = leaveData[userName][date]; // Mark as leave type
                    return; // Skip further checks for this day
                }

                for (const clientId in userData) {
                    const dateData = userData[clientId][date];
                    if (dateData) {
                        if (clientId === 'unassigned' && (dateData.files || 0) > 0) {
                            hasData = true;
                            break;
                        }
                        if (dateData.modes) {
                            for (const mode in dateData.modes) {
                                if ((dateData.modes[mode].files || 0) > 0) {
                                    hasData = true;
                                    break;
                                }
                            }
                        }
                    }
                    if (hasData) break;
                }
                userAttendance[userName][date] = hasData;
                if (hasData) {
                    userTotals[userName]++;
                }
            });
        });
        return { dates, userAttendance, userTotals };
    }

    function exportAttendanceToCSV(monthId) {
        const { dates, userAttendance, userTotals } = calculateAttendanceData(monthId);
        let csvContent = "data:text/csv;charset=utf-8,Team Member,";
        csvContent += dates.map(d => new Date(d + 'T00:00:00Z').getUTCDate()).join(',') + ',Total Present\r\n';

        userNames.forEach(userName => {
            let row = `"${userName}",`;
            row += dates.map(date => {
                const status = userAttendance[userName][date];
                if (status === true) return 'P';
                if (typeof status === 'string') return status.charAt(0);
                return 'A';
            }).join(',');
            row += `,${userTotals[userName]}\r\n`;
            csvContent += row;
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `attendance_log_${monthId}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    function openLeaveModal() {
        const userSelect = document.getElementById('leave-user-select');
        userSelect.innerHTML = userNames.map(name => `<option value="${name}">${name}</option>`).join('');
        document.getElementById('leave-date-picker').value = getTodayIST();
        leaveModal.classList.add('show');
    }

    function closeLeaveModal() {
        leaveModal.classList.remove('show');
    }

    async function saveLeave() {
        const userName = document.getElementById('leave-user-select').value;
        const date = document.getElementById('leave-date-picker').value;
        const leaveType = document.getElementById('leave-type-select').value;
        const monthId = date.substring(0, 7);
        const docId = `${createIdFromName(userName)}-${date}`;

        if (!userName || !date || !leaveType) {
            UI.showNotification("Please fill all leave fields.", "error");
            return;
        }

        try {
            const leaveRef = doc(db, "leaveTracker", docId);
            await setDoc(leaveRef, { userName, date, month: monthId, type: leaveType });

            if (!leaveData[userName]) leaveData[userName] = {};
            leaveData[userName][date] = leaveType;

            updateAnalyticsView();
            UI.showNotification(`${userName}'s leave marked for ${date}.`, "success");
            closeLeaveModal();
        } catch (error) {
            console.error("Error saving leave:", error);
            UI.showNotification("Failed to save leave.", "error");
        }
    }

    document.getElementById('close-leave-modal-btn')?.addEventListener('click', closeLeaveModal);
    document.getElementById('save-leave-btn')?.addEventListener('click', saveLeave);

    function updateLeaderboardView() {
        const today = new Date();
        const dayOfWeek = today.getUTCDay();
        const weekStart = new Date(today);
        weekStart.setUTCDate(today.getUTCDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1));
        const weeklyDates = Array.from({ length: 7 }, (_, i) => {
            const d = new Date(weekStart);
            d.setUTCDate(weekStart.getUTCDate() + i);
            return d.toISOString().split('T')[0];
        });

        const monthlyDates = getDatesForMonth(today);

        const weeklyData = calculateSummaryForPeriod(weeklyDates);
        const monthlyData = calculateSummaryForPeriod(monthlyDates);

        weeklyData.userData.sort((a, b) => b.files - a.files);
        monthlyData.userData.sort((a, b) => b.files - a.files);
        UI.populateLeaderboard('weekly-files-leaderboard', weeklyData.userData, 'files');
        UI.populateLeaderboard('monthly-files-leaderboard', monthlyData.userData, 'files');

        weeklyData.userData.sort((a, b) => (a.files > 0 ? a.errors / a.files : 999) - (b.files > 0 ? b.errors / b.files : 999));
        monthlyData.userData.sort((a, b) => (a.files > 0 ? a.errors / a.files : 999) - (b.files > 0 ? b.errors / b.files : 999));
        UI.populateLeaderboard('weekly-error-leaderboard', weeklyData.userData, 'errorRate');
        UI.populateLeaderboard('monthly-error-leaderboard', monthlyData.userData, 'errorRate');

    }

    function attachAnalyticsEventListeners() {
        const analyticsUserSelect = document.getElementById('analytics-user-select');
        if (analyticsUserSelect) analyticsUserSelect.addEventListener('change', updateAnalyticsView);
        document.getElementById('analytics-mode-select')?.addEventListener('change', updateAnalyticsView);

        document.getElementById('analytics-month-picker').addEventListener('change', () => {
            const picker = document.getElementById('analytics-month-picker');
            changeAndSyncMonth(picker.value);
        });
    }

    function attachTeamHubEventListeners() {
        document.getElementById('post-standup-btn')?.addEventListener('click', postStandup);
        document.getElementById('post-kudos-btn')?.addEventListener('click', postKudos);

        const standupQuery = query(collection(db, "standups"), orderBy("timestamp", "desc"), limit(20));
        onSnapshot(standupQuery, (snapshot) => {
            UI.displayStandupPosts(document.getElementById('standup-posts-container'), snapshot);
        });

        const kudosQuery = query(collection(db, "kudos"), orderBy("timestamp", "desc"), limit(20));
        onSnapshot(kudosQuery, (snapshot) => {
            UI.displayKudosPosts(document.getElementById('kudos-posts-container'), snapshot);
        });
    }

    async function postStandup() {
        const input = document.getElementById('standup-input');
        const message = input.value.trim();
        if (message && currentUser) {
            await addDoc(collection(db, 'standups'), {
                author: currentUser.displayName,
                message: message,
                timestamp: serverTimestamp()
            });
            input.value = '';
        }
    }

    async function postKudos() {
        const recipient = document.getElementById('kudos-user-select').value;
        const input = document.getElementById('kudos-input');
        const message = input.value.trim();
        if (message && recipient && currentUser) {
            await addDoc(collection(db, 'kudos'), {
                author: currentUser.displayName,
                recipient: recipient,
                message: message,
                timestamp: serverTimestamp()
            });
            input.value = '';
        }
    }

    backToTopButton.onclick = () => { window.scrollTo({ top: 0, behavior: 'smooth' }); };
    window.onscroll = () => {
        if (document.body.scrollTop > 100 || document.documentElement.scrollTop > 100) {
            backToTopButton.classList.add('show');
        } else {
            backToTopButton.classList.remove('show');
        }
    };
});

