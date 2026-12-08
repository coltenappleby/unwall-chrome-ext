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
