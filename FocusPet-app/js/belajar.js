// State untuk menyimpan pilihan user
let selectedDuration = null;
let selectedTopic = null;
let learningTimerInterval = null;
let learningRemainingSeconds = 0;
let learningPaused = false;
let distractionCount = 0;
let lastDistractionTimestamp = 0;
let sessionWarningTimeout = null;
let audioCtx = null;
let audioNodes = {};
let distractionNotificationPermissionRequested = false;
const learningPreferencesKey = 'focuspet_learning_preferences';
const playlistStorageKey = 'focuspet_playlists';
const playlistPreferencesKey = 'focuspet_playlist_preference';

// Utility: map internal topic keys to readable labels
function getActivityLabel(topic) {
    const map = {
        belajar: 'Belajar',
        olahraga: 'Olahraga',
        meditasi: 'Meditasi',
        membaca: 'Membaca',
        coding: 'Coding'
    };
    if (!topic) return '-';
    return map[topic] || (typeof topic === 'string' ? (topic.charAt(0).toUpperCase() + topic.slice(1)) : topic);
}

// Load user data
function loadUserData() {
    const userData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
    
    document.getElementById('coinCount').textContent = userData.coins || 0;
    document.getElementById('streakCount').textContent = (userData.streak || userData.streakDays || 0) + ' Hari';
}

function syncBelajarDataToLocalStorage(updatedData) {
    const userData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
    const merged = { ...userData, ...updatedData };
    localStorage.setItem('focuspet_user_data', JSON.stringify(merged));
}

function saveLearningPreferences() {
    const preferences = {
        duration: selectedDuration,
        topic: selectedTopic,
        selectedPlaylist: playlistManager.getSelectedPlaylist()
    };
    localStorage.setItem(learningPreferencesKey, JSON.stringify(preferences));
}

function loadLearningPreferences() {
    const stored = JSON.parse(localStorage.getItem(learningPreferencesKey) || '{}');
    if (stored.duration) {
        const button = document.querySelector(`.duration-btn[data-duration="${stored.duration}"]`);
        if (button) {
            selectDuration(stored.duration, button);
        } else {
            const customInput = document.getElementById('customDuration');
            if (customInput) customInput.value = stored.duration;
            selectedDuration = stored.duration;
        }
    }
    if (stored.topic) {
        const topicButtons = document.querySelectorAll('.topic-btn');
        const button = document.querySelector(`.topic-btn[data-topic="${stored.topic}"]`);
        topicButtons.forEach(b => b.classList.remove('selected'));
        if (button) {
            button.classList.add('selected');
            selectedTopic = stored.topic;
        } else {
            selectedTopic = stored.topic;
            const otherLabel = document.getElementById('otherTopicLabel');
            if (otherLabel) otherLabel.textContent = stored.topic;
            const otherGroup = document.getElementById('otherTopicGroup');
            if (otherGroup) otherGroup.classList.remove('hidden');
            const otherBtn = document.getElementById('otherTopicBtn');
            if (otherBtn) otherBtn.classList.add('selected');
        }
    }
    if (stored.selectedPlaylist) {
        playlistManager.selectPlaylist(stored.selectedPlaylist);
    }
    playlistManager.updateUI();
}


