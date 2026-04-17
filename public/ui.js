/* ========================================================================
   UI.JS — DARK THEME ENTERPRISE UI MODULE
   ======================================================================== */

export const qs  = (s) => document.querySelector(s);
export const qsa = (s) => document.querySelectorAll(s);
export const createEl = (tag) => document.createElement(tag);
export const idSafe = (str) =>
    str ? str.replace(/[^a-zA-Z0-9]/g, "-").toLowerCase() : "";

/* ========================================================================
   1) GLOBAL TOAST SYSTEM
   ======================================================================== */

export function showNotification(msg, type = "success") {
    const box = qs("#notification-container");
    if (!box) return;
    const toast = createEl("div");

    const isSuccess = type === "success";
    toast.className = "toast-item";
    toast.style.cssText = isSuccess
        ? `background:rgba(10,26,18,0.95);border:1px solid rgba(52,211,153,0.2);border-left:3px solid #34d399;color:#a7f3d0;`
        : `background:rgba(26,10,10,0.95);border:1px solid rgba(248,113,113,0.2);border-left:3px solid #f87171;color:#fca5a5;`;

    toast.innerHTML = `
        <span>${isSuccess
            ? `<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`
            : `<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`
        }</span>
        <span>${msg}</span>`;

    box.appendChild(toast);

    setTimeout(() => { toast.style.opacity = "0"; toast.style.transform = "translateX(20px)"; }, 3000);
    setTimeout(() => toast.remove(), 3500);
}

/* ========================================================================
   2) LOGIN → RESET UI
   ======================================================================== */

export function resetUIForLogout() {
    const title = qs("#login-title");
    const msg   = qs("#login-message");
    if (title) title.innerHTML = `<span class="gradient-text">one</span>origin`;
    if (msg)   msg.textContent = "Sign in to your team workspace";

    qs("#login-btn")?.classList.remove("hidden");
    qs("#go-back-btn")?.classList.add("hidden");

    const ls = qs("#login-screen");
    const mc = qs("#main-content");
    if (ls) ls.style.display = "flex";
    if (mc) mc.classList.add("hidden");
}

/* ========================================================================
   3) TABS
   ======================================================================== */

export function renderTabs(tabs) {
    const box = qs("#tabs");
    if (!box) return;
    box.innerHTML = "";

    tabs.forEach((t) => {
        const b = createEl("button");
        b.className = "tab-btn";
        b.dataset.tab = t.id;
        b.textContent = t.label;
        if (t.active) b.classList.add("active-tab");
        box.appendChild(b);
    });
}

/* ========================================================================
   4) LOADING SPINNER
   ======================================================================== */

export function toggleLoading(show) {
    qs("#loading-spinner")?.classList[show ? "remove" : "add"]("hidden");
}

/* ========================================================================
   5) SUMMARY TABLES
   ======================================================================== */

export function generateSummaryTableHTML(data) {
    if (!data || !data.userData)
        return `<p class="text-center text-[#6b6b8a] py-12 text-sm">No data found.</p>`;

    return `
    <table class="summary-table">
        <thead>
            <tr>
                <th>Name</th>
                <th>Files</th>
                <th>Errors</th>
                <th>Days</th>
                <th>Error Rate</th>
            </tr>
        </thead>
        <tbody>
            ${data.userData.map((u) => {
                const rate = u.files ? ((u.errors / u.files) * 100).toFixed(2) : "0.00";
                return `
                <tr>
                    <td class="font-semibold text-[#e2e2f0]">${u.name}</td>
                    <td class="font-mono text-[#5b8dee]">${u.files}</td>
                    <td class="font-mono text-[#f87171]">${u.errors}</td>
                    <td>${u.daysWorked}</td>
                    <td class="font-semibold ${rate > 4 ? "text-[#f87171]" : "text-[#34d399]"}">${rate}%</td>
                </tr>`;
            }).join("")}
        </tbody>
    </table>`;
}

/* ========================================================================
   6) CHARTS
   ======================================================================== */

export function renderChart(id, chartStore, key, summaryData) {
    const cv = qs(`#${id}`);
    if (!cv) return;
    if (chartStore[key]) chartStore[key].destroy();

    const labels = summaryData.userData.map((u) => u.name);
    const files  = summaryData.userData.map((u) => u.files);
    const errors = summaryData.userData.map((u) => u.errors);

    chartStore[key] = new Chart(cv.getContext("2d"), {
        type: "bar",
        data: {
            labels,
            datasets: [
                { label: "Files",  data: files,  backgroundColor: "rgba(91,141,238,0.8)",  borderRadius: 6, borderSkipped: false },
                { label: "Errors", data: errors, backgroundColor: "rgba(248,113,113,0.8)", borderRadius: 6, borderSkipped: false }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: "#6b6b8a", font: { family: "Inter", size: 11 }, boxWidth: 10, borderRadius: 4 }
                }
            },
            scales: {
                x: {
                    ticks: { color: "#6b6b8a", font: { family: "Inter" } },
                    grid:  { color: "rgba(255,255,255,0.04)" }
                },
                y: {
                    beginAtZero: true,
                    ticks: { color: "#6b6b8a", font: { family: "Inter" } },
                    grid:  { color: "rgba(255,255,255,0.04)" }
                }
            }
        }
    });
}

