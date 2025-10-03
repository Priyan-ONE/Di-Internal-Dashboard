/**
 * This file contains functions dedicated to manipulating the DOM and rendering UI components.
 * It is imported by app.js and helps separate presentation logic from business logic.
 * Note: Assumes Chart.js is loaded globally via a <script> tag in the HTML.
 */

const createIdFromName = (name) => name ? name.replace(/[^a-zA-Z0-9]/g, '-') : '';

export function showNotification(message, type = 'success') {
    const container = document.getElementById('notification-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? `<svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>` : `<svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`;
    toast.innerHTML = `${icon}<span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => { toast.classList.add('show'); }, 100);
    setTimeout(() => {
        toast.classList.remove('show');
        toast.addEventListener('transitionend', () => { if (toast.parentElement) toast.remove(); });
    }, 4000);
}

export function resetUIForLogout(loginTitle, loginMessage, loginBtn, goBackBtn, loginScreen, mainContent) {
    loginTitle.textContent = 'Welcome to the Dashboard';
    loginTitle.classList.remove('text-red-600', 'text-green-600');
    loginMessage.textContent = 'Please sign in to continue.';
    loginBtn.style.display = 'flex';
    goBackBtn.style.display = 'none';
    loginScreen.style.display = 'flex';
    loginScreen.style.opacity = '1';
    mainContent.classList.add('hidden');
}

export function getAdminPanelHTML(clients, adminUsers, timeConfig, MODES, userNames, userEmails, monthlyGoal, weeklyGoal, currentDate) {
    const clientListHTML = clients.map(name => `<li class="flex items-center justify-between bg-gray-100 p-2 rounded"><span>${name}</span><button data-name="${name}" class="remove-client-btn btn btn-danger text-xs p-1">Remove</button></li>`).join('');
    const adminListHTML = adminUsers.map(name => `<li class="flex items-center justify-between bg-gray-100 p-2 rounded"><span>${name}</span><button data-name="${name}" class="remove-admin-btn btn btn-danger text-xs p-1">Remove</button></li>`).join('');

    let timeSettingsHTML = '';
    MODES.forEach(mode => {
        const modeTitle = mode.charAt(0).toUpperCase() + mode.slice(1);
        const clientInputs = clients.map(client => `<div class="flex items-center gap-4"><label class="font-medium w-48 truncate" title="${client}">${client}:</label><input type="number" data-client="${client}" data-mode="${mode}" class="data-input w-24 time-input" value="${timeConfig[mode]?.clients?.[client] || ''}" placeholder="Mode Avg"></div>`).join('');
        timeSettingsHTML += `<div class="p-4 border rounded-lg bg-white"><h4 class="text-lg font-semibold text-gray-700 mb-3">${modeTitle} AHT</h4><div class="flex items-center gap-4 mb-3"><label class="font-medium w-48">Default Average Time:</label><input type="number" data-mode="${mode}" class="data-input w-24 avg-time-input" value="${timeConfig[mode]?.average || ''}"></div><hr class="my-3"/><h5 class="font-semibold text-gray-600 mb-2">Client Specific Times:</h5><div class="space-y-3 max-h-48 overflow-y-auto">${clientInputs}</div></div>`;
    });

    const userEmailsHTML = userNames.map(name => `
        <div class="grid grid-cols-5 gap-2 items-center user-email-row" data-name="${name}">
            <span class="col-span-2 font-medium text-gray-700 truncate">${name}</span>
            <input type="email" class="data-input !w-auto col-span-2 user-email-input" value="${userEmails[name] || ''}" placeholder="user@example.com">
            <button class="btn btn-danger text-xs p-1 remove-user-email-btn">Remove</button>
        </div>
    `).join('');

    return `<div class="summary-section admin-pane-section !mt-6"><div class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
        <div class="flex flex-col gap-8">
            <div class="p-4 border rounded-lg bg-white">
                <h3 class="text-xl font-semibold text-gray-800 mb-4">Manage User Emails</h3>
                <div id="user-email-list" class="space-y-2 mb-4 max-h-60 overflow-y-auto p-2 bg-gray-50 rounded">${userEmailsHTML}</div>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <input type="text" id="new-user-name-input" placeholder="New User Name" class="data-input flex-grow !w-auto">
                    <input type="email" id="new-user-email-input" placeholder="user@example.com" class="data-input flex-grow !w-auto md:col-span-2">
                </div>
                <div class="flex gap-2 mt-2">
                    <button id="add-user-email-btn" class="btn w-1/2 justify-center">Add</button>
                    <button id="save-user-email-changes-btn" class="btn bg-green-600 hover:bg-green-700 w-1/2 justify-center">Save All</button>
                </div>
            </div>
            <div class="p-4 border rounded-lg bg-white"><h3 class="text-xl font-semibold text-gray-800 mb-4">Manage Admins</h3><ul id="admin-list" class="space-y-2 mb-4 max-h-60 overflow-y-auto p-2 bg-gray-50 rounded">${adminListHTML}</ul><div class="flex gap-2"><input type="text" id="new-admin-input" placeholder="New admin name" class="data-input flex-grow !w-auto"><button id="add-admin-btn" class="btn">Add</button></div></div>
        </div>
        <div class="flex flex-col gap-8">
            <div class="p-4 border rounded-lg bg-white"><h3 class="text-xl font-semibold text-gray-800 mb-4">Manage Clients</h3><ul id="client-list" class="space-y-2 mb-4 max-h-60 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 p-2 bg-gray-50 rounded">${clientListHTML}</ul><div class="flex gap-2"><input type="text" id="new-client-input" placeholder="New client name" class="data-input flex-grow !w-auto"><button id="add-client-btn" class="btn">Add</button></div></div>
            <div class="p-4 border rounded-lg bg-white"><h3 class="text-xl font-semibold text-gray-800 mb-4">Goal Setting</h3><div class="space-y-4"><div class="flex items-center gap-4"><label for="goal-input" class="font-medium w-32">Monthly Target:</label><input type="number" id="goal-input" class="data-input w-24" value="${monthlyGoal}"><button id="save-goal-btn" class="btn">Save</button></div><div class="flex items-center gap-4"><label for="weekly-goal-input" class="font-medium w-32">Weekly Target:</label><input type="number" id="weekly-goal-input" class="data-input w-24" value="${weeklyGoal}"><button id="save-weekly-goal-btn" class="btn">Save</button></div></div></div>
            <div class="p-4 border rounded-lg bg-white"><h3 class="text-xl font-semibold text-gray-800 mb-4">Recent Activity</h3><ul id="audit-log" class="space-y-3 text-sm text-gray-600 max-h-[28rem] overflow-y-auto p-2 bg-gray-50 rounded"></ul></div>
        </div>
        <div class="flex flex-col gap-8 lg:col-span-2 xl:col-span-1">
            <div class="p-4 border rounded-lg bg-white"><div class="flex justify-between items-center mb-4"><h3 class="text-xl font-semibold text-gray-800">Time Settings (Minutes)</h3><button id="save-time-settings-btn" class="btn">Save All Time Settings</button></div><div class="space-y-6">${timeSettingsHTML}</div></div>
            <div class="p-4 border rounded-lg bg-white"><h3 class="text-xl font-semibold text-gray-800 mb-4">Mark Leave</h3><button id="mark-leave-btn" class="btn btn-secondary">Open Leave Tracker</button></div>
            <div class="p-4 border rounded-lg bg-white border-red-200"><h3 class="text-xl font-semibold text-red-800 mb-4">Danger Zone</h3><div class="flex justify-between items-center"><div><p class="font-semibold">Delete Current Month's Data</p><p class="text-sm text-gray-600">This will permanently delete all file and error entries for the current month (${currentDate.toLocaleString('default', { month: 'long'})}).</p></div><button id="delete-month-data-btn" class="btn btn-danger">Delete Data</button></div></div>
        </div>
    </div></div>`;
}

export function reRenderUserEmailList(container, userNames, userEmails) {
    if (!container) return;
    userNames.sort();
    container.innerHTML = userNames.map(name => `
        <div class="grid grid-cols-5 gap-2 items-center user-email-row" data-name="${name}">
            <span class="col-span-2 font-medium text-gray-700 truncate">${name}</span>
            <input type="email" class="data-input !w-auto col-span-2 user-email-input" value="${userEmails[name] || ''}" placeholder="user@example.com">
            <button class="btn btn-danger text-xs p-1 remove-user-email-btn">Remove</button>
        </div>
    `).join('');
}

export function generateTableHTMLForUser(userName, currentDate, clients, MODES, masterData, today) {
    const datesForMonth = Array.from({ length: new Date(Date.UTC(currentDate.getUTCFullYear(), currentDate.getUTCMonth() + 1, 0)).getUTCDate() }, (_, i) => `${currentDate.getUTCFullYear()}-${String(currentDate.getUTCMonth() + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`);
    const userId = createIdFromName(userName);
    const monthYear = currentDate.toLocaleString('default', { month: 'long', year: 'numeric', timeZone: 'UTC' });

    let tableHTML = `<div class="flex flex-wrap justify-between items-center mb-4 gap-4"><h2 class="text-2xl font-semibold text-gray-800">${userName}'s Data Entry</h2><div class="flex items-center gap-2"><button class="btn quick-entry-btn" data-user="${userName}"><svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clip-rule="evenodd" /></svg> Quick Entry</button><button class="nav-btn prev-month">&lt; Prev</button><span class="font-semibold text-lg">${monthYear}</span><button class="nav-btn next-month">Next &gt;</button></div></div><div class="table-container"><table class="min-w-full"><thead class="bg-gray-50"><tr><th class="sticky-col px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">Client</th><th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/12">Mode</th>`;
    datesForMonth.forEach(date => { tableHTML += `<th class="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider ${date === today ? 'highlight-today' : ''}"><div>${new Date(date + 'T00:00:00Z').getUTCDate()}</div><button class="add-note-btn text-indigo-600 hover:text-indigo-900 text-xs p-1" data-date="${date}" data-user="${userName}">Notes</button></th>`; });
    tableHTML += `</tr></thead><tbody class="bg-white divide-y divide-gray-200">`;
    clients.forEach((client) => {
        const clientId = createIdFromName(client);
        MODES.forEach((mode, modeIndex) => {
            tableHTML += `<tr>`;
            if (modeIndex === 0) { tableHTML += `<td rowspan="${MODES.length}" class="sticky-col px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 align-top border-b-2 border-gray-300">${client}</td>`; }
            const modeTitle = mode.charAt(0).toUpperCase() + mode.slice(1);
            tableHTML += `<td class="px-6 py-4 whitespace-nowrap text-sm text-gray-600 font-semibold ${modeIndex === MODES.length - 1 ? 'border-b-2 border-gray-300' : ''}">${modeTitle}</td>`;
            datesForMonth.forEach(date => {
                let fileValue = masterData[userId]?.[clientId]?.[date]?.modes?.[mode]?.files || 0;
                let errorValue = masterData[userId]?.[clientId]?.[date]?.modes?.[mode]?.errors || 0;
                tableHTML += `<td class="px-4 py-2 ${date === today ? 'highlight-today' : ''} ${modeIndex === MODES.length - 1 ? 'border-b-2 border-gray-300' : ''}"><div class="input-group"><input type="number" min="0" class="data-input performance-data-input" value="${fileValue}" placeholder="F" title="Files" data-user="${userName}" data-client="${client}" data-date="${date}" data-type="files" data-mode="${mode}"><input type="number" min="0" class="data-input performance-data-input" value="${errorValue}" placeholder="E" title="Errors" data-user="${userName}" data-client="${client}" data-date="${date}" data-type="errors" data-mode="${mode}"><div class="saving-indicator"><svg class="animate-spin h-4 w-4 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg></div></div></td>`;
            });
            tableHTML += `</tr>`;
        });
    });
    tableHTML += `<tr class="bg-gray-50"><td class="sticky-col px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">Total Files (Validator)</td><td class="px-6 py-4 whitespace-nowrap text-sm text-gray-600 font-semibold">Validator</td>`;
    datesForMonth.forEach(date => {
        const unassignedValue = masterData[userId]?.unassigned?.[date]?.files || 0;
        tableHTML += `<td class="px-4 py-2 ${date === today ? 'highlight-today' : ''}"><div class="input-group"><input type="number" min="0" class="data-input performance-data-input" value="${unassignedValue}" placeholder="Files" data-user="${userName}" data-client="Total Files (Validator)" data-date="${date}" data-type="files" data-mode="validator"><div class="saving-indicator"><svg class="animate-spin h-4 w-4 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg></div></div></td>`;
    });
    tableHTML += `</tr></tbody><tfoot class="bg-gray-100 font-bold"><tr class="border-t-2 border-gray-300"><td class="sticky-col px-6 py-4" colspan="2">Daily Totals (Files/Errors)</td>`;
    datesForMonth.forEach(date => {
        let dailyFiles = 0; let dailyErrors = 0;
        clients.forEach(client => { const clientId = createIdFromName(client); MODES.forEach(mode => { dailyFiles += masterData[userId]?.[clientId]?.[date]?.modes?.[mode]?.files || 0; dailyErrors += masterData[userId]?.[clientId]?.[date]?.modes?.[mode]?.errors || 0; }); });
        dailyFiles += masterData[userId]?.unassigned?.[date]?.files || 0;
        tableHTML += `<td class="px-6 py-4 text-center ${date === today ? 'highlight-today' : ''}">${dailyFiles} / ${dailyErrors}</td>`;
    });
    tableHTML += `</tr></tfoot></table></div>`;
    return tableHTML;
}

export function updateUserTableValues(table, datesForMonth, userId, clients, MODES, masterData) {
    if (!table) return;
    const inputs = table.querySelectorAll('.performance-data-input');
    inputs.forEach(input => {
        const { client, date, type, mode } = input.dataset;
        const clientId = createIdFromName(client);
        let value = 0;
        if (client === 'Total Files (Validator)') {
            value = masterData[userId]?.unassigned?.[date]?.files || 0;
        } else {
            value = masterData[userId]?.[clientId]?.[date]?.modes?.[mode]?.[type] || 0;
        }
        input.value = value;
    });

    const footerRow = table.querySelector('tfoot tr');
    if (!footerRow) return;
    datesForMonth.forEach((date, index) => {
        let dailyFiles = 0; let dailyErrors = 0;
        clients.forEach(client => {
            const clientId = createIdFromName(client);
            MODES.forEach(mode => {
                dailyFiles += masterData[userId]?.[clientId]?.[date]?.modes?.[mode]?.files || 0;
                dailyErrors += masterData[userId]?.[clientId]?.[date]?.modes?.[mode]?.errors || 0;
            });
        });
        dailyFiles += masterData[userId]?.unassigned?.[date]?.files || 0;
        const cell = footerRow.cells[index + 2];
        if (cell) cell.textContent = `${dailyFiles} / ${dailyErrors}`;
    });
}

export function generateSummaryTableHTML(data, goal = null) {
    let tableHTML = `<thead class="bg-gray-100"><tr><th scope="col" class="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Name</th><th scope="col" class="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">File Count</th><th scope="col" class="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Error Count</th><th scope="col" class="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider" title="Counts days where total files processed is greater than zero.">Days Worked</th><th scope="col" class="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Error Rate</th></tr></thead><tbody class="bg-white divide-y divide-gray-200">`;
    if (data.isPublicSummaryEmpty) {
        tableHTML += '<tr><td colspan="5" class="text-center py-10 text-gray-500">Summary data for this month has not been generated yet. Please check back later.</td></tr>';
    } else if (!data || !data.userData || data.userData.length === 0 || data.totals.files === 0) {
        tableHTML += '<tr><td colspan="5" class="text-center py-10 text-gray-500">No data available for this period.</td></tr>';
    } else {
        const maxFiles = Math.max(...data.userData.map(item => item.files));
        data.userData.forEach(item => {
            const errorRate = item.files > 0 ? (item.errors / item.files) * 100 : 0;
            const fileHighlight = item.files > 0 && item.files === maxFiles ? 'highlight-max-files' : '';
            const errorHighlight = errorRate > 4 ? 'highlight-max-errors' : '';
            let progressHTML = '';
            if (goal !== null && goal > 0) {
                const progress = (item.files / goal) * 100;
                progressHTML = `<div class="text-xs text-gray-500 mt-1">${item.files.toLocaleString()} / ${goal.toLocaleString()}</div><div class="progress-bar-container"><div class="progress-bar" style="width: ${progress > 100 ? 100 : progress}%"></div></div>`;
            }
            tableHTML += `<tr class="${fileHighlight} ${errorHighlight}"><td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900"><div>${item.name}</div>${progressHTML}</td><td class="px-6 py-4 whitespace-nowrap text-sm text-gray-600">${item.files.toLocaleString()}</td><td class="px-6 py-4 whitespace-nowrap text-sm text-gray-600">${item.errors.toLocaleString()}</td><td class="px-6 py-4 whitespace-nowrap text-sm text-gray-600">${item.daysWorked}</td><td class="px-6 py-4 whitespace-nowrap text-sm font-semibold ${errorRate > 4 ? 'text-red-600' : 'text-green-600'}">${errorRate.toFixed(2)}%</td></tr>`;
        });
    }
    tableHTML += `</tbody><tfoot class="bg-gray-100 font-bold"><tr><td class="px-6 py-4 text-gray-800">Overall Totals</td><td class="px-6 py-4 text-gray-800">${(data && data.totals) ? data.totals.files.toLocaleString() : 0}</td><td class="px-6 py-4 text-gray-800">${(data && data.totals) ? data.totals.errors.toLocaleString() : 0}</td><td class="px-6 py-4 text-gray-800">${(data && data.totals) ? data.totals.daysWorked : 0}</td><td class="px-6 py-4 text-gray-800">${(data && data.totals) ? data.totals.errorRate.toFixed(2) : 0}%</td></tr></tfoot>`;
    return tableHTML;
}

export function renderChart(canvasId, charts, chartType, summaryData) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    if (charts[chartType]) { charts[chartType].destroy(); }
    charts[chartType] = new Chart(ctx, {
        type: 'bar', data: {
            labels: summaryData.userData.map(u => u.name), datasets: [
                { label: 'Total Files', data: summaryData.userData.map(u => u.files), backgroundColor: 'rgba(79, 70, 229, 0.8)', borderColor: 'rgba(79, 70, 229, 1)', borderWidth: 1 },
                { label: 'Total Errors', data: summaryData.userData.map(u => u.errors), backgroundColor: 'rgba(239, 68, 68, 0.8)', borderColor: 'rgba(239, 68, 68, 1)', borderWidth: 1 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } }, plugins: {
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            const label = context.dataset.label || ''; const value = context.raw; const userIndex = context.dataIndex; const otherDatasetIndex = context.datasetIndex === 0 ? 1 : 0; const otherValue = context.chart.data.datasets[otherDatasetIndex].data[userIndex]; const files = context.datasetIndex === 0 ? value : otherValue; const errors = context.datasetIndex === 0 ? otherValue : value; const errorRate = files > 0 ? ((errors / files) * 100).toFixed(2) : 0; let tooltipText = [`${label}: ${value}`]; if (context.datasetIndex === 0) { tooltipText.push(`Errors: ${errors}`); } else { tooltipText.push(`Files: ${files}`); } tooltipText.push(`Error Rate: ${errorRate}%`); return tooltipText;
                        }
                    }
                }
            }
        }
    });
}

