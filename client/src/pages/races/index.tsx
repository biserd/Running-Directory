import { useEffect, useMemo, useRef, useState } from "react";
import { Layout } from "@/components/layout";
import { RaceCard } from "@/components/race-card";
import { SponsorshipSlot } from "@/components/sponsorship-slot";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Link, useParams, useLocation, useSearch } from "wouter";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch as UISwitch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useQuery } from "@tanstack/react-query";
import { apiGetState } from "@/lib/api";
import { Search, SlidersHorizontal, X, MapPin, List, Map as MapIcon, Crosshair, Loader2, BookmarkPlus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { setPendingAction } from "@/lib/pending-action";
import { RACE_SIZE_BUCKETS, ELEVATION_BUCKETS } from "@shared/race-buckets";
import type { Race } from "@shared/schema";
import { CompareBar } from "@/components/compare-bar";
import { RACE_CALENDAR_PAGE_SIZE, stateRaceCalendarHref } from "@shared/race-program";
import { getRaceGuide, raceGuideHref, RACE_GUIDES_HREF, RACE_GUIDE_YEAR } from "@shared/race-guides";

const DISTANCES = ["5K", "10K", "Half Marathon", "Marathon", "Ultra"];
const SURFACES = ["Road", "Trail", "Track"];
const TERRAINS = ["Flat", "Rolling", "Hilly", "Mountainous"];
const DIFFICULTY_BUCKETS: { label: string; value: string; minBeginnerScore: number }[] = [
  { label: "Easy (great for first timers)", value: "easy", minBeginnerScore: 80 },
  { label: "Moderate", value: "moderate", minBeginnerScore: 60 },
  { label: "Hard", value: "hard", minBeginnerScore: 40 },
  { label: "Very hard", value: "very-hard", minBeginnerScore: 0 },
];
const VIBE_TAGS: { value: string; label: string }[] = [
  { value: "festive", label: "Festive / Party" },
  { value: "beer", label: "Beer garden" },
  { value: "music", label: "Live music" },
  { value: "costume", label: "Costumed / Themed" },
  { value: "scenic", label: "Scenic / Destination" },
  { value: "fast", label: "Fast course" },
  { value: "charity", label: "Charity vibe" },
  { value: "trail", label: "Trail / Off-road" },
];
const RADIUS_OPTIONS = [10, 25, 50, 100, 250];
const SORTS: { value: string; label: string }[] = [
  { value: "date", label: "Sooner first" },
  { value: "price", label: "Cheapest" },
  { value: "beginner", label: "Beginner-friendly" },
  { value: "pr", label: "Best for PR" },
  { value: "value", label: "Best value" },
  { value: "vibe", label: "Best vibe" },
  { value: "family", label: "Family-friendly" },
  { value: "urgency", label: "Sign up soon" },
  { value: "quality", label: "Top quality" },
];
const MONTH_LABELS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type FilterState = {
  q: string;
  distance: string;
  surface: string;
  terrain: string;
  state: string;
  city: string;
  month: string;
  priceMax: string;
  elevationBucket: string;
  sizeBucket: string;
  walkerFriendly: boolean;
  strollerFriendly: boolean;
  dogFriendly: boolean;
  kidsRace: boolean;
  charity: boolean;
  bostonQualifier: boolean;
  turkeyTrot: boolean;
  registrationOpen: boolean;
  priceIncreaseSoon: boolean;
  transitFriendly: boolean;
  difficulty: string;
  vibeTag: string;
  radiusMiles: number;
  lat: number | null;
  lng: number | null;
  sort: string;
  near: boolean;
  page: number;
};

const PAGE_SIZE = RACE_CALENDAR_PAGE_SIZE;

const EMPTY_FILTERS: FilterState = {
  q: "",
  distance: "",
  surface: "",
  terrain: "",
  state: "",
  city: "",
  month: "",
  priceMax: "",
  elevationBucket: "",
  sizeBucket: "",
  walkerFriendly: false,
  strollerFriendly: false,
  dogFriendly: false,
  kidsRace: false,
  charity: false,
  bostonQualifier: false,
  turkeyTrot: false,
  registrationOpen: false,
  priceIncreaseSoon: false,
  transitFriendly: false,
  difficulty: "",
  vibeTag: "",
  radiusMiles: 50,
  lat: null,
  lng: null,
  sort: "date",
  near: false,
  page: 1,
};

function parseFiltersFromUrl(search: string, stateAbbr?: string, page = 1): FilterState {
  const params = new URLSearchParams(search.replace(/^\?/, ""));
  const lat = params.get("lat");
  const lng = params.get("lng");
  const radius = params.get("radiusMiles");
  return {
    q: params.get("q") || "",
    distance: params.get("distance") || "",
    surface: params.get("surface") || "",
    terrain: params.get("terrain") || "",
    state: stateAbbr || params.get("state") || "",
    city: params.get("city") || "",
    month: params.get("month") || "",
    priceMax: params.get("priceMax") || "",
    elevationBucket: params.get("elevation") || "",
    sizeBucket: params.get("size") || "",
    walkerFriendly: params.get("walkerFriendly") === "true",
    strollerFriendly: params.get("strollerFriendly") === "true",
    dogFriendly: params.get("dogFriendly") === "true",
    kidsRace: params.get("kidsRace") === "true",
    charity: params.get("charity") === "true",
    bostonQualifier: params.get("bostonQualifier") === "true",
    turkeyTrot: params.get("turkeyTrot") === "true",
    registrationOpen: params.get("registrationOpen") === "true",
    priceIncreaseSoon: params.get("priceIncreaseSoon") === "true",
    transitFriendly: params.get("transitFriendly") === "true",
    difficulty: params.get("difficulty") || "",
    vibeTag: params.get("vibeTag") || "",
    radiusMiles: radius ? Number(radius) : 50,
    lat: lat ? Number(lat) : null,
    lng: lng ? Number(lng) : null,
    sort: params.get("sort") || "date",
    near: params.get("near") === "1",
    page: Math.max(1, Math.floor(Number(params.get("page")) || page)),
  };
}

function filtersToApiQs(f: FilterState): string {
  const qs = new URLSearchParams();
  // Send q to the server unless it's a 5-digit ZIP — those drive the
  // near-radius lookup and shouldn't also try to text-match race names.
  if (f.q && !ZIP_RE.test(f.q.trim())) qs.set("q", f.q.trim());
  if (f.distance) qs.set("distance", f.distance);
  if (f.surface) qs.set("surface", f.surface);
  if (f.terrain) qs.set("terrain", f.terrain);
  if (f.state) qs.set("state", f.state);
  if (f.month) qs.set("month", f.month);
  if (f.priceMax) qs.set("priceMax", f.priceMax);
  if (f.walkerFriendly) qs.set("walkerFriendly", "true");
  if (f.strollerFriendly) qs.set("strollerFriendly", "true");
  if (f.dogFriendly) qs.set("dogFriendly", "true");
  if (f.kidsRace) qs.set("kidsRace", "true");
  if (f.charity) qs.set("charity", "true");
  if (f.bostonQualifier) qs.set("bostonQualifier", "true");
  if (f.turkeyTrot) qs.set("isTurkeyTrot", "true");
  if (f.registrationOpen) qs.set("registrationOpen", "true");
  if (f.priceIncreaseSoon) qs.set("priceIncreaseSoon", "true");
  if (f.transitFriendly) qs.set("transitFriendly", "true");
  if (f.vibeTag) qs.set("vibeTag", f.vibeTag);
  if (f.difficulty) {
    const bucket = DIFFICULTY_BUCKETS.find(b => b.value === f.difficulty);
    if (bucket && bucket.minBeginnerScore > 0) qs.set("minBeginnerScore", String(bucket.minBeginnerScore));
  }
  if (f.near && f.lat != null && f.lng != null) {
    qs.set("lat", String(f.lat));
    qs.set("lng", String(f.lng));
    qs.set("radiusMiles", String(f.radiusMiles));
  }
  if (f.sort) qs.set("sort", f.sort);
  // Request PAGE_SIZE+1 so we can detect a "next page" without a separate count query.
  qs.set("limit", String(PAGE_SIZE + 1));
  qs.set("offset", String((f.page - 1) * PAGE_SIZE));
  return qs.toString();
}

function filtersToUrlQs(f: FilterState): string {
  const qs = new URLSearchParams();
  if (f.q) qs.set("q", f.q);
  if (f.distance) qs.set("distance", f.distance);
  if (f.surface) qs.set("surface", f.surface);
  if (f.terrain) qs.set("terrain", f.terrain);
  if (f.month) qs.set("month", f.month);
  if (f.priceMax) qs.set("priceMax", f.priceMax);
  if (f.elevationBucket) qs.set("elevation", f.elevationBucket);
  if (f.sizeBucket) qs.set("size", f.sizeBucket);
  if (f.walkerFriendly) qs.set("walkerFriendly", "true");
  if (f.strollerFriendly) qs.set("strollerFriendly", "true");
  if (f.dogFriendly) qs.set("dogFriendly", "true");
  if (f.kidsRace) qs.set("kidsRace", "true");
  if (f.charity) qs.set("charity", "true");
  if (f.bostonQualifier) qs.set("bostonQualifier", "true");
  if (f.turkeyTrot) qs.set("turkeyTrot", "true");
  if (f.registrationOpen) qs.set("registrationOpen", "true");
  if (f.priceIncreaseSoon) qs.set("priceIncreaseSoon", "true");
  if (f.transitFriendly) qs.set("transitFriendly", "true");
  if (f.difficulty) qs.set("difficulty", f.difficulty);
  if (f.vibeTag) qs.set("vibeTag", f.vibeTag);
  if (f.near) {
    qs.set("near", "1");
    if (f.lat != null) qs.set("lat", String(f.lat));
    if (f.lng != null) qs.set("lng", String(f.lng));
    if (f.radiusMiles && f.radiusMiles !== 50) qs.set("radiusMiles", String(f.radiusMiles));
  }
  if (f.sort && f.sort !== "date") qs.set("sort", f.sort);
  if (f.page && f.page > 1) qs.set("page", String(f.page));
  return qs.toString();
}

function activeChipCount(f: FilterState, ignoreSort = true): number {
  let n = 0;
  for (const [k, v] of Object.entries(f)) {
    if (ignoreSort && k === "sort") continue;
    if (k === "state" || k === "lat" || k === "lng" || k === "radiusMiles") continue;
    if (typeof v === "boolean" && v) n += 1;
    if (typeof v === "string" && v) n += 1;
  }
  if (f.near) n += 1;
  return n;
}

const ZIP_RE = /^\d{5}$/;

function clientSideFilter(races: Race[], f: FilterState): Race[] {
  let out = races;
  // q is now applied server-side (so pagination works). 5-digit ZIPs are
  // turned into a near-radius lookup by the effect in the page component.
  if (f.elevationBucket) {
    const bucket = ELEVATION_BUCKETS.find(b => b.label === f.elevationBucket);
    if (bucket) {
      out = out.filter(r => {
        const e = r.elevationGainM;
        if (e == null) return false;
        if (bucket.min != null && e < bucket.min) return false;
        if (bucket.max != null && e > bucket.max) return false;
        return true;
      });
    }
  }
  if (f.sizeBucket) {
    const bucket = RACE_SIZE_BUCKETS.find(b => b.label === f.sizeBucket);
    if (bucket) {
      out = out.filter(r => {
        const s = r.fieldSize;
        if (s == null) return false;
        if (bucket.min != null && s < bucket.min) return false;
        if (bucket.max != null && s > bucket.max) return false;
        return true;
      });
    }
  }
  if (f.transitFriendly) out = out.filter(r => r.transitFriendly === true);
  return out;
}

function FilterRail({
  filters,
  setFilter,
  updateFilters,
  reset,
  showHeader = true,
}: {
  filters: FilterState;
  setFilter: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void;
  updateFilters: (updater: (prev: FilterState) => FilterState) => void;
  reset: () => void;
  showHeader?: boolean;
}) {
  const [geoLoading, setGeoLoading] = useState(false);
  const { toast } = useToast();

  const handleUseLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast({ title: "Location not available", description: "Your browser doesn't support geolocation.", variant: "destructive" });
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updateFilters(prev => ({
          ...prev,
          near: true,
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
        }));
        setGeoLoading(false);
      },
      (err) => {
        setGeoLoading(false);
        toast({ title: "Couldn't get your location", description: err.message || "Permission denied or unavailable.", variant: "destructive" });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60 * 1000 }
    );
  };

  return (
    <div className="space-y-6">
      {showHeader && (
        <div className="flex items-center justify-between">
          <h3 className="font-heading font-semibold">Filters</h3>
          {activeChipCount(filters) > 0 && (
            <Button variant="ghost" size="sm" onClick={reset} className="h-7 text-xs" data-testid="button-reset-filters">
              Reset
            </Button>
          )}
        </div>
      )}

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Near me</div>
        {filters.near && filters.lat != null && filters.lng != null ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Within</span>
              <button
                type="button"
                onClick={() => updateFilters(prev => ({ ...prev, near: false, lat: null, lng: null }))}
                className="text-primary hover:underline"
                data-testid="button-clear-location"
              >
                Clear location
              </button>
            </div>
            <select
              value={String(filters.radiusMiles)}
              onChange={e => setFilter("radiusMiles", Number(e.target.value))}
              className="w-full text-sm border rounded px-2 py-2 bg-background"
              data-testid="filter-radius"
            >
              {RADIUS_OPTIONS.map(r => <option key={r} value={r}>{r} miles</option>)}
            </select>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-start h-9 text-sm"
            onClick={handleUseLocation}
            disabled={geoLoading}
            data-testid="button-use-location"
          >
            {geoLoading ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Crosshair className="h-3.5 w-3.5 mr-2" />}
            Use my location
          </Button>
        )}
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Distance</div>
        <div className="grid grid-cols-2 gap-1.5">
          {DISTANCES.map(d => (
            <button
              key={d}
              type="button"
              onClick={() => setFilter("distance", filters.distance === d ? "" : d)}
              className={`text-xs px-2 py-1.5 rounded border text-left ${filters.distance === d ? "bg-primary text-primary-foreground border-primary" : "hover:border-primary/50"}`}
              data-testid={`filter-distance-${d.toLowerCase().replace(/\s+/g, "-")}`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">When</div>
        <select
          value={filters.month}
          onChange={e => setFilter("month", e.target.value)}
          className="w-full text-sm border rounded px-2 py-2 bg-background"
          data-testid="filter-month"
        >
          <option value="">Any month</option>
          {MONTH_LABELS.slice(1).map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
        </select>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Difficulty</div>
        <select
          value={filters.difficulty}
          onChange={e => setFilter("difficulty", e.target.value)}
          className="w-full text-sm border rounded px-2 py-2 bg-background"
          data-testid="filter-difficulty"
        >
          <option value="">Any difficulty</option>
          {DIFFICULTY_BUCKETS.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
        </select>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Vibe</div>
        <select
          value={filters.vibeTag}
          onChange={e => setFilter("vibeTag", e.target.value)}
          className="w-full text-sm border rounded px-2 py-2 bg-background"
          data-testid="filter-vibe"
        >
          <option value="">Any vibe</option>
          {VIBE_TAGS.map(v => <option key={v.value} value={v.value}>{v.label}</option>)}
        </select>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Surface & terrain</div>
        <div className="space-y-2">
          <select value={filters.surface} onChange={e => setFilter("surface", e.target.value)} className="w-full text-sm border rounded px-2 py-2 bg-background" data-testid="filter-surface">
            <option value="">Any surface</option>
            {SURFACES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={filters.terrain} onChange={e => setFilter("terrain", e.target.value)} className="w-full text-sm border rounded px-2 py-2 bg-background" data-testid="filter-terrain">
            <option value="">Any terrain</option>
            {TERRAINS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Elevation gain</div>
        <select value={filters.elevationBucket} onChange={e => setFilter("elevationBucket", e.target.value)} className="w-full text-sm border rounded px-2 py-2 bg-background" data-testid="filter-elevation">
          <option value="">Any elevation</option>
          {ELEVATION_BUCKETS.map(b => <option key={b.label} value={b.label}>{b.label}</option>)}
        </select>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Race size</div>
        <select value={filters.sizeBucket} onChange={e => setFilter("sizeBucket", e.target.value)} className="w-full text-sm border rounded px-2 py-2 bg-background" data-testid="filter-size">
          <option value="">Any size</option>
          {RACE_SIZE_BUCKETS.map(b => <option key={b.label} value={b.label}>{b.label}</option>)}
        </select>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Max price ($)</div>
        <input
          type="number"
          value={filters.priceMax}
          onChange={e => setFilter("priceMax", e.target.value)}
          placeholder="Any price"
          min={0}
          className="w-full text-sm border rounded px-2 py-2 bg-background"
          data-testid="filter-price-max"
        />
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Beginner & accessibility</div>
        <div className="space-y-1.5 text-sm">
          <CheckboxRow checked={filters.walkerFriendly} onChange={v => setFilter("walkerFriendly", v)} label="Walker friendly" testId="filter-walker" />
          <CheckboxRow checked={filters.strollerFriendly} onChange={v => setFilter("strollerFriendly", v)} label="Stroller friendly" testId="filter-stroller" />
          <CheckboxRow checked={filters.dogFriendly} onChange={v => setFilter("dogFriendly", v)} label="Dog friendly" testId="filter-dog" />
          <CheckboxRow checked={filters.kidsRace} onChange={v => setFilter("kidsRace", v)} label="Kids race included" testId="filter-kids" />
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Vibe & cause</div>
        <div className="space-y-1.5 text-sm">
          <CheckboxRow checked={filters.charity} onChange={v => setFilter("charity", v)} label="Charity / fundraiser" testId="filter-charity" />
          <CheckboxRow checked={filters.bostonQualifier} onChange={v => setFilter("bostonQualifier", v)} label="Boston Qualifier" testId="filter-bq" />
          <CheckboxRow checked={filters.turkeyTrot} onChange={v => setFilter("turkeyTrot", v)} label="Turkey Trot" testId="filter-turkey" />
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Logistics</div>
        <div className="space-y-1.5 text-sm">
          <CheckboxRow checked={filters.registrationOpen} onChange={v => setFilter("registrationOpen", v)} label="Registration open" testId="filter-reg-open" />
          <CheckboxRow checked={filters.priceIncreaseSoon} onChange={v => setFilter("priceIncreaseSoon", v)} label="Price goes up soon" testId="filter-price-up" />
          <CheckboxRow checked={filters.transitFriendly} onChange={v => setFilter("transitFriendly", v)} label="Public transit friendly" testId="filter-transit" />
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Curated lists</div>
        <div className="flex flex-col gap-1.5 text-sm">
          <Link href="/best/cheap-races" className="text-primary hover:underline" data-testid="link-best-cheap">Best value races</Link>
          <Link href="/best/beginner-half-marathons" className="text-primary hover:underline" data-testid="link-best-beginner-halfs">Beginner-friendly halfs</Link>
          <Link href="/best/flat-fast-marathons" className="text-primary hover:underline" data-testid="link-best-flat-fast">Flat & fast marathons</Link>
          <Link href="/best/family-friendly-5ks" className="text-primary hover:underline" data-testid="link-best-family-5ks">Family-friendly 5Ks</Link>
          <Link href="/best/charity-races" className="text-primary hover:underline" data-testid="link-best-charity">Charity races</Link>
          <Link href="/best/scenic-10ks" className="text-primary hover:underline" data-testid="link-best-scenic-10ks">Scenic 10Ks</Link>
          <Link href="/this-weekend" className="text-primary hover:underline" data-testid="link-best-this-weekend">Races this weekend</Link>
        </div>
      </div>
    </div>
  );
}

function CheckboxRow({ checked, onChange, label, testId }: { checked: boolean; onChange: (v: boolean) => void; label: string; testId: string }) {
  return (
    <label className="flex items-center gap-2 cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
        className="rounded border-gray-300 text-primary focus:ring-primary"
        data-testid={testId}
      />
      <span className="text-muted-foreground">{label}</span>
    </label>
  );
}

export default function RacesSearchPage() {
  const params = useParams();
  const stateSlug = params.state;
  const calendarPage = Math.max(1, Number(params.page ?? 1));
  const [location, navigate] = useLocation();
  const search = useSearch();
  const { user, openLogin } = useAuth();
  const { toast } = useToast();
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveAlertOn, setSaveAlertOn] = useState(true);
  const [saving, setSaving] = useState(false);

  const { data: stateData } = useQuery({
    queryKey: ["/api/states", stateSlug],
    queryFn: () => apiGetState(stateSlug!),
    enabled: !!stateSlug,
  });

  // Initialize empty so SSR and first client render match. Parse URL in effect after hydration.
  const [filters, setFilters] = useState<FilterState>(() => ({ ...EMPTY_FILTERS, state: stateData?.abbreviation || "", page: calendarPage }));
  const [view, setView] = useState<"list" | "map">("list");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  // Re-sync from URL on navigation (and after hydration)
  useEffect(() => {
    setFilters(parseFiltersFromUrl(search, stateData?.abbreviation, calendarPage));
  }, [location, search, stateData?.abbreviation, calendarPage]);

  const updateFilters = (updater: (prev: FilterState) => FilterState) => {
    setFilters(prev => {
      const next = updater(prev);
      const qs = filtersToUrlQs(next);
      const target = stateSlug ? `/races/state/${stateSlug}` : "/races";
      navigate(qs ? `${target}?${qs}` : target, { replace: true });
      return next;
    });
  };

  const setFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    // Reset back to page 1 whenever any non-pagination filter changes so users don't
    // end up stranded on a deep page that no longer has results.
    updateFilters(prev => ({ ...prev, [key]: value, page: key === "page" ? (value as number) : 1 }));
  };

  const reset = () => {
    setFilters({ ...EMPTY_FILTERS, state: stateData?.abbreviation || "" });
    navigate(stateSlug ? `/races/state/${stateSlug}` : "/races", { replace: true });
  };

  // When the search box contains a 5-digit US ZIP, transparently swap
  // free-text matching for a near-radius filter using /api/geocode/zip.
  // We track the last ZIP we resolved so we don't re-fetch on every render
  // and so clearing the chip restores the prior view.
  const resolvedZipRef = useRef<string | null>(null);
  useEffect(() => {
    const trimmed = filters.q.trim();
    if (!ZIP_RE.test(trimmed)) {
      resolvedZipRef.current = null;
      return;
    }
    if (resolvedZipRef.current === trimmed) return;
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch(`/api/geocode/zip?zip=${trimmed}`);
        if (!r.ok || cancelled) return;
        const data = await r.json() as { lat?: number; lng?: number };
        if (typeof data.lat !== "number" || typeof data.lng !== "number") return;
        const { lat, lng } = data;
        resolvedZipRef.current = trimmed;
        updateFilters(prev => ({
          ...prev,
          near: true,
          lat: Number(lat.toFixed(4)),
          lng: Number(lng.toFixed(4)),
        }));
      } catch {}
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.q]);

  const apiQs = filtersToApiQs(filters);
  const { data: races, isLoading } = useQuery<Race[]>({
    queryKey: ["/api/races/search", apiQs],
    queryFn: async () => {
      const r = await fetch(`/api/races/search?${apiQs}`);
      if (!r.ok) throw new Error("Search failed");
      return r.json() as Promise<Race[]>;
    },
  });

  // Server returns up to PAGE_SIZE+1 rows so we can detect if there's a next page
  // without a separate count query. The +1 sentinel never renders.
  const pageRaces = useMemo(() => (races ?? []).slice(0, PAGE_SIZE), [races]);
  const hasNextPage = (races?.length ?? 0) > PAGE_SIZE;
  const hasPrevPage = filters.page > 1;
  const filtered = useMemo(() => clientSideFilter(pageRaces, filters), [pageRaces, filters]);

  const goToPage = (nextPage: number) => {
    if (nextPage < 1) return;
    updateFilters(prev => ({ ...prev, page: nextPage }));
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };
  const activeCount = activeChipCount(filters);
  const statePaging = stateData && !filtersToUrlQs({ ...filters, page: 1 });
  const raceGuide = getRaceGuide(stateSlug);

  const heading = stateData ? `${stateData.name} race calendar${statePaging && filters.page > 1 ? ` – Page ${filters.page}` : ""}` : "U.S. running race calendar";
  const breadcrumbs: { label: string; href?: string }[] = [{ label: "Races", href: "/races" }];
  if (stateData) breadcrumbs.push({ label: stateData.name });

  return (
    <Layout>
      {/* Mobile sticky search/sort/filter bar */}
      <div className="md:hidden sticky top-16 z-40 bg-background border-b">
        <div className="px-4 py-2 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={filters.q}
              onChange={e => setFilter("q", e.target.value)}
              placeholder="Search races…"
              className="w-full h-9 pl-8 pr-3 text-sm border rounded bg-background"
              data-testid="input-mobile-search"
            />
          </div>
          <Sheet open={filterSheetOpen} onOpenChange={setFilterSheetOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 relative" data-testid="button-mobile-filters">
                <SlidersHorizontal className="h-4 w-4" />
                {activeCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-[10px] rounded-full h-4 w-4 flex items-center justify-center">{activeCount}</span>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="h-[85vh] overflow-y-auto">
              <SheetTitle>Filters</SheetTitle>
              <SheetDescription className="sr-only">Filter the race results</SheetDescription>
              <div className="mt-4">
                <FilterRail filters={filters} setFilter={setFilter} updateFilters={updateFilters} reset={reset} showHeader={false} />
              </div>
              <div className="sticky bottom-0 -mx-6 px-6 py-3 bg-background border-t mt-6 flex gap-2">
                <Button variant="outline" onClick={reset} className="flex-1" data-testid="button-mobile-reset">Reset</Button>
                <Button onClick={() => setFilterSheetOpen(false)} className="flex-1" data-testid="button-mobile-apply">Show {filtered.length} races</Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
        {/* Quick chip filters on mobile */}
        <div className="px-4 pb-2 flex gap-1.5 overflow-x-auto scrollbar-none">
          {DISTANCES.slice(0, 4).map(d => (
            <button
              key={d}
              type="button"
              onClick={() => setFilter("distance", filters.distance === d ? "" : d)}
              className={`text-xs px-2.5 py-1 rounded-full border whitespace-nowrap ${filters.distance === d ? "bg-primary text-primary-foreground border-primary" : "bg-background"}`}
              data-testid={`chip-mobile-distance-${d.toLowerCase().replace(/\s+/g, "-")}`}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setFilter("turkeyTrot", !filters.turkeyTrot)}
            className={`text-xs px-2.5 py-1 rounded-full border whitespace-nowrap ${filters.turkeyTrot ? "bg-primary text-primary-foreground border-primary" : "bg-background"}`}
            data-testid="chip-mobile-turkey"
          >
            Turkey Trot
          </button>
          <button
            type="button"
            onClick={() => setFilter("registrationOpen", !filters.registrationOpen)}
            className={`text-xs px-2.5 py-1 rounded-full border whitespace-nowrap ${filters.registrationOpen ? "bg-primary text-primary-foreground border-primary" : "bg-background"}`}
            data-testid="chip-mobile-reg-open"
          >
            Reg open
          </button>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">
        <Breadcrumbs items={breadcrumbs} />

        <div className="mt-4 mb-6">
          <h1 className="font-heading font-bold text-2xl md:text-3xl mb-1" data-testid="text-search-heading">{heading}</h1>
          <p className="text-sm text-muted-foreground" data-testid="text-search-result-count">
            {isLoading ? "Loading races…" : `Showing ${filtered.length} ${filtered.length === 1 ? "race" : "races"}`}
          </p>
          {calendarPage === 1 && <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-primary">
            <Link href={raceGuide ? raceGuideHref(raceGuide.slug) : RACE_GUIDES_HREF} className="underline">{RACE_GUIDE_YEAR} {raceGuide ? `${raceGuide.name} race guide` : "race guides by state"}</Link>
            {!stateData && <Link href="/races/usa" className="underline">Browse the state calendars</Link>}
            <Link href="/for-organizers#claim-search-input" className="underline">Claim your race listing</Link>
            {" or "}
            <Link href="/for-organizers#submit-race" className="underline">submit a missing race</Link>
          </div>}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Desktop filter rail */}
          <aside className="hidden lg:block lg:col-span-3" data-testid="filter-rail">
            <div className="sticky top-20">
              <FilterRail filters={filters} setFilter={setFilter} updateFilters={updateFilters} reset={reset} />
            </div>
          </aside>

          <div className="lg:col-span-9 space-y-4">
            {/* Desktop search + sort + view toggle */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative flex-1 min-w-[200px] hidden md:block">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={filters.q}
                  onChange={e => setFilter("q", e.target.value)}
                  placeholder="Search by name, city, or state"
                  className="w-full h-9 pl-8 pr-3 text-sm border rounded bg-background"
                  data-testid="input-desktop-search"
                />
              </div>
              <select
                value={filters.sort}
                onChange={e => setFilter("sort", e.target.value)}
                className="h-9 text-sm border rounded px-2 bg-background"
                data-testid="select-sort"
              >
                {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <Button
                variant="outline"
                size="sm"
                className="h-9"
                onClick={() => {
                  if (!user) {
                    setPendingAction({
                      type: "save-search",
                      payload: {
                        name: buildDefaultSearchName(filters),
                        queryJson: filtersToQueryJson(filters),
                        alertEnabled: true,
                      },
                    });
                    toast({ title: "Sign in to save", description: "We'll save this search and email you matches once you're signed in." });
                    openLogin();
                    return;
                  }
                  setSaveName(buildDefaultSearchName(filters));
                  setSaveAlertOn(true);
                  setSaveDialogOpen(true);
                }}
                data-testid="button-save-search"
              >
                <BookmarkPlus className="h-3.5 w-3.5 mr-1.5" /> Save this search
              </Button>
              <div className="flex border rounded overflow-hidden ml-auto" role="tablist">
                <button
                  type="button"
                  onClick={() => setView("list")}
                  className={`h-9 px-3 text-sm flex items-center gap-1 ${view === "list" ? "bg-primary text-primary-foreground" : "bg-background"}`}
                  data-testid="button-view-list"
                >
                  <List className="h-3.5 w-3.5" /> List
                </button>
                <button
                  type="button"
                  onClick={() => setView("map")}
                  className={`h-9 px-3 text-sm flex items-center gap-1 ${view === "map" ? "bg-primary text-primary-foreground" : "bg-background"}`}
                  data-testid="button-view-map"
                >
                  <MapIcon className="h-3.5 w-3.5" /> Map
                </button>
              </div>
            </div>

            {/* Active filter chips */}
            {activeCount > 0 && (
              <div className="flex flex-wrap gap-1.5" data-testid="active-filter-chips">
                {activeFilterChips(filters, setFilter, updateFilters).map(chip => (
                  <Badge key={chip.key} variant="secondary" className="gap-1">
                    {chip.label}
                    <button onClick={chip.clear} className="ml-1 hover:text-foreground" data-testid={`chip-clear-${chip.key}`}>
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
                <Button variant="ghost" size="sm" onClick={reset} className="h-6 text-xs" data-testid="button-reset-chips">Clear all</Button>
              </div>
            )}

            {view === "map" ? (
              <Card data-testid="placeholder-map">
                <CardContent className="p-12 text-center text-muted-foreground">
                  <MapIcon className="h-10 w-10 mx-auto mb-3 opacity-50" />
                  <p className="font-medium mb-1">Map view is on the way</p>
                  <p className="text-sm">We're plotting every race with coordinates on an interactive map. For now, results show as a list.</p>
                  <Button variant="link" onClick={() => setView("list")} className="mt-2" data-testid="button-back-to-list">Back to list</Button>
                </CardContent>
              </Card>
            ) : isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-80 rounded-lg" />)}
              </div>
            ) : filtered.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center" data-testid="text-no-results">
                  <p className="text-muted-foreground mb-3">No races match these filters yet.</p>
                  <Button variant="outline" onClick={reset} data-testid="button-clear-no-results">Clear filters</Button>
                </CardContent>
              </Card>
            ) : (
              <>
                <SponsorshipSlot
                  placement="search"
                  distance={filters.distance || undefined}
                  className="mb-4"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filtered.map(race => <RaceCard key={race.id} race={race} />)}
                </div>

                {(hasPrevPage || hasNextPage) && (
                  <nav
                    className="mt-8 flex items-center justify-between gap-4"
                    aria-label="Race results pagination"
                    data-testid="pagination-controls"
                  >
                    {statePaging && hasPrevPage ? (
                      <Button variant="outline" asChild data-testid="button-pagination-prev"><Link href={stateRaceCalendarHref(stateData.abbreviation, filters.page - 1)}>← Previous</Link></Button>
                    ) : <Button
                      variant="outline"
                      onClick={() => goToPage(filters.page - 1)}
                      disabled={!hasPrevPage}
                      data-testid="button-pagination-prev"
                    >
                      ← Previous
                    </Button>}
                    <span
                      className="text-sm text-muted-foreground"
                      data-testid="text-pagination-page"
                    >
                      Page {filters.page}
                    </span>
                    {statePaging && hasNextPage ? (
                      <Button variant="outline" asChild data-testid="button-pagination-next"><Link href={stateRaceCalendarHref(stateData.abbreviation, filters.page + 1)}>Next →</Link></Button>
                    ) : <Button
                      variant="outline"
                      onClick={() => goToPage(filters.page + 1)}
                      disabled={!hasNextPage}
                      data-testid="button-pagination-next"
                    >
                      Next →
                    </Button>}
                  </nav>
                )}
              </>
            )}

            <div className="mt-8 p-6 border rounded-lg bg-muted/30 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="text-sm text-muted-foreground flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                <span>Want races within 30 miles of you?</span>
              </div>
              <Button asChild variant="outline" data-testid="link-near-me-cta">
                <Link href="/races/nearby">Use my location <MapPin className="ml-2 h-4 w-4" /></Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <CompareBar />

      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save this search</DialogTitle>
            <DialogDescription>We'll remember these filters. Turn alerts on for a weekly digest of new matches.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="save-search-name">Name</Label>
              <Input
                id="save-search-name"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="e.g. Cheap NorCal halves"
                data-testid="input-save-search-name"
              />
            </div>
            <div className="flex items-center justify-between rounded border p-3">
              <div>
                <div className="font-medium text-sm">Email me about new matches</div>
                <div className="text-xs text-muted-foreground">Weekly Monday roundup + Friday weekend digest.</div>
              </div>
              <UISwitch checked={saveAlertOn} onCheckedChange={setSaveAlertOn} data-testid="switch-save-search-alerts" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSaveDialogOpen(false)} data-testid="button-cancel-save-search">Cancel</Button>
            <Button
              disabled={saving || !saveName.trim()}
              onClick={async () => {
                setSaving(true);
                try {
                  const res = await fetch("/api/saved-searches", {
                    method: "POST",
                    credentials: "include",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      name: saveName.trim(),
                      queryJson: filtersToQueryJson(filters),
                      alertEnabled: saveAlertOn,
                    }),
                  });
                  if (!res.ok) throw new Error(`${res.status}`);
                  toast({ title: "Search saved", description: "Manage saved searches and alerts at /alerts." });
                  setSaveDialogOpen(false);
                } catch (err) {
                  toast({ title: "Couldn't save search", description: String(err), variant: "destructive" });
                } finally {
                  setSaving(false);
                }
              }}
              data-testid="button-confirm-save-search"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}

function buildDefaultSearchName(f: FilterState): string {
  const bits: string[] = [];
  if (f.distance) bits.push(f.distance);
  if (f.state) bits.push(f.state.toUpperCase());
  if (f.month) bits.push(MONTH_LABELS[Number(f.month)] || "");
  if (f.priceMax) bits.push(`≤$${f.priceMax}`);
  if (f.surface) bits.push(f.surface);
  if (f.terrain) bits.push(f.terrain);
  if (f.bostonQualifier) bits.push("BQ");
  if (f.charity) bits.push("charity");
  if (f.turkeyTrot) bits.push("Turkey Trot");
  return bits.filter(Boolean).join(" · ") || "My race search";
}

function filtersToQueryJson(f: FilterState): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (f.q) out.q = f.q;
  if (f.distance) out.distance = f.distance;
  if (f.surface) out.surface = f.surface;
  if (f.terrain) out.terrain = f.terrain;
  if (f.state) out.state = f.state;
  if (f.city) out.city = f.city;
  if (f.month) out.month = f.month;
  if (f.priceMax) out.priceMax = f.priceMax;
  if (f.elevationBucket) out.elevationBucket = f.elevationBucket;
  if (f.sizeBucket) out.sizeBucket = f.sizeBucket;
  if (f.walkerFriendly) out.walkerFriendly = true;
  if (f.strollerFriendly) out.strollerFriendly = true;
  if (f.dogFriendly) out.dogFriendly = true;
  if (f.kidsRace) out.kidsRace = true;
  if (f.charity) out.charity = true;
  if (f.bostonQualifier) out.bostonQualifier = true;
  if (f.turkeyTrot) out.turkeyTrot = true;
  if (f.registrationOpen) out.registrationOpen = true;
  if (f.priceIncreaseSoon) out.priceIncreaseSoon = true;
  if (f.transitFriendly) out.transitFriendly = true;
  if (f.sort) out.sort = f.sort;
  return out;
}

function activeFilterChips(
  f: FilterState,
  setFilter: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void,
  updateFilters: (updater: (prev: FilterState) => FilterState) => void,
): { key: string; label: string; clear: () => void }[] {
  const chips: { key: string; label: string; clear: () => void }[] = [];
  const update = <K extends keyof FilterState>(key: K, value: FilterState[K]) => () => setFilter(key, value);
  if (f.distance) chips.push({ key: "distance", label: f.distance, clear: update("distance", "") });
  if (f.surface) chips.push({ key: "surface", label: f.surface, clear: update("surface", "") });
  if (f.terrain) chips.push({ key: "terrain", label: f.terrain, clear: update("terrain", "") });
  if (f.month) chips.push({ key: "month", label: MONTH_LABELS[Number(f.month)] || f.month, clear: update("month", "") });
  if (f.priceMax) chips.push({ key: "priceMax", label: `≤ $${f.priceMax}`, clear: update("priceMax", "") });
  if (f.elevationBucket) chips.push({ key: "elevation", label: f.elevationBucket, clear: update("elevationBucket", "") });
  if (f.sizeBucket) chips.push({ key: "size", label: f.sizeBucket, clear: update("sizeBucket", "") });
  if (f.walkerFriendly) chips.push({ key: "walker", label: "Walker", clear: update("walkerFriendly", false) });
  if (f.strollerFriendly) chips.push({ key: "stroller", label: "Stroller", clear: update("strollerFriendly", false) });
  if (f.dogFriendly) chips.push({ key: "dog", label: "Dog", clear: update("dogFriendly", false) });
  if (f.kidsRace) chips.push({ key: "kids", label: "Kids race", clear: update("kidsRace", false) });
  if (f.charity) chips.push({ key: "charity", label: "Charity", clear: update("charity", false) });
  if (f.bostonQualifier) chips.push({ key: "bq", label: "BQ", clear: update("bostonQualifier", false) });
  if (f.turkeyTrot) chips.push({ key: "turkey", label: "Turkey Trot", clear: update("turkeyTrot", false) });
  if (f.registrationOpen) chips.push({ key: "regopen", label: "Reg open", clear: update("registrationOpen", false) });
  if (f.priceIncreaseSoon) chips.push({ key: "priceup", label: "Price up soon", clear: update("priceIncreaseSoon", false) });
  if (f.transitFriendly) chips.push({ key: "transit", label: "Transit friendly", clear: update("transitFriendly", false) });
  if (f.q) {
    const isZip = /^\d{5}$/.test(f.q.trim());
    chips.push({
      key: "q",
      label: isZip ? `ZIP ${f.q.trim()}` : `"${f.q}"`,
      // Clearing a ZIP-driven chip also tears down the near-radius filter that
      // got applied when we resolved the ZIP to coords.
      clear: isZip
        ? () => updateFilters(prev => ({ ...prev, q: "", near: false, lat: null, lng: null }))
        : update("q", ""),
    });
  }
  return chips;
}
