import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildUnwallUrl, isUnwallHostname, UNWALL_ORIGIN } from "../redirect.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

test("UNWALL_ORIGIN is https://unwall.app", () => {
  assert.equal(UNWALL_ORIGIN, "https://unwall.app");
});

test("buildUnwallUrl prefixes valid https and http URLs", () => {
  assert.equal(
    buildUnwallUrl("https://www.nytimes.com/2026/05/01/world/story.html"),
    "https://unwall.app/https://www.nytimes.com/2026/05/01/world/story.html"
  );
  assert.equal(
    buildUnwallUrl("http://example.com/article?id=42&ref=rss#section"),
    "https://unwall.app/http://example.com/article?id=42&ref=rss#section"
  );
  assert.equal(
    buildUnwallUrl("https://example.com:8443/path/to/page"),
    "https://unwall.app/https://example.com:8443/path/to/page"
  );
  assert.equal(
    buildUnwallUrl("  HTTPS://Example.COM/news/item  "),
    "https://unwall.app/https://example.com/news/item"
  );
});

test("buildUnwallUrl allows domains merely ending in unwall.app without subdomain dot", () => {
  assert.equal(
    buildUnwallUrl("https://notunwall.app/article"),
    "https://unwall.app/https://notunwall.app/article"
  );
});

test("buildUnwallUrl rejects unwall.app and its subdomains to avoid redirect loops", () => {
  assert.equal(isUnwallHostname("unwall.app"), true);
  assert.equal(isUnwallHostname("UNWALL.APP"), true);
  assert.equal(isUnwallHostname("live.unwall.app"), true);
  assert.equal(isUnwallHostname("direct.unwall.app"), true);
  assert.equal(isUnwallHostname("notunwall.app"), false);

  assert.equal(buildUnwallUrl("https://unwall.app/"), null);
  assert.equal(
    buildUnwallUrl("https://unwall.app/https://www.nytimes.com/story.html"),
    null
  );
  assert.equal(buildUnwallUrl("https://live.unwall.app/"), null);
  assert.equal(
    buildUnwallUrl("https://direct.unwall.app/https://example.com"),
    null
  );
});

test("buildUnwallUrl rejects non-http(s) and invalid URLs", () => {
  const disallowed = [
    "",
    "   ",
    null,
    undefined,
    123,
    "not-a-url",
    "chrome://extensions/",
    "chrome://newtab/",
    "chrome-extension://abcdef/index.html",
    "about:blank",
    "file:///home/user/article.html",
    "view-source:https://example.com/article",
    "data:text/html,<h1>Hi</h1>",
    "javascript:alert(1)",
  ];

  for (const input of disallowed) {
    assert.equal(buildUnwallUrl(input), null, `expected null for ${String(input)}`);
  }
});

test("background.js registers action listener synchronously and redirects active tab", async () => {
  const listeners = [];
  const updates = [];

  globalThis.chrome = {
    action: {
      onClicked: {
        addListener(fn) {
          listeners.push(fn);
        },
      },
    },
    tabs: {
      async update(tabId, props) {
        updates.push({ tabId, props });
      },
    },
  };

  try {
    const { handleActionClick } = await import(`../background.js?test=${Date.now()}`);
    assert.equal(listeners.length, 1);
    assert.equal(listeners[0], handleActionClick);

    await handleActionClick({
      id: 7,
      url: "https://www.ft.com/content/12345?share=1",
    });
    assert.deepEqual(updates, [
      {
        tabId: 7,
        props: {
          url: "https://unwall.app/https://www.ft.com/content/12345?share=1",
        },
      },
    ]);

    // pendingUrl takes precedence if navigation is in progress
    updates.length = 0;
    await handleActionClick({
      id: 9,
      url: "https://news.ycombinator.com/",
      pendingUrl: "https://www.economist.com/leaders/2026/01/01/story",
    });
    assert.deepEqual(updates, [
      {
        tabId: 9,
        props: {
          url: "https://unwall.app/https://www.economist.com/leaders/2026/01/01/story",
        },
      },
    ]);

    // Does not redirect unwall.app or internal Chrome tabs or invalid tab IDs
    updates.length = 0;
    await handleActionClick({ id: 10, url: "https://unwall.app/https://ft.com" });
    await handleActionClick({ id: 11, url: "chrome://extensions/" });
    await handleActionClick({ id: -1, url: "https://example.com/" });
    await handleActionClick(null);
    assert.equal(updates.length, 0);

    // Gracefully ignores chrome.tabs.update rejection
    globalThis.chrome.tabs.update = async () => {
      throw new Error("No tab with id: 99");
    };
    await assert.doesNotReject(() =>
      handleActionClick({ id: 99, url: "https://example.com/article" })
    );
  } finally {
    delete globalThis.chrome;
  }
});

test("manifest.json is Chrome-only MV3, minimal permissions, and references valid files", () => {
  const manifestPath = path.join(ROOT_DIR, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, "unwalled");
  assert.deepEqual(manifest.permissions, ["activeTab"]);

  // Ensure it cannot read the screen or inject scripts or access all hosts
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
  assert.equal(manifest.action?.default_popup, undefined);

  // Chrome-only: no Firefox/Gecko-specific block
  assert.equal(manifest.browser_specific_settings, undefined);
  assert.equal(typeof manifest.minimum_chrome_version, "string");

  // Service worker exists
  const swPath = path.join(ROOT_DIR, manifest.background.service_worker);
  assert.equal(fs.existsSync(swPath), true);
  assert.equal(manifest.background.type, "module");

  // All declared icons exist and have expected PNG dimensions
  for (const [sizeStr, relPath] of Object.entries(manifest.icons)) {
    const iconPath = path.join(ROOT_DIR, relPath);
    assert.equal(fs.existsSync(iconPath), true, `missing icon: ${relPath}`);
    const buf = fs.readFileSync(iconPath);
    assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    const expected = Number(sizeStr);
    assert.equal(width, expected, `${relPath} width`);
    assert.equal(height, expected, `${relPath} height`);
  }

  assert.deepEqual(manifest.action.default_icon, manifest.icons);
});
