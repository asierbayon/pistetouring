const WEEKDAY_INDEX = {
  monday: 0,
  tuesday: 1,
  wednesday: 2,
  thursday: 3,
  friday: 4,
  saturday: 5,
  sunday: 6,
};

const BYDAY = {
  monday: "MO",
  tuesday: "TU",
  wednesday: "WE",
  thursday: "TH",
  friday: "FR",
  saturday: "SA",
  sunday: "SU",
};

const dstBoundary = (year, monthIndexAfter) => {
  const last = new Date(Date.UTC(year, monthIndexAfter, 0));
  last.setUTCDate(last.getUTCDate() - last.getUTCDay());
  last.setUTCHours(1, 0, 0, 0);
  return last.getTime();
};

export const zurichLocalToUtcStamp = (isoDate, hhmm) => {
  const [year, month, day] = isoDate.split("-").map(Number);
  const [hour, minute] = hhmm.split(":").map(Number);
  const cet = Date.UTC(year, month - 1, day, hour - 1, minute, 0);
  const inDaylight = cet >= dstBoundary(year, 3) && cet < dstBoundary(year, 10);
  const millis = inDaylight ? Date.UTC(year, month - 1, day, hour - 2, minute, 0) : cet;
  const stamp = new Date(millis);
  const y = stamp.getUTCFullYear();
  const m = String(stamp.getUTCMonth() + 1).padStart(2, "0");
  const d = String(stamp.getUTCDate()).padStart(2, "0");
  const hh = String(stamp.getUTCHours()).padStart(2, "0");
  const mm = String(stamp.getUTCMinutes()).padStart(2, "0");
  return `${y}${m}${d}T${hh}${mm}00Z`;
};