// Playlist Manager - Production-ready playlist management system
const playlistManager = (() => {
    let state = {
        playlists: {},
        selectedPlaylist: null,
        currentTrackIndex: 0,
        isPlaying: false,
        currentTab: 'lokal'
    };

    const audioElement = () => document.getElementById('playlistAudio');

    function loadFromStorage() {
        const stored = localStorage.getItem(playlistStorageKey);
        if (stored) {
            try {
                state.playlists = JSON.parse(stored);
            } catch (e) {
                console.warn('Failed to load playlists:', e);
                state.playlists = {};
            }
        }
        const pref = localStorage.getItem(playlistPreferencesKey);
        if (pref) {
            try {
                const parsed = JSON.parse(pref);
                if (parsed.selectedPlaylist && state.playlists[parsed.selectedPlaylist]) {
                    state.selectedPlaylist = parsed.selectedPlaylist;
                }
            } catch (e) {
                console.warn('Failed to load playlist preference:', e);
            }
        }
    }

    function saveToStorage() {
        localStorage.setItem(playlistStorageKey, JSON.stringify(state.playlists));
        localStorage.setItem(playlistPreferencesKey, JSON.stringify({
            selectedPlaylist: state.selectedPlaylist
        }));
    }

    function addSpotifyPlaylist() {
        alert('Fitur Spotify playlist telah dihapus. Silakan gunakan fitur Upload Lokal untuk menambahkan musik.');
        return;
    }

    function handleLocalFilesSelected(event) {
        const files = event.target.files;
        if (!files || files.length === 0) return;

        const playlistId = `lokal_${Date.now()}`;
        const tracks = [];
        let loadedCount = 0;

        Array.from(files).forEach((file, index) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                tracks.push({
                    id: `track_${Date.now()}_${index}`,
                    name: file.name.replace(/\.[^/.]+$/, ''),
                    src: e.target.result,
                    duration: 0
                });

                loadedCount++;
                if (loadedCount === files.length) {
                    state.playlists[playlistId] = {
                        id: playlistId,
                        type: 'lokal',
                        name: `Playlist Lokal (${new Date().toLocaleDateString('id-ID')})`,
                        tracks: tracks,
                        createdAt: new Date().toISOString()
                    };

                    saveToStorage();
                    renderLokalPlaylistList();
                    document.getElementById('audioFileInput').value = '';
                    alert(`${tracks.length} file audio berhasil ditambahkan!`);
                }
            };
            reader.readAsDataURL(file);
        });
    }

    function deletePlaylist(playlistId) {
        if (!confirm('Hapus playlist ini?')) return;
        delete state.playlists[playlistId];
        if (state.selectedPlaylist === playlistId) {
            state.selectedPlaylist = null;
            stop();
        }
        saveToStorage();
        updateUI();
    }

    function selectPlaylist(playlistId) {
        if (!state.playlists[playlistId]) return;
        state.selectedPlaylist = playlistId;
        state.currentTrackIndex = 0;
        saveToStorage();
        updateUI();
    }

    function switchTab(tab) {
        if (tab !== 'lokal') return;
        state.currentTab = 'lokal';
        document.querySelectorAll('.playlist-tab').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.playlist-tab-content').forEach(c => c.classList.remove('active'));
        const lokalTab = document.getElementById(tab === 'spotify' ? 'spotifyTab' : 'lokalTab');
        if (lokalTab) lokalTab.classList.add('active');
    }

    function renderSpotifyPlaylistList() {
        // Fitur Spotify playlist telah dihapus
        return;
    }

    function renderLokalPlaylistList() {
        const listEl = document.getElementById('lokalPlaylistList');
        const lokalPlaylists = Object.values(state.playlists).filter(p => p.type === 'lokal');
        
        if (lokalPlaylists.length === 0) {
            listEl.innerHTML = '<p class="playlist-empty">Belum ada musik. Upload file audio untuk memulai!</p>';
            return;
        }

        listEl.innerHTML = lokalPlaylists.map(p => `
            <div class="playlist-item ${state.selectedPlaylist === p.id ? 'active' : ''}" onclick="playlistManager.selectPlaylist('${p.id}')">
                <span class="playlist-item-name">📁 ${p.name} (${p.tracks.length} lagu)</span>
                <button class="playlist-item-delete" onclick="event.stopPropagation(); playlistManager.deletePlaylist('${p.id}')">🗑️</button>
            </div>
        `).join('');
    }

    function getCurrentPlaylist() {
        return state.playlists[state.selectedPlaylist];
    }

    function getCurrentTrack() {
        const playlist = getCurrentPlaylist();
        if (!playlist || playlist.type === 'spotify') return null;
        if (!playlist.tracks || state.currentTrackIndex >= playlist.tracks.length) return null;
        return playlist.tracks[state.currentTrackIndex];
    }

    function play() {
        if (!state.selectedPlaylist) {
            alert('Pilih playlist terlebih dahulu');
            return;
        }

        const playlist = getCurrentPlaylist();
        if (!playlist) return;

        if (playlist.type === 'spotify') {
            alert('🎵 Buka Spotify untuk memutar playlist ini. URL: ' + playlist.url);
            window.open(playlist.url, '_blank');
            return;
        }

        const audio = audioElement();
        const track = getCurrentTrack();
        if (!track) return;

        audio.src = track.src;
        audio.play().catch(err => console.warn('Playback failed:', err));
        state.isPlaying = true;
        updateUI();
    }

    function pause() {
        const audio = audioElement();
        audio.pause();
        state.isPlaying = false;
        updateUI();
    }

    function resume() {
        if (state.selectedPlaylist) {
            const audio = audioElement();
            audio.play().catch(err => console.warn('Resume failed:', err));
            state.isPlaying = true;
            updateUI();
        }
    }

    function stop() {
        const audio = audioElement();
        audio.pause();
        audio.currentTime = 0;
        state.isPlaying = false;
        updateUI();
    }

    function togglePlay() {
        if (state.isPlaying) {
            pause();
        } else {
            play();
        }
    }

    function nextTrack() {
        const playlist = getCurrentPlaylist();
        if (!playlist || playlist.type === 'spotify') return;
        if (!playlist.tracks) return;

        state.currentTrackIndex = (state.currentTrackIndex + 1) % playlist.tracks.length;
        const audio = audioElement();
        if (state.isPlaying) {
            play();
        } else {
            updateUI();
        }
    }

    function previousTrack() {
        const playlist = getCurrentPlaylist();
        if (!playlist || playlist.type === 'spotify') return;
        if (!playlist.tracks) return;

        state.currentTrackIndex = (state.currentTrackIndex - 1 + playlist.tracks.length) % playlist.tracks.length;
        const audio = audioElement();
        if (state.isPlaying) {
            play();
        } else {
            updateUI();
        }
    }

    function setVolume(value) {
        const audio = audioElement();
        const vol = Math.max(0, Math.min(100, parseInt(value)));
        audio.volume = vol / 100;
        const percentEl = document.getElementById('volumePercent');
        if (percentEl) percentEl.textContent = vol + '%';
    }

    function updateUI() {
        const playlist = getCurrentPlaylist();
        const playPauseBtn = document.getElementById('playPauseBtn');
        const trackNameEl = document.getElementById('playerTrackName');
        const currentPlaylistName = document.getElementById('currentPlaylistName');
        const currentPlaylistCount = document.getElementById('currentPlaylistCount');

        if (playPauseBtn) {
            playPauseBtn.textContent = state.isPlaying ? '⏸️' : '▶️';
        }

        if (currentPlaylistName) {
            if (playlist) {
                currentPlaylistName.textContent = '✓ ' + playlist.name;
            } else {
                currentPlaylistName.textContent = 'Tidak ada playlist';
            }
        }

        if (currentPlaylistCount && playlist) {
            if (playlist.type === 'lokal') {
                currentPlaylistCount.textContent = `${state.currentTrackIndex + 1}/${playlist.tracks.length} lagu`;
            }
        }

        if (playlist && playlist.type === 'lokal') {
            const track = getCurrentTrack();
            if (track && trackNameEl) {
                trackNameEl.textContent = '🎵 ' + track.name;
            }
        } else if (trackNameEl) {
            trackNameEl.textContent = playlist ? ('🎵 ' + playlist.name) : 'Pilih playlist terlebih dahulu';
        }

        renderLokalPlaylistList();
    }

    function getSelectedPlaylist() {
        return state.selectedPlaylist;
    }

    function isSelectedPlaylistLocal() {
        const playlist = getCurrentPlaylist();
        return playlist && playlist.type === 'lokal';
    }

    return {
        addSpotifyPlaylist,
        handleLocalFilesSelected,
        deletePlaylist,
        selectPlaylist,
        switchTab,
        play,
        pause,
        resume,
        stop,
        togglePlay,
        nextTrack,
        previousTrack,
        setVolume,
        updateUI,
        getSelectedPlaylist,
        isSelectedPlaylistLocal,
        get selectedPlaylist() { return state.selectedPlaylist; },
        get isPlaying() { return state.isPlaying; },
        load: loadFromStorage
    };
})();

