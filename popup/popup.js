const $ = (id) => document.getElementById(id);

const el = {
  pageTitle: $("page-title"),
  pageUrl: $("page-url"),

  stateIdle: $("state-idle"),
  stateLoading: $("state-loading"),
  stateResult: $("state-result"),
  stateError: $("state-error"),

  loadingLabel: $("loading-label"),
  summaryText: $("summary-text"),
  keyPoints: $("key-points"),
  topicsRow: $("topics-row"),
  readingTimeLabel: $("reading-time-label"),
  metaCache: $("meta-cache"),

  errorMessage: $("error-message"),

  btnSummarize: $("btn-summarize"),
  btnClear: $("btn-clear"),
  btnSettings: $("btn-settings"),
  btnCopy: $("btn-copy"),
  btnRefresh: $("btn-refresh"),
  btnRetry: $("btn-retry"),
};

let currentTab = null;
let currentUrl = "";

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tab;
  currentUrl = tab?.url || "";

  el.pageTitle.textContent = tab?.title || "Untitled Page";
  el.pageUrl.textContent = shortenUrl(currentUrl);

  const cached = await getCachedSummary(currentUrl);
  if (cached) {
    showResult(cached, true);
  }
}

el.btnSummarize.addEventListener("click", handleSummarize);
el.btnClear.addEventListener("click", handleClear);
el.btnRetry.addEventListener("click", handleSummarize);
el.btnRefresh.addEventListener("click", handleRefresh);
el.btnCopy.addEventListener("click", handleCopy);
el.btnSettings.addEventListener("click", () =>
  chrome.runtime.openOptionsPage(),
);

async function handleSummarize() {
  if (
    !currentUrl ||
    currentUrl.startsWith("chrome://") ||
    currentUrl.startsWith("chrome-extension://")
  ) {
    showError("This page cannot be summarized. Try a regular webpage.");
    return;
  }

  showLoading("Extracting content...");

  try {
    let pageData;
    try {
      pageData = await chrome.tabs.sendMessage(currentTab.id, {
        type: "EXTRACT_CONTENT",
      });
    } catch {
      throw new Error(
        "Could not read this page. Try reloading it and trying again.",
      );
    }

    if (!pageData || !pageData.content || pageData.content.length < 100) {
      throw new Error("Not enough readable content found on this page.");
    }

    setLoadingLabel("Summarizing with Gemini...");

    const response = await chrome.runtime.sendMessage({
      type: "SUMMARIZE",
      payload: {
        url: currentUrl,
        title: pageData.title,
        content: pageData.content,
      },
    });

    if (!response.success) {
      throw new Error(response.message || "An unknown error occurred.");
    }

    showResult(response.data, response.fromCache);
  } catch (err) {
    console.error("[Rominify] Summarize error:", err);
    showError(err.message);
  }
}

async function handleRefresh() {
  await chrome.runtime.sendMessage({
    type: "CLEAR_CACHE",
    payload: { url: currentUrl },
  });
  handleSummarize();
}

function handleClear() {
  showState("idle");
  el.btnClear.classList.add("hidden");
  el.btnSummarize.classList.remove("hidden");
}

async function handleCopy() {
  const summary = el.summaryText.textContent;
  const points = Array.from(el.keyPoints.querySelectorAll("li"))
    .map((li) => `- ${li.textContent}`)
    .join("\n");

  const textToCopy = `${el.pageTitle.textContent}\n\nSummary:\n${summary}\n\nKey Points:\n${points}`;

  try {
    await navigator.clipboard.writeText(textToCopy);
    el.btnCopy.classList.add("btn--copied");
    el.btnCopy.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <polyline points="20 6 9 17 4 12"/>
      </svg>
      Copied
    `;
    setTimeout(() => {
      el.btnCopy.classList.remove("btn--copied");
      el.btnCopy.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
        </svg>
        Copy
      `;
    }, 2000);
  } catch {
    el.btnCopy.textContent = "Failed";
  }
}

function showResult(data, fromCache = false) {
  el.summaryText.textContent = data.summary || "No summary available.";

  el.keyPoints.innerHTML = "";
  if (data.keyPoints && data.keyPoints.length > 0) {
    data.keyPoints.forEach((point) => {
      const li = document.createElement("li");
      li.textContent = point;
      el.keyPoints.appendChild(li);
    });
  }

  el.topicsRow.innerHTML = "";
  if (data.topics && data.topics.length > 0) {
    data.topics.forEach((topic) => {
      const span = document.createElement("span");
      span.className = "topic-tag";
      span.textContent = topic;
      el.topicsRow.appendChild(span);
    });
  }

  const rt = data.readingTime || 0;
  el.readingTimeLabel.textContent = rt === 1 ? "1 min read" : `${rt} min read`;

  fromCache
    ? el.metaCache.classList.remove("hidden")
    : el.metaCache.classList.add("hidden");

  showState("result");
  el.stateResult.classList.add("result-enter");
  setTimeout(() => el.stateResult.classList.remove("result-enter"), 300);

  el.btnClear.classList.remove("hidden");
  el.btnSummarize.classList.add("hidden");
}

function showLoading(label = "Working...") {
  setLoadingLabel(label);
  showState("loading");
  el.btnSummarize.disabled = true;
}

function setLoadingLabel(label) {
  el.loadingLabel.textContent = label;
}

function showError(message) {
  el.errorMessage.textContent = message;
  showState("error");
  el.btnSummarize.disabled = false;
}

function showState(name) {
  el.stateIdle.classList.add("hidden");
  el.stateLoading.classList.add("hidden");
  el.stateResult.classList.add("hidden");
  el.stateError.classList.add("hidden");

  if (name === "idle") el.stateIdle.classList.remove("hidden");
  if (name === "loading") el.stateLoading.classList.remove("hidden");
  if (name === "result") el.stateResult.classList.remove("hidden");
  if (name === "error") el.stateError.classList.remove("hidden");

  if (name !== "loading") el.btnSummarize.disabled = false;
}

//  Storage Helpers

async function getCachedSummary(url) {
  const cacheKey = `summary_${btoa(url).slice(0, 50)}`;
  return new Promise((resolve) => {
    chrome.storage.local.get(cacheKey, (result) =>
      resolve(result[cacheKey] || null),
    );
  });
}

//Utility

function shortenUrl(url) {
  try {
    const u = new URL(url);
    return u.hostname + (u.pathname !== "/" ? u.pathname : "");
  } catch {
    return url;
  }
}

init().catch((err) => {
  console.error("[Rominify] Init error:", err);
  showError("Failed to initialize. Please reload the extension.");
});