export function populateModalForm(formContainer, subtitleEl, clientSearchInput, userName, date, mode, clients, masterData, modalChanges) {
    const userId = createIdFromName(userName);
    if (!formContainer.innerHTML) {
        let clientRowsHTML = '';
        const allClients = ["Total Files (Validator)", ...clients];
        allClients.forEach(client => { clientRowsHTML += `<div class="grid grid-cols-3 gap-4 items-center client-row p-2 rounded-md hover:bg-gray-50" data-client-name="${client.toLowerCase()}" data-client-id="${client}"><label class="text-gray-700 font-medium truncate" title="${client}">${client}</label><input type="number" min="0" value="0" data-type="files" data-client="${client}" class="data-input !w-full modal-input" placeholder="Files"><input type="number" min="0" value="0" data-type="errors" data-client="${client}" class="data-input !w-full modal-input" placeholder="Errors"></div>`; });
        formContainer.innerHTML = clientRowsHTML;
    }

    subtitleEl.textContent = `Editing data for: ${new Date(date + 'T00:00:00Z').toLocaleDateString()}`;

    const clientRows = formContainer.querySelectorAll('.client-row');
    clientRows.forEach(row => {
        const client = row.dataset.clientId;
        const clientId = createIdFromName(client);
        const fileInput = row.querySelector('input[data-type="files"]');
        const errorInput = row.querySelector('input[data-type="errors"]');
        let fileValue = 0, errorValue = 0;

        if (client === 'Total Files (Validator)') {
            row.style.display = (mode === 'validator' || mode === 'both') ? 'grid' : 'none';
            fileValue = masterData[userId]?.unassigned?.[date]?.files || 0;
            errorInput.disabled = true; errorInput.value = 0;
        } else {
            row.style.display = 'grid';
            fileValue = masterData[userId]?.[clientId]?.[date]?.modes?.[mode]?.files || 0;
            errorValue = masterData[userId]?.[clientId]?.[date]?.modes?.[mode]?.errors || 0;
            errorInput.disabled = false;
        }

        const pendingFileChange = modalChanges[mode]?.[client]?.files;
        if (pendingFileChange !== undefined) {
            fileValue = pendingFileChange;
        }

        const pendingErrorChange = modalChanges[mode]?.[client]?.errors;
        if (pendingErrorChange !== undefined) {
            errorValue = pendingErrorChange;
        }

        fileInput.value = fileValue; 
        errorInput.value = errorValue;
    });
    clientSearchInput.dispatchEvent(new Event('input'));
}


