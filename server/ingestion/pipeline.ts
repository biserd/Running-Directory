import { seasonal } from "@shared/offering";
import type { Caller } from "./provider";
import { storage } from "../storage";
import { normalizeName, normalizeLocationKey, generateHashKey, computeQualityScore } from "./normalize";
import type { InsertRace, InsertSourceRecord } from "@shared/schema";
import type { RaceProgram } from "@shared/race-program";

export interface RawRaceRecord {
  sourceName: string;
  externalId: string;
  externalUrl?: string;
  name: string;
  date: string;
  city: string;
  state: string;
  distance?: string;
  distanceLabel?: string;
  distanceMeters?: number;
  distanceOptions?: string[];
  raceProgram?: RaceProgram;
  surface?: string;
  elevation?: string;
  description?: string;
  website?: string;
  registrationUrl?: string;
  startTime?: string;
  timeLimit?: string;
  registrationOpen?: boolean;
  registrationDeadline?: string;
  priceMin?: number;
  priceMax?: number;
  lat?: number;
  lng?: number;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/['']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .substring(0, 80);
}

function makeUniqueSlug(name: string, city: string, state: string): string {
  const base = slugify(name);
  const suffix = slugify(`${city}-${state}`);
  if (base.includes(suffix) || base.length > 60) return base;
  return `${base}-${suffix}`.substring(0, 80);
}

export async function processRaceImport(records: RawRaceRecord[]): Promise<{
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
}> {
  const stats = { created: 0, updated: 0, skipped: 0, errors: [] as string[] };

  const source = await storage.getSourceByName("runsignup");
  if (!source) throw new Error("RunSignup source has not been configured");
  const sourceId = source.id;

  const seenSlugs = new Set<string>();

  for (const record of records) {
    try {
      const normalizedName = normalizeName(record.name);
      const locationKey = normalizeLocationKey(record.city, record.state, record.lat, record.lng);
      const hashKey = generateHashKey(normalizedName, locationKey, record.date);
      const qualityScore = computeQualityScore(record);

      const existingSource = await storage.findSourceRecord(sourceId, record.externalId);
      const existing = existingSource?.canonicalRaceId
        ? await storage.getRaceForFeedUpdate(existingSource.canonicalRaceId) : undefined;
      let slug = existing?.slug ?? makeUniqueSlug(record.name, record.city, record.state);
      const conflict = !existing && await storage.getRaceBySlug(slug);
      if (conflict && (conflict.isClaimed || conflict.organizerId != null ||
          conflict.registrationUrl === record.registrationUrl || conflict.date === record.date)) {
        stats.skipped++;
        continue;
      }
      if (!existing && (seenSlugs.has(slug) || conflict)) {
        slug = `${slug.slice(0, 65)}-rsu-${record.externalId}`;
      }
      seenSlugs.add(slug);
      const verifiedAt = new Date();

      const raceData: InsertRace = {
        slug,
        name: record.name,
        date: record.date,
        city: record.city,
        state: record.state,
        distance: record.distance || "Other",
        surface: record.surface || "Road",
        elevation: record.elevation || "Unknown",
        description: record.description,
        website: record.website,
        registrationUrl: record.registrationUrl,
        startTime: record.startTime,
        timeLimit: record.timeLimit,
        distanceLabel: record.distanceLabel,
        distanceMeters: record.distanceMeters,
        distanceOptions: record.distanceOptions,
        raceProgram: record.raceProgram,
        registrationOpen: record.registrationOpen ?? null,
        registrationDeadline: record.registrationDeadline ?? null,
        priceMin: record.priceMin ?? null,
        priceMax: record.priceMax ?? null,
        sourceUrl: record.externalUrl,
        lastVerifiedAt: verifiedAt,
        lat: record.lat,
        lng: record.lng,
        ...seasonal(record.name, record.date),
        isActive: true,
        qualityScore,
      };

      const result = existing
        ? await storage.updateRaceFromFeed(existing, raceData)
        : await storage.insertRaceFromFeed(raceData);
      if (!result) {
        stats.skipped++;
        continue;
      }

      // Record per-field provenance for the merge resolver. Sourced fields only;
      // computed values like qualityScore are excluded.
      const provenance = {
        name: record.name,
        date: record.date,
        city: record.city,
        state: record.state,
        distance: record.distance,
        distanceLabel: record.distanceLabel,
        distanceMeters: record.distanceMeters,
        surface: record.surface,
        elevation: record.elevation,
        description: record.description,
        website: record.website,
        registrationUrl: record.registrationUrl,
        startTime: record.startTime,
        timeLimit: record.timeLimit,
      };

      const sourceRecord: InsertSourceRecord = {
        sourceId,
        externalId: record.externalId,
        externalUrl: record.externalUrl,
        normalizedName,
        normalizedLocationKey: locationKey,
        normalizedDate: record.date,
        hashKey,
        canonicalRaceId: result.id,
      };
      await storage.upsertSourceRecord(sourceRecord);
      await storage.recordRaceProvenance(result.id, record.sourceName || "runsignup", provenance);

      if (result.created) {
        stats.created++;
      } else {
        stats.updated++;
      }

    } catch {
      stats.errors.push("Failed to persist race " + record.externalId);
    }
  }

  return stats;
}

export async function markInactiveRaces(): Promise<number> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - 45);
  const count = await storage.markRacesInactive(cutoffDate);
  console.log(`Marked ${count} races as inactive (not seen in 45 days)`);
  return count;
}

export async function refreshRaceData(options: {
  caller: Caller;
  states?: string[];
  startDate?: string;
  endDate?: string;
}): Promise<{
  totalFetched: number;
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
  duration: number;
}> {
  const startTime = Date.now();
  console.log("=== Starting race data refresh from RunSignUp ===");

  const { fetchAllStates } = await import("./runsignup");

  const now = new Date();
  const defaultStartDate = now.toISOString().split("T")[0];
  const futureDate = new Date(now);
  futureDate.setMonth(futureDate.getMonth() + 18);
  const defaultEndDate = futureDate.toISOString().split("T")[0];

  const rawRecords = await fetchAllStates({
    caller: options.caller,
    states: options?.states,
    startDate: options?.startDate || defaultStartDate,
    endDate: options?.endDate || defaultEndDate,
    maxPagesPerState: 5,
    onStateComplete: (state, count) => {
      console.log(`  ${state}: ${count} races fetched`);
    },
  });

  console.log(`Fetched ${rawRecords.length} total race records`);
  console.log("Processing through ingestion pipeline...");

  const result = await processRaceImport(rawRecords);

  const duration = Math.round((Date.now() - startTime) / 1000);

  console.log(`=== Race refresh complete in ${duration}s ===`);
  console.log(`  Created: ${result.created}`);
  console.log(`  Updated: ${result.updated}`);
  console.log(`  Skipped: ${result.skipped}`);
  console.log(`  Errors: ${result.errors.length}`);

  return {
    totalFetched: rawRecords.length,
    ...result,
    duration,
  };
}