export const firstWeekdayOnOrAfter = (isoDate, weekday) => {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const current = (date.getUTCDay() + 6) % 7;
  const target = WEEKDAY_INDEX[weekday];
  const delta = (target - current + 7) % 7;
  date.setUTCDate(date.getUTCDate() + delta);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export const isSourcedTourNight = (night) => {
  if (!night || typeof night !== "object") {
    return false;
  }
  if (typeof night.source_url !== "string" || night.source_url.length === 0) {
    return false;
  }
  const hasDate = typeof night.date === "string" && night.date.length > 0;
  const hasWeekday = typeof night.weekday === "string" && night.weekday.length > 0;
  return hasDate || hasWeekday;
};

const compactDate = (isoDate) => isoDate.replaceAll("-", "");

const escapeText = (value) => value
  .replaceAll("\\", "\\\\")
  .replaceAll("\n", "\\n")
  .replaceAll(",", "\\,")
  .replaceAll(";", "\\;");

const fold = (line) => {
  const bytes = Buffer.from(line, "utf8");
  if (bytes.length <= 75) {
    return line;
  }
  const parts = [];
  let start = 0;
  let width = 75;
  while (start < bytes.length) {
    let end = Math.min(start + width, bytes.length);
    while (end > start && end < bytes.length && (bytes[end] & 0xc0) === 0x80) {
      end -= 1;
    }
    const chunk = bytes.subarray(start, end).toString("utf8");
    if (start === 0) {
      parts.push(chunk);
    } else {
      parts.push(` ${chunk}`);
    }
    start = end;
    width = 74;
  }
  return parts.join("\n");
};

const timeZone = [
  "BEGIN:VTIMEZONE",
  "TZID:Europe/Zurich",
  "X-LIC-LOCATION:Europe/Zurich",
  "BEGIN:DAYLIGHT",
  "TZOFFSETFROM:+0100",
  "TZOFFSETTO:+0200",
  "TZNAME:CEST",
  "DTSTART:19700329T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:+0200",
  "TZOFFSETTO:+0100",
  "TZNAME:CET",
  "DTSTART:19701025T030000",
  "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "END:STANDARD",
  "END:VTIMEZONE",
];

const eventLines = (resort, night, index) => {
  const uid = `${resort.id}-${String(index).padStart(2, "0")}@pistetouring.ch`;
  const verified = typeof resort.last_verified === "string" ? resort.last_verified : null;
  let anchor = null;
  let recurring = false;
  if (typeof night.date === "string" && night.date.length > 0) {
    anchor = night.date;
  } else if (typeof night.weekday === "string") {
    recurring = true;
    if (typeof night.valid_from === "string" && night.valid_from.length > 0) {
      anchor = firstWeekdayOnOrAfter(night.valid_from, night.weekday);
    } else if (verified) {
      anchor = firstWeekdayOnOrAfter(verified, night.weekday);
    }
  }
  if (!anchor) {
    return null;
  }
  if (typeof night.valid_until === "string" && anchor > night.valid_until) {
    return null;
  }

  const summary = `${resort.name}: ${night.summary || "Tour night"}`;
  const notes = [night.summary || "Tour night", `Source: ${night.source_url}`];
  if (recurring && (typeof night.valid_from !== "string" || night.valid_from.length === 0)) {
    notes.push("The source does not publish a season start. The first calendar date is the record verification date, or the next matching weekday, not an announced opening day.");
  }
  if (recurring && (typeof night.valid_until !== "string" || night.valid_until.length === 0)) {
    notes.push("The source does not publish a season end, so this weekly rule has no UNTIL.");
  }
  if (typeof night.start_time !== "string" && typeof night.end_time === "string") {
    notes.push(`The source states an end time of ${night.end_time} and no start time.`);
  }

  const lines = [
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${verified ? `${compactDate(verified)}T000000Z` : "19700101T000000Z"}`,
    `SUMMARY:${escapeText(summary)}`,
    `DESCRIPTION:${escapeText(notes.join("\n"))}`,
    `URL:${night.source_url}`,
    `LOCATION:${escapeText(resort.name)}`,
    "CATEGORIES:TOUR-NIGHT",
  ];
  if (typeof resort.coordinates?.lat === "number" && typeof resort.coordinates?.lon === "number") {
    lines.push(`GEO:${resort.coordinates.lat};${resort.coordinates.lon}`);
  }

  const hasStart = typeof night.start_time === "string";
  const hasEnd = typeof night.end_time === "string";
  if (hasStart) {
    lines.push(`DTSTART;TZID=Europe/Zurich:${compactDate(anchor)}T${night.start_time.replace(":", "")}00`);
    if (hasEnd) {
      lines.push(`DTEND;TZID=Europe/Zurich:${compactDate(anchor)}T${night.end_time.replace(":", "")}00`);
    }
  } else {
    lines.push(`DTSTART;VALUE=DATE:${compactDate(anchor)}`);
  }

  if (recurring) {
    let rule = `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[night.weekday]}`;
    if (typeof night.valid_until === "string" && night.valid_until.length > 0) {
      const untilTime = hasEnd ? night.end_time : "23:59";
      rule += `;UNTIL=${zurichLocalToUtcStamp(night.valid_until, untilTime)}`;
    }
    lines.push(rule);
  }
  lines.push("END:VEVENT");
  return lines;
};

export const buildIcal = (resorts) => {
  const events = [];
  const sorted = [...resorts].sort((left, right) => left.id.localeCompare(right.id));
  for (const resort of sorted) {
    const nights = Array.isArray(resort.tour_nights) ? resort.tour_nights : [];
    nights.forEach((night, index) => {
      if (!isSourcedTourNight(night)) {
        return;
      }
      const lines = eventLines(resort, night, index);
      if (lines) {
        events.push(lines);
      }
    });
  }

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Pistentouren-Atlas CH//tour nights//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Pistentouren-Atlas CH tour nights",
    ...timeZone,
    ...events.flat(),
    "END:VCALENDAR",
    "",
  ];
  return lines.map(fold).join("\n");
};
