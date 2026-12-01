import { US_STATES } from "./states";

const easternDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
});

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function raceWeekend(now = new Date()) {
  const today = new Date(`${easternDate.format(now)}T12:00:00Z`);
  const weekday = today.getUTCDay();
  const friday = new Date(today);
  friday.setUTCDate(today.getUTCDate() + (weekday === 0 ? -2 : weekday === 6 ? -1 : 5 - weekday));
  const sunday = new Date(friday);
  sunday.setUTCDate(friday.getUTCDate() + 2);
  return { friday: isoDate(friday), sunday: isoDate(sunday), firstUpcoming: isoDate(today > friday ? today : friday) };
}

export const WEEKEND_CALENDAR_API = "/api/races/this-weekend/calendar";

export function weekendState(value?: string | null) {
  const code = value?.toUpperCase() ?? "";
  return US_STATES.some(state => state.code === code) || code === "DC" ? code : "";
}