function showSessionWarning(message) {
    const warningEl = document.getElementById('sessionWarning');
    if (!warningEl) return;
    warningEl.textContent = message;
    warningEl.classList.toggle('visible', !!message);
}

function updateDistractionCounter() {
    const counterEl = document.getElementById('distractionCounter');
    if (!counterEl) return;
    counterEl.textContent = `Distraksi: ${distractionCount}`;
}

function isLearningSessionActive() {
    const learningScreen = document.getElementById('learningScreen');
    return learningTimerInterval !== null && learningScreen && !learningScreen.classList.contains('hidden');
}

function playDistractionAlertSound() {
    try {
        const ctx = createAudioContext();
        if (ctx.state === 'suspended') {
            ctx.resume();
        }
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = 'triangle';
        oscillator.frequency.value = 440;
        gain.gain.value = 0.12;
        oscillator.connect(gain).connect(ctx.destination);
        oscillator.start();
        oscillator.stop(ctx.currentTime + 0.18);
    } catch (error) {
        console.warn('Audio not available for distraction alert', error);
    }
}

function requestDistractionNotificationPermission() {
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'default' || distractionNotificationPermissionRequested) return;

    distractionNotificationPermissionRequested = true;
    Notification.requestPermission().catch(function(error) {
        console.warn('Notification permission request failed', error);
    });
}