/* ========================================================================
   7) QUICK ENTRY
   ======================================================================== */

export function buildQuickEntryRows(clients) {
    return clients.map((c) => `
        <div class="client-row" data-client="${c}">
            <span class="truncate font-medium text-sm text-[#e2e2f0]">${c}</span>
            <input type="number" class="modal-input" data-type="files"  placeholder="Files"  min="0"/>
            <input type="number" class="modal-input" data-type="errors" placeholder="Errors" min="0"/>
        </div>`).join("");
}

export function populateQuickEntryForm(clients, query) {
    const box = qs("#quick-entry-form-container");
    if (!box) return;
    const filtered = query
        ? clients.filter((c) => c.toLowerCase().includes(query.toLowerCase()))
        : clients;
    box.innerHTML = buildQuickEntryRows(filtered);
}

/* ========================================================================
   8) USER MONTH GRID
   ======================================================================== */

export function generateUserMonthTableHTML(user, clients, modes, dates, dataMap, today) {
    const uid = idSafe(user);

    const header = dates.map((d) => `
        <th class="px-3 py-2 text-xs text-center border-l border-white/5 ${d === today ? "bg-[rgba(91,141,238,0.15)]" : ""}">
            ${new Date(d).getUTCDate()}
        </th>`).join("");

    let rows = "";
    clients.forEach((client) => {
        const cid = idSafe(client);
        modes.forEach((mode, i) => {
            rows += `<tr class="border-b border-white/5 hover:bg-white/[0.02]">`;
            if (i === 0) {
                rows += `
                <td rowspan="${modes.length}"
                    class="sticky left-0 px-4 py-3 border-r border-white/5 font-semibold text-[#5b8dee] bg-[#0f0f1a] text-sm">
                    ${client}
                </td>`;
            }
            rows += `<td class="px-3 py-2 text-[#6b6b8a] text-xs uppercase tracking-wide">${mode}</td>`;
            dates.forEach((d) => {
                const val = dataMap?.[uid]?.[cid]?.[d]?.[mode] || { files: 0, errors: 0 };
                rows += `
                <td class="px-2 py-2 border-l border-white/5 ${d === today ? "bg-[rgba(91,141,238,0.08)]" : ""}">
                    <div class="flex gap-1">
                        <input type="number" data-user="${user}" data-client="${client}"
                               data-mode="${mode}" data-date="${d}" data-type="files"
                               class="performance-apple-input" value="${val.files}"/>
                        <input type="number" data-user="${user}" data-client="${client}"
                               data-mode="${mode}" data-date="${d}" data-type="errors"
                               class="performance-apple-input" value="${val.errors}"/>
                    </div>
                </td>`;
            });
            rows += "</tr>";
        });
    });

    return `
    <div class="glass-card-static p-4 rounded-2xl overflow-x-auto">
        <h2 class="text-lg font-semibold mb-4 text-[#e2e2f0]">${user} — Monthly Data</h2>
        <table class="dark-table">
            <thead class="sticky-header bg-[#0f0f1a]">
                <tr>
                    <th class="px-4 py-2">Client</th>
                    <th class="px-4 py-2">Mode</th>
                    ${header}
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
    </div>`;
}

/* ========================================================================
   9) ANALYTICS CARDS (legacy)
   ======================================================================== */

export function updateAnalyticsCards(data) {
    const fmt = qs("#analytics-total-files");
    const fme = qs("#analytics-total-errors");
    const fmr = qs("#analytics-error-rate");
    const fmt2 = qs("#analytics-total-time");
    if (fmt) fmt.textContent = data.totalFiles;
    if (fme) fme.textContent = data.totalErrors;
    const rate = data.totalFiles
        ? ((data.totalErrors / data.totalFiles) * 100).toFixed(2)
        : "0.00";
    if (fmr) fmr.textContent = `${rate}%`;
    if (fmt2) fmt2.textContent = `${data.hours}h ${data.minutes}m`;
}

/* ========================================================================
   10) ATTENDANCE TABLE
   ======================================================================== */

export function renderAttendanceTable(container, dates, users, map) {
    const header = dates.map((d) =>
        `<th class="px-2 py-2 text-xs text-center">${new Date(d).getUTCDate()}</th>`
    ).join("");

    let body = "";
    users.forEach((u) => {
        const row = map[u] || {};
        body += `<tr class="border-b border-white/5">
            <td class="px-3 py-2 font-semibold text-[#e2e2f0] whitespace-nowrap">${u}</td>`;
        dates.forEach((d) => {
            let icon = `<span class="attend-absent">·</span>`;
            if (row[d] === true)         icon = `<span class="attend-present">✔</span>`;
            if (typeof row[d] === "string") icon = `<span class="attend-leave" title="${row[d]}">${row[d].substring(0,2).toUpperCase()}</span>`;
            body += `<td class="px-2 py-2 text-center">${icon}</td>`;
        });
        body += "</tr>";
    });

    container.innerHTML = `
    <table class="dark-table">
        <thead>
            <tr>
                <th class="px-3 py-2">User</th>
                ${header}
            </tr>
        </thead>
        <tbody>${body}</tbody>
    </table>`;
}

/* ========================================================================
   11) ADMIN PANEL HTML
   ======================================================================== */

