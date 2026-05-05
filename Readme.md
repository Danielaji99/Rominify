# Rominify — AI Page Summarizer

A Chrome Extension that reads any webpage and returns a clean, structured
summary powered by Google Gemini AI. No account required. No API key needed.
Just install and summarize.

---

## What It Does

Click the Rominify icon on any webpage and hit **Summarize Page**. Within
seconds you get:

- A 2–3 sentence overview of the page
- Bullet-point key insights
- Estimated reading time
- Topic tags

Summaries are cached locally — revisiting a page you've already summarized
is instant and makes no network request.

---

## Installation

This extension is not on the Chrome Web Store. It is installed manually
in under two minutes using Chrome's Developer Mode.

### Step 1 — Download the extension

Go to the Releases section of this repository:

```
https://github.com/Danielaji99/Rominify/releases/latest
```

Download the file named **`rominify-extension.zip`** and unzip it.
You should now have a folder called `rominify-extension` containing
`manifest.json` and several subfolders.

### Step 2 — Open Chrome's extension manager

In your Chrome browser, navigate to:

```
chrome://extensions
```

### Step 3 — Enable Developer Mode

In the top-right corner of the extensions page, toggle **Developer mode** ON.

### Step 4 — Load the extension

Click **Load unpacked** (top-left corner), then select the
`rominify-extension` folder you unzipped in Step 1.

The Rominify icon will appear in your Chrome toolbar. If you do not see it,
click the puzzle-piece icon in the toolbar and pin Rominify.

### Step 5 — Use it

Navigate to any article, blog post, news story, or documentation page.
Click the Rominify icon, then click **Summarize Page**.

---

## How It Works

Rominify has three moving parts that work together every time you
click Summarize:

**1. Content Script (`content/content.js`)**
Injected silently into every webpage you visit. When asked, it walks the
page DOM, strips out navigation, ads, footers, and other noise, and returns
the clean readable text. It never runs unless the popup requests it.

**2. Popup (`popup/`)**
The small window that opens when you click the extension icon. It asks the
content script for the page text, passes it to the background script, and
renders whatever comes back — summary, key points, reading time, topics.

**3. Background Service Worker (`background/background.js`)**
Runs in an isolated context with no access to any webpage. It receives the
page text from the popup, sends it to the Rominify proxy server over HTTPS,
and returns the structured summary. This is also where caching lives.

### Request flow

```
You click "Summarize Page"
        |
        v
  Popup asks content script for page text
        |
        v
  Content script extracts and returns clean text
        |
        v
  Popup sends text to background service worker
        |
        v
  Background POSTs to Rominify proxy server (HTTPS)
        |
        v
  Proxy calls Gemini 2.5 Flash API
        |
        v
  Summary returns all the way back to the popup
```

---

## File Structure

```
rominify-extension/
|
├── manifest.json          Chrome Extension configuration (Manifest V3)
|
├── background/
|   └── background.js      Service worker — calls the proxy, manages cache
|
├── content/
|   └── content.js         Extracts readable text from the current page
|
├── popup/
|   ├── popup.html         The UI shown when you click the extension icon
|   ├── popup.css          Styles
|   └── popup.js           UI logic and message orchestration
|
├── options/
    ├── options.html       Settings page (cache management)
    ├── options.css
    └── options.js


```

---

## Security

| Decision | Reason |
|---|---|
| No API key in the extension | The Gemini API key lives only on the proxy server as an environment variable. It is never shipped with the extension. |
| All AI calls go through a proxy | The background service worker calls the Rominify server, not Gemini directly. Users never touch the key. |
| DOM writes use textContent | All text from pages or the API is set via textContent, never innerHTML. This prevents XSS attacks entirely. |
| Minimal manifest permissions | Only activeTab, storage, and scripting are requested — no broad host access. |
| host_permissions scoped tightly | The extension is only permitted to make credentialed requests to the Rominify proxy domain. |

---

## Permissions Explained

Chrome will show these permissions when you load the extension:

| Permission | Why it is needed |
|---|---|
| activeTab | To read the title and URL of the tab you are currently on |
| storage | To cache summaries locally so repeat visits are instant |
| scripting | To inject the content script that extracts page text |

No browsing history. No data collection. Nothing is stored anywhere except
locally on your own device.

---

## Limitations

**Render free tier cold starts** — The proxy server is hosted on Render's
free plan, which spins the server down after 15 minutes of inactivity.
The first summarization after a period of no use may take 20–30 seconds
while the server wakes up. Subsequent requests are fast.

**Rate limiting** — The proxy enforces a limit of 10 requests per IP address
per hour to prevent abuse. Cached summaries do not count toward this limit.

**JavaScript-heavy pages** — The content extractor works best on
server-rendered pages (articles, blogs, documentation). Pages that load
content dynamically after the initial HTML parse may return less complete text.

**Chrome only** — This is a Chrome Extension built to the Manifest V3 spec.
It will not work in Firefox or Safari without modification.