function showDistractionNotification(message) {
    const cleanMessage = message.replace(/[^\w\s.,!?-]/g, '').trim() || 'Anda meninggalkan sesi belajar.';

    if ('Notification' in window && Notification.permission === 'granted') {
        const notification = new Notification('FocusPet - Distraksi Terdeteksi', {
            body: cleanMessage,
            tag: 'focuspet-distraction',
            renotify: true
        });

        setTimeout(function() {
            notification.close();
        }, 5000);
    }

    if (navigator.vibrate) {
        navigator.vibrate([120, 80, 120]);
    }
}

// Untuk versi mobile native (Capacitor/Cordova), bagian deteksi distraksi ini dapat ditingkatkan
// dengan memanggil API platform untuk mendeteksi aplikasi distraksi seperti TikTok/Instagram/YouTube.
function handleDistractionEvent(reason) {
    if (!isLearningSessionActive()) return;
    const now = Date.now();
    if (now - lastDistractionTimestamp < 2000) return;
    lastDistractionTimestamp = now;

    distractionCount += 1;
    updateDistractionCounter();
    learningPaused = true;
    const pauseButton = document.getElementById('pauseButton');
    if (pauseButton) pauseButton.textContent = 'Lanjut';

    let warningMessage = '⚠️ Kembalikan fokus belajar!';
    if (reason === 'hidden' || reason === 'blur') {
        warningMessage = '⚠️ Anda meninggalkan sesi belajar.';
    }
    if (distractionCount >= 5) {
        warningMessage = '⚠️ Terlalu banyak distraksi selama sesi. Tidak mendapatkan bonus coin.';
    } else if (distractionCount >= 3) {
        warningMessage = '⚠️ Terlalu banyak distraksi selama sesi.';
    }

    showSessionWarning(warningMessage);
    showDistractionNotification(warningMessage);
    playDistractionAlertSound();
    if (sessionWarningTimeout) {
        clearTimeout(sessionWarningTimeout);
    }
    sessionWarningTimeout = setTimeout(function() {
        if (isLearningSessionActive()) {
            showSessionWarning('');
        }
    }, 4500);
}

function handleVisibilityChange() {
    if (!isLearningSessionActive()) return;
    if (document.hidden) {
        playlistManager.pause();
        handleDistractionEvent('hidden');
    } else if (distractionCount > 0) {
        playlistManager.resume();
        showSessionWarning('⚠️ Anda kembali aktif. Lanjutkan sesi fokus.');
        setTimeout(function() {
            showSessionWarning('');
        }, 3000);
    }
}

function onWindowBlur() {
    if (!isLearningSessionActive()) return;
    playlistManager.pause();
    handleDistractionEvent('blur');
}

function onWindowFocus() {
    if (!isLearningSessionActive()) return;
    playlistManager.resume();
    if (distractionCount > 0) {
        showSessionWarning('⚠️ Anda kembali aktif. Lanjutkan sesi fokus.');
        setTimeout(function() {
            showSessionWarning('');
        }, 3000);
    }
}

function attachDistractionListeners() {
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
}

function detachDistractionListeners() {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('blur', onWindowBlur);
    window.removeEventListener('focus', onWindowFocus);
    if (sessionWarningTimeout) {
        clearTimeout(sessionWarningTimeout);
        sessionWarningTimeout = null;
    }
}

function createAudioContext() {
    if (audioCtx) return audioCtx;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
}

function stopBackgroundMusic() {
    // Backward compatibility stub - playlists now handled by playlistManager
}

function playBackgroundMusic(key) {
    // Backward compatibility stub - playlists now handled by playlistManager
}

