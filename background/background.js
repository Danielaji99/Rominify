const PROXY_URL = "https://rominify-proxy.onrender.com";

// Message Router

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "SUMMARIZE") {
    handleSummarize(message.payload, sendResponse);
    return true;
  }

  if (message.type === "CLEAR_CACHE") {
    handleClearCache(message.payload, sendResponse);
    return true;
  }
});

// Summarize Handler

async function handleSummarize({ url, content, title }, sendResponse) {
  try {
    const cacheKey = `summary_${btoa(url).slice(0, 50)}`;
    const cached = await getFromStorage(cacheKey);

    if (cached) {
      sendResponse({ success: true, data: cached, fromCache: true });
      return;
    }

    const response = await fetch(`${PROXY_URL}/summarize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, content, url }),
    });

    const result = await response.json();

    if (!response.ok) {
      sendResponse({
        success: false,
        error: result.error || "PROXY_ERROR",
        message: result.message || `Server error: ${response.status}`,
      });
      return;
    }

    await saveToStorage(cacheKey, result.data);

    sendResponse({ success: true, data: result.data, fromCache: false });
  } catch (err) {
    console.error("[Rominify] Background error:", err);

    const isNetworkError =
      err instanceof TypeError && err.message.includes("fetch");

    sendResponse({
      success: false,
      error: "NETWORK_ERROR",
      message: isNetworkError
        ? "Could not reach the Rominify server. Check your internet connection."
        : err.message || "An unexpected error occurred.",
    });
  }
}

// Cache Clear Handler

async function handleClearCache({ url }, sendResponse) {
  try {
    const cacheKey = `summary_${btoa(url).slice(0, 50)}`;
    await chrome.storage.local.remove(cacheKey);
    sendResponse({ success: true });
  } catch (err) {
    sendResponse({ success: false, message: err.message });
  }
}

// Storage Helpers

function getFromStorage(key) {
  return new Promise((resolve) => {
    chrome.storage.local.get(key, (result) => resolve(result[key]));
  });
}

function saveToStorage(key, value) {
  return new Promise((resolve) => {
    chrome.storage.local.set({ [key]: value }, resolve);
  });
}
