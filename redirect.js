export const UNWALL_ORIGIN = "https://unwall.app";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

export function isUnwallHostname(hostname) {
  const normalized = String(hostname || "").toLowerCase();
  return normalized === "unwall.app" || normalized.endsWith(".unwall.app");
}

export function buildUnwallUrl(currentUrl) {
  if (typeof currentUrl !== "string") {
    return null;
  }

  const trimmed = currentUrl.trim();
  if (!trimmed) {
    return null;
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    return null;
  }

  if (isUnwallHostname(parsed.hostname)) {
    return null;
  }

  return `${UNWALL_ORIGIN}/${parsed.href}`;
}

export function buildOriginalUrl(currentUrl) {
  if (typeof currentUrl !== "string") {
    return null;
  }

  const trimmed = currentUrl.trim();
  if (!trimmed) {
    return null;
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    return null;
  }

  if (!isUnwallHostname(parsed.hostname)) {
    return null;
  }

  // Everything after the origin and leading slash is the wrapped URL.
  const prefix = `${parsed.origin}/`;
  const wrapped = parsed.href.startsWith(prefix)
    ? parsed.href.slice(prefix.length)
    : "";
  if (!wrapped) {
    return null;
  }

  let decoded;
  try {
    decoded = decodeURIComponent(wrapped);
  } catch {
    return null;
  }

  let original = null;
  try {
    original = new URL(decoded);
  } catch {
    // Leave original null so the schemeless fallback below runs.
  }

  // unwall.app serves the wrapped URL without its scheme
  // (e.g. https://unwall.app/example.com/path). Such strings either fail
  // to parse or parse as some non-http scheme, so retry with https://.
  if (!original || !ALLOWED_PROTOCOLS.has(original.protocol)) {
    try {
      const candidate = new URL(`https://${decoded}`);

      // Require a dot so unwall.app's own paths (/pricing, /about) are
      // not turned into bogus single-label navigations.
      if (!candidate.hostname.includes(".")) {
        return null;
      }

      original = candidate;
    } catch {
      return null;
    }
  }

  if (!ALLOWED_PROTOCOLS.has(original.protocol)) {
    return null;
  }

  // Never return another unwall URL to avoid redirect loops.
  if (isUnwallHostname(original.hostname)) {
    return null;
  }

  return original.href;
}