// Handle duration button clicks
function initDurationButtons() {
    const buttons = document.querySelectorAll('.duration-btn');
    const customInput = document.getElementById('customDuration');
    
    buttons.forEach(btn => {
        btn.addEventListener('click', function() {
            // Remove selected class from all buttons
            buttons.forEach(b => b.classList.remove('selected'));
            
            // Add selected class to clicked button
            this.classList.add('selected');
            
            // Set selected duration
            selectedDuration = parseInt(this.dataset.duration);
            
            // Clear custom input
            customInput.value = '';
        });
    });
    
    // Handle custom duration input
    customInput.addEventListener('input', function() {
        if (this.value) {
            // Remove selected from all buttons when user types custom value
            buttons.forEach(b => b.classList.remove('selected'));
            selectedDuration = parseInt(this.value) || null;
        } else {
            selectedDuration = null;
        }
        saveLearningPreferences();
    });
}

// Fallback selection function for duration (works if inline onclick used)
function selectDuration(minutes, el) {
    const buttons = document.querySelectorAll('.duration-btn');
    buttons.forEach(b => b.classList.remove('selected'));
    if (el) el.classList.add('selected');
    selectedDuration = parseInt(minutes) || null;
    const customInput = document.getElementById('customDuration');
    if (customInput) customInput.value = '';
    saveLearningPreferences();
}

// Handle activity button clicks
function initActivityButtons() {
    const buttons = document.querySelectorAll('.topic-btn');
    
    buttons.forEach(btn => {
        btn.addEventListener('click', function() {
            // If this is the 'other' button, show input instead
            if (this.dataset.topic === 'other') {
                showOtherTopicInput(this);
                return;
            }

            // Remove selected class from all buttons
            buttons.forEach(b => b.classList.remove('selected'));

            // Add selected class to clicked button
            this.classList.add('selected');

            // Set selected activity
            selectedTopic = this.dataset.topic;
            // hide other-topic input if open
            const otherGroup = document.getElementById('otherTopicGroup');
            if (otherGroup) otherGroup.classList.add('hidden');
            saveLearningPreferences();
        });
    });
}

function showOtherTopicInput(el) {
    const otherGroup = document.getElementById('otherTopicGroup');
    const otherInput = document.getElementById('otherTopicInput');
    // mark button visually selected
    const buttons = document.querySelectorAll('.topic-btn');
    buttons.forEach(b => b.classList.remove('selected'));
    if (el) el.classList.add('selected');
    if (otherGroup) {
        otherGroup.classList.remove('hidden');
        if (otherInput) {
            otherInput.value = '';
            otherInput.focus();
        }
    }
}

function saveOtherTopic() {
    const val = document.getElementById('otherTopicInput').value.trim();
    if (!val) {
        alert('Masukkan kegiatan terlebih dahulu');
        return;
    }
    // set selected activity and update label on button
    selectedTopic = val;
    const otherLabel = document.getElementById('otherTopicLabel');
    if (otherLabel) otherLabel.textContent = val;
    const otherBtn = document.getElementById('otherTopicBtn');
    if (otherBtn) {
        document.querySelectorAll('.topic-btn').forEach(b => b.classList.remove('selected'));
        otherBtn.classList.add('selected');
    }
    saveLearningPreferences();
    // close input group
    const otherGroup = document.getElementById('otherTopicGroup');
    if (otherGroup) otherGroup.classList.add('hidden');
}

function cancelOtherTopic() {
    // remove selection from other button
    const otherBtn = document.getElementById('otherTopicBtn');
    if (otherBtn) otherBtn.classList.remove('selected');
    const otherGroup = document.getElementById('otherTopicGroup');
    if (otherGroup) otherGroup.classList.add('hidden');
}

// Stop all background music (deprecated - use playlistManager.stop() instead)
function stopAllMusic() {
    // Backward compatibility stub - playlists now handled by playlistManager
}

// Play selected music (deprecated - use playlistManager.play() instead)
function playMusicAudio(musicKey) {
    // Backward compatibility stub - playlists now handled by playlistManager
}

// Handle music button click (deprecated - use playlistManager instead)
function handleMusicClick(musicKey) {
    // Backward compatibility stub - playlists now handled by playlistManager
}

// Handle music button clicks (deprecated - use playlistManager instead)
function initMusicButtons() {
    // Backward compatibility stub - playlists now handled by playlistManager
}

