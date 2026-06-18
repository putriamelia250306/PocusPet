let isSad = false;
let navigating = false; // guard to prevent double navigation

// ─── Initialize new user data ────────────────────────────────────────────────
function initializeNewUser() {
    const today = new Date().toDateString();
    const userData = {
        createdAt: new Date().toISOString(),
        coins: 0,
        level: 1,
        xp: 0,
        maxXP: 100,
        max_xp: 100,
        streak: 0,
        streakDays: 0,
        loginDate: today,
        lastCheckIn: today,
        isPetSad: false,
        petMood: 'Bahagia',
        missions: {}
    };
    localStorage.setItem('focuspet_user_data', JSON.stringify(userData));
    isSad = false;
}

// ─── Load streak status for existing users ───────────────────────────────────
function loadUserStatus() {
    const userData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
    const lastCheckIn = userData.lastCheckIn;
    const today = new Date().toDateString();

    isSad = false;

    if (lastCheckIn) {
        const last = new Date(lastCheckIn);
        const diffDays = Math.floor((new Date(today) - last) / (1000 * 60 * 60 * 24));
        if (diffDays >= 3) {
            isSad = true;
        }
    }

    userData.isPetSad = isSad;
    localStorage.setItem('focuspet_user_data', JSON.stringify(userData));
}

// ─── Transition from initialView → statusView ────────────────────────────────
function showPetStatus() {
    const initial = document.getElementById('initialView');
    const status  = document.getElementById('statusView');

    // Fade out the initial view
    initial.classList.add('fade-out');

    setTimeout(() => {
        // Hide initial, show status
        initial.classList.add('hidden');
        initial.classList.remove('fade-out');

        status.classList.remove('hidden');
        status.style.opacity = '0';
        status.style.transform = 'scale(0.95)';
        status.style.transition = 'opacity 0.6s ease, transform 0.6s ease';

        // Trigger fade-in
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                status.style.opacity = '1';
                status.style.transform = 'scale(1)';
            });
        });

        updateStatusLabel();
        if (isSad) showSadNotification();

        // Start countdown from 5 → 0 then navigate
        startCountdown(5);
    }, 600);
}

// ─── Update label and image ───────────────────────────────────────────────────
function updateStatusLabel() {
    const statusLabel = document.getElementById('statusLabel');
    const statusView  = document.getElementById('statusView');
    const petImage    = document.getElementById('petImage');

    if (isSad) {
        statusLabel.textContent = 'Pet Sedih 😢';
        petImage.src = '../assets/petsedih.jpeg';
        petImage.alt = 'Pet Sedih';
        statusView.classList.remove('healthy');
        statusView.classList.add('sad');
    } else {
        statusLabel.textContent = 'Pet Sehat 🐾';
        petImage.src = '../assets/petsehat.jpeg';
        petImage.alt = 'Pet Sehat';
        statusView.classList.remove('sad');
        statusView.classList.add('healthy');
    }
}

// ─── Countdown timer ─────────────────────────────────────────────────────────
function startCountdown(seconds) {
    const el = document.getElementById('streakCountdown');
    let remaining = seconds;

    function tick() {
        if (!el) { goToMain(); return; }
        const strong = el.querySelector('strong');
        if (strong) strong.textContent = remaining;
        if (remaining <= 0) {
            goToMain();
            return;
        }
        remaining--;
        setTimeout(tick, 1000);
    }
    tick();
}

// ─── Notification banner ──────────────────────────────────────────────────────
function showSadNotification() {
    const notif = document.createElement('div');
    notif.className = 'pet-notif';
    notif.textContent = 'Streak kamu putus! Pet jadi sedih 😢';
    document.body.appendChild(notif);
    setTimeout(() => notif.remove(), 4000);
}

// ─── Navigate to main page ────────────────────────────────────────────────────
function goToMain() {
    if (navigating) return;
    navigating = true;

    const userData = JSON.parse(localStorage.getItem('focuspet_user_data') || '{}');
    userData.isPetSad = isSad;
    userData.lastCheckIn = new Date().toDateString();
    localStorage.setItem('focuspet_user_data', JSON.stringify(userData));

    window.location.href = 'main.html';
}

// ─── Boot ─────────────────────────────────────────────────────────────────────
window.addEventListener('load', () => {
    const isNewUser = !localStorage.getItem('focuspet_user_data');
    if (isNewUser) {
        initializeNewUser();
    } else {
        loadUserStatus();
    }

    // Show initialView for 3 seconds, then reveal pet status
    setTimeout(() => showPetStatus(), 3000);

    // Tapping the check button also triggers the transition immediately
    const checkBtn = document.querySelector('.check-button');
    if (checkBtn) {
        checkBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            showPetStatus();
        });
    }

    // Clicking anywhere on the status view skips the wait and goes to main
    document.getElementById('statusView').addEventListener('click', () => {
        goToMain();
    });
});
