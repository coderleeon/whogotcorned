import { drawMiniBoard, BAG_STYLE } from './render.js';
import { BAGS_PER_SIDE, MATCH_SECONDS } from './config.js';

const $ = (id) => document.getElementById(id);

export function createUI() {
  const el = {
    timer: $('timer'),
    timerWrap: $('timer-wrap'),
    dots: $('bag-dots'),
    streak: $('streak'),
    rival: $('rival'),
    rivalFlag: $('rival-flag'),
    rivalName: $('rival-name'),
    rivalTag: $('rival-tag'),
    toast: $('toast'),
    hint: $('hint'),
    result: $('result'),
    resultKicker: $('result-kicker'),
    resultTitle: $('result-title'),
    resultNote: $('result-note'),
    resultStreak: $('result-streak'),
    youPoints: $('you-points'),
    themPoints: $('them-points'),
    youBoard: $('you-board'),
    themBoard: $('them-board'),
    themFlag: $('them-flag'),
    themName: $('them-name'),
    playAgain: $('play-again'),
    passportCount: $('passport-count'),
    stamp: $('stamp'),
    stampCountry: $('stamp-country'),
    stampScore: $('stamp-score'),
    stampDate: $('stamp-date'),
    stampMiss: $('stamp-miss'),
    stampCount: $('stamp-count'),
  };

  const dots = [];
  for (let i = 0; i < BAGS_PER_SIDE; i += 1) {
    const dot = document.createElement('i');
    dot.className = 'bag-dot';
    el.dots.appendChild(dot);
    dots.push(dot);
  }

  let toastTimer = null;
  let lastResult = null;

  function setTimer(seconds) {
    const value = Math.max(0, Math.min(MATCH_SECONDS, seconds));
    el.timer.textContent = String(Math.ceil(value));
    el.timerWrap.style.setProperty('--left', String((value / MATCH_SECONDS) * 100));
    el.timerWrap.classList.toggle('is-urgent', value <= 10 && value > 0);
  }

  function setBags(left) {
    dots.forEach((dot, index) => {
      dot.classList.toggle('is-used', index >= left);
    });
  }

  function setStreak(value) {
    el.streak.textContent = String(value);
    el.streak.classList.remove('pop');
    // restart the small pop animation
    void el.streak.offsetWidth;
    el.streak.classList.add('pop');
  }

  function setOpponent(country, name) {
    setFlag(el.rivalFlag, country);
    el.rivalName.textContent = name;
    el.rivalTag.textContent = 'live';
    el.rival.classList.remove('is-left');
    el.toast.classList.remove('is-on');
  }

  function setFlag(target, country) {
    target.textContent = '';
    target.classList.remove('is-code');

    if (!country || !country.flagUrl) {
      target.textContent = country?.flag ?? '🌍';
      return;
    }

    const img = document.createElement('img');
    img.className = 'flag-img';
    img.src = country.flagUrl;
    img.alt = `Flag of ${country.name}`;
    img.title = country.name;
    img.decoding = 'async';
    img.addEventListener('error', () => {
      target.textContent = country.code ? country.code.toUpperCase() : '🌍';
      target.title = country.name;
      target.classList.add('is-code');
    });
    target.appendChild(img);
  }

  function setPassportCount(count) {
    const value = String(count ?? 0);
    if (el.passportCount) el.passportCount.textContent = value;
    if (el.stampCount) el.stampCount.textContent = value;
  }

  function stampDate(timestamp) {
    return new Date(timestamp)
      .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      .toUpperCase();
  }

  function showStamp(passport) {
    const stamp = passport?.stamp ?? null;
    el.stamp.hidden = !stamp;
    el.stampMiss.hidden = Boolean(stamp);
    setPassportCount(passport?.count ?? 0);

    if (!stamp) return;
    el.stampCountry.textContent = stamp.name;
    el.stampScore.textContent = `${stamp.lastScore.you} – ${stamp.lastScore.them}`;
    el.stampDate.textContent = stampDate(stamp.lastPlayed);
    el.stamp.classList.remove('is-new');
    void el.stamp.offsetWidth;
    el.stamp.classList.add('is-new');
  }

  function setOpponentLeft() {
    el.rival.classList.add('is-left');
    el.rivalTag.textContent = 'left';
  }

  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('is-on'), 3800);
  }

  function hideHint() {
    el.hint.classList.add('is-off');
  }

  function resetHint() {
    el.hint.classList.remove('is-off');
  }

  function showResult(data) {
    lastResult = data;
    el.resultKicker.textContent = data.kicker;
    el.resultTitle.textContent = data.title;
    el.resultTitle.dataset.outcome = data.outcome;
    el.resultNote.textContent = data.note || '';
    el.resultStreak.textContent = String(data.streak);
    el.youPoints.textContent = String(data.you.score);
    el.themPoints.textContent = String(data.them.score);
    setFlag(el.themFlag, data.them.country);
    el.themName.textContent = data.them.name;
    showStamp(data.passport);
    el.result.hidden = false;

    requestAnimationFrame(() => {
      drawMiniBoard(el.youBoard, data.you.bags, BAG_STYLE.you);
      drawMiniBoard(el.themBoard, data.them.bags, BAG_STYLE.them);
      el.playAgain.focus({ preventScroll: true });
    });
  }

  function hideResult() {
    el.result.hidden = true;
  }

  function redraw() {
    if (!lastResult || el.result.hidden) return;
    drawMiniBoard(el.youBoard, lastResult.you.bags, BAG_STYLE.you);
    drawMiniBoard(el.themBoard, lastResult.them.bags, BAG_STYLE.them);
  }

  function onPlayAgain(handler) {
    el.playAgain.addEventListener('click', handler);
  }

  return {
    setTimer,
    setBags,
    setStreak,
    setOpponent,
    setOpponentLeft,
    setPassportCount,
    toast,
    hideHint,
    resetHint,
    showResult,
    hideResult,
    redraw,
    onPlayAgain,
    elements: el,
  };
}
