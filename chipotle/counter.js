const boycottStartedAt = new Date("2025-08-27T20:05:00-07:00");
const counterValues = {
  years: document.querySelector('[data-counter-value="years"]'),
  days: document.querySelector('[data-counter-value="days"]'),
  hours: document.querySelector('[data-counter-value="hours"]'),
  minutes: document.querySelector('[data-counter-value="minutes"]'),
  seconds: document.querySelector('[data-counter-value="seconds"]')
};

function updateBoycottCounter() {
  const now = new Date();
  let years = Math.max(0, now.getFullYear() - boycottStartedAt.getFullYear());
  let yearStart = new Date(
    boycottStartedAt.getFullYear() + years,
    boycottStartedAt.getMonth(),
    boycottStartedAt.getDate()
  );
  if (yearStart > now) years = Math.max(0, years - 1);
  yearStart = new Date(
    boycottStartedAt.getFullYear() + years,
    boycottStartedAt.getMonth(),
    boycottStartedAt.getDate(),
    boycottStartedAt.getHours(),
    boycottStartedAt.getMinutes(),
    boycottStartedAt.getSeconds()
  );

  let elapsedSeconds = Math.max(0, Math.floor((now.getTime() - yearStart.getTime()) / 1000));
  const days = Math.floor(elapsedSeconds / 86400);
  elapsedSeconds %= 86400;
  const hours = Math.floor(elapsedSeconds / 3600);
  elapsedSeconds %= 3600;
  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;

  counterValues.years.textContent = String(years);
  counterValues.days.textContent = String(days);
  counterValues.hours.textContent = String(hours).padStart(2, "0");
  counterValues.minutes.textContent = String(minutes).padStart(2, "0");
  counterValues.seconds.textContent = String(seconds).padStart(2, "0");
}

updateBoycottCounter();
window.setInterval(updateBoycottCounter, 1000);
