const $ = (id) => document.getElementById(id);

const el = {
  statCount: $("stat-count"),
  btnClearCache: $("btn-clear-cache"),
  feedbackCacheCleared: $("feedback-cache-cleared"),
  feedbackCacheEmpty: $("feedback-cache-empty"),
};

// Init

async function init() {
  await updateStats();
}

// Cache Management

el.btnClearCache.addEventListener("click", async () => {
  hideAllFeedback();

  const keys = await getCacheKeys();

  if (keys.length === 0) {
    el.feedbackCacheEmpty.classList.remove("hidden");
    autoHide(el.feedbackCacheEmpty);
    return;
  }

  await new Promise((resolve) => chrome.storage.local.remove(keys, resolve));

  await updateStats();
  el.feedbackCacheCleared.classList.remove("hidden");
  autoHide(el.feedbackCacheCleared);
});

// Helpers

async function getCacheKeys() {
  return new Promise((resolve) => {
    chrome.storage.local.get(null, (items) => {
      resolve(Object.keys(items).filter((k) => k.startsWith("summary_")));
    });
  });
}

async function updateStats() {
  const keys = await getCacheKeys();
  el.statCount.textContent = keys.length;
}

function hideAllFeedback() {
  el.feedbackCacheCleared.classList.add("hidden");
  el.feedbackCacheEmpty.classList.add("hidden");
}

function autoHide(element, ms = 3500) {
  setTimeout(() => element.classList.add("hidden"), ms);
}

init();