// Go back to main page
function goBack() {
    window.location.href = 'main.html?v=3';
}

// Start learning session
function startLearning() {
    // Validate selections
    if (!selectedDuration) {
        alert('Pilih durasi belajar terlebih dahulu');
        return;
    }
    
    if (!selectedTopic) {
        alert('Pilih kegiatan terlebih dahulu');
        return;
    }
    
    if (!playlistManager.getSelectedPlaylist()) {
        alert('Pilih playlist terlebih dahulu');
        return;
    }
    
    saveLearningPreferences();
    playlistManager.play();
    requestDistractionNotificationPermission();
    distractionCount = 0;
    updateDistractionCounter();
    lastDistractionTimestamp = 0;
    showSessionWarning('');
    attachDistractionListeners();
    
    // Save learning session to localStorage
    const learningSession = {
        startTime: new Date().toISOString(),
        duration: selectedDuration,
        activity: selectedTopic,
        playlist: playlistManager.getSelectedPlaylist(),
        completed: false
    };
    
    localStorage.setItem('focuspet_learning_session', JSON.stringify(learningSession));

    learningRemainingSeconds = selectedDuration * 60;
    showLearningScreen();
    // update current activity label on learning screen
    const activityEl = document.getElementById('currentActivity');
    if (activityEl) activityEl.textContent = 'Kegiatan: ' + getActivityLabel(selectedTopic);
    startLearningTimer();
}

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function updateTimerDisplay() {
    const timerValue = document.getElementById('timerValue');
    timerValue.textContent = formatTime(learningRemainingSeconds);
}

function startLearningTimer() {
    learningPaused = false;
    updateTimerDisplay();

    if (learningTimerInterval) {
        clearInterval(learningTimerInterval);
    }

    learningTimerInterval = setInterval(function() {
        if (learningPaused) {
            return;
        }

        learningRemainingSeconds -= 1;
        if (learningRemainingSeconds <= 0) {
            clearInterval(learningTimerInterval);
            learningRemainingSeconds = 0;
            updateTimerDisplay();
            finishLearning();
            return;
        }

        updateTimerDisplay();
    }, 1000);
}

function showLearningScreen() {
    const selectionContent = document.getElementById('selectionContent');
    const learningScreen = document.getElementById('learningScreen');

    selectionContent.classList.add('hidden');
    learningScreen.classList.remove('hidden');
}

function toggleTimer() {
    const pauseButton = document.getElementById('pauseButton');
    learningPaused = !learningPaused;
    pauseButton.textContent = learningPaused ? 'Lanjut' : 'Jeda';
}

function stopLearning(isManualStop = false) {
    if (learningTimerInterval) {
        clearInterval(learningTimerInterval);
    }
    detachDistractionListeners();
    const selectionContent = document.getElementById('selectionContent');
    const learningScreen = document.getElementById('learningScreen');
    if (isManualStop) {
        showResult(false);
        return;
    }
    learningScreen.classList.add('hidden');
    selectionContent.classList.remove('hidden');
}

function finishLearning() {
    showResult(true);
}

function calculateReward(durationMinutes) {
    let coins = Math.max(3, Math.floor(durationMinutes / 20));
    let xp = Math.max(5, Math.floor(durationMinutes / 10));

    if (distractionCount >= 5) {
        coins = 0;
        xp = Math.max(3, Math.floor(xp * 0.6));
    } else if (distractionCount >= 3) {
        coins = Math.floor(coins * 0.5);
        xp = Math.max(5, Math.floor(xp * 0.85));
    }

    return { coins, xp };
}

