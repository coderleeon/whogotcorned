// A decorative "people online" count. Always an odd number, 22k-98k.

export const ONLINE_MIN = 22001;
export const ONLINE_MAX = 97999;
const ONLINE_INTERVAL = 7000;

export function randomOnlineCount() {
  const steps = (ONLINE_MAX - ONLINE_MIN) / 2;
  return ONLINE_MIN + 2 * Math.floor(Math.random() * (steps + 1));
}

export function formatOnline(count) {
  return count.toLocaleString('en-US');
}

export function mountOnlineCounter(element, interval = ONLINE_INTERVAL) {
  if (!element) return () => {};
  const tick = () => {
    element.textContent = formatOnline(randomOnlineCount());
  };
  tick();
  const id = setInterval(tick, interval);
  return () => clearInterval(id);
}
