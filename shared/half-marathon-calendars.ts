type HalfMarathonExample = {
  name: string;
  city: string;
  date: string;
  source: string;
  course: string;
  cutoff?: string;
  policy?: string;
  rules?: string;
  fee?: { amount: number; through: string; source?: string; includesFees?: boolean };
  registration?: string;
};

export const HALF_MARATHON_FACTS_CHECKED = "2026-11-30";

const celebration: HalfMarathonExample = {
  name: "Town of Celebration Half Marathon",
  city: "Celebration, FL",
  date: "2027-01-31",
  source: "https://www.celebrationmarathon.com/faqs.html",
  course: "Road course through Celebration, with water stops and one gel stop for the half.",
  cutoff: "7 hours",
  policy: "The organizer says it does not sweep the course. Check the timing and finish-line arrangements before relying on a finish after the limit.",
  fee: { amount: 105, through: "2027-01-30", source: "https://www.celebrationmarathon.com/register.html" },
  registration: "Late entry window ends January 30.",
};

const gulfCoast: HalfMarathonExample = {
  name: "Gulf Coast Half Marathon",
  city: "Pensacola Beach, FL",
  date: "2027-04-04",
  source: "https://runsignup.com/Race/FL/PensacolaBeach/GulfCoastHalfMarathonQuentinCooper5k",
  course: "Flat, certified course starting at Gulfside Pavilion.",
  cutoff: "Published event window is 7–11 a.m. Central",
  policy: "Offers a separate half-marathon walk entry.",
  fee: { amount: 80, through: "2026-12-31" },
  registration: "Price increases January 1 at 7 a.m. Central. Check the entry form for the final deadline.",
};

const cowtown: HalfMarathonExample = {
  name: "The Cowtown Half Marathon",
  city: "Fort Worth, TX",
  date: "2027-02-28",
  source: "https://cowtownmarathon.org/races/half-marathon/",
  course: "Fort Worth road race starting at the Will Rogers Memorial Center.",
  cutoff: "4 hours 30 minutes",
  policy: "Course support ends at the cutoff.",
};

