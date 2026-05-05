chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "EXTRACT_CONTENT") {
    const result = extractContent();
    sendResponse(result);
  }
  return true;
});

// Main Extractor

function extractContent() {
  return {
    title: document.title || "",
    url: window.location.href,
    content: cleanText(
      tryArticleExtraction() || tryMainContentExtraction() || tryBodyFallback(),
    ),
    wordCount: countWords(document.body.textContent || ""),
  };
}

function tryArticleExtraction() {
  const candidates = [
    "article",
    '[role="main"]',
    ".post-content",
    ".article-content",
    ".entry-content",
    ".article-body",
    ".story-body",
    ".content-body",
    "#article-body",
    ".prose",
    "main article",
    ".markdown-body",
  ];

  for (const selector of candidates) {
    const el = document.querySelector(selector);
    if (el) {
      const text = getTextFromElement(el);
      if (text.length > 200) return text;
    }
  }

  return null;
}

function tryMainContentExtraction() {
  const main = document.querySelector("main");
  if (main) {
    const text = getTextFromElement(main);
    if (text.length > 200) return text;
  }

  const candidates = document.querySelectorAll(
    "div, section, .content, #content, #main, .main",
  );

  let bestElement = null;
  let bestScore = 0;

  for (const el of candidates) {
    const score = Array.from(el.querySelectorAll("p")).reduce(
      (acc, p) => acc + p.textContent.trim().length,
      0,
    );
    if (score > bestScore) {
      bestScore = score;
      bestElement = el;
    }
  }

  return bestElement && bestScore > 200
    ? getTextFromElement(bestElement)
    : null;
}

function tryBodyFallback() {
  return getTextFromElement(document.body);
}

function getTextFromElement(element) {
  const clone = element.cloneNode(true);

  const noiseSelectors = [
    "script",
    "style",
    "noscript",
    "iframe",
    "nav",
    "header",
    "footer",
    ".nav",
    ".navigation",
    ".menu",
    ".sidebar",
    ".ad",
    ".ads",
    ".advertisement",
    ".banner",
    ".cookie",
    ".popup",
    ".modal",
    ".social-share",
    ".share-buttons",
    "[role='navigation']",
    "[role='banner']",
    "[role='complementary']",
    "[role='contentinfo']",
    "button",
    "form",
    "input",
    "select",
    "textarea",
  ];

  noiseSelectors.forEach((selector) => {
    clone.querySelectorAll(selector).forEach((el) => el.remove());
  });

  return clone.textContent || "";
}

function cleanText(text) {
  return text
    .replace(/\t/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/ {2,}/g, " ")
    .replace(/[^\S\n]+$/gm, "")
    .trim();
}

function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
