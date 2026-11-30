(() => {
  // Firefox exposes the same promise-based APIs under `browser`.
  if (globalThis.browser?.runtime?.id && !globalThis.chrome?.runtime?.id) globalThis.chrome = globalThis.browser;

  const defaults = Object.freeze({
    enabled: true,
    language: "de",
    showInline: true,
    styleHints: true,
    groupSuggestions: true,
    fixAll: true,
    personalDictionary: [],
    ignoredRules: [],
    pausedSites: []
  });
  const booleans = ["enabled", "showInline", "styleHints", "groupSuggestions", "fixAll"];
  const languages = ["de", "en", "en-GB", "auto"];

  function hostname(value) {
    try {
      const url = new URL(value.includes("://") ? value : `https://${value}`);
      return /^https?:$/.test(url.protocol) && !url.username && !url.password
        ? url.hostname.toLowerCase().replace(/\.$/, "") : "";
    } catch {
      return "";
    }
  }

  function wordKey(value) {
    return value.trim().normalize("NFC").replace(/’/gu, "'").toLowerCase();
  }

  function validWord(value) {
    return value.length <= 100 && /^[\p{L}\p{M}][\p{L}\p{M}\d'’-]*$/u.test(value);
  }

  function strings(values) {
    return Array.isArray(values) ? values.filter(value => typeof value === "string") : [];
  }

  function normalizeLanguage(language) {
    if (language === "de-DE") return "de";
    if (language === "en-US") return "en";
    return languages.includes(language) ? language : null;
  }

  function normalize(stored) {
    return {
      enabled: stored.enabled !== false,
      showInline: stored.showInline !== false,
      styleHints: stored.styleHints !== false,
      groupSuggestions: stored.groupSuggestions !== false,
      fixAll: stored.fixAll !== false,
      language: normalizeLanguage(stored.language) ?? "de",
      personalDictionary: strings(stored.personalDictionary),
      ignoredRules: strings(stored.ignoredRules),
      pausedSites: [...new Set(strings(stored.pausedSites).map(hostname).filter(Boolean))]
    };
  }

  // Administrators set policies through chrome.storage.managed (Chromium
  // policy, Firefox policies.json). Policy values win over user settings,
  // and policy list entries cannot be removed by the user.
  async function readPolicy() {
    try {
      const managed = await chrome.storage.managed?.get(null);
      return managed && typeof managed === "object" ? managed : {};
    } catch {
      return {};
    }
  }

  function applyPolicy(settings, policy) {
    const locked = [];
    for (const key of booleans) {
      if (typeof policy[key] === "boolean") {
        settings[key] = policy[key];
        locked.push(key);
      }
    }
    const language = normalizeLanguage(policy.language);
    if (language) {
      settings.language = language;
      locked.push("language");
    }
    const lists = {
      pausedSites: strings(policy.pausedSites).map(hostname).filter(Boolean),
      ignoredRules: strings(policy.ignoredRules).map(value => value.trim().slice(0, 250)).filter(Boolean),
      organizationDictionary: strings(policy.organizationDictionary).map(word => word.trim().normalize("NFC")).filter(validWord)
    };
    settings.pausedSites = [...new Set([...lists.pausedSites, ...settings.pausedSites])];
    settings.ignoredRules = [...new Set([...lists.ignoredRules, ...settings.ignoredRules])];
    settings.organizationDictionary = lists.organizationDictionary;
    if (policy.disablePersonalDictionary === true) {
      settings.personalDictionary = [];
      locked.push("personalDictionary");
    }
    settings.engineIdleMinutes = Number.isInteger(policy.engineIdleMinutes)
      ? Math.min(Math.max(policy.engineIdleMinutes, 1), 480) : 15;
    settings.managed = { locked, pausedSites: lists.pausedSites, ignoredRules: lists.ignoredRules };
    return settings;
  }

  const readUser = async () => normalize(await chrome.storage.local.get(defaults));
  const read = async () => applyPolicy(await readUser(), await readPolicy());
  const update = async operation => {
    const result = await chrome.runtime.sendMessage({ action: "settings.update", operation });
    if (!result?.ok) throw new Error(result?.locked ? "Diese Einstellung wird von deiner Organisation verwaltet."
      : "Einstellungen konnten nicht gespeichert werden.");
    return result.settings;
  };

  globalThis.LGPSettings = { read, readUser, readPolicy, applyPolicy, update, hostname, wordKey, validWord };
})();
