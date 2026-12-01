import { Link } from "wouter";

export function OrganizerCalendarCta() {
  return <aside className="rounded-xl border bg-muted/30 p-5">
    <h2 className="font-heading text-lg font-semibold">Organize a race?</h2>
    <p className="mt-1 text-sm text-muted-foreground">Add a missing event or update the details runners see before they register.</p>
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-primary">
      <Link href="/for-organizers#claim-search-input" className="underline">Claim your race listing</Link>
      <Link href="/for-organizers#submit-race" className="underline">Submit a race</Link>
    </div>
  </aside>;
}
