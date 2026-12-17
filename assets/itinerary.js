/* ==========================================================================
   TRIP SETUP — set once before sailing. You shouldn't need to touch this
   during the trip (daily updates go in journal.js at the top level).
   All port times are local ship time (Atlantic Standard Time, UTC-4).
   ========================================================================== */

window.TRIP = {
  kicker: "Jay's Captain's Log",
  title: "Southern Caribbean",
  titleAccent: "Holiday Voyage",
  ship: "Valiant Lady",
  cabin: "Sea Terrace",
  dates: "Dec 17 – 26, 2026 · cruise Dec 19 – 26",
  homePort: "San Juan, Puerto Rico",
  audience: "the Workforce Intelligence team",
  sailAway: "2026-12-19T20:00:00-04:00",
  homecoming: "2026-12-26T06:30:00-04:00",
  heroImage: "",            // optional, e.g. "photos/hero.jpg"
  github: { owner: "", repo: "", branch: "main" }   // auto-detected on GitHub Pages; fill in only if photos don't auto-appear
};

/* Each stop. arriveAt / departAt drive the live ship tracker on the map. */
window.ITINERARY = [
  {
    day: 1, date: "2026-12-17", dow: "Thu", emoji: "✈️",
    port: "Travel Day", country: "Dallas ✈️ San Juan", kind: "pre",
    times: "American AA 702 · DFW 5:23 PM → SJU 11:59 PM",
    link: { url: "https://www.flightaware.com/live/flight/AAL702", label: "✈️ Track AA 702 live" },
    status: "✈️ Flying to San Juan",
    fact: "Puerto Rico is a U.S. territory: same dollars, no passport check on arrival, and about 80° in December. Vacation officially starts at the gate."
  },
  {
    day: 2, date: "2026-12-18", dow: "Fri", emoji: "🍍",
    port: "San Juan", country: "Puerto Rico · pre-cruise day", kind: "pre",
    times: "Free day on the island · hotel in San Juan",
    status: "🌴 Exploring San Juan before boarding",
    fact: "Two San Juan spots both claim to have invented the piña colada: the Caribe Hilton (1954) and Barrachina in Old San Juan (1963). Research is required."
  },
  {
    day: 3, date: "2026-12-19", dow: "Sat", emoji: "🏰",
    port: "San Juan", country: "Puerto Rico", kind: "embark",
    times: "Hotel checkout · board the ship · sail away 8:00 PM",
    departAt: "2026-12-19T20:00:00-04:00",
    lat: 18.466, lon: -66.106,
    fact: "Old San Juan's famous blue cobblestones are made from furnace slag that arrived as ballast in Spanish ships. El Morro has guarded the harbor since the 1500s."
  },
  {
    day: 4, date: "2026-12-20", dow: "Sun", emoji: "🐒",
    port: "Basseterre", country: "St. Kitts & Nevis", kind: "port",
    times: "11:00 AM – 8:00 PM",
    arriveAt: "2026-12-20T11:00:00-04:00", departAt: "2026-12-20T20:00:00-04:00",
    lat: 17.296, lon: -62.722,
    fact: "Brimstone Hill Fortress is a UNESCO World Heritage Site. Keep an eye out for green vervet monkeys. Locals joke they rival the human population."
  },
  {
    day: 5, date: "2026-12-21", dow: "Mon", emoji: "🌺",
    port: "Fort-de-France", country: "Martinique", kind: "port",
    times: "9:00 AM – 7:00 PM",
    arriveAt: "2026-12-21T09:00:00-04:00", departAt: "2026-12-21T19:00:00-04:00",
    lat: 14.601, lon: -61.073,
    fact: "Technically France, so euros and croissants apply. The ornate Schœlcher Library was built for the 1889 Paris Exposition, then taken apart and shipped here."
  },
  {
    day: 6, date: "2026-12-22", dow: "Tue", emoji: "🌊",
    port: "At Sea", country: "Caribbean Sea", kind: "sea",
    times: "Full day cruising",
    fact: "About 550 nautical miles of open Caribbean between Martinique and Aruba. Zero meetings on the calendar."
  },
  {
    day: 7, date: "2026-12-23", dow: "Wed", emoji: "🦩",
    port: "Oranjestad", country: "Aruba", kind: "port",
    times: "9:00 AM – 10:00 PM",
    arriveAt: "2026-12-23T09:00:00-04:00", departAt: "2026-12-23T22:00:00-04:00",
    lat: 12.519, lon: -70.035,
    fact: "'One Happy Island' sits outside the hurricane belt. Its divi-divi trees all lean southwest, permanently bent by the trade winds."
  },
  {
    day: 8, date: "2026-12-24", dow: "Thu", emoji: "🎄",
    port: "Willemstad", country: "Curaçao", kind: "port",
    times: "9:00 AM – 7:00 PM · Christmas Eve",
    arriveAt: "2026-12-24T09:00:00-04:00", departAt: "2026-12-24T19:00:00-04:00",
    lat: 12.108, lon: -68.934,
    fact: "The rainbow Handelskade waterfront is UNESCO-listed, and the Queen Emma Bridge floats on pontoons and swings open to let ships pass."
  },
  {
    day: 9, date: "2026-12-25", dow: "Fri", emoji: "🎅",
    port: "At Sea", country: "Christmas Day", kind: "sea",
    times: "Full day cruising",
    fact: "Christmas on the open ocean, heading north toward Puerto Rico. Santa's sleigh has been swapped for a ship."
  },
  {
    day: 10, date: "2026-12-26", dow: "Sat", emoji: "⚓",
    port: "San Juan", country: "Puerto Rico", kind: "home",
    times: "Arrive 6:30 AM · disembark",
    arriveAt: "2026-12-26T06:30:00-04:00",
    lat: 18.466, lon: -66.106,
    fact: "Voyage complete. Time to trade the ocean view for the Outlook inbox."
  }
];

/* Extra points that bend the route around Puerto Rico so the line stays on water. */
window.ROUTE_BENDS = {
  "3-4": [[-65.45, 18.62]],
  "8-10": [[-65.05, 17.85], [-65.40, 18.62]]
};

/* Spot-it bingo for the team: tick a square when it shows up in Jay's photos. */
window.BINGO = [
  "Flamingo sighting", "Rainbow Curaçao buildings", "A monkey in St. Kitts", "Sunset from the terrace", "Fancy cocktail",
  "Santa hat in the tropics", "Toes-in-the-sand shot", "Old fort or cannon", "Divi-divi tree", "Christmas tree on the ship",
  "Jay checks email (penalty!)", "Selfie with the ship", "FREE: Out-of-office is ON", "Ocean, nothing but ocean", "Street art or murals",
  "Local food pic", "Snorkel or swim", "Rum tasting", "Floating Queen Emma Bridge", "Blue cobblestones",
  "Pool deck lounging", "A shipboard show", "Airport or plane selfie", "Palm tree silhouette", "Sad last-day face"
];