export function getAdminPanelHTML(clients, adminUsers, timeConfig, MODES, userNames, userEmails, monthlyGoal, weeklyGoal) {
    return `
    <div class="space-y-6 fade-in">
        <!-- Header -->
        <div class="flex items-center gap-3 mb-2">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center"
                 style="background:linear-gradient(135deg,rgba(245,158,11,0.2),rgba(245,158,11,0.1));border:1px solid rgba(245,158,11,0.2);">
                <svg class="w-4 h-4 text-[#f59e0b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                </svg>
            </div>
            <div>
                <h2 class="text-xl font-bold text-[#e2e2f0]">Admin Control Panel</h2>
                <p class="text-xs text-[#6b6b8a]">Manage users, clients & system settings</p>
            </div>
        </div>

        <!-- USER EMAIL SECTION -->
        <div class="admin-section">
            <h3 class="text-base font-semibold text-[#e2e2f0] mb-3">User Email Mapping</h3>
            <div id="admin-email-list" class="space-y-2 max-h-56 overflow-y-auto pr-1">
                ${userNames.map((u) => `
                <div class="user-email-row admin-list-item" data-name="${u}">
                    <span class="font-medium text-[#c2c2e0] min-w-[120px]">${u}</span>
                    <input class="user-email-input dark-input flex-1 mx-3"
                           data-user="${u}"
                           value="${userEmails[u] || ""}"
                           placeholder="email@example.com"/>
                    <button class="remove-user-email-btn text-[#f87171] hover:text-red-400 text-xs font-medium transition-colors"
                            data-user="${u}">Remove</button>
                </div>`).join("")}
            </div>
            <div id="user-email-list" class="hidden"></div>
            <div class="flex gap-2 mt-3">
                <input id="new-user-name"  class="dark-input" placeholder="User Name"/>
                <input id="new-user-email" class="dark-input" placeholder="Email"/>
                <button id="add-user-email-btn" class="btn-primary whitespace-nowrap px-4 text-sm">Add</button>
            </div>
            <button id="save-user-email-changes-btn" class="btn-primary w-full mt-3 text-sm">Save Changes</button>
        </div>

        <!-- CLIENTS -->
        <div class="admin-section">
            <h3 class="text-base font-semibold text-[#e2e2f0] mb-3">Clients</h3>
            <div id="client-list" class="space-y-1 max-h-52 overflow-y-auto pr-1 mb-3">
                ${clients.map((c) => `
                <div class="admin-list-item">
                    <span class="text-[#c2c2e0]">${c}</span>
                    <button class="remove-client-btn text-[#f87171] hover:text-red-400 text-xs font-medium" data-client="${c}">Remove</button>
                </div>`).join("")}
            </div>
            <div class="flex gap-2">
                <input id="new-client-input" class="dark-input" placeholder="New client name"/>
                <button id="add-client-btn" class="btn-primary px-4 text-sm whitespace-nowrap">Add</button>
            </div>
        </div>

        <!-- ADMINS -->
        <div class="admin-section">
            <h3 class="text-base font-semibold text-[#e2e2f0] mb-3">Admin Users</h3>
            <div id="admin-list" class="space-y-1 max-h-52 overflow-y-auto pr-1 mb-3">
                ${adminUsers.map((a) => `
                <div class="admin-list-item">
                    <span class="text-[#c2c2e0]">${a}</span>
                    <button data-admin="${a}" class="remove-admin-btn text-[#f87171] hover:text-red-400 text-xs font-medium">Remove</button>
                </div>`).join("")}
            </div>
            <div class="flex gap-2">
                <input id="new-admin-input" class="dark-input" placeholder="Admin name"/>
                <button id="add-admin-btn" class="btn-primary px-4 text-sm whitespace-nowrap">Add</button>
            </div>
        </div>

        <!-- TIME CONFIG -->
        <div class="admin-section">
            <h3 class="text-base font-semibold text-[#e2e2f0] mb-4">Time Settings (AHT)</h3>
            ${MODES.map((m) => `
            <div class="mb-4 p-3 rounded-xl border border-white/5" style="background:rgba(255,255,255,0.02);">
                <h4 class="font-semibold text-sm text-[#c2c2e0] mb-3 capitalize">${m} Mode</h4>
                <div class="flex items-center gap-3 mb-3">
                    <label class="text-xs text-[#6b6b8a] whitespace-nowrap">Default AHT (min)</label>
                    <input type="number" class="dark-input" data-mode="${m}" value="${timeConfig?.[m]?.average || 0}" style="max-width:100px;"/>
                </div>
                <div class="space-y-1.5 max-h-36 overflow-y-auto">
                    ${clients.map((c) => `
                    <div class="flex justify-between items-center gap-3">
                        <span class="text-xs text-[#c2c2e0] flex-1 truncate">${c}</span>
                        <input type="number" class="dark-input text-xs"
                               data-mode="${m}" data-client="${c}"
                               style="max-width:90px;"
                               value="${timeConfig?.[m]?.clients?.[c] || ""}" placeholder="mins"/>
                    </div>`).join("")}
                </div>
            </div>`).join("")}
            <button id="save-time-settings-btn" class="btn-primary w-full text-sm">Save Time Settings</button>
        </div>

        <!-- GOALS -->
        <div class="admin-section">
            <h3 class="text-base font-semibold text-[#e2e2f0] mb-3">Goals</h3>
            <div class="flex gap-3 items-center mb-3">
                <label class="text-sm text-[#c2c2e0] whitespace-nowrap min-w-[110px]">Monthly Goal:</label>
                <input id="goal-input" type="number" class="dark-input" value="${monthlyGoal}"/>
                <button id="save-goal-btn" class="btn-primary px-4 text-sm whitespace-nowrap">Save</button>
            </div>
            <div class="flex gap-3 items-center">
                <label class="text-sm text-[#c2c2e0] whitespace-nowrap min-w-[110px]">Weekly Goal:</label>
                <input id="weekly-goal-input" type="number" class="dark-input" value="${weeklyGoal}"/>
                <button id="save-weekly-goal-btn" class="btn-primary px-4 text-sm whitespace-nowrap">Save</button>
            </div>
        </div>

        <!-- DANGER ZONE -->
        <div class="danger-zone">
            <h3 class="text-sm font-bold text-[#f87171] mb-1">Danger Zone</h3>
            <p class="text-xs text-[#f87171]/70 mb-3">Deletes ALL data for the current month. This action cannot be undone.</p>
            <button id="delete-month-data-btn" class="btn-danger text-sm">Delete Month Data</button>
        </div>
    </div>`;
}

