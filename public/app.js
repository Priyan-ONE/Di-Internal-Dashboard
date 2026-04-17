import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  collection,
  query,
  where,
  getDocs,
  addDoc,
  serverTimestamp,
  limit,
  orderBy,
  deleteDoc,
  writeBatch,
  updateDoc
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

import * as UI from "./ui.js?v=2";

document.addEventListener("DOMContentLoaded", () => {
  // ------------------------------
  // GLOBAL STATE
  // ------------------------------
  let userNames = [];
  let userEmails = {};
  let clients = [];
  let adminUsers = [];
  let masterData = {};
  let publicSummaryData = {};
  let leaveData = {};
  let currentUser = null;

  const MODES = ["reviewer", "validator", "both"];

  let timeConfig = {
    reviewer: { average: 3, clients: {} },
    validator: { average: 1.5, clients: {} },
    both: { average: 4, clients: {} }
  };

  let currentDate = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
  );

  let monthlyGoal = 1000;
  let weeklyGoal = 250;

  let charts = {
    daily: null,
    weekly: null,
    monthly: null,
    analyticsPie: null,
    analyticsLine: null
  };

  let debounceTimers = {};
  let dataListeners = [];
  let modalChanges = {};
  let moveDateContext = { user: null };

  // ------------------------------
  // DOM REFERENCES
  // ------------------------------
  const loadingSpinner = document.getElementById("loading-spinner");
  const loginScreen = document.getElementById("login-screen");
  const loginBtn = document.getElementById("login-btn");
  const goBackBtn = document.getElementById("go-back-btn");
  const mainContent = document.getElementById("main-content");
  const loginTitle = document.getElementById("login-title");
  const loginMessage = document.getElementById("login-message");

  const quickEntryModal = document.getElementById("quick-entry-modal");
  const modalDatePicker = document.getElementById("modal-date-picker");
  const modalModeSelect = document.getElementById("modal-mode-select");
  const clientSearchInput = document.getElementById("client-search-input");
  const quickEntryFormContainer = document.getElementById(
    "quick-entry-form-container"
  );
  const closeModalBtn = document.getElementById("close-modal-btn");
  const saveAllModalBtn = document.getElementById("save-all-modal-btn");

  const moveDateModal = document.getElementById("move-date-modal");
  const moveDateFromInput = document.getElementById("move-date-from");
  const moveDateToInput = document.getElementById("move-date-to");
  const moveDateCancelBtn = document.getElementById("move-date-cancel");
  const moveDateConfirmBtn = document.getElementById("move-date-confirm");
  const moveDateDescription = document.getElementById("move-date-description");

  const notesModal = document.getElementById("notes-modal");
  const notesTextarea = document.getElementById("notes-textarea");
  const notesSubtitle = document.getElementById("notes-modal-subtitle");
  const closeNotesModalBtn = document.getElementById("close-notes-modal-btn");
  const saveNotesBtn = document.getElementById("save-notes-btn");

  const leaveModal = document.getElementById("leave-modal");
  const leaveUserSelect = document.getElementById("leave-user-select");
  const leaveDatePicker = document.getElementById("leave-date-picker");
  const leaveTypeSelect = document.getElementById("leave-type-select");
  const closeLeaveModalBtn = document.getElementById("close-leave-modal-btn");
  const saveLeaveBtn = document.getElementById("save-leave-btn");

  const tabsContainer = document.getElementById("tabs");
  const tabContent = document.getElementById("tab-content");

  // ------------------------------
  // FIREBASE CONFIG
  // ------------------------------
  const firebaseConfig = {
  apiKey: "AIzaSyDKSG_MLIWrtjyYxAG7C-YnZ5Ze86x1HEs",
  authDomain: "team-nethra-new-b40bd.firebaseapp.com",
  projectId: "team-nethra-new-b40bd",
  storageBucket: "team-nethra-new-b40bd.firebasestorage.app",
  messagingSenderId: "70563131113",
  appId: "1:70563131113:web:8ac2ed3efd703260c38a78"
  };

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);

  // ------------------------------
  // HELPERS
  // ------------------------------
  const createIdFromName = (name) =>
    name ? name.replace(/[^a-zA-Z0-9]/g, "-") : "";

  const isUserAdmin = () =>
    currentUser && (currentUser.displayName === "Priyanshu Pathak" || adminUsers.includes(currentUser.displayName));

  function getTodayIST() {
    const now = new Date(
      new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
    );
    return now.toISOString().split("T")[0];
  }

  function getDatesForMonth(date) {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    const numDays = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return Array.from(
      { length: numDays },
      (_, i) =>
        `${year}-${String(month + 1).padStart(2, "0")}-${String(
          i + 1
        ).padStart(2, "0")}`
    );
  }

  function getDatesBetween(startDateStr, endDateStr) {
    const dates = [];
    if (!startDateStr || !endDateStr) return dates;

    const [sy, sm, sd] = startDateStr.split("-").map(Number);
    const [ey, em, ed] = endDateStr.split("-").map(Number);

    let current = new Date(Date.UTC(sy, sm - 1, sd));
    const end = new Date(Date.UTC(ey, em - 1, ed));
    if (current > end) return [];

    while (current <= end) {
      dates.push(current.toISOString().split("T")[0]);
      current.setUTCDate(current.getUTCDate() + 1);
    }
    return dates;
  }

  // Build Summary Pane (Daily/Weekly/Monthly)
  function buildSummaryPane() {
    const summarySection = document.getElementById("Summary");
    if (!summarySection) return;

    summarySection.innerHTML = `
      <div class="space-y-5 fade-in">
        <div class="flex items-center gap-3 mb-1">
          <div class="w-9 h-9 rounded-xl flex items-center justify-center"
               style="background:linear-gradient(135deg,rgba(91,141,238,0.2),rgba(140,101,247,0.15));border:1px solid rgba(91,141,238,0.2);">
            <svg class="w-4 h-4 text-[#5b8dee]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
            </svg>
          </div>
          <div>
            <h1 class="text-xl font-bold text-[#e2e2f0]">Summary</h1>
            <p class="text-xs text-[#6b6b8a]">Daily, weekly and monthly performance overview</p>
          </div>
        </div>
        <div class="grid gap-5 lg:grid-cols-3">
          <section class="glass-card-static p-5 rounded-2xl lg:col-span-1">
            <p class="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-[#5b8dee] mb-1">Today</p>
            <h2 class="text-base font-semibold text-[#e2e2f0] mb-0.5">Daily Summary</h2>
            <p class="text-xs text-[#6b6b8a] mb-4">Per-user performance for a date</p>
            <div class="space-y-2 mb-4">
              <input id="date-search" type="date" class="input-sm block w-full"/>
              <select id="daily-mode-select" class="input-sm block w-full">
                <option value="all">All Modes</option><option value="reviewer">Reviewer</option>
                <option value="validator">Validator</option><option value="both">Both</option>
              </select>
            </div>
            <div class="flex items-center justify-between mb-3">
              <div>
                <p class="text-[0.68rem] text-[#6b6b8a] uppercase tracking-wide">Est. Time</p>
                <p id="daily-total-time" class="text-xl font-bold text-[#5b8dee]">0h 0m</p>
              </div>
              <button id="export-daily" class="btn-ghost text-xs">Export CSV</button>
            </div>
            <div class="table-wrapper mb-4" style="max-height:200px;overflow-y:auto;">
              <table id="daily-summary-table" class="summary-table"></table>
            </div>
            <div style="height:160px; position:relative;"><canvas id="daily-chart"></canvas></div>
          </section>

          <section class="glass-card-static p-5 rounded-2xl lg:col-span-2">
            <div class="flex items-start justify-between mb-4 gap-4 flex-wrap">
              <div>
                <p class="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-[#34d399] mb-1">This Week</p>
                <h2 class="text-base font-semibold text-[#e2e2f0]">Weekly Summary</h2>
                <p class="text-xs text-[#6b6b8a] mt-0.5">Compare teammates across a date range</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <input id="week-start-date" type="date" class="input-sm"/>
                <span class="text-[#6b6b8a] text-xs">to</span>
                <input id="week-end-date" type="date" class="input-sm"/>
                <select id="weekly-mode-select" class="input-sm">
                  <option value="all">All Modes</option><option value="reviewer">Reviewer</option>
                  <option value="validator">Validator</option><option value="both">Both</option>
                </select>
              </div>
            </div>
            <div class="flex items-center justify-between mb-3">
              <div>
                <p class="text-[0.68rem] text-[#6b6b8a] uppercase tracking-wide">Est. Time</p>
                <p id="weekly-total-time" class="text-xl font-bold text-[#34d399]">0h 0m</p>
              </div>
              <button id="export-weekly" class="btn-ghost text-xs">Export CSV</button>
            </div>
            <div class="grid md:grid-cols-2 gap-4">
              <div class="table-wrapper" style="max-height:220px;overflow-y:auto;">
                <table id="weekly-summary-table" class="summary-table"></table>
              </div>
              <div style="height:220px; position:relative;"><canvas id="weekly-chart"></canvas></div>
            </div>
          </section>

          <section class="glass-card-static p-5 rounded-2xl lg:col-span-3">
            <div class="flex items-start justify-between mb-4 gap-4 flex-wrap">
              <div>
                <p class="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-[#8c65f7] mb-1">This Month</p>
                <h2 class="text-base font-semibold text-[#e2e2f0]">Monthly Summary</h2>
                <p class="text-xs text-[#6b6b8a] mt-0.5">Goal tracking and error rate overview</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <input id="month-search" type="month" class="input-sm"/>
                <select id="monthly-mode-select" class="input-sm">
                  <option value="all">All Modes</option><option value="reviewer">Reviewer</option>
                  <option value="validator">Validator</option><option value="both">Both</option>
                </select>
              </div>
            </div>
            <div class="flex items-center justify-between mb-3">
              <div>
                <p class="text-[0.68rem] text-[#6b6b8a] uppercase tracking-wide">Est. Time</p>
                <p id="monthly-total-time" class="text-xl font-bold text-[#8c65f7]">0h 0m</p>
              </div>
              <button id="export-monthly" class="btn-ghost text-xs">Export CSV</button>
            </div>
            <div class="grid md:grid-cols-2 gap-4">
              <div class="table-wrapper" style="max-height:240px;overflow-y:auto;">
                <table id="monthly-summary-table" class="summary-table"></table>
              </div>
              <div style="height:240px; position:relative;"><canvas id="monthly-chart"></canvas></div>
            </div>
          </section>
        </div>
      </div>
    `;
  }
  // ------------------------------
  // AUTH FLOW
  // ------------------------------
  onAuthStateChanged(auth, async (user) => {
    loadingSpinner.style.display = "flex";

    if (user) {
      // Check if user is allowed
      const adminsDocRef = doc(db, "config", "admins");
      const adminsDocSnap = await getDoc(adminsDocRef);
      const adminsData = adminsDocSnap.exists()
        ? adminsDocSnap.data()
        : { names: [] };

      const authorizedEmailList = adminsData.names
        ? adminsData.names
        : [];

      if (authorizedEmailList.includes(user.email)) {
        currentUser = user;

        loginTitle.textContent = "Success!";
        loginTitle.classList.remove("text-red-600");
        loginTitle.classList.add("text-green-400");
        loginMessage.textContent = `Welcome, ${user.displayName}. Loading dashboard…`;
        loginBtn.style.display = "none";

        await loadConfig();

        const userNameEl = document.getElementById("user-name");
        const userPhotoEl = document.getElementById("user-photo");
        if (userNameEl) userNameEl.textContent = user.displayName || "User";
        // Sync sidebar name
        const sidebarNameEl = document.getElementById("sidebar-user-name");
        if (sidebarNameEl) sidebarNameEl.textContent = user.displayName || "User";
        if (userPhotoEl) {
          userPhotoEl.src =
            user.photoURL ||
            "https://placehold.co/32x32/E0E7FF/4338CA?text=U";
        }

        // Ensure monthlyReports doc exists for current user & month
        const monthId = `${currentDate.getFullYear()}-${String(
          currentDate.getMonth() + 1
        ).padStart(2, "0")}`;
        const userId = createIdFromName(user.displayName);
        const docRef = doc(db, "monthlyReports", `${userId}-${monthId}`);
        await setDoc(
          docRef,
          { userId, userName: user.displayName, month: monthId },
          { merge: true }
        );

        // Show app
        loginScreen.classList.add("hidden");
        mainContent.classList.remove("hidden");

        // Build Summary pane HTML
        buildSummaryPane();

        await loadInitialData();

        loadingSpinner.style.display = "none";
      } else {
        loginTitle.textContent = "Access Denied";
        loginTitle.classList.remove("text-green-400");
        loginTitle.classList.add("text-red-500");
        loginMessage.textContent = `Your account (${user.email}) is not authorized.`;
        loginBtn.style.display = "none";
        goBackBtn.classList.remove("hidden");
        loadingSpinner.style.display = "none";
      }
    } else {
      currentUser = null;
      UI.resetUIForLogout(
        loginTitle,
        loginMessage,
        loginBtn,
        goBackBtn,
        loginScreen,
        mainContent
      );
      loadingSpinner.style.display = "none";
    }
  });

  loginBtn.addEventListener("click", async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error("Login failed:", err);
      UI.showNotification("Login failed. Please try again.", "error");
      UI.resetUIForLogout(
        loginTitle,
        loginMessage,
        loginBtn,
        goBackBtn,
        loginScreen,
        mainContent
      );
    }
  });

  goBackBtn.addEventListener("click", () => signOut(auth));

  // Header sign-out button
  const logoutTriggerEl = document.getElementById("logout-trigger");
  if (logoutTriggerEl) logoutTriggerEl.addEventListener("click", () => signOut(auth));

  // ------------------------------
  // CONFIG LOAD & SAVE
  // ------------------------------
  async function loadConfig() {
    const [usersDoc, clientsDoc, adminsDoc, timeDoc] = await Promise.all([
      getDoc(doc(db, "config", "users")),
      getDoc(doc(db, "config", "clients")),
      getDoc(doc(db, "config", "admins")),
      getDoc(doc(db, "config", "time"))
    ]);

    const usersData = usersDoc.exists()
      ? usersDoc.data()
      : { names: [], emails: {} };

    userNames =
      usersData.names && usersData.names.length
        ? usersData.names
        : ["Priyanshu Pathak", "Nethra V Prameya"];

    userEmails = usersData.emails || {};

    clients = clientsDoc.exists()
      ? clientsDoc.data().names
      : ["Bridge Port", "CONCORDIA HS & CLG", "NOVA CLG & HS"];

    adminUsers = adminsDoc.exists()
      ? adminsDoc.data().names
      : ["Priyanshu Pathak"];

    if (timeDoc.exists()) {
      const fetched = timeDoc.data();
      timeConfig.reviewer = { ...timeConfig.reviewer, ...fetched.reviewer };
      timeConfig.validator = { ...timeConfig.validator, ...fetched.validator };
      timeConfig.both = { ...timeConfig.both, ...fetched.both };
    }
  }

  async function updateConfigList(listName, newList, itemName = "", action) {
    try {
      await setDoc(doc(db, "config", listName), { names: newList });
      const title =
        listName.charAt(0).toUpperCase() + listName.slice(1, -1);
      let msg = `${title} list updated.`;

      if (action === "added") msg = `${title} '${itemName}' added.`;
      if (action === "removed") msg = `${title} '${itemName}' removed.`;

      UI.showNotification(msg, "success");

      await loadConfig();
      generateUserTabsAndPanes();
    } catch (err) {
      console.error(`Error updating ${listName}:`, err);
      UI.showNotification(
        `Permission Denied: Could not modify ${listName} list.`,
        "error"
      );
    }
  }

  async function saveUserEmailChanges() {
    const listEl = document.getElementById("user-email-list");
    if (!listEl) return;

    listEl.querySelectorAll(".user-email-row").forEach((row) => {
      const name = row.dataset.name;
      const emailInput = row.querySelector(".user-email-input");
      if (!name || !emailInput) return;

      const email = emailInput.value.trim();
      if (email) userEmails[name] = email;
      else delete userEmails[name];
    });

    try {
      await setDoc(
        doc(db, "config", "users"),
        { names: userNames, emails: userEmails },
        { merge: true }
      );
      UI.showNotification("User & email changes saved.", "success");
      await loadConfig();
      UI.reRenderUserEmailList(
        document.getElementById("user-email-list"),
        userNames,
        userEmails
      );
    } catch (err) {
      console.error("Error updating user emails:", err);
      UI.showNotification("Could not save user changes.", "error");
    }
  }

  // ------------------------------
  // INITIAL DATA LOAD
  // ------------------------------
  async function loadInitialData() {
    generateUserTabsAndPanes();
    initializeSummaryPickers();
    await fetchAndRenderMonthData();
    await Promise.all([loadGoal("monthly"), loadGoal("weekly")]);
    setupAuditLogListener();
    attachGlobalListeners();
  }

  function changeAndSyncMonth(monthString) {
    if (!monthString) return;
    const [year, month] = monthString.split("-").map(Number);
    currentDate = new Date(Date.UTC(year, month - 1, 2));
    const newMonthValue = `${year}-${String(month).padStart(2, "0")}`;

    const monthSearch = document.getElementById("month-search");
    const analyticsMonthPicker = document.getElementById(
      "analytics-month-picker"
    );
    if (monthSearch) monthSearch.value = newMonthValue;
    if (analyticsMonthPicker) analyticsMonthPicker.value = newMonthValue;

    const dateSearchInput = document.getElementById("date-search");
    if (dateSearchInput) dateSearchInput.value = `${newMonthValue}-01`;

    const weekStartDate = document.getElementById("week-start-date");
    const weekEndDate = document.getElementById("week-end-date");
    if (weekStartDate && weekEndDate) {
      const first = new Date(Date.UTC(year, month - 1, 1));
      const dayOfWeek = first.getUTCDay();
      const firstMonday = new Date(first);
      firstMonday.setUTCDate(
        first.getUTCDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1)
      );
      const endOfWeek = new Date(firstMonday);
      endOfWeek.setUTCDate(firstMonday.getUTCDate() + 6);
      weekStartDate.value = firstMonday.toISOString().split("T")[0];
      weekEndDate.value = endOfWeek.toISOString().split("T")[0];
    }

    fetchAndRenderMonthData();
  }

  // ------------------------------
  // DATA FETCHING & REALTIME LISTENERS
  // ------------------------------
  async function fetchAndRenderMonthData() {
    // clear old listeners
    dataListeners.forEach((unsub) => unsub && unsub());
    dataListeners = [];

    const monthId = `${currentDate.getUTCFullYear()}-${String(
      currentDate.getUTCMonth() + 1
    ).padStart(2, "0")}`;

    const prevMonthDate = new Date(currentDate);
    prevMonthDate.setUTCMonth(prevMonthDate.getUTCMonth() - 1);
    const prevMonthId = `${prevMonthDate.getUTCFullYear()}-${String(
      prevMonthDate.getUTCMonth() + 1
    ).padStart(2, "0")}`;

    masterData = {};
    publicSummaryData = {};
    leaveData = {};

    // Reset user panes
    document
      .querySelectorAll('.tab-pane[data-rendered="true"]')
      .forEach((pane) => {
        pane.innerHTML = "";
        pane.dataset.rendered = "false";
      });

    // Load leave for current + prev month
    const leaveQ = query(
      collection(db, "leaveTracker"),
      where("month", "in", [monthId, prevMonthId])
    );
    const leaveSnap = await getDocs(leaveQ);
    leaveSnap.forEach((d) => {
      const data = d.data();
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

    const psRef = doc(db, "publicSummaries", monthId);
    const prevPsRef = doc(db, "publicSummaries", prevMonthId);

    dataListeners.push(
      onSnapshot(psRef, (snap) => {
        currentMonthSummary = snap.exists() ? snap.data() : { isEmpty: true };
        mergeAndRender();
      })
    );
    dataListeners.push(
      onSnapshot(prevPsRef, (snap) => {
        prevMonthSummary = snap.exists() ? snap.data() : {};
        mergeAndRender();
      })
    );

    if (isUserAdmin()) {
      const processAdminSnapshot = (snapshot) => {
        if (snapshot.metadata.hasPendingWrites) return;
        let changed = false;

        snapshot.docChanges().forEach((change) => {
          if (change.type === "added" || change.type === "modified") {
            const docData = change.doc.data();
            const userId = docData.userId;
            if (!masterData[userId]) masterData[userId] = {};
            if (docData.data) {
              for (const clientKey in docData.data) {
                if (!masterData[userId][clientKey])
                  masterData[userId][clientKey] = {};
                Object.assign(
                  masterData[userId][clientKey],
                  docData.data[clientKey]
                );
              }
            }
            changed = true;
          }
        });

        if (changed) {
          const activeUserTab = document.querySelector(
            ".tab-btn.active[data-user-name]"
          );
          if (activeUserTab?.dataset.userName) {
            renderTableForUser(activeUserTab.dataset.userName);
          }
          updateAllSummaries();
          updateAnalyticsView();
          updateLeaderboardView();
        }
      };

      const currentQ = query(
        collection(db, "monthlyReports"),
        where("month", "==", monthId)
      );
      const prevQ = query(
        collection(db, "monthlyReports"),
        where("month", "==", prevMonthId)
      );

      dataListeners.push(onSnapshot(currentQ, processAdminSnapshot));
      dataListeners.push(onSnapshot(prevQ, processAdminSnapshot));
    }
  }

  // Write one cell to Firestore
  async function updateFirestoreData(
    user,
    client,
    date,
    type,
    mode,
    value,
    oldValue,
    inputElement
  ) {
    if (!currentUser) return;

    const userId = createIdFromName(user);
    const monthId = date.substring(0, 7);
    const docRef = doc(db, "monthlyReports", `${userId}-${monthId}`);

    const payload = {
      userId,
      userName: user,
      month: monthId,
      data: {}
    };

    const clientKey =
      client === "Total Files (Validator)" ? "unassigned" : createIdFromName(client);

    if (!payload.data[clientKey]) payload.data[clientKey] = {};
    if (!payload.data[clientKey][date]) payload.data[clientKey][date] = {};

    if (client === "Total Files (Validator)") {
      payload.data[clientKey][date][type] = value;
    } else {
      if (!payload.data[clientKey][date].modes)
        payload.data[clientKey][date].modes = {};
      if (!payload.data[clientKey][date].modes[mode])
        payload.data[clientKey][date].modes[mode] = {};
      payload.data[clientKey][date].modes[mode][type] = value;
    }

    try {
      await setDoc(docRef, payload, { merge: true });

      await addDoc(collection(db, "auditLog"), {
        user: currentUser.displayName,
        action: `Updated ${mode} ${type} for ${client} on ${date} from ${oldValue} to ${value}.`,
        timestamp: serverTimestamp()
      });

      if (inputElement) {
        const indicator =
          inputElement.parentElement.querySelector(".saving-indicator");
        if (indicator) {
          indicator.innerHTML =
            '<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-emerald-400" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" /></svg>';
          setTimeout(() => {
            indicator.innerHTML =
              '<svg class="animate-spin h-4 w-4 text-apple-sub/60" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.4 0 0 5.4 0 12h4z"></path></svg>';
            indicator.classList.remove("saving");
          }, 1500);
        }
      }
    } catch (err) {
      console.error("Error saving data:", err);
      UI.showNotification(
        `Failed to save data for ${user}. Permission denied or network issue.`,
        "error"
      );
    }
  }

  async function loadGoal(type) {
    const goalRef = doc(db, "goals", type);
    const snap = await getDoc(goalRef);
    if (snap.exists()) {
      const target = snap.data().fileTarget;
      if (type === "monthly") {
        monthlyGoal = target || 1000;
      } else if (type === "weekly") {
        weeklyGoal = target || 250;
      }
    }
  }

  async function saveGoal(newGoal, type) {
    const goalRef = doc(db, "goals", type);
    await setDoc(goalRef, { fileTarget: newGoal });
    if (type === "monthly") monthlyGoal = newGoal;
    if (type === "weekly") weeklyGoal = newGoal;

    UI.showNotification(
      `${type.charAt(0).toUpperCase() + type.slice(1)} goal updated to ${newGoal}.`,
      "success"
    );
    updateAllSummaries();
  }

  function setupAuditLogListener() {
    const qAudit = query(
      collection(db, "auditLog"),
      orderBy("timestamp", "desc"),
      limit(10)
    );
    onSnapshot(qAudit, (snapshot) => {
      const container = document.getElementById("audit-log");
      if (!container) return;
      container.innerHTML = "";
      snapshot.forEach((docSnap) => {
        const log = docSnap.data();
        const li = document.createElement("li");
        const timeString = log.timestamp
          ? log.timestamp.toDate().toLocaleTimeString()
          : "...";
        li.textContent = `[${timeString}] ${log.user} ${log.action}`;
        container.appendChild(li);
      });
    });
  }

  // ------------------------------
  // TABS & PANES
  // ------------------------------
  function generateUserTabsAndPanes() {
    const tabContentContainer = document.getElementById("tab-content");
    const summaryPane = document.getElementById("Summary");
    const analyticsPane = document.getElementById("Analytics");
    const leaderboardPane = document.getElementById("Leaderboard");
    const teamHubPane = document.getElementById("Team-Hub") || document.getElementById("Team-Hub".replace("-", ""));

    // Tabs header
    tabsContainer.innerHTML = "";

    const baseTabs = [
      { target: "Summary",     label: "Summary",
        icon: '<svg fill="none" stroke="currentColor" viewBox="0 0 24 24" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>' },
      { target: "Analytics",   label: "Analytics",
        icon: '<svg fill="none" stroke="currentColor" viewBox="0 0 24 24" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>' },
      { target: "Leaderboard", label: "Leaderboard",
        icon: '<svg fill="none" stroke="currentColor" viewBox="0 0 24 24" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>' },
      { target: "Team-Hub",    label: "Team Hub",
        icon: '<svg fill="none" stroke="currentColor" viewBox="0 0 24 24" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg>' }
    ];

    // Navigation section label
    const navLabel = document.createElement("div");
    navLabel.className = "sidebar-section-label";
    navLabel.textContent = "Navigation";
    tabsContainer.appendChild(navLabel);

    baseTabs.forEach((t, index) => {
      const btn = document.createElement("button");
      btn.className = "tab-btn";
      if (index === 0) btn.classList.add("active");
      btn.dataset.target = t.target;
      btn.innerHTML = '<span class="tab-icon">' + t.icon + '</span><span>' + t.label + '</span>';
      tabsContainer.appendChild(btn);
    });

    // Team Members label
    const membersLabel = document.createElement("div");
    membersLabel.className = "sidebar-section-label";
    membersLabel.textContent = "Team Members";
    tabsContainer.appendChild(membersLabel);

    const usersToShow = isUserAdmin()
      ? userNames
      : currentUser
      ? [currentUser.displayName]
      : [];

    usersToShow.forEach((userName) => {
      const userId = createIdFromName(userName);
      const btn = document.createElement("button");
      btn.className = "tab-btn";
      btn.dataset.target = userId;
      btn.dataset.userName = userName;
      const _initials = userName.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
      btn.innerHTML = '<span class="tab-icon" style="font-size:0.65rem;font-weight:700;">' + _initials + '</span><span>' + userName + '</span>';
      tabsContainer.appendChild(btn);

      let pane = document.getElementById(userId);
      if (!pane) {
        pane = document.createElement("section");
        pane.id = userId;
        pane.className = "tab-pane hidden";
        pane.dataset.rendered = "false";
        tabContentContainer.appendChild(pane);
      }
    });

    // Admin tab
    if (isUserAdmin()) {
      const adminBtn = document.createElement("button");
      adminBtn.className = "tab-btn";
      adminBtn.dataset.target = "Admin";
      // Admin section label
      const adminSectionLabel = document.createElement("div");
      adminSectionLabel.className = "sidebar-section-label";
      adminSectionLabel.textContent = "Admin";
      tabsContainer.appendChild(adminSectionLabel);
      adminBtn.innerHTML = '<span class="tab-icon" style="background:rgba(245,158,11,0.12);color:#f59e0b;font-size:0.8rem;">★</span><span style="color:#f59e0b;">Admin</span>';
      tabsContainer.appendChild(adminBtn);

      let adminPane = document.getElementById("Admin");
      if (!adminPane) {
        adminPane = document.createElement("section");
        adminPane.id = "Admin";
        adminPane.className = "tab-pane hidden";
        tabContentContainer.appendChild(adminPane);
      }

      adminPane.innerHTML = UI.getAdminPanelHTML(
        clients,
        adminUsers,
        timeConfig,
        MODES,
        userNames,
        userEmails,
        monthlyGoal,
        weeklyGoal,
        currentDate
      );
      attachAdminEventListeners();
    }

    // Analytics pane
    const currentMonthValue = `${currentDate.getFullYear()}-${String(
      currentDate.getMonth() + 1
    ).padStart(2, "0")}`;
    if (analyticsPane) {
      analyticsPane.innerHTML = UI.getAnalyticsPaneHTML(
        userNames,
        isUserAdmin(),
        MODES,
        currentMonthValue
      );
      attachAnalyticsEventListeners();
    }

    // Leaderboard pane
    if (leaderboardPane) {
      leaderboardPane.innerHTML = UI.getLeaderboardPaneHTML();
    }

    // Team Hub pane
    const teamHubEl = document.getElementById("Team-Hub");
    if (teamHubEl) {
      teamHubEl.innerHTML = UI.getTeamHubPaneHTML(userNames);
      attachTeamHubEventListeners();
    }

    // Default: show Summary
    document
      .querySelectorAll(".tab-pane")
      .forEach((pane) => pane.classList.add("hidden"));
    if (summaryPane) summaryPane.classList.remove("hidden");
  }

  function renderTableForUser(userName) {
    const userId = createIdFromName(userName);
    const container = document.getElementById(userId);
    if (!container) return;

    container.innerHTML = UI.generateTableHTMLForUser(
      userName,
      currentDate,
      clients,
      MODES,
      masterData,
      getTodayIST()
    );
    container.dataset.rendered = "true";
  }

  // Tab click logic
  tabsContainer.addEventListener("click", (e) => {
    const tabBtn = e.target.closest(".tab-btn");
    if (!tabBtn) return;

    tabsContainer
      .querySelectorAll(".tab-btn")
      .forEach((btn) => btn.classList.remove("active"));
    tabBtn.classList.add("active");

    const targetId = tabBtn.dataset.target;
    if (!targetId) return;

    document
      .querySelectorAll(".tab-pane")
      .forEach((pane) => pane.classList.add("hidden"));

    const pane = document.getElementById(targetId);
    if (!pane) return;

    if (tabBtn.dataset.userName && pane.dataset.rendered === "false") {
      renderTableForUser(tabBtn.dataset.userName);
    }
    pane.classList.remove("hidden");

    if (targetId === "Leaderboard") updateLeaderboardView();
    if (targetId === "Analytics") updateAnalyticsView();
  });

  // ------------------------------
  // SUMMARY CALCULATIONS
  // ------------------------------
  function calculateTimeSpent(periodDates, mode = "all") {
    let totalMinutes = 0;
    const modesToProcess = mode === "all" ? MODES : [mode];

    userNames.forEach((userName) => {
      const userId = createIdFromName(userName);
      clients.forEach((client) => {
        const clientId = createIdFromName(client);
        periodDates.forEach((date) => {
          modesToProcess.forEach((m) => {
            const files =
              masterData[userId]?.[clientId]?.[date]?.modes?.[m]?.files || 0;
            if (files > 0) {
              const modeCfg = timeConfig[m];
              const timePerFile =
                modeCfg.clients?.[client] || modeCfg.average || 0;
              totalMinutes += files * timePerFile;
            }
          });
        });
      });

      // unassigned validator
      if (
        modesToProcess.includes("validator") ||
        modesToProcess.includes("both") ||
        mode === "all"
      ) {
        periodDates.forEach((date) => {
          const files = masterData[userId]?.unassigned?.[date]?.files || 0;
          if (files > 0) {
            totalMinutes += files * (timeConfig.validator.average || 0);
          }
        });
      }
    });

    const hours = Math.floor(totalMinutes / 60);
    const minutes = Math.round(totalMinutes % 60);
    return `${hours}h ${minutes}m`;
  }

  function calculateSummaryForPeriod(periodDates, mode = "all") {
    return isUserAdmin()
      ? calculateSummaryForAdmin(periodDates, mode)
      : calculateSummaryForUser(periodDates, mode);
  }

  function calculateSummaryForAdmin(periodDates, mode = "all") {
    const modesToProcess = mode === "all" ? MODES : [mode];
    const userData = [];
    let overallFilesTotal = 0;
    let overallErrorsTotal = 0;
    let overallDaysWorkedTotal = 0;

    userNames.forEach((userName) => {
      const userId = createIdFromName(userName);
      const userReportData = masterData[userId] || {};

      let userFilesTotal = 0;
      let userErrorsTotal = 0;
      const workedDays = new Set();

      Object.keys(userReportData).forEach((clientId) => {
        if (clientId === "unassigned") return;

        const clientData = userReportData[clientId] || {};
        periodDates.forEach((date) => {
          const dateData = clientData[date];
          if (!dateData) return;

          let filesForDay = 0;

          if (dateData.modes) {
            modesToProcess.forEach((m) => {
              const files = dateData.modes[m]?.files || 0;
              const errors = dateData.modes[m]?.errors || 0;

              filesForDay += files;
              userFilesTotal += files;
              userErrorsTotal += errors;
            });
          } else if (dateData.files !== undefined) {
            if (modesToProcess.includes("reviewer")) {
              const files = dateData.files || 0;
              const errors = dateData.errors || 0;
              filesForDay += files;
              userFilesTotal += files;
              userErrorsTotal += errors;
            }
          }

          if (filesForDay > 0) workedDays.add(date);
        });
      });

      if (
        modesToProcess.includes("validator") ||
        modesToProcess.includes("both")
      ) {
        const unassignedData = userReportData.unassigned || {};
        periodDates.forEach((date) => {
          const files = unassignedData[date]?.files || 0;
          if (files > 0) {
            workedDays.add(date);
            userFilesTotal += files;
          }
        });
      }

      const userDaysWorked = workedDays.size;
      userData.push({
        name: userName,
        files: userFilesTotal,
        errors: userErrorsTotal,
        daysWorked: userDaysWorked
      });

      overallFilesTotal += userFilesTotal;
      overallErrorsTotal += userErrorsTotal;
      overallDaysWorkedTotal += userDaysWorked;
    });

    const overallErrorRate =
      overallFilesTotal > 0
        ? (overallErrorsTotal / overallFilesTotal) * 100
        : 0;

    return {
      userData,
      totals: {
        files: overallFilesTotal,
        errors: overallErrorsTotal,
        errorRate: overallErrorRate,
        daysWorked: overallDaysWorkedTotal
      }
    };
  }

  function calculateSummaryForUser(periodDates, mode = "all") {
    const userData = [];
    let overallFilesTotal = 0;
    let overallErrorsTotal = 0;
    const overallWorkedDays = new Set();
    const modesToProcess = mode === "all" ? MODES : [mode];

    if (
      publicSummaryData.isPublicSummaryEmpty ||
      (publicSummaryData.isEmpty &&
        Object.keys(publicSummaryData).length <= 1)
    ) {
      return {
        userData: [],
        totals: {
          files: 0,
          errors: 0,
          errorRate: 0,
          daysWorked: 0
        },
        isPublicSummaryEmpty: true
      };
    }

    (publicSummaryData.userNames || []).forEach((userName) => {
      const userId = createIdFromName(userName);
      const userSummary = publicSummaryData[userId];
      let userFilesTotal = 0;
      let userErrorsTotal = 0;
      const workedDays = new Set();

      if (userSummary && userSummary.dailyData) {
        periodDates.forEach((date) => {
          const dayData = userSummary.dailyData[date];
          if (!dayData) return;

          let dayFiles = 0;
          let dayErrors = 0;
          modesToProcess.forEach((m) => {
            dayFiles += dayData[m]?.files || 0;
            dayErrors += dayData[m]?.errors || 0;
          });

          if (dayFiles > 0) {
            workedDays.add(date);
            overallWorkedDays.add(date);
          }
          userFilesTotal += dayFiles;
          userErrorsTotal += dayErrors;
        });
      }

      userData.push({
        name: userName,
        files: userFilesTotal,
        errors: userErrorsTotal,
        daysWorked: workedDays.size
      });

      overallFilesTotal += userFilesTotal;
      overallErrorsTotal += userErrorsTotal;
    });

    const overallErrorRate =
      overallFilesTotal > 0
        ? (overallErrorsTotal / overallFilesTotal) * 100
        : 0;

    return {
      userData,
      totals: {
        files: overallFilesTotal,
        errors: overallErrorsTotal,
        errorRate: overallErrorRate,
        daysWorked: overallWorkedDays.size
      }
    };
  }

  // ------------------------------
  // SUMMARY UPDATE & EXPORT
  // ------------------------------
  function updateAllSummaries() {
    updateDailySummary();
    updateWeeklySummary();
    updateMonthlySummary();
  }

  function updateDailySummary() {
    const dateInput = document.getElementById("date-search");
    const modeSelect = document.getElementById("daily-mode-select");
    const tableEl = document.getElementById("daily-summary-table");
    const timeEl = document.getElementById("daily-total-time");
    const chartCanvas = document.getElementById("daily-chart");

    if (!dateInput || !tableEl || !timeEl || !chartCanvas) return;
    if (!dateInput.value) return;

    const mode = modeSelect ? modeSelect.value : "all";
    const data = calculateSummaryForPeriod([dateInput.value], mode);

    tableEl.innerHTML = UI.generateSummaryTableHTML(data);
    UI.renderChart("daily-chart", charts, "daily", data);
    timeEl.textContent = calculateTimeSpent([dateInput.value], mode);
  }

  function updateWeeklySummary() {
    const startEl = document.getElementById("week-start-date");
    const endEl = document.getElementById("week-end-date");
    const modeSelect = document.getElementById("weekly-mode-select");
    const tableEl = document.getElementById("weekly-summary-table");
    const timeEl = document.getElementById("weekly-total-time");

    if (!startEl || !endEl || !tableEl || !timeEl) return;
    if (!startEl.value || !endEl.value) return;

    const weekDates = getDatesBetween(startEl.value, endEl.value);
    if (!weekDates.length) {
      tableEl.innerHTML = UI.generateSummaryTableHTML({
        userData: [],
        totals: { files: 0, errors: 0, errorRate: 0, daysWorked: 0 }
      });
      UI.renderChart("weekly-chart", charts, "weekly", {
        userData: [],
        totals: {}
      });
      timeEl.textContent = "0h 0m";
      return;
    }

    const mode = modeSelect ? modeSelect.value : "all";
    const weeklyData = calculateSummaryForPeriod(weekDates, mode);

    tableEl.innerHTML = UI.generateSummaryTableHTML(weeklyData, weeklyGoal);
    UI.renderChart("weekly-chart", charts, "weekly", weeklyData);
    timeEl.textContent = calculateTimeSpent(weekDates, mode);
  }

  function updateMonthlySummary() {
    const monthEl = document.getElementById("month-search");
    const modeSelect = document.getElementById("monthly-mode-select");
    const tableEl = document.getElementById("monthly-summary-table");
    const timeEl = document.getElementById("monthly-total-time");

    if (!monthEl || !tableEl || !timeEl) return;
    if (!monthEl.value) return;

    const dates = getDatesForMonth(
      new Date(monthEl.value + "-02T00:00:00Z")
    );
    const mode = modeSelect ? modeSelect.value : "all";
    const monthlyData = calculateSummaryForPeriod(dates, mode);

    tableEl.innerHTML = UI.generateSummaryTableHTML(monthlyData, monthlyGoal);
    UI.renderChart("monthly-chart", charts, "monthly", monthlyData);
    timeEl.textContent = calculateTimeSpent(dates, mode);
  }

  function exportToCSV(summaryData, filename) {
    let csv =
      "data:text/csv;charset=utf-8," +
      "Name,File Count,Error Count,Days Worked,Error Rate\r\n";

    summaryData.userData.forEach((item) => {
      const errRate =
        item.files > 0 ? (item.errors / item.files) * 100 : 0;
      csv += `"${item.name}",${item.files},${item.errors},${item.daysWorked},${errRate.toFixed(
        2
      )}%\r\n`;
    });

    const encoded = encodeURI(csv);
    const link = document.createElement("a");
    link.setAttribute("href", encoded);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  // Inputs in user tables (live editing)
  tabContent.addEventListener("input", (e) => {
    if (!e.target.classList.contains("performance-apple-input")) return;

    const input = e.target;
    const indicator = input.parentElement.querySelector(".saving-indicator");
    if (indicator) indicator.classList.add("saving");

    const { user, client, date, type, mode } = input.dataset;
    const value = parseInt(input.value, 10) || 0;
    const userId = createIdFromName(user);
    const clientId = createIdFromName(client);

    let oldValue = 0;

    if (client === "Total Files (Validator)") {
      oldValue = masterData[userId]?.unassigned?.[date]?.[type] || 0;
      if (!masterData[userId]) masterData[userId] = {};
      if (!masterData[userId].unassigned) masterData[userId].unassigned = {};
      if (!masterData[userId].unassigned[date])
        masterData[userId].unassigned[date] = { files: 0 };
      masterData[userId].unassigned[date][type] = value;
    } else {
      oldValue =
        masterData[userId]?.[clientId]?.[date]?.modes?.[mode]?.[type] || 0;
      if (!masterData[userId]) masterData[userId] = {};
      if (!masterData[userId][clientId]) masterData[userId][clientId] = {};
      if (!masterData[userId][clientId][date])
        masterData[userId][clientId][date] = { modes: {} };
      if (!masterData[userId][clientId][date].modes[mode])
        masterData[userId][clientId][date].modes[mode] = {
          files: 0,
          errors: 0
        };
      masterData[userId][clientId][date].modes[mode][type] = value;
    }

    UI.updateUserTableValues(
      document.querySelector(`#${userId} table`),
      getDatesForMonth(currentDate),
      userId,
      clients,
      MODES,
      masterData
    );
    updateAllSummaries();

    const inputId = `${user}-${client}-${date}-${type}-${mode}`;
    if (debounceTimers[inputId]) clearTimeout(debounceTimers[inputId]);
    debounceTimers[inputId] = setTimeout(() => {
      updateFirestoreData(
        user,
        client,
        date,
        type,
        mode,
        value,
        oldValue,
        input
      );
      delete debounceTimers[inputId];
    }, 900);
  });

  document.body.addEventListener("focusin", (e) => {
    if (e.target.classList.contains("apple-input")) {
      if (e.target.value === "0") e.target.value = "";
    }
  });

  document.body.addEventListener("focusout", (e) => {
    if (
      e.target.classList.contains("apple-input") &&
      e.target.type !== "email"
    ) {
      if (e.target.value === "") e.target.value = "0";
    }
  });

  function initializeSummaryPickers() {
    const dateSearchInput = document.getElementById("date-search");
    const weekStartDateInput = document.getElementById("week-start-date");
    const weekEndDateInput = document.getElementById("week-end-date");
    const monthSearchInput = document.getElementById("month-search");
    const dailyModeSelect = document.getElementById("daily-mode-select");
    const weeklyModeSelect = document.getElementById("weekly-mode-select");
    const monthlyModeSelect = document.getElementById("monthly-mode-select");

    if (!dateSearchInput || !weekStartDateInput || !weekEndDateInput || !monthSearchInput) return;

    if (dailyModeSelect) dailyModeSelect.value = "all";
    if (weeklyModeSelect) weeklyModeSelect.value = "all";
    if (monthlyModeSelect) monthlyModeSelect.value = "all";

    if (monthSearchInput) {
      monthSearchInput.addEventListener("change", () =>
        changeAndSyncMonth(monthSearchInput.value)
      );
    }

    if (dateSearchInput) {
      dateSearchInput.addEventListener("change", () => {
        const selectedDate = new Date(dateSearchInput.value + "T00:00:00Z");
        const selectedMonthString = `${selectedDate.getUTCFullYear()}-${String(
          selectedDate.getUTCMonth() + 1
        ).padStart(2, "0")}`;
        const currentMonthString = `${currentDate.getUTCFullYear()}-${String(
          currentDate.getUTCMonth() + 1
        ).padStart(2, "0")}`;

        if (selectedMonthString !== currentMonthString) {
          changeAndSyncMonth(selectedMonthString);
        } else {
          updateAllSummaries();
        }
      });
    }

    if (weekStartDateInput)
      weekStartDateInput.addEventListener("change", updateWeeklySummary);
    if (weekEndDateInput)
      weekEndDateInput.addEventListener("change", updateWeeklySummary);

    if (dailyModeSelect)
      dailyModeSelect.addEventListener("change", updateDailySummary);
    if (weeklyModeSelect)
      weeklyModeSelect.addEventListener("change", updateWeeklySummary);
    if (monthlyModeSelect)
      monthlyModeSelect.addEventListener("change", updateMonthlySummary);

    const exportDailyBtn = document.getElementById("export-daily");
    const exportWeeklyBtn = document.getElementById("export-weekly");
    const exportMonthlyBtn = document.getElementById("export-monthly");

    if (exportDailyBtn) {
      exportDailyBtn.addEventListener("click", () => {
        if (!dateSearchInput.value) return;
        const mode = dailyModeSelect ? dailyModeSelect.value : "all";
        const data = calculateSummaryForPeriod(
          [dateSearchInput.value],
          mode
        );
        exportToCSV(data, `daily_summary_${dateSearchInput.value}.csv`);
      });
    }

    if (exportWeeklyBtn) {
      exportWeeklyBtn.addEventListener("click", () => {
        const startDate = weekStartDateInput.value;
        const endDate = weekEndDateInput.value;
        if (!startDate || !endDate) return;
        const weekDates = getDatesBetween(startDate, endDate);
        const mode = weeklyModeSelect ? weeklyModeSelect.value : "all";
        const data = calculateSummaryForPeriod(weekDates, mode);
        exportToCSV(data, `summary_${startDate}_to_${endDate}.csv`);
      });
    }

    if (exportMonthlyBtn) {
      exportMonthlyBtn.addEventListener("click", () => {
        if (!monthSearchInput.value) return;
        const dates = getDatesForMonth(
          new Date(monthSearchInput.value + "-02T00:00:00Z")
        );
        const mode = monthlyModeSelect ? monthlyModeSelect.value : "all";
        const data = calculateSummaryForPeriod(dates, mode);
        exportToCSV(data, `monthly_summary_${monthSearchInput.value}.csv`);
      });
    }

    // Default dates
    const defaultDate = new Date(
      new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
    );
    dateSearchInput.value = defaultDate.toISOString().split("T")[0];

    const dayOfWeek = defaultDate.getUTCDay();
    const startDate = new Date(defaultDate);
    startDate.setUTCDate(
      defaultDate.getUTCDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1)
    );
    const endDate = new Date(startDate);
    endDate.setUTCDate(startDate.getUTCDate() + 6);
    weekStartDateInput.value = startDate.toISOString().split("T")[0];
    weekEndDateInput.value = endDate.toISOString().split("T")[0];

    const year = defaultDate.getFullYear();
    const month = defaultDate.getMonth();
    monthSearchInput.value = `${year}-${String(month + 1).padStart(2, "0")}`;
  }

  // ------------------------------
  // QUICK ENTRY MODAL
  // ------------------------------
  function openQuickEntryModal(userName) {
    modalChanges = {};
    const today = getTodayIST();
    modalDatePicker.value = today;
    modalModeSelect.value = "reviewer";
    quickEntryModal.dataset.user = userName;

    quickEntryFormContainer.innerHTML = "";
    const subtitleEl = quickEntryModal.querySelector(".modal-sub");
    UI.populateModalForm(
      quickEntryFormContainer,
      subtitleEl,
      clientSearchInput,
      userName,
      today,
      "reviewer",
      clients,
      masterData,
      modalChanges
    );
    clientSearchInput.value = "";

    quickEntryModal.classList.remove("hidden");
  }

  function handleModalInputChange(e) {
    if (!e.target.classList.contains("modal-input")) return;

    const { client, type } = e.target.dataset;
    const value = parseInt(e.target.value, 10) || 0;
    const mode = modalModeSelect.value;

    if (!modalChanges[mode]) modalChanges[mode] = {};
    if (!modalChanges[mode][client]) modalChanges[mode][client] = {};
    modalChanges[mode][client][type] = value;
  }

  function handleModalFormChange() {
    const userName = quickEntryModal.dataset.user;
    const selectedDate = modalDatePicker.value;
    const selectedMode = modalModeSelect.value;

    if (!userName || !selectedDate || !selectedMode) return;

    UI.populateModalForm(
      quickEntryFormContainer,
      quickEntryModal.querySelector(".modal-sub"),
      clientSearchInput,
      userName,
      selectedDate,
      selectedMode,
      clients,
      masterData,
      modalChanges
    );
  }

  function closeQuickEntryModal() {
    quickEntryModal.classList.add("hidden");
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
      userId,
      userName,
      month: monthId,
      data: {}
    };

    for (const mode in modalChanges) {
      for (const client in modalChanges[mode]) {
        const clientKey =
          client === "Total Files (Validator)"
            ? "unassigned"
            : createIdFromName(client);

        for (const type in modalChanges[mode][client]) {
          const value = modalChanges[mode][client][type];
          let oldValue = 0;

          if (client === "Total Files (Validator)") {
            oldValue =
              masterData[userId]?.unassigned?.[date]?.files || 0;
          } else {
            oldValue =
              masterData[userId]?.[clientKey]?.[date]?.modes?.[mode]?.[type] ||
              0;
          }

          if (value !== oldValue) {
            changesMade++;

            if (!payloadToMerge.data[clientKey])
              payloadToMerge.data[clientKey] = {};
            if (!payloadToMerge.data[clientKey][date])
              payloadToMerge.data[clientKey][date] = {};

            if (client === "Total Files (Validator)") {
              payloadToMerge.data[clientKey][date][type] = value;
            } else {
              if (!payloadToMerge.data[clientKey][date].modes)
                payloadToMerge.data[clientKey][date].modes = {};
              if (!payloadToMerge.data[clientKey][date].modes[mode])
                payloadToMerge.data[clientKey][date].modes[mode] = {};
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

    if (!changesMade) {
      UI.showNotification("No changes were made.", "success");
      return;
    }

    try {
      batch.set(docRef, payloadToMerge, { merge: true });
      await batch.commit();

      // Merge into masterData
      if (!masterData[userId]) masterData[userId] = {};
      for (const clientKey in payloadToMerge.data) {
        if (!masterData[userId][clientKey]) masterData[userId][clientKey] = {};
        for (const dateKey in payloadToMerge.data[clientKey]) {
          if (!masterData[userId][clientKey][dateKey])
            masterData[userId][clientKey][dateKey] = {};
          const source = payloadToMerge.data[clientKey][dateKey];
          const target = masterData[userId][clientKey][dateKey];

          if (source.modes) {
            if (!target.modes) target.modes = {};
            for (const modeKey in source.modes) {
              if (!target.modes[modeKey]) target.modes[modeKey] = {};
              Object.assign(target.modes[modeKey], source.modes[modeKey]);
            }
          }
          if (source.files !== undefined) {
            target.files = source.files;
          }
        }
      }

      renderTableForUser(userName);
      updateAllSummaries();
      updateAnalyticsView();
      UI.showNotification(`${changesMade} value(s) saved successfully!`, "success");
    } catch (err) {
      console.error("Batch save failed:", err);
      UI.showNotification(
        "Error: Changes failed to save. Please check permissions.",
        "error"
      );
    }
  }

  // Search inside quick entry
  clientSearchInput.addEventListener("input", (e) => {
    const term = e.target.value.toLowerCase();
    const clientRows = document.querySelectorAll(".client-row");
    const selectedMode = modalModeSelect.value;

    clientRows.forEach((row) => {
      const clientName = row.dataset.clientName;
      const isTotal = row.dataset.clientId === "Total Files (Validator)";
      let visibleByMode = true;

      if (
        isTotal &&
        !(selectedMode === "validator" || selectedMode === "both")
      ) {
        visibleByMode = false;
      }
      const visibleBySearch = clientName.includes(term);
      row.style.display =
        visibleByMode && visibleBySearch ? "grid" : "none";
    });
  });

  modalDatePicker.addEventListener("change", handleModalFormChange);
  modalModeSelect.addEventListener("change", handleModalFormChange);
  quickEntryFormContainer.addEventListener("input", handleModalInputChange);
  closeModalBtn.addEventListener("click", closeQuickEntryModal);
  saveAllModalBtn.addEventListener("click", saveQuickEntryData);

  // ------------------------------
  // MOVE DATE MODAL (Fix Wrong Date) - C1 RULE
  // ------------------------------
  function openMoveDateModalFromQuickEntry() {
    const fromDate = modalDatePicker.value;
    const userName = quickEntryModal.dataset.user;
    if (!fromDate || !userName) {
      UI.showNotification(
        "Select a date and user in Quick Entry before moving data.",
        "error"
      );
      return;
    }

    moveDateContext.user = userName;
    moveDateFromInput.value = fromDate;
    moveDateToInput.value = fromDate;

    if (moveDateDescription) {
      if (isUserAdmin()) {
        moveDateDescription.textContent =
          "Move this user's data, or the whole team's data, from one date to another.";
      } else {
        moveDateDescription.textContent =
          "Move all of your own entries from one date to another.";
      }
    }

    // If admin, inject a scope selector
    let scopeSelect = document.getElementById("move-date-scope");
    if (isUserAdmin()) {
      if (!scopeSelect) {
        scopeSelect = document.createElement("select");
        scopeSelect.id = "move-date-scope";
        scopeSelect.className = "modal-input mt-4";
        const body = moveDateModal.querySelector(".modal-body");
        scopeSelect.innerHTML = `
          <option value="self">Only ${userName}</option>
          <option value="team">Whole Team (all users)</option>
        `;
        body.appendChild(scopeSelect);
      } else {
        scopeSelect.innerHTML = `
          <option value="self">Only ${userName}</option>
          <option value="team">Whole Team (all users)</option>
        `;
      }
    } else if (scopeSelect) {
      scopeSelect.remove();
    }

    moveDateModal.classList.remove("hidden");
  }

  async function handleMoveDateConfirm() {
    const fromDate = moveDateFromInput.value;
    const toDate = moveDateToInput.value;
    if (!fromDate || !toDate) {
      UI.showNotification("Please provide both dates.", "error");
      return;
    }

    const baseUserName = moveDateContext.user;
    if (!baseUserName) {
      UI.showNotification(
        "No base user selected for move operation.",
        "error"
      );
      return;
    }

    const scopeSelect = document.getElementById("move-date-scope");
    let scope = "self";
    if (isUserAdmin() && scopeSelect) {
      scope = scopeSelect.value;
    }

    let usersToProcess = [];
    if (!isUserAdmin() || scope === "self") {
      usersToProcess = [baseUserName];
    } else {
      usersToProcess = [...userNames];
    }

    // Move logic: we add fromDate values to toDate and zero fromDate
    let totalCellsChanged = 0;

    for (const userName of usersToProcess) {
      const userId = createIdFromName(userName);
      if (!masterData[userId]) continue;

      // normal clients
      for (const client of clients) {
        const clientId = createIdFromName(client);
        const fromDay = masterData[userId]?.[clientId]?.[fromDate];
        if (!fromDay || !fromDay.modes) continue;

        const toDay =
          masterData[userId]?.[clientId]?.[toDate] ||
          { modes: {} };

        for (const mode of MODES) {
          const fromMode = fromDay.modes[mode];
          if (!fromMode) continue;

          const filesFrom = fromMode.files || 0;
          const errorsFrom = fromMode.errors || 0;
          if (filesFrom === 0 && errorsFrom === 0) continue;

          if (!toDay.modes[mode]) toDay.modes[mode] = { files: 0, errors: 0 };

          const filesTo = toDay.modes[mode].files || 0;
          const errorsTo = toDay.modes[mode].errors || 0;

          const newToFiles = filesTo + filesFrom;
          const newToErrors = errorsTo + errorsFrom;

          // Update in memory
          toDay.modes[mode].files = newToFiles;
          toDay.modes[mode].errors = newToErrors;

          fromDay.modes[mode].files = 0;
          fromDay.modes[mode].errors = 0;

          // Persist using same helper
          await updateFirestoreData(
            userName,
            client,
            toDate,
            "files",
            mode,
            newToFiles,
            filesTo,
            null
          );
          await updateFirestoreData(
            userName,
            client,
            toDate,
            "errors",
            mode,
            newToErrors,
            errorsTo,
            null
          );
          await updateFirestoreData(
            userName,
            client,
            fromDate,
            "files",
            mode,
            0,
            filesFrom,
            null
          );
          await updateFirestoreData(
            userName,
            client,
            fromDate,
            "errors",
            mode,
            0,
            errorsFrom,
            null
          );

          totalCellsChanged += 4;
        }

        // assign updated toDay back
        if (!masterData[userId][clientId]) masterData[userId][clientId] = {};
        masterData[userId][clientId][toDate] = toDay;
        masterData[userId][clientId][fromDate] = fromDay;
      }

      // unassigned (validator total)
      const unassignedFrom = masterData[userId]?.unassigned?.[fromDate];
      if (unassignedFrom && (unassignedFrom.files || 0) > 0) {
        const filesFrom = unassignedFrom.files || 0;
        const unassignedTo =
          masterData[userId]?.unassigned?.[toDate] || { files: 0 };

        const filesTo = unassignedTo.files || 0;
        const newTo = filesTo + filesFrom;

        unassignedTo.files = newTo;
        unassignedFrom.files = 0;

        if (!masterData[userId].unassigned) masterData[userId].unassigned = {};
        masterData[userId].unassigned[toDate] = unassignedTo;
        masterData[userId].unassigned[fromDate] = unassignedFrom;

        await updateFirestoreData(
          userName,
          "Total Files (Validator)",
          toDate,
          "files",
          "validator",
          newTo,
          filesTo,
          null
        );
        await updateFirestoreData(
          userName,
          "Total Files (Validator)",
          fromDate,
          "files",
          "validator",
          0,
          filesFrom,
          null
        );

        totalCellsChanged += 2;
      }
    }

    moveDateModal.classList.add("hidden");
    moveDateContext.user = null;

    if (totalCellsChanged === 0) {
      UI.showNotification("No data found on that date to move.", "success");
    } else {
      // Re-render active user table, summary & analytics
      const activeUserTab = document.querySelector(
        ".tab-btn.active[data-user-name]"
      );
      if (activeUserTab?.dataset.userName) {
        renderTableForUser(activeUserTab.dataset.userName);
      }
      updateAllSummaries();
      updateAnalyticsView();
      UI.showNotification("Data moved successfully.", "success");
    }
  }

  moveDateCancelBtn.addEventListener("click", () => {
    moveDateModal.classList.add("hidden");
  });
  moveDateConfirmBtn.addEventListener("click", handleMoveDateConfirm);

  // Add a small "Fix Date" text button into Quick Entry header
  (function enhanceQuickEntryHeader() {
    const header = quickEntryModal.querySelector(".modal-header");
    if (!header) return;
    const fixBtn = document.createElement("button");
    fixBtn.type = "button";
    fixBtn.className =
      "ml-auto text-[0.7rem] uppercase tracking-wide text-amber-500 hover:text-amber-500";
    fixBtn.textContent = "Fix Wrong Date";
    fixBtn.addEventListener("click", openMoveDateModalFromQuickEntry);
    header.appendChild(fixBtn);
  })();

  // ------------------------------
  // NOTES
  // ------------------------------
  async function openNotesModal(userName, date) {
    const userId = createIdFromName(userName);
    const noteId = `${userId}-${date}`;

    notesModal.dataset.noteId = noteId;
    notesModal.dataset.user = userName;
    notesModal.dataset.date = date;
    notesSubtitle.textContent = `For ${userName} on ${new Date(
      date + "T00:00:00Z"
    ).toLocaleDateString()}`;

    notesTextarea.value = "";
    const noteRef = doc(db, "notes", noteId);
    const noteSnap = await getDoc(noteRef);
    if (noteSnap.exists()) {
      notesTextarea.value = noteSnap.data().note || "";
    }
    notesModal.classList.remove("hidden");
  }

  async function saveNote() {
    const { noteId, user, date } = notesModal.dataset;
    const text = notesTextarea.value.trim();
    if (!noteId) return;

    try {
      await setDoc(
        doc(db, "notes", noteId),
        {
          note: text,
          user,
          date,
          lastUpdated: serverTimestamp()
        },
        { merge: true }
      );
      UI.showNotification("Note saved successfully!", "success");
      notesModal.classList.add("hidden");
    } catch (err) {
      console.error("Error saving note:", err);
      UI.showNotification("Failed to save note.", "error");
    }
  }

  closeNotesModalBtn.addEventListener("click", () =>
    notesModal.classList.add("hidden")
  );
  saveNotesBtn.addEventListener("click", saveNote);

  // ------------------------------
  // ADMIN PANEL
  // ------------------------------
  async function deleteUserAndData(nameToRemove) {
    const userIdToRemove = createIdFromName(nameToRemove);
    const monthId = `${currentDate.getUTCFullYear()}-${String(
      currentDate.getUTCMonth() + 1
    ).padStart(2, "0")}`;
    const reportDocRef = doc(
      db,
      "monthlyReports",
      `${userIdToRemove}-${monthId}`
    );

    // update config
    userNames = userNames.filter((n) => n !== nameToRemove);
    delete userEmails[nameToRemove];

    await setDoc(
      doc(db, "config", "users"),
      { names: userNames, emails: userEmails },
      { merge: true }
    );

    try {
      await deleteDoc(reportDocRef);
      UI.showNotification(
        `User '${nameToRemove}' and their data for this month have been deleted.`,
        "success"
      );
    } catch (err) {
      console.error("Error deleting user data:", err);
      UI.showNotification(
        `Could not delete data for '${nameToRemove}'.`,
        "error"
      );
    }

    await loadConfig();
    generateUserTabsAndPanes();
    fetchAndRenderMonthData();
  }

  async function saveTimeSettings() {
    const newTimeConfig = {
      reviewer: { average: 0, clients: {} },
      validator: { average: 0, clients: {} },
      both: { average: 0, clients: {} }
    };

    document.querySelectorAll(".avg-time-input").forEach((input) => {
      const mode = input.dataset.mode;
      if (newTimeConfig[mode]) {
        newTimeConfig[mode].average = parseFloat(input.value) || 0;
      }
    });

    document.querySelectorAll(".time-input").forEach((input) => {
      if (!input.value) return;
      const mode = input.dataset.mode;
      const client = input.dataset.client;
      if (!newTimeConfig[mode]) return;
      newTimeConfig[mode].clients[client] = parseFloat(input.value);
    });

    try {
      await setDoc(doc(db, "config", "time"), newTimeConfig);
      timeConfig = newTimeConfig;
      UI.showNotification("Time settings saved successfully!", "success");
      updateAllSummaries();
      updateAnalyticsView();
    } catch (err) {
      console.error("Error saving time settings:", err);
      UI.showNotification("Error saving time settings.", "error");
    }
  }

  function handleDeleteMonthData() {
    const monthName = currentDate.toLocaleString("default", {
      month: "long",
      year: "numeric",
      timeZone: "UTC"
    });
    const ok = window.confirm(
      `Delete ALL data for ${monthName}? This cannot be undone.`
    );
    if (!ok) return;

    (async () => {
      const monthId = `${currentDate.getUTCFullYear()}-${String(
        currentDate.getUTCMonth() + 1
      ).padStart(2, "0")}`;
      const qReports = query(
        collection(db, "monthlyReports"),
        where("month", "==", monthId)
      );
      try {
        const snapshot = await getDocs(qReports);
        const batch = writeBatch(db);
        snapshot.forEach((d) => batch.delete(d.ref));

        const logRef = doc(collection(db, "auditLog"));
        batch.set(logRef, {
          user: currentUser.displayName,
          action: `Deleted all data for month ${monthId}.`,
          timestamp: serverTimestamp()
        });

        await batch.commit();
        masterData = {};
        document
          .querySelectorAll('.tab-pane[data-rendered="true"]')
          .forEach((p) => {
            p.innerHTML = "";
            p.dataset.rendered = "false";
          });
        updateAllSummaries();
        updateAnalyticsView();
        UI.showNotification(`All data for ${monthName} has been deleted.`, "success");
      } catch (err) {
        console.error("Error deleting month data:", err);
        UI.showNotification("Failed to delete month data.", "error");
      }
    })();
  }

  function attachAdminEventListeners() {
    const saveGoalBtn = document.getElementById("save-goal-btn");
    const saveWeeklyGoalBtn = document.getElementById("save-weekly-goal-btn");
    const addClientBtn = document.getElementById("add-client-btn");
    const addAdminBtn = document.getElementById("add-admin-btn");
    const clientList = document.getElementById("client-list");
    const adminList = document.getElementById("admin-list");
    const addUserEmailBtn = document.getElementById("add-user-email-btn");
    const saveUserEmailChangesBtn = document.getElementById(
      "save-user-email-changes-btn"
    );
    const saveTimeSettingsBtn = document.getElementById(
      "save-time-settings-btn"
    );
    const deleteMonthDataBtn = document.getElementById("delete-month-data-btn");
    const markLeaveBtn = document.getElementById("mark-leave-btn");

    if (saveGoalBtn) {
      saveGoalBtn.addEventListener("click", () => {
        const goalInput = document.getElementById("goal-input");
        if (!goalInput) return;
        const val = parseInt(goalInput.value, 10) || 0;
        saveGoal(val, "monthly");
      });
    }

    if (saveWeeklyGoalBtn) {
      saveWeeklyGoalBtn.addEventListener("click", () => {
        const goalInput = document.getElementById("weekly-goal-input");
        if (!goalInput) return;
        const val = parseInt(goalInput.value, 10) || 0;
        saveGoal(val, "weekly");
      });
    }

    if (addClientBtn) {
      addClientBtn.addEventListener("click", () => {
        const input = document.getElementById("new-client-input");
        if (!input) return;
        const name = input.value.trim();
        if (name && !clients.includes(name)) {
          updateConfigList("clients", [...clients, name], name, "added");
        }
        input.value = "";
      });
    }

    if (addAdminBtn) {
      addAdminBtn.addEventListener("click", () => {
        const input = document.getElementById("new-admin-input");
        if (!input) return;
        const name = input.value.trim();
        if (name && !adminUsers.includes(name)) {
          updateConfigList("admins", [...adminUsers, name], name, "added");
        }
        input.value = "";
      });
    }

    if (clientList) {
      clientList.addEventListener("click", (e) => {
        if (!e.target.classList.contains("remove-client-btn")) return;
        const name = e.target.dataset.name;
        const ok = window.confirm(
          `Remove client '${name}' from config? This will not delete historical data.`
        );
        if (!ok) return;
        updateConfigList(
          "clients",
          clients.filter((c) => c !== name),
          name,
          "removed"
        );
      });
    }

    if (adminList) {
      adminList.addEventListener("click", (e) => {
        if (!e.target.classList.contains("remove-admin-btn")) return;
        const name = e.target.dataset.name;
        const ok = window.confirm(
          `Remove admin '${name}' from config? They will lose admin privileges.`
        );
        if (!ok) return;
        updateConfigList(
          "admins",
          adminUsers.filter((a) => a !== name),
          name,
          "removed"
        );
      });
    }

    if (addUserEmailBtn) {
      addUserEmailBtn.addEventListener("click", () => {
        const nameInput = document.getElementById("new-user-name-input");
        const emailInput = document.getElementById("new-user-email-input");
        if (!nameInput || !emailInput) return;

        const newName = nameInput.value.trim();
        const newEmail = emailInput.value.trim();

        if (!newName) {
          UI.showNotification("Please provide a user name.", "error");
          return;
        }

        if (!userNames.includes(newName)) userNames.push(newName);
        if (newEmail) userEmails[newName] = newEmail;

        UI.reRenderUserEmailList(
          document.getElementById("user-email-list"),
          userNames,
          userEmails
        );
        nameInput.value = "";
        emailInput.value = "";
      });
    }

    if (saveUserEmailChangesBtn) {
      saveUserEmailChangesBtn.addEventListener(
        "click",
        saveUserEmailChanges
      );
    }

    // Remove user from email list
    const userEmailList = document.getElementById("user-email-list");
    if (userEmailList) {
      userEmailList.addEventListener("click", (e) => {
        if (!e.target.classList.contains("remove-user-email-btn")) return;
        const row = e.target.closest(".user-email-row");
        const nameToRemove = row?.dataset.name;
        if (!nameToRemove) return;
        const ok = window.confirm(
          `Delete '${nameToRemove}'? This will remove access and delete their performance data for the current month.`
        );
        if (!ok) return;
        deleteUserAndData(nameToRemove);
      });
    }

    if (saveTimeSettingsBtn) {
      saveTimeSettingsBtn.addEventListener("click", saveTimeSettings);
    }

    if (deleteMonthDataBtn) {
      deleteMonthDataBtn.addEventListener("click", handleDeleteMonthData);
    }

    if (markLeaveBtn) {
      markLeaveBtn.addEventListener("click", openLeaveModal);
    }
  }

  // ------------------------------
  // ANALYTICS
  // ------------------------------
  function calculateAnalyticsData(selectedUser, monthId, selectedMode) {
    return isUserAdmin()
      ? calculateAnalyticsForAdmin(selectedUser, monthId, selectedMode)
      : calculateAnalyticsForUser(monthId, selectedMode);
  }

  function calculateAnalyticsForAdmin(selectedUser, monthId, selectedMode) {
    const usersToProcess =
      selectedUser === "Whole Team" ? userNames : [selectedUser];

    const modesToProcess =
      selectedMode === "all" ? MODES : [selectedMode];

    let totalFiles = 0;
    let totalErrors = 0;
    let totalMinutes = 0;

    const clientFiles = {};
    const dailyFiles = {};
    const datesForMonth = getDatesForMonth(
      new Date(monthId + "-02T00:00:00Z")
    );

    datesForMonth.forEach((d) => (dailyFiles[d] = 0));

    usersToProcess.forEach((userName) => {
      const userId = createIdFromName(userName);
      const userData = masterData[userId] || {};

      clients.forEach((client) => {
        const clientId = createIdFromName(client);
        if (!clientFiles[client]) clientFiles[client] = 0;

        if (userData[clientId]) {
          datesForMonth.forEach((date) => {
            modesToProcess.forEach((mode) => {
              const dayData = userData[clientId][date]?.modes?.[mode];
              if (!dayData) return;

              const files = dayData.files || 0;
              const errors = dayData.errors || 0;

              totalFiles += files;
              totalErrors += errors;
              clientFiles[client] += files;
              dailyFiles[date] += files;

              const modeCfg = timeConfig[mode] || timeConfig.reviewer;
              const timePerFile =
                modeCfg.clients?.[client] || modeCfg.average || 0;
              totalMinutes += files * timePerFile;
            });
          });
        }
      });

      // unassigned validator
      if (
        modesToProcess.includes("validator") ||
        modesToProcess.includes("both") ||
        selectedMode === "all"
      ) {
        datesForMonth.forEach((date) => {
          const files = userData.unassigned?.[date]?.files || 0;
          if (files > 0) {
            totalFiles += files;
            if (!clientFiles["Total Files (Validator)"])
              clientFiles["Total Files (Validator)"] = 0;
            clientFiles["Total Files (Validator)"] += files;
            dailyFiles[date] += files;
            totalMinutes += files * (timeConfig.validator.average || 0);
          }
        });
      }
    });

    const lineChartLabels = datesForMonth.map(
      (d) => new Date(d + "T00:00:00Z").getUTCDate()
    );
    const lineChartData = datesForMonth.map((d) => dailyFiles[d] || 0);

    return {
      totalFiles,
      totalErrors,
      totalMinutes,
      clientFiles,
      lineChartLabels,
      lineChartData
    };
  }

  function calculateAnalyticsForUser(monthId, selectedMode) {
    const usersToProcess = currentUser ? [currentUser.displayName] : [];
    let totalFiles = 0;
    let totalErrors = 0;
    const dailyFiles = {};

    const datesForMonth = getDatesForMonth(
      new Date(monthId + "-02T00:00:00Z")
    );
    datesForMonth.forEach((d) => (dailyFiles[d] = 0));

    usersToProcess.forEach((userName) => {
      const userId = createIdFromName(userName);
      const userSummary = publicSummaryData[userId];

      if (userSummary && userSummary.dailyData) {
        datesForMonth.forEach((date) => {
          const dayData = userSummary.dailyData[date];
          if (!dayData) return;

          const modesToProcess =
            selectedMode === "all" ? MODES : [selectedMode];

          let filesForDay = 0;
          let errorsForDay = 0;

          modesToProcess.forEach((m) => {
            filesForDay += dayData[m]?.files || 0;
            errorsForDay += dayData[m]?.errors || 0;
          });

          totalFiles += filesForDay;
          totalErrors += errorsForDay;
          dailyFiles[date] += filesForDay;
        });
      }
    });

    const lineChartLabels = datesForMonth.map(
      (d) => new Date(d + "T00:00:00Z").getUTCDate()
    );
    const lineChartData = datesForMonth.map((d) => dailyFiles[d] || 0);

    return {
      totalFiles,
      totalErrors,
      totalMinutes: 0,
      clientFiles: {},
      lineChartLabels,
      lineChartData
    };
  }

  function calculateAttendanceData(monthId) {
    const dates = getDatesForMonth(
      new Date(monthId + "-02T00:00:00Z")
    );
    const userAttendance = {};
    const userTotals = {};

    userNames.forEach((userName) => {
      const userId = createIdFromName(userName);
      userAttendance[userName] = {};
      userTotals[userName] = 0;
      const userData = masterData[userId] || {};

      dates.forEach((date) => {
        let hasData = false;

        if (leaveData[userName] && leaveData[userName][date]) {
          userAttendance[userName][date] = leaveData[userName][date];
          return;
        }

        for (const clientId in userData) {
          const dateData = userData[clientId][date];
          if (!dateData) continue;

          if (
            clientId === "unassigned" &&
            (dateData.files || 0) > 0
          ) {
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
          if (hasData) break;
        }

        userAttendance[userName][date] = hasData;
        if (hasData) userTotals[userName]++;
      });
    });

    return { dates, userAttendance, userTotals };
  }

  function exportAttendanceToCSV(monthId) {
    const { dates, userAttendance, userTotals } =
      calculateAttendanceData(monthId);

    let csv =
      "data:text/csv;charset=utf-8,Team Member," +
      dates
        .map((d) => new Date(d + "T00:00:00Z").getUTCDate())
        .join(",") +
      ",Total Present\r\n";

    userNames.forEach((userName) => {
      let row = `"${userName}",`;
      row += dates
        .map((date) => {
          const status = userAttendance[userName][date];
          if (status === true) return "P";
          if (typeof status === "string") return status.charAt(0);
          return "A";
        })
        .join(",");
      row += `,${userTotals[userName]}\r\n`;
      csv += row;
    });

    const encoded = encodeURI(csv);
    const link = document.createElement("a");
    link.setAttribute("href", encoded);
    link.setAttribute(
      "download",
      `attendance_log_${monthId}.csv`
    );
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function updateAnalyticsView() {
    const userSelect = document.getElementById("analytics-user-select");
    const monthPicker = document.getElementById("analytics-month-picker");
    const modeSelect = document.getElementById("analytics-mode-select");
    if (!monthPicker || !modeSelect) return;

    const selectedUser = isUserAdmin()
      ? userSelect?.value || "Whole Team"
      : currentUser?.displayName;
    const selectedMonth = monthPicker.value;
    const selectedMode = modeSelect.value;
    if (!selectedMonth || !selectedUser) return;

    const data = calculateAnalyticsData(
      selectedUser,
      selectedMonth,
      selectedMode
    );
    UI.updateAnalyticsDOM(data, isUserAdmin());
    UI.renderAnalyticsCharts(
      charts,
      data,
      isUserAdmin(),
      selectedMonth
    );

    if (isUserAdmin()) {
      const attendanceData = calculateAttendanceData(selectedMonth);
      UI.renderAttendanceLog(
        document.getElementById("attendance-table-container"),
        attendanceData
      );
      const exportBtn = document.getElementById("export-attendance-btn");
      if (exportBtn) {
        const newBtn = exportBtn.cloneNode(true);
        exportBtn.parentNode.replaceChild(newBtn, exportBtn);
        newBtn.addEventListener("click", () =>
          exportAttendanceToCSV(selectedMonth)
        );
      }
    }
  }

  function attachAnalyticsEventListeners() {
    const analyticsUserSelect = document.getElementById(
      "analytics-user-select"
    );
    const analyticsModeSelect = document.getElementById(
      "analytics-mode-select"
    );
    const analyticsMonthPicker = document.getElementById(
      "analytics-month-picker"
    );

    if (analyticsUserSelect)
      analyticsUserSelect.addEventListener("change", updateAnalyticsView);
    if (analyticsModeSelect)
      analyticsModeSelect.addEventListener("change", updateAnalyticsView);

    if (analyticsMonthPicker) {
      analyticsMonthPicker.addEventListener("change", () => {
        changeAndSyncMonth(analyticsMonthPicker.value);
      });
    }
  }

  // ------------------------------
  // LEAVE
  // ------------------------------
  function openLeaveModal() {
    if (!leaveUserSelect) return;
    leaveUserSelect.innerHTML = userNames
      .map((name) => `<option value="${name}">${name}</option>`)
      .join("");
    leaveDatePicker.value = getTodayIST();
    leaveModal.classList.remove("hidden");
  }

  function closeLeaveModal() {
    leaveModal.classList.add("hidden");
  }

  async function saveLeave() {
    const userName = leaveUserSelect.value;
    const date = leaveDatePicker.value;
    const leaveType = leaveTypeSelect.value;
    const monthId = date.substring(0, 7);
    const docId = `${createIdFromName(userName)}-${date}`;

    if (!userName || !date || !leaveType) {
      UI.showNotification("Please fill all leave fields.", "error");
      return;
    }

    try {
      const leaveRef = doc(db, "leaveTracker", docId);
      await setDoc(leaveRef, {
        userName,
        date,
        month: monthId,
        type: leaveType
      });

      if (!leaveData[userName]) leaveData[userName] = {};
      leaveData[userName][date] = leaveType;

      updateAnalyticsView();
      UI.showNotification(
        `${userName}'s leave marked for ${date}.`,
        "success"
      );
      closeLeaveModal();
    } catch (err) {
      console.error("Error saving leave:", err);
      UI.showNotification("Failed to save leave.", "error");
    }
  }

  closeLeaveModalBtn.addEventListener("click", closeLeaveModal);
  saveLeaveBtn.addEventListener("click", saveLeave);

  // ------------------------------
  // LEADERBOARD
  // ------------------------------
  function updateLeaderboardView() {
    const today = new Date();
    const dayOfWeek = today.getUTCDay();
    const weekStart = new Date(today);
    weekStart.setUTCDate(
      today.getUTCDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1)
    );
    const weeklyDates = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setUTCDate(weekStart.getUTCDate() + i);
      return d.toISOString().split("T")[0];
    });

    const monthlyDates = getDatesForMonth(today);

    const weeklyData = calculateSummaryForPeriod(weeklyDates);
    const monthlyData = calculateSummaryForPeriod(monthlyDates);

    weeklyData.userData.sort((a, b) => b.files - a.files);
    monthlyData.userData.sort((a, b) => b.files - a.files);
    UI.populateLeaderboard(
      "weekly-files-leaderboard",
      weeklyData.userData,
      "files"
    );
    UI.populateLeaderboard(
      "monthly-files-leaderboard",
      monthlyData.userData,
      "files"
    );

    weeklyData.userData.sort(
      (a, b) =>
        (a.files > 0 ? a.errors / a.files : 999) -
        (b.files > 0 ? b.errors / b.files : 999)
    );
    monthlyData.userData.sort(
      (a, b) =>
        (a.files > 0 ? a.errors / a.files : 999) -
        (b.files > 0 ? b.errors / b.files : 999)
    );

    UI.populateLeaderboard(
      "weekly-error-leaderboard",
      weeklyData.userData,
      "errorRate"
    );
    UI.populateLeaderboard(
      "monthly-error-leaderboard",
      monthlyData.userData,
      "errorRate"
    );
  }

  // ------------------------------
  // TEAM HUB
  // ------------------------------
  function attachTeamHubEventListeners() {
    const postStandupBtn = document.getElementById("post-standup-btn");
    const postKudosBtn = document.getElementById("post-kudos-btn");

    if (postStandupBtn)
      postStandupBtn.addEventListener("click", postStandup);
    if (postKudosBtn)
      postKudosBtn.addEventListener("click", postKudos);

    const standupQueryRef = query(
      collection(db, "standups"),
      orderBy("timestamp", "desc"),
      limit(20)
    );
    onSnapshot(standupQueryRef, (snapshot) => {
      UI.displayStandupPosts(
        document.getElementById("standup-posts-container"),
        snapshot
      );
    });

    const kudosQueryRef = query(
      collection(db, "kudos"),
      orderBy("timestamp", "desc"),
      limit(20)
    );
    onSnapshot(kudosQueryRef, (snapshot) => {
      UI.displayKudosPosts(
        document.getElementById("kudos-posts-container"),
        snapshot
      );
    });
  }

  async function postStandup() {
    const input = document.getElementById("standup-input");
    const message = input.value.trim();
    if (!message || !currentUser) return;

    await addDoc(collection(db, "standups"), {
      author: currentUser.displayName,
      message,
      timestamp: serverTimestamp()
    });
    input.value = "";
  }

  async function postKudos() {
    const recipient = document.getElementById("kudos-user-select")?.value;
    const input = document.getElementById("kudos-input");
    const message = input.value.trim();
    if (!message || !recipient || !currentUser) return;

    await addDoc(collection(db, "kudos"), {
      author: currentUser.displayName,
      recipient,
      message,
      timestamp: serverTimestamp()
    });
    input.value = "";
  }

  // ------------------------------
  // GLOBAL EVENT HOOKS
  // ------------------------------
  function attachGlobalListeners() {
    // month navigation inside user panes
    tabContent.addEventListener("click", (e) => {
      if (e.target.classList.contains("prev-month")) {
        currentDate.setUTCMonth(currentDate.getUTCMonth() - 1);
        const newMonthString = `${currentDate.getUTCFullYear()}-${String(
          currentDate.getUTCMonth() + 1
        ).padStart(2, "0")}`;
        changeAndSyncMonth(newMonthString);
      }

      if (e.target.classList.contains("next-month")) {
        currentDate.setUTCMonth(currentDate.getUTCMonth() + 1);
        const newMonthString = `${currentDate.getUTCFullYear()}-${String(
          currentDate.getUTCMonth() + 1
        ).padStart(2, "0")}`;
        changeAndSyncMonth(newMonthString);
      }

      if (e.target.classList.contains("quick-entry-btn")) {
        const user = e.target.dataset.user;
        if (user) openQuickEntryModal(user);
      }

      if (e.target.classList.contains("add-note-btn")) {
        const { user, date } = e.target.dataset;
        openNotesModal(user, date);
      }
    });

    // back-to-top if exists
    const backToTopButton = document.getElementById("back-to-top");
    if (backToTopButton) {
      backToTopButton.onclick = () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
      window.addEventListener("scroll", () => {
        if (
          document.body.scrollTop > 100 ||
          document.documentElement.scrollTop > 100
        ) {
          backToTopButton.classList.remove("hidden");
        } else {
          backToTopButton.classList.add("hidden");
        }
      });
    }
  }
});