function showResult(success) {
    detachDistractionListeners();
    const learningScreen = document.getElementById('learningScreen');
    const resultScreen = document.getElementById('resultScreen');
    const resultIcon = document.getElementById('resultIcon');
    const resultTitle = document.getElementById('resultTitle');
    const resultText = document.getElementById('resultText');
    const resultReward = document.getElementById('resultReward');

    learningScreen.classList.add('hidden');
    resultScreen.classList.remove('hidden');

    if (success) {
        const reward = calculateReward(selectedDuration || 30);
        const userData = addSessionReward(reward.coins, reward.xp);
        resultIcon.textContent = '🎉';
        resultTitle.textContent = 'Kerja Bagus!';
        if (distractionCount >= 5) {
            resultText.textContent = 'Terlalu banyak distraksi selama sesi. Tidak mendapatkan bonus coin.';
        } else if (distractionCount >= 3) {
            resultText.textContent = 'Terlalu banyak distraksi selama sesi. Koin dipotong 50%.';
        } else {
            resultText.textContent = `Sesi belajar selesai. +${reward.xp} XP dan +${reward.coins} Koin!`;
        }
        resultReward.textContent = `+${reward.coins} Koin • +${reward.xp} XP`;
        resultReward.classList.remove('hidden');
        updateDashboardAfterLearning(userData);
    } else {
        resultIcon.textContent = '😢';
        resultTitle.textContent = 'Sesi Dihentikan';
        resultText.textContent = 'Belajar dihentikan. Coba lagi ya!';
        resultReward.textContent = '+0 Koin';
        resultReward.classList.remove('hidden');
    }

    stopAllMusic(); // Stop HTML5 audio elements
    stopBackgroundMusic(); // Also stop Web Audio API if it was used
    playlistManager.stop(); // Stop Playlist Manager
    saveSessionHistory(success);
}

function saveSessionHistory(success) {
    try {
        const prev = JSON.parse(localStorage.getItem('focuspet_learning_session') || 'null');
        const startTime = prev && prev.startTime ? prev.startTime : new Date().toISOString();
        const plannedMinutes = prev && prev.duration ? prev.duration : selectedDuration || 0;
        const elapsedSeconds = (plannedMinutes * 60) - learningRemainingSeconds;
        const actualMinutes = Math.max(0, Math.round(elapsedSeconds / 60));
        const entry = {
            id: Date.now(),
            activityKey: selectedTopic || (prev && prev.activity) || 'unknown',
            activity: getActivityLabel(selectedTopic || (prev && prev.activity)),
            plannedMinutes: plannedMinutes,
            actualMinutes: actualMinutes,
            music: selectedMusic || (prev && prev.music) || null,
            distractionCount: distractionCount,
            startTime: startTime,
            endTime: new Date().toISOString(),
            completed: !!success
        };

        const sessions = JSON.parse(localStorage.getItem('focuspet_sessions') || '[]');
        sessions.unshift(entry);
        // keep last 200 entries
        if (sessions.length > 200) sessions.length = 200;
        localStorage.setItem('focuspet_sessions', JSON.stringify(sessions));
        learningTimerInterval = null;

        // Enqueue session for background sync (will retry if offline/error)
        try {
            var userId = localStorage.getItem('user_id') || (JSON.parse(localStorage.getItem('focuspet_user_data') || '{}').user_id || null);
            if (userId) {
                enqueueSync({ user_id: userId, activity: entry.activity, duration: entry.actualMinutes || entry.plannedMinutes || 0, sessionId: entry.id });
            }
        } catch (e) { console.warn('Enqueue sync failed', e); }
    } catch (e) {
        console.error('Failed to save session history', e);
    }
}

function saveSessionOnUnload() {
    if (learningTimerInterval && selectedDuration && selectedTopic) {
        saveSessionHistory(false);
    }
    playlistManager.stop();
}


function closeResult() {
    const resultScreen = document.getElementById('resultScreen');
    const selectionContent = document.getElementById('selectionContent');
    resultScreen.classList.add('hidden');
    selectionContent.classList.remove('hidden');
    loadUserData();
}

function addSessionReward(coins, xp) {
    const userData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
    userData.coins = (userData.coins || 0) + coins;
    userData.xp = (userData.xp || 0) + xp;
    userData.level = userData.level || 1;
    userData.max_xp = userData.max_xp || 100;

    while (userData.xp >= userData.max_xp) {
        userData.xp -= userData.max_xp;
        userData.level += 1;
        userData.max_xp = Math.round(userData.max_xp * 1.1);
    }

    localStorage.setItem('focuspet_user_data', JSON.stringify(userData));
    return userData;
}

function updateDashboardAfterLearning(userData) {
    if (!userData) return;
    const coinCount = document.getElementById('coinCount');
    if (coinCount) coinCount.textContent = userData.coins || 0;
}

// --- Background sync queue implementation ---
const SYNC_QUEUE_KEY = 'focuspet_sync_queue';
const SYNC_PROCESS_INTERVAL = 30000; // 30s
const SYNC_MAX_ATTEMPTS = 6;

