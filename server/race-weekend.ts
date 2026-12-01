import { raceWeekend } from "@shared/race-weekend";
import { hasRaceListingValue, raceOptionsForDistance } from "@shared/race-program";
import type { Race } from "@shared/schema";
import { storage } from "./storage";

export async function loadWeekendCalendar(state?: string) {
  const dates = raceWeekend();
  const search = { state, dateFrom: dates.firstUpcoming, dateTo: dates.sunday, sort: "date" as const, limit: 80 };
  const earlier = new Date(`${dates.firstUpcoming}T00:00:00Z`);
  earlier.setUTCDate(earlier.getUTCDate() - 2);
  const distanceSearch = { ...search, dateFrom: earlier.toISOString().slice(0, 10) };
  const [fiveK, half, all] = await Promise.all([
    storage.getRacesAdvanced({ ...distanceSearch, distance: "5K" }),
    storage.getRacesAdvanced({ ...distanceSearch, distance: "Half Marathon" }),
    storage.getRacesAdvanced(search),
  ]);
  function distanceResults(races: Race[], distance: string) {
    return races.filter(hasRaceListingValue).flatMap(race => {
      const options = raceOptionsForDistance(race.raceProgram, distance);
      const option = options.filter(entry => entry.date >= dates.firstUpcoming && entry.date <= dates.sunday)
        .sort((a, b) => a.date.localeCompare(b.date))[0];
      if (option) return [{ ...race, date: option.date, startTime: option.startTime }];
      return !options.length && race.date >= dates.firstUpcoming ? [race] : [];
    }).sort((a, b) => a.date.localeCompare(b.date));
  }
  const fiveKRaces = distanceResults(fiveK, "5K");
  const halfRaces = distanceResults(half, "Half Marathon");
  const highlighted = new Set([...fiveKRaces, ...halfRaces].map(race => race.id));
  return {
    ...dates,
    fiveK: fiveKRaces.slice(0, 24),
    half: halfRaces.slice(0, 24),
    other: all.filter(race => !highlighted.has(race.id) && hasRaceListingValue(race)).slice(0, 24),
  };
}