/* ========================================================================
   12) REFRESH USER EMAIL LIST (ADMIN)
   ======================================================================== */

export function reRenderUserEmailList(container, userNames, emails) {
    container.innerHTML = userNames.map((u) => `
        <div class="user-email-row admin-list-item" data-name="${u}">
            <span class="font-medium text-[#c2c2e0] min-w-[120px]">${u}</span>
            <input class="user-email-input dark-input flex-1 mx-3" data-user="${u}" value="${emails[u] || ""}"/>
            <button data-user="${u}" class="remove-user-email-btn text-[#f87171] text-xs font-medium">Remove</button>
        </div>`).join("");
}

/* ========================================================================
   13) TEAM HUB
   ======================================================================== */

export function getTeamHubPaneHTML(users) {
    return `
    <div class="space-y-6 fade-in">
        <div class="flex items-center gap-3 mb-2">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center"
                 style="background:linear-gradient(135deg,rgba(91,141,238,0.2),rgba(140,101,247,0.15));border:1px solid rgba(91,141,238,0.2);">
                <svg class="w-4 h-4 text-[#5b8dee]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
                </svg>
            </div>
            <div>
                <h2 class="text-xl font-bold text-[#e2e2f0]">Team Hub</h2>
                <p class="text-xs text-[#6b6b8a]">Stand-ups, kudos & team activity</p>
            </div>
        </div>

        <div class="grid lg:grid-cols-2 gap-6">
            <!-- Daily Stand-up -->
            <div class="glass-card-static p-5 rounded-2xl">
                <h3 class="text-base font-semibold text-[#e2e2f0] mb-4 flex items-center gap-2">
                    <span class="inline-block w-2 h-2 rounded-full bg-[#5b8dee]"></span>
                    Daily Stand-up
                </h3>
                <textarea id="standup-input"
                          class="dark-input resize-none mb-3"
                          style="height:90px;"
                          placeholder="What are you working on today?"></textarea>
                <button id="post-standup-btn" class="btn-primary text-sm w-full">Post Update</button>
                <div id="standup-posts-container" class="mt-4 space-y-2 max-h-64 overflow-y-auto"></div>
            </div>

            <!-- Kudos -->
            <div class="glass-card-static p-5 rounded-2xl">
                <h3 class="text-base font-semibold text-[#e2e2f0] mb-4 flex items-center gap-2">
                    <span class="inline-block w-2 h-2 rounded-full bg-[#f59e0b]"></span>
                    Kudos 🎉
                </h3>
                <select id="kudos-user-select" class="dark-input mb-2">
                    ${users.map((u) => `<option>${u}</option>`).join("")}
                </select>
                <textarea id="kudos-input"
                          class="dark-input resize-none mb-3"
                          style="height:90px;"
                          placeholder="Say something positive!"></textarea>
                <button id="post-kudos-btn" class="btn-primary text-sm w-full">Send Kudos</button>
                <div id="kudos-posts-container" class="mt-4 space-y-2 max-h-64 overflow-y-auto"></div>
            </div>
        </div>
    </div>`;
}

export function displayStandupPosts(container, snapshot) {
    container.innerHTML = "";
    snapshot.forEach((doc) => {
        const d = doc.data();
        const timeStr = d.timestamp ? d.timestamp.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "...";
        container.innerHTML += `
        <div class="standup-post">
            <p class="text-sm text-[#c2c2e0]">${d.message}</p>
            <p class="text-xs text-[#6b6b8a] mt-1.5">— <b class="text-[#5b8dee]">${d.author}</b> at ${timeStr}</p>
        </div>`;
    });
}

export function displayKudosPosts(container, snapshot) {
    container.innerHTML = "";
    snapshot.forEach((doc) => {
        const d = doc.data();
        container.innerHTML += `
        <div class="kudos-post">
            <p class="text-sm text-[#e2e2f0]">${d.message}</p>
            <p class="text-xs text-[#f59e0b] mt-1.5">🎉 <b>${d.author}</b> → <b>${d.recipient}</b></p>
        </div>`;
    });
}

