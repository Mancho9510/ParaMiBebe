import type { CommunalAllocationResult } from './types';

export interface RsvpIdempotentResponse {
  ok: true;
  rsvpId: string;
  guestToken: string | null;
  giftTitle: string | null;
  allocations: CommunalAllocationResult[];
  overflowToEnvelope: number;
}

interface CacheEntry {
  expiresAt: number;
  payload: RsvpIdempotentResponse;
}

const TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 1000;
const cache = new Map<string, CacheEntry>();

function pruneExpired(now: number) {
  for (const [key, entry] of cache.entries()) {
    if (now >= entry.expiresAt) {
      cache.delete(key);
    }
  }
  while (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (!oldest) break;
    cache.delete(oldest);
  }
}

export function getIdempotentResult(key: string | null | undefined): RsvpIdempotentResponse | null {
  const normalized = key?.trim();
  if (!normalized) return null;

  const entry = cache.get(normalized);
  if (!entry) return null;

  if (Date.now() >= entry.expiresAt) {
    cache.delete(normalized);
    return null;
  }

  return entry.payload;
}

export function setIdempotentResult(
  key: string | null | undefined,
  payload: RsvpIdempotentResponse,
): void {
  const normalized = key?.trim();
  if (!normalized) return;

  const now = Date.now();
  if (cache.size >= MAX_ENTRIES / 2) {
    pruneExpired(now);
  }

  cache.set(normalized, {
    expiresAt: now + TTL_MS,
    payload,
  });
}

export function clearIdempotencyCache(): void {
  cache.clear();
}
