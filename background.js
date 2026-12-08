import { buildUnwallUrl, buildOriginalUrl } from "./redirect.js";

export async function handleActionClick(tab) {
  if (!tab || typeof tab.id !== "number" || tab.id < 0) {
    return;
  }

  const currentUrl = tab.pendingUrl || tab.url;
  // Toggle: if already unwalled, go back to the original URL; otherwise wrap it.
  const targetUrl = buildOriginalUrl(currentUrl) ?? buildUnwallUrl(currentUrl);
  if (!targetUrl) {
    return;
  }

  try {
    await chrome.tabs.update(tab.id, { url: targetUrl });
  } catch {
    // Ignore errors if the tab was closed or cannot be navigated.
  }
}

if (typeof chrome !== "undefined" && chrome.action?.onClicked) {
  chrome.action.onClicked.addListener(handleActionClick);
}
