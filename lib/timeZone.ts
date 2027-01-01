import type { CalendarEvent, DateAndTimes, SavedEvent, SelectOption } from "./types";

// The time zone that events are shown in, and typed in. The database stores exact
// moments, so changing this never changes when an event happens.

const KEY = "production-manager:time-zone";

// Where the production is. Everyone starts on this one, so a 6:00 PM rehearsal
// says 6:00 PM until they choose something else.
const PRODUCTION_ZONE = "America/New_York";
const MY_DEVICE = "device";

const ZONES: SelectOption[] = [
  { value: PRODUCTION_ZONE, label: "Eastern time" },
  { value: "America/Chicago", label: "Central time" },
  { value: "America/Denver", label: "Mountain time" },
  { value: "America/Phoenix", label: "Arizona time" },
  { value: "America/Los_Angeles", label: "Pacific time" },
  { value: "America/Anchorage", label: "Alaska time" },
  { value: "Pacific/Honolulu", label: "Hawaii time" },
  { value: "Europe/London", label: "London time" },
  { value: "Europe/Paris", label: "Central European time" },
  { value: "Asia/Kolkata", label: "India time" },
  { value: "Asia/Shanghai", label: "China time" },
  { value: "Asia/Tokyo", label: "Japan time" },
  { value: "Australia/Sydney", label: "Sydney time" },
];

const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

// The name of a zone, such as "Pacific time". The device's may not be in the list.
export function timeZoneName(zone: string) {
  const listed = ZONES.find((z) => z.value === zone);
  const city = zone.split("/").at(-1) ?? zone;
  return listed ? listed.label : `${city.replaceAll("_", " ")} time`;
}

// The choices for the menu.
export function timeZoneOptions(): SelectOption[] {
  const [production, ...others] = ZONES;
  return [
    { ...production, label: `${production.label} (the production's)` },
    {
      value: MY_DEVICE,
      label: `Match my device (${timeZoneName(deviceZone())})`,
      dividerAfter: true,
    },
    ...others,
  ];
}

// What the person picked, which may be "device". Only for the browser, like
// everything inside AuthGate.
export function readTimeZoneChoice() {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // Storage is blocked, so nothing was remembered.
  }
  const isUsable = saved === MY_DEVICE || ZONES.some((z) => z.value === saved);
  return saved && isUsable ? saved : PRODUCTION_ZONE;
}

export function saveTimeZoneChoice(choice: string) {
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    // Storage is blocked or full. The choice still works until the page reloads.
  }
}

// The zone that a choice means right now.
export function zoneFor(choice: string) {
  return choice === MY_DEVICE ? deviceZone() : choice;
}

const clocks = new Map<string, Intl.DateTimeFormat>(); // making one is slow, so each zone's is kept

function clockFor(zone: string) {
  let clock = clocks.get(zone);
  if (!clock) {
    clock = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    clocks.set(zone, clock);
  }
  return clock;
}

// A moment as { date: "2027-01-21", time: "19:00" }.
export function toDateAndTime(moment: number, zone: string) {
  const parts = Object.fromEntries(
    clockFor(zone)
      .formatToParts(new Date(moment))
      .map((p) => [p.type, p.value])
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

// The opposite. It reads the time as if it were UTC, then moves it by however far
// off that is. The second pass is for days when the clocks change.
function toMoment(date: string, time: string, zone: string) {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  let moment = wanted;
  for (let pass = 0; pass < 2; pass++) {
    const shown = toDateAndTime(moment, zone);
    moment += wanted - Date.parse(`${shown.date}T${shown.time}:00Z`);
  }
  return moment;
}

function dayAfter(date: string) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
}

// When an event with these details starts and ends. An end that's earlier than the
// start is on the next day, such as 11:00 PM – 2:00 AM.
export function toMoments({ date, start, end }: DateAndTimes, zone: string) {
  return {
    startTime: toMoment(date, start, zone),
    endTime: end ? toMoment(end <= start ? dayAfter(date) : date, end, zone) : null,
  };
}

// Whether an end time is probably a mistake. An event can run past midnight, which
// some do in another time zone, but not for more than 12 hours.
export function isBadEnd(start: string, end: string) {
  if (!end || end > start) return false;
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  return end === start || minutes(end) + 24 * 60 - minutes(start) > 12 * 60;
}

// Fills in the date and times to show for an event, in this zone.
export function showInZone(event: SavedEvent, zone: string): CalendarEvent {
  const start = toDateAndTime(event.startTime, zone);
  return {
    ...event,
    date: start.date,
    start: start.time,
    end: event.endTime === null ? "" : toDateAndTime(event.endTime, zone).time,
  };
}