/* ========================================================================
   14) LEADERBOARD
   ======================================================================== */

export function getLeaderboardPaneHTML() {
    return `
    <div class="space-y-6 fade-in">
        <div class="flex items-center gap-3 mb-2">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center"
                 style="background:linear-gradient(135deg,rgba(245,158,11,0.2),rgba(245,158,11,0.1));border:1px solid rgba(245,158,11,0.2);">
                <svg class="w-4 h-4 text-[#f59e0b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
                </svg>
            </div>
            <div>
                <h2 class="text-xl font-bold text-[#e2e2f0]">Leaderboard</h2>
                <p class="text-xs text-[#6b6b8a]">Top performers by files & quality</p>
            </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div class="glass-card-static p-5 rounded-2xl">
                <h3 class="text-sm font-semibold text-[#5b8dee] mb-4 uppercase tracking-wide">Top Files — Weekly</h3>
                <ol id="weekly-files-leaderboard" class="leaderboard-list"></ol>
            </div>
            <div class="glass-card-static p-5 rounded-2xl">
                <h3 class="text-sm font-semibold text-[#5b8dee] mb-4 uppercase tracking-wide">Top Files — Monthly</h3>
                <ol id="monthly-files-leaderboard" class="leaderboard-list"></ol>
            </div>
            <div class="glass-card-static p-5 rounded-2xl">
                <h3 class="text-sm font-semibold text-[#34d399] mb-4 uppercase tracking-wide">Best Quality — Weekly</h3>
                <ol id="weekly-error-leaderboard" class="leaderboard-list"></ol>
            </div>
            <div class="glass-card-static p-5 rounded-2xl">
                <h3 class="text-sm font-semibold text-[#34d399] mb-4 uppercase tracking-wide">Best Quality — Monthly</h3>
                <ol id="monthly-error-leaderboard" class="leaderboard-list"></ol>
            </div>
        </div>
    </div>`;
}

export function populateLeaderboard(elementId, list, metric) {
    const box = qs(`#${elementId}`);
    if (!box) return;
    box.innerHTML = "";
    list.slice(0, 5).forEach((u) => {
        const desc = metric === "files"
            ? `<span class="ml-auto font-semibold text-[#5b8dee]">${u.files} files</span>`
            : `<span class="ml-auto font-semibold text-[#34d399]">${((u.errors / u.files) * 100).toFixed(2)}% err</span>`;
        box.innerHTML += `<li><span class="flex-1 truncate text-[#e2e2f0]">${u.name}</span>${desc}</li>`;
    });
}

/* ========================================================================
   15) ANALYTICS PANE HTML
   ======================================================================== */

