document.addEventListener('DOMContentLoaded', function () {
    // animate progress bars
    document.querySelectorAll('.progress-fill').forEach(function (el, idx) {
        var pct = parseFloat(el.dataset.progress) || 0;
        // small timeout for staggered effect
        setTimeout(function () { el.style.width = pct + '%'; }, 120 * idx);
    });

    // Render activity chart if page statistik detail is visible
    function getSessions() {
        return JSON.parse(localStorage.getItem('focuspet_sessions') || '[]');
    }

    function getWeeklyActivityTotals() {
        var sessions = getSessions();
        var today = new Date();
        var currentDay = today.getDay(); // 0 is Sunday, 1 is Monday, etc.
        var todayIndex = currentDay === 0 ? 6 : currentDay - 1; // 0: Sen, 6: Min
        
        // Mock: If no sessions exist in localStorage, seed 1 session today
        if (sessions.length === 0) {
            var mockSession = {
                id: 'mock-session-today',
                startTime: today.toISOString(),
                endTime: today.toISOString(),
                completed: true,
                actualMinutes: 30
            };
            sessions = [mockSession];
        }

        var todayStart = new Date(today);
        todayStart.setHours(0, 0, 0, 0);

        var totals = [0, 0, 0, 0, 0, 0, 0];
        var labels = ['sen', 'sel', 'rab', 'kam', 'jum', 'sab', 'min'];

        sessions.forEach(function (session) {
            var date = new Date(session.endTime || session.startTime);
            if (isNaN(date.getTime())) return;

            var sessionDay = date.getDay();
            var labelIndex = sessionDay === 0 ? 6 : sessionDay - 1;
            
            // Check if session falls within current week (Monday to Sunday)
            var currentWeekMonday = new Date(todayStart);
            currentWeekMonday.setDate(todayStart.getDate() - todayIndex);
            
            var sessionDate = new Date(date);
            sessionDate.setHours(0, 0, 0, 0);
            
            var diffMs = sessionDate.getTime() - currentWeekMonday.getTime();
            var diffDays = Math.round(diffMs / 86400000);
            
            if (diffDays >= 0 && diffDays < 7) {
                totals[labelIndex] += 1; // Count of activities
            }
        });

        return labels.map(function (label, index) {
            return { label: label, count: totals[index], isToday: index === todayIndex };
        });
    }

    function renderActivityChart() {
        var root = document.querySelector('.page-statistik-detail');
        if (!root) return;

        var container = document.getElementById('weeklyDaysContainer');
        var activityValue = document.querySelector('.activity-value');
        if (!container) return;

        var activityTotals = getWeeklyActivityTotals();
        var totalActivities = activityTotals.reduce(function (sum, item) { return sum + item.count; }, 0);

        if (activityValue) {
            activityValue.textContent = totalActivities + ' aktivitas';
        }


        var dayDisplayNames = {
            'sen': 'Sen',
            'sel': 'Sel',
            'rab': 'Rab',
            'kam': 'Kam',
            'jum': 'Jum',
            'sab': 'Sab',
            'min': 'Min'
        };

        container.innerHTML = activityTotals.map(function (item) {
            var todayClass = item.isToday ? ' today' : '';
            var emoji = item.isToday ? '⚡' : '📅';
            var dayLabel = dayDisplayNames[item.label];

            return '<div class="day-card' + todayClass + '">' +
                '<div class="day-icon">' + emoji + '</div>' +
                '<div class="day-name">' + dayLabel + '</div>' +
                '<div class="day-count">' + item.count + 'x</div>' +
                '</div>';
        }).join('');
    }

    function renderReportData() {
        var reportRoot = document.querySelector('.page-statistik-detail');
        if (!reportRoot) return;

        var userData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
        var streakEl = document.getElementById('reportStreak');
        var levelEl = document.getElementById('reportLevel');
        var energyEl = document.getElementById('reportEnergy');
        var healthEl = document.getElementById('reportHealth');

        if (streakEl) streakEl.textContent = (userData.streak || 0) + ' Hari';
        if (levelEl) levelEl.textContent = 'Level ' + (userData.level || 1);
        if (energyEl) energyEl.textContent = Math.min(100, Math.max(20, Math.round((userData.xp || 0) / (userData.max_xp || 100) * 100))) + '%';
        if (healthEl) healthEl.textContent = userData.petMood || 'Baik';

        // Update global streak & coin header stats if present
        var globalStreakEl = document.getElementById('streakCount');
        var globalCoinEl = document.getElementById('coinCount');
        if (globalStreakEl) globalStreakEl.textContent = (userData.streak || 0) + ' Hari';
        if (globalCoinEl) globalCoinEl.textContent = userData.coins || 0;
    }

    renderActivityChart();
    renderReportData();

    // Render session history from localStorage
    function formatDateTime(iso) {
        if (!iso) return '';
        var d = new Date(iso);
        var day = String(d.getDate()).padStart(2, '0');
        var month = String(d.getMonth() + 1).padStart(2, '0');
        var year = d.getFullYear();
        var hh = String(d.getHours()).padStart(2, '0');
        var mm = String(d.getMinutes()).padStart(2, '0');
        return day + '/' + month + '/' + year + ' ' + hh + ':' + mm;
    }

    function saveSessions(sessions) {
        localStorage.setItem('focuspet_sessions', JSON.stringify(sessions));
        renderSessions();
        renderFavoriteTopics();
        renderActivityChart();
    }

    function deleteSession(sessionId) {
        var sessions = getSessions().filter(function (s) {
            return String(s.id) !== String(sessionId);
        });
        saveSessions(sessions);
    }

    function deleteAllSessions() {
        if (!confirm('Hapus semua riwayat sesi?')) return;
        saveSessions([]);
    }

    function renderSessions() {
        var container = document.getElementById('sessionList');
        if (!container) return;
        container.innerHTML = '';
        var sessions = getSessions();
        if (!sessions || sessions.length === 0) {
            var empty = document.createElement('div');
            empty.className = 'session-empty';
            empty.textContent = 'Belum ada sesi';
            container.appendChild(empty);
            return;
        }

        sessions.forEach(function (s) {
            var item = document.createElement('div');
            item.className = 'session-item ' + (s.completed ? 'success' : 'failed');

            var main = document.createElement('div');
            main.className = 'session-main';

            var icon = document.createElement('span');
            icon.className = 'session-item-icon';
            icon.textContent = s.completed ? '✓' : '✕';

            var info = document.createElement('div');
            var title = document.createElement('div');
            title.className = 'session-item-title';
            title.textContent = s.activity || s.activityKey || 'Kegiatan';

            var meta = document.createElement('div');
            meta.className = 'session-item-meta';
            meta.textContent = (s.actualMinutes || 0) + ' menit • ' + formatDateTime(s.endTime || s.startTime);

            info.appendChild(title);
            info.appendChild(meta);

            main.appendChild(icon);
            main.appendChild(info);

            var footer = document.createElement('div');
            footer.className = 'session-item-footer';

            var status = document.createElement('div');
            status.className = 'session-item-status';
            status.textContent = s.completed ? 'BERHASIL' : 'GAGAL';

            var deleteBtn = document.createElement('button');
            deleteBtn.className = 'session-delete';
            deleteBtn.type = 'button';
            deleteBtn.textContent = 'Hapus';
            deleteBtn.addEventListener('click', function (event) {
                event.stopPropagation();
                deleteSession(s.id);
            });

            footer.appendChild(status);
            footer.appendChild(deleteBtn);

            item.appendChild(main);
            item.appendChild(footer);

            container.appendChild(item);
        });
    }

    function renderFavoriteTopics() {
        var container = document.getElementById('favoriteTopicsList');
        if (!container) return;
        container.innerHTML = '';

        var sessions = getSessions();
        if (!sessions || sessions.length === 0) {
            container.classList.add('empty');
            container.textContent = 'Belum ada topik';
            return;
        }

        // Count frequency of each activity
        var activityCount = {};
        sessions.forEach(function (s) {
            var activity = s.activity || s.activityKey || 'unknown';
            activityCount[activity] = (activityCount[activity] || 0) + 1;
        });

        // Sort by frequency and get top 3
        var sorted = Object.keys(activityCount).sort(function (a, b) {
            return activityCount[b] - activityCount[a];
        }).slice(0, 3);

        if (sorted.length === 0) {
            container.classList.add('empty');
            container.textContent = 'Belum ada topik';
            return;
        }

        container.classList.remove('empty');
        var podiumDiv = document.createElement('div');
        podiumDiv.className = 'podium-container';

        var medals = ['🥇', '🥈', '🥉'];
        sorted.forEach(function (activity, index) {
            var rank = index + 1;
            var item = document.createElement('div');
            item.className = 'podium-item rank-' + rank;
            item.innerHTML = '<div class="podium-rank">' + medals[index] + '</div>' +
                '<div class="podium-name">' + activity + '</div>' +
                '<div class="podium-count">' + activityCount[activity] + 'x</div>';
            podiumDiv.appendChild(item);
        });

        container.appendChild(podiumDiv);
    }

    document.addEventListener('click', function (event) {
        var clearButton = document.getElementById('clearSessionsBtn');
        if (clearButton && event.target === clearButton) {
            deleteAllSessions();
        }
    });

    // export button removed per user request

    // initial render
    renderSessions();
    renderFavoriteTopics();

    // re-render when localStorage changes (another tab/page saved a session)
    window.addEventListener('storage', function (e) {
        if (e.key === 'focuspet_sessions') {
            renderSessions();
            renderFavoriteTopics();
            renderActivityChart();
        }
    });

});