export function getAnalyticsPaneHTML(userNames, isUserAdmin, MODES, currentMonthValue) {
    const userOptions = userNames.map(name => `<option value="${name}">${name}</option>`).join('');
    const adminOptions = `<option value="Whole Team">Whole Team</option>${userOptions}`;
    const modeOptions = `<option value="all">All Modes</option>` + MODES.map(m => `<option value="${m}">${m.charAt(0).toUpperCase() + m.slice(1)}</option>`).join('');
    return `<div class="summary-section analytics-pane-section !mt-6"><div class="flex flex-wrap justify-between items-center mb-6 gap-4"><h2 class="text-2xl font-semibold text-gray-800">Analytics Dashboard</h2><div class="flex items-center gap-4">${isUserAdmin ? `<select id="analytics-user-select" class="p-2 border border-gray-300 rounded-md">${adminOptions}</select>` : ''}<select id="analytics-mode-select" class="p-2 border border-gray-300 rounded-md">${modeOptions}</select><input type="month" id="analytics-month-picker" class="p-2 border border-gray-300 rounded-md" value="${currentMonthValue}"></div></div><div id="analytics-content" class="space-y-8"><div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"><div class="bg-white p-4 rounded-lg shadow"><h4 class="text-sm font-medium text-gray-500">Total Files</h4><p id="analytics-total-files" class="text-3xl font-bold text-indigo-600">0</p></div><div class="bg-white p-4 rounded-lg shadow"><h4 class="text-sm font-medium text-gray-500">Total Errors</h4><p id="analytics-total-errors" class="text-3xl font-bold text-red-600">0</p></div><div class="bg-white p-4 rounded-lg shadow"><h4 class="text-sm font-medium text-gray-500">Error Rate</h4><p id="analytics-error-rate" class="text-3xl font-bold text-gray-800">0.00%</p></div><div class="bg-white p-4 rounded-lg shadow"><h4 class="text-sm font-medium text-gray-500">Total Time Spent</h4><p id="analytics-total-time" class="text-3xl font-bold text-gray-800">0h 0m</p><p id="analytics-total-minutes" class="text-xs text-gray-500">(0 minutes)</p></div></div><div class="grid grid-cols-1 lg:grid-cols-5 gap-6"><div class="lg:col-span-2 bg-white p-4 rounded-lg border" id="analytics-pie-chart-container"><h4 class="font-semibold mb-2">Files by Client</h4><div class="chart-container" style="height: 350px;"><canvas id="analytics-pie-chart"></canvas></div></div><div class="lg:col-span-3 bg-white p-4 rounded-lg border"><h4 class="font-semibold mb-2">Performance Over Month</h4><div class="chart-container" style="height: 350px;"><canvas id="analytics-line-chart"></canvas></div></div></div><div id="attendance-section" class="bg-white p-6 rounded-lg border"><div class="flex justify-between items-center mb-4"><h3 class="text-xl font-semibold text-gray-800">Monthly Attendance Log</h3><button id="export-attendance-btn" class="btn">Export Attendance CSV</button></div><div id="attendance-table-container" class="table-container"></div></div></div></div>`;
}

