(() => {
  const STORAGE_KEY = "scrollweave-lang";
  const dict = window.SCROLLWEAVE_EN || {};
  const keep = new Set(window.SCROLLWEAVE_KEEP || []);
  const imageMap = window.SCROLLWEAVE_IMAGES || {};
  const textOriginals = new WeakMap();
  const attrOriginals = new WeakMap();
  const ATTRS = ["title", "alt", "aria-label", "placeholder", "aria-labelledby"];
  let applying = false;

  const readLang = () => {
    try {
      return localStorage.getItem(STORAGE_KEY) === "zh" ? "zh" : "en";
    } catch (error) {
      return "en";
    }
  };

  const writeLang = (lang) => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (error) {
      console.warn("Language preference could not be saved.", error);
    }
  };

  const catalogName = (text) => {
    let next = text;
    const sets = window.SCROLLWEAVE_SETS || {};
    Object.keys(sets)
      .sort((a, b) => b.length - a.length)
      .forEach((key) => {
        if (next.includes(key)) next = next.split(key).join(sets[key]);
      });
    return next
      .replaceAll("真实缀合组", "Real rejoining set")
      .replaceAll("人工数据组", "Synthetic fragment set")
      .replaceAll("（局部）", " (detail)")
      .replaceAll("（前半部）", " (first half)")
      .replaceAll("（后半部）", " (second half)")
      .replace(/（图([^）]+)）/g, " (Fig. $1)")
      .replaceAll("右下", " lower right")
      .replaceAll("左上", " upper left")
      .replaceAll("总图", "panorama")
      .replaceAll("局部", " detail")
      .replace(/(\d{3,4})年/g, "$1");
  };

  const applyPatterns = (text) => {
    const rules = window.SCROLLWEAVE_PATTERNS || [];
    for (const rule of rules) {
      const match = text.match(rule.pattern);
      if (!match) continue;
      return rule.replace(match, translateText);
    }
    const catalog = catalogName(text);
    if (catalog !== text && !/[\u4e00-\u9fff]/.test(catalog)) return catalog;
    return text;
  };

  const translateText = (value) => {
    if (value == null) return value;
    const raw = String(value);
    const trimmed = raw.trim();
    if (!trimmed || keep.has(trimmed)) return raw;
    if (Object.prototype.hasOwnProperty.call(dict, trimmed)) {
      return raw.replace(trimmed, dict[trimmed]);
    }
    const patterned = applyPatterns(trimmed);
    if (patterned !== trimmed) return raw.replace(trimmed, patterned);
    return raw;
  };

  const rememberAttr = (element, name, value) => {
    let bag = attrOriginals.get(element);
    if (!bag) {
      bag = {};
      attrOriginals.set(element, bag);
    }
    if (!(name in bag)) bag[name] = value;
    return bag[name];
  };

  const setAttrIfChanged = (element, name, value) => {
    if (element.getAttribute(name) !== value) element.setAttribute(name, value);
  };

  const translateElementAttrs = (element, lang) => {
    if (element.closest && element.closest("[data-i18n-skip]")) return;
    ATTRS.forEach((name) => {
      if (!element.hasAttribute || !element.hasAttribute(name)) return;
      if (name === "aria-labelledby") return;
      const current = element.getAttribute(name);
      const original = rememberAttr(element, name, current);
      setAttrIfChanged(element, name, lang === "en" ? translateText(original) : original);
    });
    if (element.dataset) {
      ["caseTitle", "caseDescription", "caseStatus"].forEach((key) => {
        const attr = `data-case-${key.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)}`;
        if (!element.hasAttribute(attr)) return;
        const current = element.getAttribute(attr);
        const original = rememberAttr(element, attr, current);
        setAttrIfChanged(element, attr, lang === "en" ? translateText(original) : original);
      });
    }
  };

  const translateNode = (node, lang) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement;
      if (!parent || parent.closest("script, style, noscript, [data-i18n-skip]")) return;
      if (!textOriginals.has(node)) textOriginals.set(node, node.nodeValue);
      const original = textOriginals.get(node);
      const next = lang === "en" ? translateText(original) : original;
      if (node.nodeValue !== next) node.nodeValue = next;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches("script, style, noscript")) return;
    translateElementAttrs(node, lang);
    if (node.matches("img, source")) swapImage(node, lang);
  };

  const walk = (root, lang) => {
    translateNode(root, lang);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
      translateNode(current, lang);
      current = walker.nextNode();
    }
  };

  const imageKey = (src) => {
    if (!src) return "";
    const clean = src.split("?")[0];
    return Object.keys(imageMap).find((key) => clean.endsWith(key)) || "";
  };

  const swapImage = (element, lang) => {
    const attr = element.tagName === "SOURCE" ? "srcset" : "src";
    const current = element.getAttribute(attr);
    if (!current) return;
    if (!element.dataset.i18nSrc) element.dataset.i18nSrc = current;
    const original = element.dataset.i18nSrc;
    const key = imageKey(original);
    if (!key) return;
    const next = lang === "en" ? original.replace(key, imageMap[key]) : original;
    const currentResolved = element.tagName === "SOURCE" ? element.getAttribute(attr) : element.src;
    const nextResolved = new URL(next, window.location.href).href;
    if (currentResolved !== nextResolved) element.setAttribute(attr, next);
  };

  const updateSwitcher = (lang) => {
    const button = document.querySelector("[data-lang-switch]");
    if (!button) return;
    const label = lang === "en" ? "中文" : "English";
    const aria = lang === "en" ? "Switch to Chinese" : "Switch to English";
    if (button.textContent !== label) button.textContent = label;
    if (button.getAttribute("aria-label") !== aria) button.setAttribute("aria-label", aria);
  };

  const mountSwitcher = () => {
    const nav = document.querySelector(".nav");
    if (!nav || nav.querySelector("[data-lang-switch]")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "locale";
    button.dataset.langSwitch = "1";
    button.dataset.i18nSkip = "1";
    button.addEventListener("click", () => {
      applyLanguage(readLang() === "en" ? "zh" : "en", true);
    });
    nav.append(button);
  };

  const applyLanguage = (lang, persist) => {
    applying = true;
    if (persist) writeLang(lang);
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    if (document.title && !document.documentElement.dataset.i18nTitle) {
      document.documentElement.dataset.i18nTitle = document.title;
    }
    mountSwitcher();
    walk(document.documentElement, lang);
    if (document.documentElement.dataset.i18nTitle) {
      const originalTitle = document.documentElement.dataset.i18nTitle;
      document.title = lang === "en" ? translateText(originalTitle) : originalTitle;
    }
    updateSwitcher(lang);
    document.documentElement.classList.remove("i18n-pending");
    applying = false;
    document.dispatchEvent(new CustomEvent("scrollweave-language", { detail: { lang } }));
  };

  const observe = () => {
    const observer = new MutationObserver((records) => {
      if (applying || readLang() !== "en") return;
      applying = true;
      records.forEach((record) => {
        if (record.type === "characterData") {
          const node = record.target;
          const current = node.nodeValue;
          const original = textOriginals.get(node);
          const translated = original == null ? null : translateText(original);
          if (original == null || (current !== original && current !== translated)) {
            textOriginals.set(node, current);
          }
          translateNode(node, "en");
        }
        if (record.type === "attributes" && record.target.nodeType === Node.ELEMENT_NODE) {
          const name = record.attributeName;
          if (name && name !== "src" && name !== "srcset") {
            const current = record.target.getAttribute(name);
            const bag = attrOriginals.get(record.target) || {};
            const original = bag[name];
            const translated = original == null ? null : translateText(original);
            if (original == null || (current !== original && current !== translated)) {
              bag[name] = current;
              attrOriginals.set(record.target, bag);
            }
          }
          translateElementAttrs(record.target, "en");
          if (name === "src" || name === "srcset") {
            const element = record.target;
            const attr = element.tagName === "SOURCE" ? "srcset" : "src";
            const current = element.getAttribute(attr);
            const stored = element.dataset.i18nSrc;
            if (!stored || (current !== stored && !String(current).includes(".en.webp"))) {
              element.dataset.i18nSrc = current;
            }
            swapImage(element, "en");
          }
        }
        record.addedNodes.forEach((node) => walk(node, "en"));
      });
      updateSwitcher("en");
      observer.takeRecords();
      applying = false;
    });
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["title", "alt", "aria-label", "placeholder", "src", "srcset", "data-case-title", "data-case-description", "data-case-status"],
    });
  };

  window.ScrollWeaveI18n = {
    lang: readLang,
    t: translateText,
    apply: () => applyLanguage(readLang(), false),
  };

  const start = () => {
    applyLanguage(readLang(), false);
    observe();
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  window.setTimeout(() => document.documentElement.classList.remove("i18n-pending"), 1800);
})();
