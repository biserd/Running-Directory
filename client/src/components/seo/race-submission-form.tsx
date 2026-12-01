import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trackLead } from "@/lib/analytics";

export function RaceSubmissionForm() {
  const submission = useMutation({
    mutationFn: async (fields: Record<string, FormDataEntryValue>) => {
      const response = await fetch("/api/race-submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(result?.message || "Could not submit the race. Please try again.");
      }
    },
    onSuccess: () => trackLead("race_submission"),
  });

  return <section id="submit-race" className="container mx-auto max-w-2xl scroll-mt-24 px-4 py-10">
    <Card>
      <CardContent className="space-y-4 p-6">
        <h2 className="font-heading text-2xl font-bold">Submit a running race</h2>
        <p className="text-muted-foreground">If your race is missing from the calendar, send the official event page. We’ll review the listing before it can appear.</p>
        {submission.isSuccess ? <p className="rounded-md border border-primary/30 bg-primary/5 p-4" role="status">Race submitted for review.</p> : (
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={event => {
            event.preventDefault();
            if (!submission.isPending) submission.mutate(Object.fromEntries(new FormData(event.currentTarget)));
          }}>
            <div className="space-y-1.5">
              <Label htmlFor="submission-race-name">Race name</Label>
              <Input id="submission-race-name" name="raceName" minLength={2} maxLength={180} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="submission-race-date">Race date</Label>
              <Input id="submission-race-date" name="raceDate" type="date" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="submission-url">Official race website</Label>
              <Input id="submission-url" name="officialUrl" type="url" placeholder="https://" maxLength={1200} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="submission-email">Contact email</Label>
              <Input id="submission-email" name="contactEmail" type="email" autoComplete="email" maxLength={254} required />
            </div>
            {submission.error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{submission.error.message}</p>}
            <div className="sm:col-span-2">
              <Button type="submit" disabled={submission.isPending}>{submission.isPending ? "Submitting…" : "Submit race"}</Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  </section>;
}
