/**
 * Chrono — Precision Stopwatch Application
 * Features: Start, Pause, Reset, Lap tracking with best/worst highlights
 */

(function () {
    'use strict';

    // ==========================================
    // DOM Elements
    // ==========================================
    const hoursEl = document.getElementById('hours');
    const minutesEl = document.getElementById('minutes');
    const secondsEl = document.getElementById('seconds');
    const millisecondsEl = document.getElementById('milliseconds');
    const ringProgress = document.getElementById('ring-progress');
    const ringGlow = document.getElementById('ring-glow');

    const btnStart = document.getElementById('btn-start');
    const btnReset = document.getElementById('btn-reset');
    const btnLap = document.getElementById('btn-lap');

    const stopwatchCard = document.getElementById('stopwatch-card');
    const lapsList = document.getElementById('laps-list');
    const lapsEmpty = document.getElementById('laps-empty');
    const lapCountEl = document.getElementById('lap-count');

    const iconPlay = btnStart.querySelector('.icon-play');
    const iconPause = btnStart.querySelector('.icon-pause');

    // ==========================================
    // Add SVG gradient for the ring
    // ==========================================
    const svgNS = 'http://www.w3.org/2000/svg';
    const timerRingSvg = document.querySelector('.timer-ring');

    const defs = document.createElementNS(svgNS, 'defs');
    const gradient = document.createElementNS(svgNS, 'linearGradient');
    gradient.setAttribute('id', 'ring-gradient');
    gradient.setAttribute('x1', '0%');
    gradient.setAttribute('y1', '0%');
    gradient.setAttribute('x2', '100%');
    gradient.setAttribute('y2', '100%');

    const stop1 = document.createElementNS(svgNS, 'stop');
    stop1.setAttribute('offset', '0%');
    stop1.setAttribute('stop-color', '#6c5ce7');

    const stop2 = document.createElementNS(svgNS, 'stop');
    stop2.setAttribute('offset', '50%');
    stop2.setAttribute('stop-color', '#a29bfe');

    const stop3 = document.createElementNS(svgNS, 'stop');
    stop3.setAttribute('offset', '100%');
    stop3.setAttribute('stop-color', '#00cec9');

    gradient.appendChild(stop1);
    gradient.appendChild(stop2);
    gradient.appendChild(stop3);
    defs.appendChild(gradient);
    timerRingSvg.insertBefore(defs, timerRingSvg.firstChild);

    // ==========================================
    // State
    // ==========================================
    let running = false;
    let startTime = 0;
    let elapsedTime = 0;
    let animationId = null;
    let laps = [];         // Array of { lapTime, splitTime } in ms
    let lastLapTime = 0;

    // Ring circumference
    const RING_CIRCUMFERENCE = 2 * Math.PI * 148; // r = 148

    // ==========================================
    // Utility Functions
    // ==========================================
    function pad(num, digits = 2) {
        return String(num).padStart(digits, '0');
    }

    function formatTime(ms) {
        const totalMs = Math.floor(ms);
        const centiseconds = Math.floor((totalMs % 1000) / 10);
        const totalSeconds = Math.floor(totalMs / 1000);
        const secs = totalSeconds % 60;
        const totalMinutes = Math.floor(totalSeconds / 60);
        const mins = totalMinutes % 60;
        const hrs = Math.floor(totalMinutes / 60);

        return {
            hours: pad(hrs),
            minutes: pad(mins),
            seconds: pad(secs),
            milliseconds: '.' + pad(centiseconds),
        };
    }

    function formatTimeString(ms) {
        const t = formatTime(ms);
        if (t.hours !== '00') {
            return `${t.hours}:${t.minutes}:${t.seconds}${t.milliseconds}`;
        }
        return `${t.minutes}:${t.seconds}${t.milliseconds}`;
    }

    // ==========================================
    // Display Update
    // ==========================================
    function updateDisplay(ms) {
        const time = formatTime(ms);
        hoursEl.textContent = time.hours;
        minutesEl.textContent = time.minutes;
        secondsEl.textContent = time.seconds;
        millisecondsEl.textContent = time.milliseconds;

        // Update ring progress (full circle = 60 seconds)
        const secondsFraction = (ms / 1000) % 60;
        const progress = secondsFraction / 60;
        const offset = RING_CIRCUMFERENCE * (1 - progress);
        ringProgress.style.strokeDashoffset = offset;
        ringGlow.style.strokeDashoffset = offset;
    }

    // ==========================================
    // Animation Loop
    // ==========================================
    function tick() {
        const now = performance.now();
        elapsedTime = now - startTime;
        updateDisplay(elapsedTime);
        animationId = requestAnimationFrame(tick);
    }

    // ==========================================
    // Start / Pause
    // ==========================================
    function start() {
        if (running) return;
        running = true;

        startTime = performance.now() - elapsedTime;
        tick();

        // Update UI state
        stopwatchCard.classList.add('running');
        btnStart.classList.add('is-running');
        iconPlay.style.display = 'none';
        iconPause.style.display = 'block';
        btnStart.title = 'Pause';

        btnReset.disabled = false;
        btnLap.disabled = false;
    }

    function pause() {
        if (!running) return;
        running = false;

        cancelAnimationFrame(animationId);

        // Update UI state
        stopwatchCard.classList.remove('running');
        btnStart.classList.remove('is-running');
        iconPlay.style.display = 'block';
        iconPause.style.display = 'none';
        btnStart.title = 'Start';
    }

    function toggleStartPause() {
        if (running) {
            pause();
        } else {
            start();
        }
    }

    // ==========================================
    // Reset
    // ==========================================
    function reset() {
        pause();
        elapsedTime = 0;
        lastLapTime = 0;
        laps = [];
        updateDisplay(0);

        // Reset ring
        ringProgress.style.strokeDashoffset = RING_CIRCUMFERENCE;
        ringGlow.style.strokeDashoffset = RING_CIRCUMFERENCE;

        // Reset buttons
        btnReset.disabled = true;
        btnLap.disabled = true;

        // Clear laps
        renderLaps();
    }

    // ==========================================
    // Lap
    // ==========================================
    function recordLap() {
        if (!running) return;

        const currentTime = elapsedTime;
        const lapDuration = currentTime - lastLapTime;
        lastLapTime = currentTime;

        laps.push({
            splitTime: currentTime,
            lapTime: lapDuration,
        });

        renderLaps();
    }

    // ==========================================
    // Render Laps
    // ==========================================
    function renderLaps() {
        // Update count
        lapCountEl.textContent = `${laps.length} lap${laps.length !== 1 ? 's' : ''}`;

        if (laps.length === 0) {
            // Show empty state
            lapsList.innerHTML = '';
            lapsList.appendChild(lapsEmpty.cloneNode(true));
            return;
        }

        // Find best and worst lap times
        let bestIdx = 0;
        let worstIdx = 0;

        if (laps.length > 1) {
            laps.forEach((lap, i) => {
                if (lap.lapTime < laps[bestIdx].lapTime) bestIdx = i;
                if (lap.lapTime > laps[worstIdx].lapTime) worstIdx = i;
            });
        }

        // Build lap items (newest first)
        const fragment = document.createDocumentFragment();

        for (let i = laps.length - 1; i >= 0; i--) {
            const lap = laps[i];
            const item = document.createElement('div');
            item.className = 'lap-item';
            item.style.animationDelay = `${(laps.length - 1 - i) * 30}ms`;

            let extraClass = '';
            let badge = '';

            if (laps.length > 1) {
                if (i === bestIdx) {
                    extraClass = ' best';
                    badge = '<span class="lap-badge">Best</span>';
                } else if (i === worstIdx) {
                    extraClass = ' worst';
                    badge = '<span class="lap-badge">Worst</span>';
                }
            }

            item.className = `lap-item${extraClass}`;

            item.innerHTML = `
                <span class="lap-number">Lap ${pad(i + 1)}</span>
                <span class="lap-split">${formatTimeString(lap.lapTime)}</span>
                <span class="lap-delta">${formatTimeString(lap.splitTime)}</span>
                ${badge}
            `;

            fragment.appendChild(item);
        }

        lapsList.innerHTML = '';
        lapsList.appendChild(fragment);
    }

    // ==========================================
    // Keyboard Shortcuts
    // ==========================================
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            e.preventDefault();
            toggleStartPause();
        } else if (e.code === 'KeyR' || e.code === 'Escape') {
            e.preventDefault();
            reset();
        } else if (e.code === 'KeyL' || e.code === 'Enter') {
            e.preventDefault();
            if (running) recordLap();
        }
    });

    // ==========================================
    // Event Listeners
    // ==========================================
    btnStart.addEventListener('click', toggleStartPause);
    btnReset.addEventListener('click', reset);
    btnLap.addEventListener('click', recordLap);

    // ==========================================
    // Initial render
    // ==========================================
    updateDisplay(0);
    renderLaps();

})();