export function getAnalyticsPaneHTML(userNames, isAdmin, modes, currentMonthVal) {
    const userSelectHTML = isAdmin
        ? `<select id="analytics-user-select" class="dark-input">
               <option value="Whole Team">Whole Team</option>
               ${userNames.map((u) => `<option value="${u}">${u}</option>`).join("")}
           </select>`
        : `<div class="text-sm font-semibold text-[#5b8dee] px-2">My Analytics</div>`;

    return `
    <div class="space-y-6 fade-in">
        <!-- Controls -->
        <div class="glass-card-static p-4 rounded-2xl flex flex-wrap gap-3 items-center justify-between">
            <div class="flex flex-wrap items-center gap-3">
                ${userSelectHTML}
                <input type="month" id="analytics-month-picker"
                       class="dark-input" style="max-width:160px;"
                       value="${currentMonthVal}"/>
                <select id="analytics-mode-select" class="dark-input" style="max-width:150px;">
                    <option value="all">All Modes</option>
                    ${modes.map((m) => `<option value="${m}">${m.charAt(0).toUpperCase() + m.slice(1)}</option>`).join("")}
                </select>
            </div>
            <div id="analytics-export-container"></div>
        </div>

        <!-- Stat Cards -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div class="stat-card blue">
                <p class="text-xs font-semibold text-[#6b6b8a] uppercase tracking-wider mb-2">Total Files</p>
                <p id="ana-total-files" class="text-3xl font-bold text-[#5b8dee]">—</p>
            </div>
            <div class="stat-card" style="position:relative;overflow:hidden;">
                <div class="absolute top-0 right-0 w-20 h-20 rounded-full filter blur-[24px] opacity-[0.12]" style="background:#f87171;"></div>
                <p class="text-xs font-semibold text-[#6b6b8a] uppercase tracking-wider mb-2">Total Errors</p>
                <p id="ana-total-errors" class="text-3xl font-bold text-[#f87171]">—</p>
            </div>
            <div class="stat-card" style="position:relative;overflow:hidden;">
                <div class="absolute top-0 right-0 w-20 h-20 rounded-full filter blur-[24px] opacity-[0.12]" style="background:#5b8dee;"></div>
                <p class="text-xs font-semibold text-[#6b6b8a] uppercase tracking-wider mb-2">Error Rate</p>
                <p id="ana-error-rate" class="text-3xl font-bold text-[#5b8dee]">—</p>
            </div>
            <div class="stat-card green">
                <p class="text-xs font-semibold text-[#6b6b8a] uppercase tracking-wider mb-2">Est. Time</p>
                <p id="ana-total-time" class="text-3xl font-bold text-[#34d399]">—</p>
            </div>
        </div>

        <!-- Charts -->
        <div class="grid lg:grid-cols-2 gap-5">
            <div class="glass-card-static p-5 rounded-2xl">
                <h3 class="text-sm font-semibold text-[#e2e2f0] mb-4">Daily Volume Trend</h3>
                <div style="height:200px; position:relative;">
                    <canvas id="analytics-line-chart"></canvas>
                </div>
            </div>
            <div class="glass-card-static p-5 rounded-2xl">
                <h3 class="text-sm font-semibold text-[#e2e2f0] mb-4">Distribution by Client</h3>
                <div class="flex justify-center" style="height:200px; position:relative;">
                    <canvas id="analytics-pie-chart"></canvas>
                </div>
            </div>
        </div>

        ${isAdmin ? `
        <!-- Attendance Log -->
        <div class="glass-card-static p-5 rounded-2xl">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-sm font-semibold text-[#e2e2f0]">Attendance Log</h3>
                <button id="export-attendance-btn" class="btn-ghost text-xs">Export CSV</button>
            </div>
            <div id="attendance-table-container" class="overflow-x-auto"></div>
        </div>` : ""}
    </div>`;
}

/* ========================================================================
   16) USER DATA TABLE GENERATION
   ======================================================================== */

export function generateTableHTMLForUser(userName, currentDate, clients, modes, masterData, todayStr) {
    const userId = idSafe(userName);

    const year  = currentDate.getUTCFullYear();
    const month = currentDate.getUTCMonth();
    const numDays = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const dates = Array.from({ length: numDays }, (_, i) =>
        `${year}-${String(month + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`
    );

    // Header
    const dateHeaders = dates.map((d) => {
        const isToday = d === todayStr;
        const dateObj  = new Date(d);
        const dayName  = dateObj.toLocaleDateString("en-US", { weekday: "short" });
        const dayNum   = dateObj.getUTCDate();
        return `
        <th class="px-1.5 py-2 min-w-[58px] text-center border-l border-white/5 ${isToday ? "bg-[rgba(91,141,238,0.12)]" : ""}">
            <div class="text-[0.6rem] uppercase tracking-wide text-[#6b6b8a]">${dayName}</div>
            <div class="text-xs font-bold ${isToday ? "text-[#5b8dee]" : "text-[#c2c2e0]"}">${dayNum}</div>
        </th>`;
    }).join("");

    // Client rows
    const clientRows = clients.map((client) => {
        const clientId = idSafe(client);
        let modeRows = "";

        modes.forEach((mode, idx) => {
            const dataCells = dates.map((date) => {
                const cellData = masterData?.[userId]?.[clientId]?.[date]?.modes?.[mode] || { files: 0, errors: 0 };
                const isToday  = date === todayStr;
                return `
                <td class="p-1 border-l border-white/5 ${isToday ? "bg-[rgba(91,141,238,0.07)]" : ""}">
                    <div class="flex flex-col gap-0.5">
                        <input type="number"
                               placeholder="F"
                               class="performance-apple-input"
                               data-user="${userName}"
                               data-client="${client}"
                               data-mode="${mode}"
                               data-date="${date}"
                               data-type="files"
                               min="0"
                               value="${cellData.files || ""}"/>
                        <input type="number"
                               placeholder="E"
                               class="performance-apple-input"
                               style="color:#f87171;"
                               data-user="${userName}"
                               data-client="${client}"
                               data-mode="${mode}"
                               data-date="${date}"
                               data-type="errors"
                               min="0"
                               value="${cellData.errors || ""}"/>
                        <div class="saving-indicator flex justify-center"></div>
                    </div>
                </td>`;
            }).join("");

            modeRows += `
            <tr class="hover:bg-white/[0.015] transition-colors">
                <td class="px-3 py-1.5 text-[0.68rem] font-semibold text-[#6b6b8a] border-r border-white/5 text-right uppercase tracking-wide whitespace-nowrap">
                    ${mode}
                </td>
                ${dataCells}
            </tr>`;
        });

        return `
        <tr class="border-b border-white/5" style="background:rgba(91,141,238,0.04);">
            <td class="px-4 py-2 font-bold text-[#5b8dee] border-r border-white/5 sticky left-0 z-10 text-sm whitespace-nowrap"
                style="background:#0f0f1a;">
                ${client}
            </td>
            <td colspan="${dates.length}" class="px-2 py-1 text-xs text-[#6b6b8a] italic"></td>
        </tr>
        ${modeRows}`;
    }).join("");

    // Validator row
    const validatorCells = dates.map((date) => {
        const val = masterData?.[userId]?.unassigned?.[date]?.files || 0;
        return `
        <td class="p-1 border-l border-white/5">
            <input type="number"
                   class="performance-apple-input"
                   data-user="${userName}"
                   data-client="Total Files (Validator)"
                   data-mode="validator"
                   data-date="${date}"
                   data-type="files"
                   value="${val || ""}"/>
            <div class="saving-indicator flex justify-center"></div>
        </td>`;
    }).join("");

    const validatorRow = `
    <tr style="background:rgba(52,211,153,0.04);">
        <td class="px-4 py-3 font-bold text-[#34d399] border-r border-white/5 sticky left-0 z-10 whitespace-nowrap text-sm"
            style="background:#0f0f1a;">
            Validator Total
        </td>
        ${validatorCells}
    </tr>`;

    const monthName = currentDate.toLocaleString("default", { month: "long", year: "numeric" });

    return `
    <div class="flex flex-col h-full gap-4">
        <!-- Toolbar -->
        <div class="glass-card-static p-3 rounded-xl flex items-center justify-between flex-wrap gap-3">
            <div class="flex items-center gap-3">
                <button class="prev-month btn-ghost py-1.5 px-3">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
                    </svg>
                </button>
                <h2 class="text-base font-bold text-[#e2e2f0]">${monthName}</h2>
                <button class="next-month btn-ghost py-1.5 px-3">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
                    </svg>
                </button>
            </div>
            <button class="quick-entry-btn btn-primary text-xs" data-user="${userName}">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/>
                </svg>
                Quick Entry
            </button>
        </div>

        <!-- Table -->
        <div class="glass-card-static rounded-2xl overflow-hidden flex-1">
            <div class="overflow-auto" style="max-height:70vh;">
                <table class="dark-table">
                    <thead class="sticky top-0 z-20" style="background:#0c0c17;">
                        <tr>
                            <th class="px-4 py-3 min-w-[190px] sticky left-0 z-30 border-r border-white/5 text-left"
                                style="background:#0c0c17;">
                                Client / Mode
                            </th>
                            ${dateHeaders}
                        </tr>
                    </thead>
                    <tbody>
                        ${clientRows}
                        ${validatorRow}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;
}

/* ========================================================================
   17) UPDATE DOM VALUES WITHOUT RE-RENDERING
   ======================================================================== */

export function updateUserTableValues(tableElement, dates, userId, clients, modes, masterData) {
    if (!tableElement) return;
    const inputs = tableElement.querySelectorAll("input.performance-apple-input");
    inputs.forEach((input) => {
        const { user, client, date, type, mode } = input.dataset;
        if (!date || !type) return;
        let val;
        if (client === "Total Files (Validator)") {
            val = masterData?.[userId]?.unassigned?.[date]?.[type] || 0;
        } else {
            const cid = idSafe(client);
            val = masterData?.[userId]?.[cid]?.[date]?.modes?.[mode]?.[type] || 0;
        }
        const currentVal = input.value === "" ? 0 : parseInt(input.value);
        if (currentVal !== val) input.value = val === 0 ? "" : val;
    });
}

/* ========================================================================
   18) POPULATE MODAL FORM
   ======================================================================== */

export function populateModalForm(container, subtitleEl, searchInput, userName, date, mode, clients, masterData, changesMap) {
    if (subtitleEl) subtitleEl.textContent = `${userName} • ${new Date(date).toDateString()} • ${mode.toUpperCase()}`;

    const userId = idSafe(userName);
    const filter = searchInput ? searchInput.value.toLowerCase() : "";

    const clientHtml = clients.map((client) => {
        if (filter && !client.toLowerCase().includes(filter)) return "";
        const cid = idSafe(client);
        let files  = changesMap?.[mode]?.[client]?.files;
        if (files  === undefined) files  = masterData?.[userId]?.[cid]?.[date]?.modes?.[mode]?.files  || 0;
        let errors = changesMap?.[mode]?.[client]?.errors;
        if (errors === undefined) errors = masterData?.[userId]?.[cid]?.[date]?.modes?.[mode]?.errors || 0;

        return `
        <div class="client-row grid grid-cols-12 gap-2 items-center"
             data-client-name="${client.toLowerCase()}" data-client-id="${client}">
            <div class="col-span-6 text-sm font-medium text-[#c2c2e0] truncate" title="${client}">${client}</div>
            <div class="col-span-3">
                <input type="number" class="modal-input w-full text-sm text-center"
                       placeholder="Files" data-client="${client}" data-type="files"
                       min="0" value="${files || ""}"/>
            </div>
            <div class="col-span-3">
                <input type="number" class="modal-input w-full text-sm text-center"
                       style="color:#f87171;"
                       placeholder="Err" data-client="${client}" data-type="errors"
                       min="0" value="${errors || ""}"/>
            </div>
        </div>`;
    }).join("");

    let validatorHtml = "";
    if (mode !== "reviewer") {
        const vClient = "Total Files (Validator)";
        let vFiles = changesMap?.[mode]?.[vClient]?.files;
        if (vFiles === undefined) vFiles = masterData?.[userId]?.unassigned?.[date]?.files || 0;
        validatorHtml = `
        <div class="client-row grid grid-cols-12 gap-2 items-center mt-1"
             style="background:rgba(52,211,153,0.06);border-color:rgba(52,211,153,0.15);"
             data-client-name="total files (validator)" data-client-id="${vClient}">
            <div class="col-span-6 text-sm font-bold text-[#34d399]">Validator Total</div>
            <div class="col-span-6">
                <input type="number" class="modal-input w-full text-sm text-center"
                       placeholder="Total Files" data-client="${vClient}" data-type="files"
                       min="0" value="${vFiles || ""}"/>
            </div>
        </div>`;
    }

    container.innerHTML = clientHtml + validatorHtml;
}

/* ========================================================================
   19) UPDATE ANALYTICS DOM TEXT
   ======================================================================== */

export function updateAnalyticsDOM(data, isAdmin) {
    const fmt = (n) => n.toLocaleString();
    const eff = qs("#ana-total-files");
    const efe = qs("#ana-total-errors");
    const efr = qs("#ana-error-rate");
    const eft = qs("#ana-total-time");

    if (eff) eff.textContent = fmt(data.totalFiles);
    if (efe) efe.textContent = fmt(data.totalErrors);

    const rate = data.totalFiles ? ((data.totalErrors / data.totalFiles) * 100).toFixed(2) : "0.00";
    if (efr) {
        efr.textContent = `${rate}%`;
        efr.className   = `text-3xl font-bold ${parseFloat(rate) > 3 ? "text-[#f87171]" : "text-[#5b8dee]"}`;
    }

    const hrs  = Math.floor(data.totalMinutes / 60);
    const mins = Math.round(data.totalMinutes % 60);
    if (eft) eft.textContent = `${hrs}h ${mins}m`;
}

/* ========================================================================
   20) RENDER ANALYTICS CHARTS
   ======================================================================== */

export function renderAnalyticsCharts(chartStore, data, isAdmin, monthStr) {
    // Line Chart
    const lineCtx = qs("#analytics-line-chart");
    if (lineCtx) {
        if (chartStore.analyticsLine) chartStore.analyticsLine.destroy();
        chartStore.analyticsLine = new Chart(lineCtx, {
            type: "line",
            data: {
                labels: data.lineChartLabels,
                datasets: [{
                    label: "Daily Files",
                    data: data.lineChartData,
                    borderColor: "#5b8dee",
                    backgroundColor: "rgba(91,141,238,0.12)",
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: "#5b8dee",
                    pointRadius: 3,
                    pointHoverRadius: 5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid:  { color: "rgba(255,255,255,0.04)" },
                        ticks: { color: "#6b6b8a", font: { family: "Inter", size: 11 } }
                    },
                    x: {
                        grid:  { display: false },
                        ticks: { color: "#6b6b8a", font: { family: "Inter", size: 11 } }
                    }
                }
            }
        });
    }

    // Pie Chart
    const pieCtx = qs("#analytics-pie-chart");
    if (pieCtx) {
        if (chartStore.analyticsPie) chartStore.analyticsPie.destroy();
        const entries = Object.entries(data.clientFiles || {}).sort((a, b) => b[1] - a[1]);
        const top5   = entries.slice(0, 5);
        const others = entries.slice(5).reduce((acc, curr) => acc + curr[1], 0);
        const labels = top5.map((e) => e[0]);
        const values = top5.map((e) => e[1]);
        if (others > 0) { labels.push("Others"); values.push(others); }

        chartStore.analyticsPie = new Chart(pieCtx, {
            type: "doughnut",
            data: {
                labels,
                datasets: [{
                    data: values,
                    backgroundColor: ["#5b8dee", "#8c65f7", "#22d3ee", "#34d399", "#f59e0b", "#6b6b8a"],
                    borderWidth: 0,
                    hoverOffset: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: "right",
                        labels: { color: "#c2c2e0", boxWidth: 10, borderRadius: 4, font: { family: "Inter", size: 11 } }
                    }
                },
                cutout: "72%"
            }
        });
    }
}

/* ========================================================================
   21) RENDER ATTENDANCE LOG
   ======================================================================== */

export function renderAttendanceLog(container, data) {
    if (!container) return;
    const { dates, userAttendance, userTotals } = data;

    const dateHeaders = dates.map((d) =>
        `<th class="px-1 py-2 text-[0.6rem] text-center text-[#6b6b8a] font-normal">
            ${new Date(d).getUTCDate()}
         </th>`
    ).join("");

    const rows = Object.keys(userAttendance).map((user) => {
        const days = dates.map((d) => {
            const status = userAttendance[user][d];
            let cellContent = `<span class="attend-absent">·</span>`;
            if (status === true)              cellContent = `<span class="attend-present">✔</span>`;
            else if (typeof status === "string") cellContent = `<span class="attend-leave" title="${status}">${status.substring(0, 2).toUpperCase()}</span>`;
            return `<td class="text-center border-l border-white/5 py-1">${cellContent}</td>`;
        }).join("");

        return `
        <tr class="hover:bg-white/[0.02] border-b border-white/5">
            <td class="px-3 py-2 text-xs font-medium text-[#c2c2e0] whitespace-nowrap sticky left-0 border-r border-white/5"
                style="background:#0f0f1a;">
                ${user} <span class="text-[#5b8dee] ml-1">(${userTotals[user]})</span>
            </td>
            ${days}
        </tr>`;
    }).join("");

    container.innerHTML = `
    <table class="dark-table">
        <thead>
            <tr>
                <th class="px-3 py-2 text-left text-xs text-[#6b6b8a] sticky left-0 z-10"
                    style="background:#0f0f1a;">User</th>
                ${dateHeaders}
            </tr>
        </thead>
        <tbody>${rows}</tbody>
    </table>`;
}