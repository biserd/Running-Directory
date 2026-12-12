declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

function trackEvent(name: string, params: Record<string, string>) {
  window.gtag?.("event", name, {
    ...params,
    page_location: `${window.location.origin}${window.location.pathname}`,
  });
}

export function trackLead(kind: "race_claim" | "pro" | "report" | "api" | "sponsorship" | "race_guide_alert" | "race_submission") {
  trackEvent("generate_lead", { lead_type: kind });
  if (kind === "api") trackEvent("api_key_request", {});
  if (kind === "race_submission") trackEvent("race_submission", {});
}

export function trackRegistrationClick(raceId?: number) {
  trackEvent("race_registration_click", raceId ? { race_id: String(raceId) } : {});
}

export function trackClaimVerified(method: "domain_match" | "email_link") {
  trackEvent("race_claim_verified", { verification_method: method });
}

export function growthEvent(event:"plan"|"prediction"|"form"|"compare"|"shopper"|"api_docs"|"organizer",surface:"race"|"compare"|"shopper"|"developers"|"organizers") {
  if (typeof window==="undefined") return;
  trackEvent("directory_"+event,{surface});
}
