(() => {
  "use strict";

  // Copy the public Website ID (not an API key) from Umami Cloud Settings.
  const SITE_ID = "0a8804c5-8cb4-4bc9-9ced-2ff2036b5705";
  const HOST = "bluehorror.com";
  const CLOUD_SCRIPT = "https://cloud.umami.is/script.js";
  const CLOUD_LOGIN = "https://cloud.umami.is/login";
  const CONSENT = "portfolio-analytics-consent";
  const OWNER_EXCLUDED = "portfolio-analytics-owner-excluded";
  const PAGES = new Set([
    "/", "/about.html", "/archive.html", "/work-connected.html", "/work-data-science.html",
    "/work-family-ai.html", "/work-gwa2.html", "/work-gwd.html", "/work-tizen-phone.html",
  ]);
  // Exact public hosts only; never transmit the actual received referrer string.
  const SOURCE_GROUPS = [
    ["www.google.com", "google.com", "www.google.co.kr", "google.co.kr"],
    ["search.naver.com", "naver.com", "www.naver.com", "m.search.naver.com"],
    ["www.bing.com", "bing.com"],
    ["duckduckgo.com", "www.duckduckgo.com"],
    ["www.daum.net", "daum.net", "search.daum.net"],
    ["www.linkedin.com", "linkedin.com", "kr.linkedin.com", "lnkd.in"],
    ["github.com", "www.github.com"],
    ["www.youtube.com", "youtube.com", "youtu.be", "m.youtube.com"],
    ["www.facebook.com", "facebook.com", "m.facebook.com", "l.facebook.com"],
    ["www.instagram.com", "instagram.com", "l.instagram.com"],
    ["x.com", "www.x.com", "twitter.com", "www.twitter.com", "t.co"],
    ["www.reddit.com", "reddit.com", "old.reddit.com"],
  ];
  const canonicalPath = () => location.pathname === "/index.html" ? "/" : location.pathname;
  const isProductionPage = () => location.origin === `https://${HOST}` &&
    PAGES.has(canonicalPath()) && window.top === window;
  const configured = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(SITE_ID);
  const privacySignal = () => navigator.globalPrivacyControl === true ||
    [navigator.doNotTrack, window.doNotTrack, navigator.msDoNotTrack].some((value) =>
      value === 1 || value === "1" || value === "yes");

  let storageError = false;
  const readPreference = (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      storageError = true;
      return null;
    }
  };
  const writePreference = (key, value) => {
    try {
      window.localStorage.setItem(key, value);
    } catch (_) {
      storageError = true;
    }
  };
  const preference = () => readPreference(CONSENT);
  const ownerExcluded = () => readPreference(OWNER_EXCLUDED) === "1";
  const canSend = () => configured && isProductionPage() && !privacySignal() &&
    !ownerExcluded() && preference() === "granted" && !storageError;

  const safeReferrer = () => {
    try {
      const source = new URL(document.referrer);
      if (source.protocol !== "https:" || source.username || source.password || source.port) return "";
      const allowed = SOURCE_GROUPS.find((group) => group.includes(source.hostname));
      return allowed ? `https://${allowed[0]}/` : "";
    } catch (_) {
      return "";
    }
  };

  let trackerRequested = false;
  let pendingPageview = null;
  const startAnalytics = () => {
    if (trackerRequested || !canSend()) return;
    // Do not fetch a tracker on a prerendered page before the visit is activated.
    if (document.prerendering) return;
    trackerRequested = true;

    // Secondary guard: only the one site-initiated pageview may pass the tracker.
    window.portfolioAnalyticsBeforeSend = (type, payload) => {
      const expected = pendingPageview;
      if (type !== "event" || !expected || !payload || !canSend() ||
          Object.keys(payload).length !== Object.keys(expected).length ||
          Object.keys(expected).some((key) => payload[key] !== expected[key])) return false;
      pendingPageview = null;
      return expected;
    };

    const tracker = document.createElement("script");
    tracker.async = true;
    tracker.referrerPolicy = "no-referrer";
    tracker.crossOrigin = "anonymous";
    tracker.dataset.websiteId = SITE_ID;
    tracker.dataset.domains = HOST;
    tracker.dataset.autoTrack = "false";
    tracker.dataset.autoPageview = "false";
    tracker.dataset.fetchCredentials = "omit";
    tracker.dataset.doNotTrack = "true";
    tracker.dataset.excludeSearch = "true";
    tracker.dataset.excludeHash = "true";
    tracker.dataset.beforeSend = "portfolioAnalyticsBeforeSend";
    tracker.addEventListener("load", () => {
      if (!canSend() || typeof window.umami?.track !== "function") return;
      // Do not spread SDK defaults: they can contain title, full URLs and device data.
      const payload = { website: SITE_ID, hostname: HOST, url: canonicalPath(), referrer: safeReferrer() };
      pendingPageview = payload;
      Promise.resolve(window.umami.track(() => ({ ...payload }))).catch(() => {});
    }, { once: true });
    tracker.src = CLOUD_SCRIPT;
    document.head.append(tracker);
  };

  const COPY = {
    en: {
      privacy: "Privacy settings",
      privacyChoice: "Privacy settings · optional analytics",
      purpose: "With your permission, Umami Cloud counts which portfolio pages are visited and which major sites referred visitors. Analytics is off until you enable it.",
      scope: "No analytics cookies are used. We don’t send account IDs, clicks, input values, recordings, page titles, full referrers, or URL parameters or fragments. Umami processes your IP address and browser User-Agent to estimate anonymous visits and classify devices. Your choice stays in this browser.",
      inactive: "Analytics is unavailable on this page. This page sends no analytics data.",
      signal: "This browser’s privacy signal keeps analytics off.",
      storage: "Browser storage is unavailable. Analytics stays off.",
      excluded: "Analytics is excluded in this browser.",
      granted: "Analytics is enabled in this browser.",
      denied: "Analytics is off in this browser.",
      undecided: "Analytics is off. You can choose whether to enable it.",
      enable: "Enable analytics",
      decline: "Keep analytics off",
      revoke: "Turn analytics off",
      close: "Close",
      owner: "Site statistics",
      ownerOptOut: "Exclude visits from this browser",
      ownerHint: "Exclusion stays in this browser and prevents future counting; it does not remove past views. The shortcut is not a login.",
      ownerStorage: "Browser storage is unavailable. Exclusion cannot be saved; analytics stays off.",
      ownerOn: "Tracking is configured; cloud sign-in is required to view reports.",
      ownerOff: "Tracking is not configured. This site sends no analytics data.",
      ownerMetrics: "Counts reflect consenting traffic, not every visitor. Check the report range and time zone; a reporting delay is not zero traffic.",
      login: "Sign in to Umami Cloud ↗",
    },
    ko: {
      privacy: "개인정보 설정",
      privacyChoice: "개인정보 설정 · 선택형 방문 통계",
      purpose: "동의하면 Umami Cloud에서 포트폴리오의 페이지 조회와 주요 유입 사이트를 집계합니다. 동의하기 전에는 방문 통계를 수집하지 않습니다.",
      scope: "분석 쿠키를 사용하지 않습니다. 계정 ID, 클릭, 입력값, 화면 녹화, 페이지 제목, 전체 유입 주소, URL 매개변수와 # 뒤의 주소는 보내지 않습니다. Umami는 익명 방문 수를 추정하고 기기 유형을 분류하기 위해 IP 주소와 브라우저 User-Agent를 처리합니다. 선택은 이 브라우저에 저장됩니다.",
      inactive: "이 페이지에서는 방문 통계를 사용할 수 없으며 분석 데이터를 보내지 않습니다.",
      signal: "브라우저의 개인정보 보호 신호에 따라 방문 통계가 꺼져 있습니다.",
      storage: "브라우저에 설정을 저장할 수 없어 방문 통계가 꺼져 있습니다.",
      excluded: "이 브라우저의 방문은 집계에서 제외됩니다.",
      granted: "이 브라우저에서 방문 통계가 켜져 있습니다.",
      denied: "이 브라우저에서 방문 통계가 꺼져 있습니다.",
      undecided: "방문 통계가 꺼져 있습니다. 원할 때만 켤 수 있습니다.",
      enable: "방문 통계 켜기",
      decline: "꺼진 상태 유지",
      revoke: "방문 통계 끄기",
      close: "닫기",
      owner: "사이트 통계",
      ownerOptOut: "이 브라우저의 방문을 집계에서 제외",
      ownerHint: "제외 설정은 이 브라우저에 저장되며 이후 방문에 적용됩니다. 이미 기록된 조회는 지우지 않습니다. 이 단축키는 로그인 기능이 아닙니다.",
      ownerStorage: "브라우저에 제외 설정을 저장할 수 없습니다. 방문 통계는 꺼져 있습니다.",
      ownerOn: "방문 통계가 설정되었습니다. 보고서를 보려면 클라우드에 로그인하세요.",
      ownerOff: "방문 통계가 설정되지 않았습니다. 이 사이트는 분석 데이터를 보내지 않습니다.",
      ownerMetrics: "보고서 수치는 동의한 방문만 반영합니다. 조회 기간과 시간대를 확인하세요. 집계가 늦다고 방문이 없었다는 뜻은 아닙니다.",
      login: "Umami Cloud 로그인 ↗",
    },
  };

  const footer = document.querySelector(".footer-meta");
  const copyright = footer?.querySelector("[data-current-year]")?.parentElement;
  if (!footer || !copyright) return;
  const create = (tag, attributes, parent) => {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    parent?.append(node);
    return node;
  };
  const privacyControl = create("button", {
    type: "button", "data-privacy-control": "", "aria-haspopup": "dialog",
  }, footer);

  const dialog = (kind) => {
    const id = `portfolio-${kind}`;
    const panel = create("dialog", { id, class: "portfolio-privacy-dialog", "aria-labelledby": `${id}-title` }, document.body);
    const title = create("h2", { id: `${id}-title` }, panel);
    const actions = create("div", { class: "portfolio-privacy-actions" }, panel);
    const close = create("button", { type: "button", autofocus: "" }, actions);
    close.addEventListener("click", () => panel.close());
    panel.addEventListener("click", (event) => {
      if (event.target !== panel) return;
      const bounds = panel.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) panel.close();
    });
    const add = (tag, attributes = {}) => {
      const element = create(tag, attributes);
      actions.before(element);
      return element;
    };
    return { panel, title, actions, close, add };
  };

  const privacy = dialog("privacy");
  privacy.panel.dataset.privacyDialog = "";
  privacyControl.setAttribute("aria-controls", privacy.panel.id);
  const purpose = privacy.add("p");
  const scope = privacy.add("p");
  const privacyStatus = privacy.add("p", { role: "status" });
  const enable = create("button", { type: "button", "data-analytics-consent": "" });
  const decline = create("button", { type: "button", "data-analytics-decline": "" });
  privacy.close.before(enable, decline);
  let owner;

  const render = () => {
    const lang = document.documentElement.dataset.lang === "ko" ? "ko" : "en";
    const copy = COPY[lang];
    const current = preference();
    const excluded = ownerExcluded();
    const activePage = configured && isProductionPage();
    const signal = privacySignal();
    const state = !activePage ? "inactive" : signal ? "signal" : storageError ? "storage" :
      excluded ? "excluded" : current === "granted" ? "granted" : current === "denied" ? "denied" : "undecided";
    privacyControl.textContent = copy[state === "undecided" ? "privacyChoice" : "privacy"];
    privacy.panel.lang = lang;
    privacy.title.textContent = copy.privacy;
    purpose.textContent = copy.purpose;
    scope.textContent = copy.scope;
    privacyStatus.textContent = copy[state];
    privacyStatus.dataset.analyticsState = state;
    enable.textContent = copy.enable;
    decline.textContent = copy[current === "granted" ? "revoke" : "decline"];
    enable.disabled = state !== "undecided" && state !== "denied";
    decline.disabled = storageError || (current !== "granted" && state !== "undecided");
    enable.hidden = !activePage;
    decline.hidden = !activePage && current !== "granted";
    privacy.close.textContent = copy.close;
    if (!owner) return;
    owner.panel.lang = lang;
    owner.title.textContent = copy.owner;
    owner.labelText.textContent = copy.ownerOptOut;
    owner.checkbox.checked = excluded;
    owner.checkbox.disabled = storageError;
    owner.hint.textContent = copy[storageError ? "ownerStorage" : "ownerHint"];
    owner.status.textContent = copy[configured ? "ownerOn" : "ownerOff"];
    owner.metrics.textContent = copy.ownerMetrics;
    owner.login.textContent = copy.login;
    owner.close.textContent = copy.close;
  };

  privacyControl.addEventListener("click", () => {
    if (typeof privacy.panel.showModal === "function") privacy.panel.showModal();
  });
  enable.addEventListener("click", () => {
    writePreference(CONSENT, "granted");
    render();
    privacy.close.focus();
    startAnalytics();
  });
  decline.addEventListener("click", () => {
    writePreference(CONSENT, "denied");
    render();
    privacy.close.focus();
  });

  const toggleOwner = () => {
    if (privacy.panel.open || typeof privacy.panel.showModal !== "function") return;
    if (!owner) {
      owner = dialog("owner");
      owner.panel.dataset.ownerMenu = "";
      owner.status = owner.add("p");
      const label = owner.add("label");
      owner.checkbox = create("input", { type: "checkbox", "data-owner-opt-out": "" }, label);
      owner.labelText = create("span", {}, label);
      owner.hint = owner.add("p", { id: "portfolio-owner-exclusion-hint" });
      owner.checkbox.setAttribute("aria-describedby", owner.hint.id);
      owner.metrics = owner.add("p");
      owner.login = create("a", {
        href: CLOUD_LOGIN, target: "_blank", rel: "noopener noreferrer", referrerpolicy: "no-referrer",
        "data-owner-login": "",
      });
      owner.close.before(owner.login);
      owner.checkbox.addEventListener("change", () => {
        writePreference(OWNER_EXCLUDED, owner.checkbox.checked ? "1" : "0");
        render();
        startAnalytics();
      });
    }
    render();
    if (owner.panel.open) owner.panel.close();
    else owner.panel.showModal();
  };
  const editable = (target) => target instanceof Element &&
    (target.isContentEditable || !!target.closest("input, textarea, select, [role='textbox']"));
  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.repeat || event.isComposing || editable(event.target) ||
        !event.ctrlKey || !event.altKey || !event.shiftKey || event.metaKey || event.code !== "KeyS") return;
    event.preventDefault();
    toggleOwner();
  });
  let taps = [];
  copyright.addEventListener("click", () => {
    const now = performance.now();
    taps = [...taps.filter((time) => now - time <= 2000), now];
    if (taps.length >= 5) {
      taps = [];
      toggleOwner();
    }
  });

  document.addEventListener("portfolio:language", render);
  // Updates visible status across tabs. Consent is applied to subsequent page loads;
  // a preference changed in another tab doesn't start tracking this already open page.
  window.addEventListener("storage", (event) => {
    if (event.key === CONSENT || event.key === OWNER_EXCLUDED || event.key === null) render();
  });
  document.addEventListener("prerenderingchange", startAnalytics, { once: true });
  render();
  startAnalytics();
})();
