import { flagUrl } from './countries.js';
import { loadPassport } from './passport.js';

const stamps = loadPassport().sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0));

document.getElementById('passport-total').textContent = String(stamps.length);

const grid = document.getElementById('passport-grid');
const empty = document.getElementById('passport-empty');

function shortDate(timestamp) {
  if (!timestamp) return '—';
  return new Date(timestamp)
    .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    .toUpperCase();
}

if (stamps.length === 0) {
  empty.hidden = false;
} else {
  empty.hidden = true;
  const tones = ['tomato', 'green', 'cobalt', 'butter'];

  stamps.forEach((stamp, index) => {
    const card = document.createElement('article');
    card.className = `passport-stamp passport-stamp--${tones[index % tones.length]}`;
    card.style.setProperty('--tilt', `${(((stamp.code.charCodeAt(0) + index) % 5) - 2) * 0.9}deg`);

    const top = document.createElement('div');
    top.className = 'passport-stamp__top';

    const flag = document.createElement('img');
    flag.className = 'flag-img';
    flag.src = flagUrl(stamp.code);
    flag.alt = `Flag of ${stamp.name}`;
    flag.loading = 'lazy';
    top.appendChild(flag);

    const code = document.createElement('span');
    code.className = 'passport-stamp__code';
    code.textContent = stamp.code.toUpperCase();
    top.appendChild(code);

    const country = document.createElement('h2');
    country.className = 'passport-stamp__country';
    country.textContent = stamp.name;

    const stats = document.createElement('p');
    stats.className = 'passport-stamp__stats';
    stats.textContent = `${stamp.wins ?? 1} win${(stamp.wins ?? 1) === 1 ? '' : 's'} · best +${stamp.bestMargin ?? 0}`;

    const score = document.createElement('p');
    score.className = 'passport-stamp__score';
    score.textContent = `Last ${stamp.lastScore?.you ?? 0} – ${stamp.lastScore?.them ?? 0}`;

    const date = document.createElement('p');
    date.className = 'passport-stamp__date';
    date.textContent = shortDate(stamp.lastPlayed);

    card.append(top, country, stats, score, date);
    grid.appendChild(card);
  });
}
