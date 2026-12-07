// Self-paced classroom activity: Step 1 (consent and sheet) -> Part A (15 min) -> Part B (15 min) -> hand in.
// Part B unlocks 15 minutes after the student presses "Start Part A". The start time is kept in this
// browser, so reloading the page does not reset the timer. Facilitator override: add #unlock to the URL.
(function () {
  const root = document.querySelector('[data-activity]');
  if (!root) return;
  const course = root.dataset.activity;
  const PART_MIN = 15;
  const key = `activity-${course}-startA`;
  const $ = (id) => document.getElementById(id);
  const ready = $('ready'), start = $('startA'), partA = $('partA'), partB = $('partB'),
        lockedB = $('lockedB'), finish = $('finish'), timer = $('timer'), takeaway = $('takeaway'),
        handedIn = $('handedIn');
  const doneKey = `activity-${course}-handedIn`;

  ready.addEventListener('change', () => { start.disabled = !ready.checked; });

  function startedAt() {
    const v = localStorage.getItem(key);
    return v ? Number(v) : null;
  }
  function fmt(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  function render() {
    const t0 = startedAt();
    const unlockAll = location.hash === '#unlock';
    if (!t0 && !unlockAll) {
      partA.hidden = true; partB.hidden = true; lockedB.hidden = true; finish.hidden = true; timer.hidden = true;
      return;
    }
    $('step1').classList.add('done');
    partA.hidden = false;
    timer.hidden = false;
    const elapsed = t0 ? Date.now() - t0 : PART_MIN * 60000;
    const bOpen = unlockAll || elapsed >= PART_MIN * 60000;
    partB.hidden = !bOpen;
    lockedB.hidden = bOpen;
    finish.hidden = !bOpen;
    if (takeaway) takeaway.hidden = !(localStorage.getItem(doneKey) || elapsed >= 2 * PART_MIN * 60000);
    if (!bOpen) {
      timer.textContent = `Part A · ${fmt(PART_MIN * 60000 - elapsed)} left · Part B opens automatically`;
      timer.className = 'timer a';
    } else if (elapsed < 2 * PART_MIN * 60000) {
      timer.textContent = `Part B · ${fmt(2 * PART_MIN * 60000 - elapsed)} left`;
      timer.className = 'timer b';
    } else {
      timer.textContent = 'Time is up · finish your sentence and hand in your sheet';
      timer.className = 'timer end';
    }
  }
  let notifiedB = false;
  start.addEventListener('click', () => {
    if (!startedAt()) localStorage.setItem(key, String(Date.now()));
    render();
    partA.scrollIntoView({ behavior: 'smooth' });
  });
  if (handedIn) handedIn.addEventListener('click', () => {
    localStorage.setItem(doneKey, '1');
    render();
    takeaway.scrollIntoView({ behavior: 'smooth' });
  });
  window.addEventListener('hashchange', render);
  setInterval(() => {
    const wasHidden = partB.hidden;
    render();
    if (wasHidden && !partB.hidden && !notifiedB) {
      notifiedB = true;
      partB.scrollIntoView({ behavior: 'smooth' });
    }
  }, 1000);
  render();
})();