function getSyncQueue() {
    return JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || '[]');
}

function setSyncQueue(q) {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(q));
}

function enqueueSync(item) {
    try {
        const q = getSyncQueue();
        q.push({ payload: item, attempts: 0, lastAttempt: null, id: Date.now() + '-' + Math.random().toString(36).slice(2,8) });
        setSyncQueue(q);
    } catch (e) { console.warn('Failed to enqueue sync', e); }
}

function backoffMs(attempts) {
    // exponential backoff with jitter
    const base = 1000 * Math.min(32, Math.pow(2, attempts));
    const jitter = Math.floor(Math.random() * 1000);
    return base + jitter;
}

function attemptSyncItem(item) {
    return new Promise(function(resolve) {
        fetch('http://localhost/focuspet-api/save_session.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(item.payload)
        }).then(function(res){ return res.json(); }).then(function(resp){
            if (resp && resp.status === 'success') {
                resolve({ success: true, response: resp });
            } else {
                resolve({ success: false, response: resp });
            }
        }).catch(function(err){
            resolve({ success: false, error: err });
        });
    });
}

async function processSyncQueue() {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return; // wait until online
    const q = getSyncQueue();
    if (!q || q.length === 0) return;

    let changed = false;
    for (let i = 0; i < q.length; i++) {
        const item = q[i];
        if (item.attempts >= SYNC_MAX_ATTEMPTS) continue;

        const now = Date.now();
        if (item.lastAttempt) {
            const waited = now - item.lastAttempt;
            const need = backoffMs(item.attempts);
            if (waited < need) continue; // wait more
        }

        // try sync
        item.lastAttempt = now;
        item.attempts = (item.attempts || 0) + 1;
        setSyncQueue(q);
        const result = await attemptSyncItem(item);
        if (result.success) {
            // remove item from queue
            const idx = q.findIndex(x => x.id === item.id);
            if (idx !== -1) { q.splice(idx, 1); changed = true; }
            // mark session as synced in local storage if sessionId provided
            try {
                if (item.payload && item.payload.sessionId) {
                    const sessions = JSON.parse(localStorage.getItem('focuspet_sessions') || '[]');
                    const sidx = sessions.findIndex(s => String(s.id) === String(item.payload.sessionId));
                    if (sidx !== -1) { sessions[sidx].synced = true; localStorage.setItem('focuspet_sessions', JSON.stringify(sessions)); }
                }
            } catch (e) { /* ignore marking errors */ }
        } else {
            // leave item in queue for retry
            changed = true;
        }
    }

    if (changed) setSyncQueue(q);
}

// start periodic processing
setInterval(processSyncQueue, SYNC_PROCESS_INTERVAL);
window.addEventListener('online', function(){ processSyncQueue(); });
// initial attempt on load
window.addEventListener('load', function(){ setTimeout(processSyncQueue, 2000); });
// also try when visibility returns
document.addEventListener('visibilitychange', function(){ if (!document.hidden) processSyncQueue(); });

// Initialize all event listeners when page loads
window.addEventListener('load', function() {
    loadUserData();
    initDurationButtons();
    initActivityButtons();
    playlistManager.load();
    playlistManager.updateUI();
    loadLearningPreferences();
    
    // Setup file upload handler
    const audioFileInput = document.getElementById('audioFileInput');
    if (audioFileInput) {
        audioFileInput.addEventListener('change', (e) => playlistManager.handleLocalFilesSelected(e));
        
        // Setup drag-drop zone
        const fileUploadLabel = audioFileInput.parentElement.querySelector('.file-upload-label');
        if (fileUploadLabel) {
            fileUploadLabel.addEventListener('dragover', (e) => {
                e.preventDefault();
                fileUploadLabel.style.opacity = '0.7';
            });
            fileUploadLabel.addEventListener('dragleave', () => {
                fileUploadLabel.style.opacity = '1';
            });
            fileUploadLabel.addEventListener('drop', (e) => {
                e.preventDefault();
                fileUploadLabel.style.opacity = '1';
                audioFileInput.files = e.dataTransfer.files;
                const event = new Event('change', { bubbles: true });
                audioFileInput.dispatchEvent(event);
            });
        }
    }
});

window.addEventListener('beforeunload', saveSessionOnUnload);
window.addEventListener('pagehide', saveSessionOnUnload);
