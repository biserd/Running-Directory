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
};

export const DALLAS_FORT_WORTH_CITIES = [
  "Dallas", "Fort Worth", "Irving", "Arlington", "Plano", "Frisco", "Denton", "Garland",
  "Grapevine", "Grand Prairie", "McKinney", "Richardson", "Lewisville", "Allen", "Carrollton",
  "Coppell", "Flower Mound", "The Colony", "Southlake", "Westlake", "Roanoke", "Little Elm",
];
