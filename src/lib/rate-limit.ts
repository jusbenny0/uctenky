/**
 * Rate limit pro `/api/analyze-receipt` (Z5, docs/PLAN-2026-12-09.md).
 *
 * V paměti procesu, okno 10 minut, max 30 POST na klíč (typicky IP). Funguje
 * jen v rámci jednoho Node procesu (Dokploy = 1 replika, `runtime = "nodejs"`
 * v route), restart serveru limit vynuluje; to je vědomě přijatý kompromis.
 */

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 30;
const MAX_TRACKED_KEYS = 5000;

interface Entry {
  count: number;
  resetAt: number;
}

const hits = new Map<string, Entry>();

export interface RateLimitResult {
  allowed: boolean;
  /** Kolik sekund zbývá do konce okna (0, pokud je požadavek v pořádku). */
  retryAfterSeconds: number;
}

function pruneExpired(now: number): void {
  for (const [key, entry] of hits) {
    if (entry.resetAt <= now) hits.delete(key);
  }
}

function evictOldestIfFull(): void {
  if (hits.size < MAX_TRACKED_KEYS) return;
  // Map si pamatuje pořadí vložení, první klíč je nejstarší.
  const oldestKey = hits.keys().next().value;
  if (oldestKey !== undefined) hits.delete(oldestKey);
}

export function checkRateLimit(key: string): RateLimitResult {
  const now = Date.now();
  pruneExpired(now);

  const entry = hits.get(key);
  if (!entry) {
    evictOldestIfFull();
    hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= MAX_REQUESTS_PER_WINDOW) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * Klíč pro rate limit: `cf-connecting-ip`, jinak první hop
 * `x-forwarded-for`, jinak "unknown". Origin je Traefik v LAN bez veřejné
 * adresy (viz docs/SECURITY.md), takže tyto hlavičky mimo tunel nepřichází;
 * podvržení je možné jen z LAN/Tailscale sítě.
 */
export function getClientKey(headers: Headers): string {
  const cfConnectingIp = headers.get("cf-connecting-ip")?.trim();
  if (cfConnectingIp) return cfConnectingIp;

  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  return "unknown";
}

/** Česká hláška s počtem minut do dalšího pokusu (1 minutu / 2 minuty / 5 minut). */
export function formatRetryMessage(retryAfterSeconds: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  const unit = minutes === 1 ? "minutu" : minutes >= 2 && minutes <= 4 ? "minuty" : "minut";
  return `Příliš mnoho požadavků. Zkuste to za ${minutes} ${unit}.`;
}
