# unwalled

A minimal, Chrome-only Manifest V3 extension that redirects the current tab URL to `https://unwall.app/{current_url}` when you click the toolbar icon.

## Privacy & Permissions

- **Does not read the screen or page contents.**
- **No content scripts**, **no `scripting` permission**, **no `host_permissions`**, **no `tabs` history permission**, and **no screen/tab capture APIs**.
- Uses only `activeTab`, which gives temporary access to the active tab's URL only at the moment you click the extension icon, and redirects that tab via `chrome.tabs.update`.

## Install in Google Chrome (Unpacked)

1. Open `chrome://extensions` in Google Chrome.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this repository folder.
4. Pin **unwalled** to your Chrome toolbar if desired, then click it on any `http://` or `https://` page to redirect to `https://unwall.app/{current_url}`.

## Development & Tests

Run the test suite with Node.js (v22+):

```bash
npm test
```
