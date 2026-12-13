interface Env {
  RACE_CALENDAR: Workflow<{mode:"daily"|"usa-2027"|"check"}>;
  SESSION_SECRET: string;
  ADMIN_API_KEY?: string;
  RUNSIGNUP_CALLER_TOKEN?: string;
  RUNSIGNUP_CALLER_SECRET?: string;
  EMAIL: SendEmail;
  GOOGLE_MAPS_API_KEY?: string;
  MAPS_KEY_ALLOWED_HOSTS?: string;
}

declare namespace Cloudflare {
  interface Env {
  RACE_CALENDAR: Workflow<{mode:"daily"|"usa-2027"|"check"}>;
    SESSION_SECRET: string;
    ADMIN_API_KEY?: string;
    RUNSIGNUP_CALLER_TOKEN?: string;
    RUNSIGNUP_CALLER_SECRET?: string;
    EMAIL: SendEmail;
    GOOGLE_MAPS_API_KEY?: string;
    MAPS_KEY_ALLOWED_HOSTS?: string;
  }
}

declare namespace NodeJS {
  interface ProcessEnv {
    SESSION_SECRET?: string;
    ADMIN_API_KEY?: string;
    RUNSIGNUP_CALLER_TOKEN?: string;
    RUNSIGNUP_CALLER_SECRET?: string;
    GOOGLE_MAPS_API_KEY?: string;
    MAPS_KEY_ALLOWED_HOSTS?: string;
  }
}