export function updateAnalyticsDOM(data, isUserAdmin) {
    document.getElementById('analytics-total-files').textContent = data.totalFiles.toLocaleString();
    document.getElementById('analytics-total-errors').textContent = data.totalErrors.toLocaleString();
    const errorRate = data.totalFiles > 0 ? (data.totalErrors / data.totalFiles) * 100 : 0;
    document.getElementById('analytics-error-rate').textContent = `${errorRate.toFixed(2)}%`;

    const hours = Math.floor(data.totalMinutes / 60); const minutes = Math.round(data.totalMinutes % 60);
    document.getElementById('analytics-total-time').textContent = isUserAdmin ? `${hours}h ${minutes}m` : 'N/A';
    document.getElementById('analytics-total-minutes').textContent = isUserAdmin ? `(${Math.round(data.totalMinutes).toLocaleString()} minutes)` : '';
}

export function renderAnalyticsCharts(charts, data, isUserAdmin, selectedMonth) {
    const pieContainer = document.getElementById('analytics-pie-chart-container');
    if (isUserAdmin) {
        pieContainer.style.display = 'block';
        const pieCtx = document.getElementById('analytics-pie-chart').getContext('2d');
        if (charts.analyticsPie) charts.analyticsPie.destroy();
        charts.analyticsPie = new Chart(pieCtx, { type: 'pie', data: { labels: Object.keys(data.clientFiles), datasets: [{ data: Object.values(data.clientFiles), backgroundColor: ['#4f46e5', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ef4444', '#6b7280'] }] }, options: { responsive: true, maintainAspectRatio: false } });
    } else {
        pieContainer.innerHTML = `<h4 class="font-semibold mb-2">Files by Client</h4><div class="flex items-center justify-center h-full text-gray-500">Client data is only available for admins.</div>`;
    }

    const lineCtx = document.getElementById('analytics-line-chart').getContext('2d');
    if (charts.analyticsLine) charts.analyticsLine.destroy();
    charts.analyticsLine = new Chart(lineCtx, { type: 'line', data: { labels: data.lineChartLabels, datasets: [{ label: `Files Processed in ${new Date(selectedMonth + '-02T00:00:00Z').toLocaleString('default', { month: 'long', timeZone: 'UTC' })}`, data: data.lineChartData, borderColor: '#4f46e5', tension: 0.1, fill: false }] }, options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } } });
}

export function renderAttendanceLog(container, attendanceData) {
    if (!container) return;
    const { dates, userAttendance, userTotals } = attendanceData;

    let tableHTML = `<table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-100">
            <tr>
                <th class="sticky-col px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Team Member</th>`;
    dates.forEach(date => {
        const day = new Date(date + 'T00:00:00Z').getUTCDate();
        tableHTML += `<th class="px-2 py-2 text-xs font-semibold text-gray-600 uppercase">${day}</th>`;
    });
    tableHTML += `<th class="px-4 py-2 text-xs font-semibold text-gray-600 uppercase">Total</th></tr></thead><tbody class="bg-white divide-y divide-gray-200">`;

    Object.keys(userAttendance).forEach(userName => {
        tableHTML += `<tr><td class="sticky-col px-4 py-2 font-medium text-gray-800">${userName}</td>`;
        dates.forEach(date => {
            const status = userAttendance[userName][date];
            let content = '<span class="absent">❌</span>';
            if (status === true) {
                content = '<span class="present">✅</span>';
            } else if (typeof status === 'string') {
                content = `<span class="leave" title="${status}">🌴</span>`;
            }
            tableHTML += `<td class="px-2 py-2">${content}</td>`;
        });
        tableHTML += `<td class="px-4 py-2 font-bold">${userTotals[userName]}</td></tr>`;
    });

    tableHTML += `</tbody></table>`;
    container.innerHTML = tableHTML;
}

export function getLeaderboardPaneHTML() {
    return `
        <div class="summary-section">
            <h2 class="text-2xl font-bold text-gray-800 mb-6">🏆 Leaderboards</h2>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                    <h3 class="text-xl font-semibold text-gray-700 mb-4">This Week's Leaders</h3>
                    <div class="space-y-4">
                        <div>
                            <h4 class="font-semibold text-indigo-600">Top Performers (Total Files)</h4>
                            <ol id="weekly-files-leaderboard" class="list-decimal list-inside space-y-2 mt-2"></ol>
                        </div>
                        <div>
                            <h4 class="font-semibold text-green-600">Quality Champions (Lowest Error Rate)</h4>
                            <ol id="weekly-error-leaderboard" class="list-decimal list-inside space-y-2 mt-2"></ol>
                        </div>
                    </div>
                </div>
                <div>
                    <h3 class="text-xl font-semibold text-gray-700 mb-4">This Month's Leaders</h3>
                     <div class="space-y-4">
                        <div>
                            <h4 class="font-semibold text-indigo-600">Top Performers (Total Files)</h4>
                            <ol id="monthly-files-leaderboard" class="list-decimal list-inside space-y-2 mt-2"></ol>
                        </div>
                        <div>
                            <h4 class="font-semibold text-green-600">Quality Champions (Lowest Error Rate)</h4>
                            <ol id="monthly-error-leaderboard" class="list-decimal list-inside space-y-2 mt-2"></ol>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
}

export function getTeamHubPaneHTML(userNames) {
    const userOptions = userNames.map(name => `<option value="${name}">${name}</option>`).join('');
    return `
        <div class="summary-section">
            <h2 class="text-2xl font-bold text-gray-800 mb-6">🤝 Team Hub</h2>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div class="p-4 border rounded-lg bg-white">
                    <h3 class="text-xl font-semibold text-gray-700 mb-4">Daily Stand-up</h3>
                    <div class="space-y-3">
                        <textarea id="standup-input" class="w-full p-2 border rounded-md" placeholder="What are your priorities today?"></textarea>
                        <button id="post-standup-btn" class="btn">Post Update</button>
                    </div>
                    <hr class="my-6">
                    <div id="standup-posts-container" class="space-y-4 max-h-96 overflow-y-auto"></div>
                </div>
                <div class="p-4 border rounded-lg bg-white">
                    <h3 class="text-xl font-semibold text-gray-700 mb-4">Kudos Corner</h3>
                    <div class="space-y-3">
                        <select id="kudos-user-select" class="w-full p-2 border rounded-md">${userOptions}</select>
                        <textarea id="kudos-input" class="w-full p-2 border rounded-md" placeholder="Give a shout-out to a colleague..."></textarea>
                        <button id="post-kudos-btn" class="btn">Give Kudos</button>
                    </div>
                    <hr class="my-6">
                    <div id="kudos-posts-container" class="space-y-4 max-h-96 overflow-y-auto"></div>
                </div>
            </div>
        </div>`;
}

export function populateLeaderboard(elementId, data, metric) {
    const container = document.getElementById(elementId);
    if (!container) return;
    container.innerHTML = '';
    const topPerformers = data.slice(0, 5);

    topPerformers.forEach(user => {
        if (user.files > 0) {
            const li = document.createElement('li');
            let metricDisplay = '';
            if (metric === 'files') {
                metricDisplay = `${user.files.toLocaleString()} files`;
            } else if (metric === 'errorRate') {
                metricDisplay = `${((user.errors / user.files) * 100).toFixed(2)}% error rate`;
            }
            li.innerHTML = `<strong>${user.name}</strong> - <span class="text-gray-600">${metricDisplay}</span>`;
            container.appendChild(li);
        }
    });
    if (container.children.length === 0) {
        container.innerHTML = `<li class="text-gray-500">No data for this period yet.</li>`;
    }
}

export function displayStandupPosts(container, snapshot) {
    if (!container) return;
    container.innerHTML = '';
    snapshot.forEach(doc => {
        const post = doc.data();
        const postEl = document.createElement('div');
        postEl.className = "p-3 bg-gray-50 rounded-lg";
        postEl.innerHTML = `<p class="text-sm text-gray-800">${post.message}</p><p class="text-xs text-gray-500 mt-1">-- <strong>${post.author}</strong> at ${post.timestamp ? post.timestamp.toDate().toLocaleTimeString() : 'a few moments ago'}</p>`;
        container.appendChild(postEl);
    });
}

export function displayKudosPosts(container, snapshot) {
    if (!container) return;
    container.innerHTML = '';
    snapshot.forEach(doc => {
        const post = doc.data();
        const postEl = document.createElement('div');
        postEl.className = "p-3 bg-yellow-50 rounded-lg border border-yellow-200";
        postEl.innerHTML = `<p class="text-sm text-gray-800">${post.message}</p><p class="text-xs text-gray-500 mt-1">🎉 <strong>${post.author}</strong> to <strong>${post.recipient}</strong> at ${post.timestamp ? post.timestamp.toDate().toLocaleTimeString() : 'a few moments ago'}</p>`;
        container.appendChild(postEl);
    });
}