export const HALF_MARATHON_CALENDARS = {
  florida: {
    title: "Half Marathons in Florida | Dates, Fees & Cutoffs",
    intro: "Find upcoming Florida half marathons by date, from the Panhandle to Central Florida and the coast. Compare published half-marathon fees, entry windows, and course cutoffs before registering.",
    heading: "Compare Florida half-marathon fees and cutoffs",
    advice: "Compare the 13.1-mile entry on each registration page. Multi-distance weekends often advertise the lowest fee across all distances, and a long cutoff can still come with a separate walking rule.",
    examples: [
      celebration,
      {
        name: "Health First Florida Half Marathon",
        city: "Melbourne, FL",
        date: "2027-02-07",
        source: "https://thefloridamarathon.com/",
        course: "Road race near Front Street Park with music along the course.",
        cutoff: "7 hours for the event",
        policy: "Walkers are allowed in the 5K and 10K only.",
        registration: "Online registration closes February 3 at 2 p.m. Packet pickup is the last chance to enter.",
      },
      gulfCoast,
    ],
    links: [
      { label: "2027 Florida race guide and map", href: "/race-guides/2027/florida" },
      { label: "Half marathons near Orlando", href: "/orlando-fl/half-marathons" },
      { label: "Half marathons for first-timers", href: "/best/beginner-half-marathons" },
    ],
  },
  colorado: {
    title: "Half Marathons in Colorado | Road & Trail Races",
    intro: "Find upcoming Colorado half marathons by date. Compare city road courses with mountain routes, check published climbing and time limits, and see where each race starts.",
    heading: "Compare road courses, mountain routes and altitude",
    advice: "Start with the surface, total climb, and highest point on the official course profile. A mostly downhill race can still start high, and a mountain race called a half can be longer than 13.1 miles.",
    examples: [
      {
        name: "Denver Colfax Half Marathon",
        city: "Denver, CO",
        date: "2027-05-16",
        source: "https://www.runcolfax.org/races/half-marathon/",
        course: "City road course starting at City Park and passing through Denver Zoo.",
        cutoff: "3 hours 25 minutes",
      },
      {
        name: "Leadville Heavy Half",
        city: "Leadville, CO",
        date: "2027-06-26",
        source: "https://www.leadvilleraceseries.com/run/trailmarathonheavyhalf/",
        course: "Longer-than-13.1-mile trail option reaching 13,185 feet at Mosquito Pass.",
        registration: "Registration opens January 7 at 10 a.m. Mountain.",
      },
      {
        name: "Rocky Mountain Half Marathon",
        city: "Estes Park, CO",
        date: "2027-08-07",
        source: "https://www.vacationraces.com/rocky",
        course: "Mountain route around Lake Estes with 1,267 feet of published climbing.",
        cutoff: "4 hours 30 minutes",
      },
    ],
    links: [
      { label: "Half marathons near Denver", href: "/denver-co/half-marathons" },
      { label: "Colorado trail race calendar", href: "/state/colorado/trail-races" },
      { label: "2027 Colorado race guide and map", href: "/race-guides/2027/colorado" },
    ],
  },
  "new-york": {
    title: "Half Marathons in New York | Statewide Race Calendar",
    intro: "Find upcoming New York half marathons by date, from the NYC boroughs to the Finger Lakes and western New York. Compare courses, start locations, and entry rules to choose a 13.1-mile race.",
    heading: "Compare NYC and upstate half marathons",
    advice: "Check the entry route before planning travel. Some NYC races use drawings or guaranteed-entry programs. Point-to-point races such as Wineglass also need a plan for getting to the start.",
    checkedOn: "2026-12-06",
    examples: [
      {
        name: "United Airlines NYC Half",
        city: "Brooklyn to Manhattan, NY",
        date: "2027-03-21",
        source: "https://prod.nyrr.org/races-and-events/2027/2027-united-airlines-nyc-half",
        course: "Point-to-point road race starting in Brooklyn and finishing in Central Park.",
        registration: "The general drawing application window has closed. Check NYRR for current charity and other guaranteed-entry options.",
      },
      {
        name: "NYCRUNS Brooklyn Experience Half Marathon",
        city: "Brooklyn, NY",
        date: "2027-04-25",
        source: "https://nycruns.com/race/nycruns-brooklyn-experience-half-marathon",
        course: "Brooklyn road race with its own race-week expo and entry process through NYCRUNS.",
      },
      {
        name: "RBC Brooklyn Half",
        city: "Brooklyn, NY",
        date: "2027-05-15",
        source: "https://prod.nyrr.org/races-and-events/2027/2027-rbc-brooklyn-half",
        course: "Road course through Prospect Park with a finish on the Coney Island boardwalk.",
        registration: "NYRR publishes separate drawing and guaranteed-entry routes for this race.",
      },
      {
        name: "Wegmans Wineglass Half Marathon",
        city: "Campbell to Corning, NY",
        date: "2027-10-03",
        source: "https://www.wineglassmarathon.com/races/wegmans-wineglass-half-marathon/",
        course: "Point-to-point road course from Campbell to Market Street in Corning.",
        registration: "Check the organizer’s race-morning transportation instructions for the start in Campbell.",
      },
    ],
    links: [
      { label: "2027 New York race guide and map", href: "/race-guides/2027/new-york" },
      { label: "NYC 5K calendar", href: "/new-york-ny/5k-races" },
      { label: "Half-marathon pace calculator", href: "/tools#pace-calculator" },
    ],
  },
  "los-angeles-ca": {
    title: "Los Angeles Half Marathons | Dates & Race Calendar",
    intro: "Find upcoming half marathons in Los Angeles, Pasadena, Long Beach, and nearby cities. Compare start locations, course terrain, and registration requirements before choosing a race.",
    heading: "Compare Los Angeles–area half-marathon courses",
    advice: "Check which city hosts the start and where you finish before booking your stay. Pasadena, Century City, and Long Beach have different race-morning travel and parking arrangements.",
    checkedOn: "2026-12-06",
    examples: [
      {
        name: "Rose Bowl Half Marathon",
        city: "Pasadena, CA",
        date: "2027-01-17",
        source: "https://www.mccourtfoundation.org/event/rose-bowl-half-5k/faqs/",
        course: "Road race in Pasadena with a finish inside the Rose Bowl stadium.",
        cutoff: "4 hours from the last start-line crossing",
      },
      {
        name: "LA Charity Half Marathon",
        city: "Los Angeles, CA",
        date: "2027-03-07",
        source: "https://www.mccourtfoundation.org/join-now/",
        course: "Point-to-point course from Dodger Stadium to Avenue of the Stars. The route is slightly longer than 13.1 miles.",
        registration: "Entry is through fundraising for an official charity partner.",
      },
      {
        name: "2XU Long Beach Half Marathon",
        city: "Long Beach, CA",
        date: "2027-10-03",
        source: "https://www.runlongbeach.com/half-marathon",
        course: "Urban road course with oceanfront sections and a Long Beach start and finish.",
      },
    ],
    links: [
      { label: "All California half marathons", href: "/state/california/half-marathons" },
      { label: "2027 California race guide and map", href: "/race-guides/2027/california" },
      { label: "Half-marathon pace calculator", href: "/tools#pace-calculator" },
    ],
  },
  "philadelphia-pa": {
    title: "Half Marathons in Philadelphia | Race Calendar",
    intro: "Compare upcoming Philadelphia-area half marathons, from downtown road courses to the Wissahickon trails and suburban park loops. Check the course surface and the specific half-marathon entry before registering.",
    heading: "Compare Philly road and trail half marathons",
    advice: "Downtown road races and the Wissahickon trail course call for different pacing and footwear. Check the start address, course support, and distance before deciding.",
    checkedOn: "2026-12-06",
    examples: [
      {
        name: "Saucony Love Run Philly Half Marathon",
        city: "Philadelphia, PA",
        date: "2027-03-21",
        source: "https://www.loverunphilly.com/half-marathon",
        course: "City road course starting and finishing near the Philadelphia Museum of Art.",
      },
      {
        name: "Philadelphia Trail Half Marathon",
        city: "Philadelphia, PA",
        date: "2027-04-10",
        source: "https://ultrasignup.com/register.aspx?did=140609",
        course: "Trail half marathon through Wissahickon Valley Park.",
      },
      {
        name: "Philadelphia Distance Run",
        city: "Philadelphia, PA",
        date: "2027-09-19",
        source: "https://www.philadelphiadistancerun.com/",
        course: "Road half marathon with a separately registered 5K at the same event.",
      },
    ],
    links: [
      { label: "2027 Pennsylvania race guide and map", href: "/race-guides/2027/pennsylvania" },
      { label: "Half marathons for first-timers", href: "/best/beginner-half-marathons" },
    ],
  },
  "boston-ma": {
    title: "Half Marathons Near Boston | Race Calendar",
    intro: "Find upcoming half marathons in Boston and nearby Massachusetts communities, including North Shore races. Compare downtown and coastal courses, dates, and start locations.",
    heading: "Compare Boston and North Shore half marathons",
    advice: "Check where the course starts before picking a hotel or planning public transit. Downtown Boston and the North Shore are separate race destinations.",
    checkedOn: "2026-12-06",
    examples: [
      {
        name: "Marblehead Half Marathon",
        city: "Marblehead, MA",
        date: "2027-04-11",
        source: "https://runsignup.com/Race/MA/Marblehead/MarbleheadHalfMarathon",
        course: "North Shore road half marathon in Marblehead.",
      },
      {
        name: "Twin Lights Half Marathon",
        city: "Gloucester, MA",
        date: "2027-05-02",
        source: "https://www.yukanrun.com/twin-lights-half-marathon",
        course: "Coastal road course with seashore views along much of the route.",
      },
      {
        name: "Boston’s Run To Remember",
        city: "Boston, MA",
        date: "2027-05-30",
        source: "https://www.runreg.com/13677",
        course: "Boston road race with separate half-marathon and five-mile entries.",
      },
    ],
    links: [
      { label: "2027 Massachusetts race guide and map", href: "/race-guides/2027/massachusetts" },
      { label: "Half marathons for first-timers", href: "/best/beginner-half-marathons" },
    ],
  },
  "dallas-tx": {
    title: "Half Marathons in Dallas–Fort Worth | Race Calendar",
    intro: "Find upcoming half marathons in Dallas, Fort Worth, Irving, and nearby North Texas cities. Compare dates and courses across the metro, including which side of town each race starts on.",
    heading: "Organizer-confirmed Dallas–Fort Worth half marathons",
    advice: "Check packet pickup and race-morning travel before choosing. White Rock Lake, Las Colinas, and Fort Worth are separate starts with different parking and access arrangements.",
    examples: [
      {
        name: "Love on the Run Half Marathon",
        city: "Irving, TX",
        date: "2027-02-13",
        source: "https://www.irvingmarathon.com/love-on-the-run-5k",
        course: "Las Colinas and Campion Trail route starting at Toyota Music Factory.",
      },
      cowtown,
      {
        name: "Skyline Half Marathon",
        city: "Dallas, TX",
        date: "2027-04-17",
        source: "https://www.runproject.org/running-races-texas/",
        course: "Dallas stop on the Run Project series, with separate 13.1-mile, 10K, and 5K entries.",
      },
      {
        name: "Tal Morrison Half Marathon",
        city: "Dallas, TX",
        date: "2027-04-24",
        source: "https://www.dallasrunningclub.com/races/",
        course: "White Rock Lake race starting at Winfrey Point.",
      },
    ],
    links: [
      { label: "Fort Worth half-marathon calendar", href: "/fort-worth-tx/half-marathons" },
      { label: "Irving half-marathon calendar", href: "/irving-tx/half-marathons" },
      { label: "2027 Texas race guide and map", href: "/race-guides/2027/texas" },
    ],
  },
  beginner: {
    title: "Best Half Marathons for Beginners | Course Cutoffs",
    intro: "Choose a first half marathon by comparing course terrain, time limits, and the organizer’s walk policy. Start with the sourced examples below, then explore more races ranked by beginner score.",
    heading: "First half marathons with published cutoffs",
    advice: "Compare your expected pace with the first checkpoint and the finish cutoff. Allow time for water stops and check whether the clock starts at the gun, at your corral, or when you cross the mat.",
    examples: [
      celebration,
      cowtown,
      {
        name: "Philadelphia Love Run Half Marathon",
        city: "Philadelphia, PA",
        date: "2027-03-21",
        source: "https://www.loverunphilly.com/faqs",
        course: "City road course with water along the route.",
        cutoff: "3 hours 30 minutes",
        policy: "Welcomes walkers. Reach mile 4 within 1 hour 20 minutes. Course support ends after the full cutoff.",
      },
      gulfCoast,
      {
        name: "Monterey Bay Half Marathon",
        city: "Monterey, CA",
        date: "2027-11-14",
        source: "https://www.montereybayhalfmarathon.org/faqs/",
        course: "Coastal road course around Monterey Bay.",
        cutoff: "3 hours 30 minutes",
        policy: "Welcomes walkers who can meet the course limit, approximately 16 minutes per mile.",
      },
    ],
  },
};

export type HalfMarathonCalendar = {
  heading: string;
  advice: string;
  examples: HalfMarathonExample[];
  checkedOn?: string;
};

export function halfMarathonCalendarFor(slug: string) {
  if (slug === "beginner" || !Object.hasOwn(HALF_MARATHON_CALENDARS, slug)) return undefined;
  return HALF_MARATHON_CALENDARS[slug as Exclude<keyof typeof HALF_MARATHON_CALENDARS, "beginner">];
}

export const DALLAS_FORT_WORTH_CITIES = [
  "Dallas", "Fort Worth", "Irving", "Arlington", "Plano", "Frisco", "Denton", "Garland",
  "Grapevine", "Grand Prairie", "McKinney", "Richardson", "Lewisville", "Allen", "Carrollton",
  "Coppell", "Flower Mound", "The Colony", "Southlake", "Westlake", "Roanoke", "Little Elm",
];
