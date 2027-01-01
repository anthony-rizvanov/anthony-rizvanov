/* ==========================================================================
   Felix's MacBook Pro & iPad Guide — Interactive Controller
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.FELIX_I18N;
  const PIN_HASH = "3e5a9cfc"; // Salted FNV-1a verification for PIN
  const PIN_SALT = ":rizvanov-forfelix";
  const STORAGE_UNLOCK = "felix_guide_unlocked_v1";
  const STORAGE_LANG = "felix_guide_lang_v1";
  const STORAGE_SCALE = "felix_guide_scale_v1";

  let currentLang = "en";
  let currentScaleIdx = 1; // 0=small(0.92), 1=default(1.0), 2=large(1.14), 3=xlarge(1.26)
  const SCALE_STEPS = [0.92, 1.0, 1.14, 1.26];

  let activeHwId = DATA.hwTour[0].id;
  let activeDeskId = DATA.deskTour[0].id;
  let activeTransCat = "all";
  let activeShortcutId = DATA.shortcuts[0].id;
  let activeAppTab = "m365";

  /* Cache original English DOM text/HTML/placeholders so toggling EN <-> RU is lossless */
  const enCache = {
    text: new Map(),
    html: new Map(),
    placeholder: new Map()
  };

  function captureEnglishDefaults() {
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      enCache.text.set(el, el.textContent);
    });
    document.querySelectorAll("[data-i18n-html]").forEach(function (el) {
      enCache.html.set(el, el.innerHTML);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
      enCache.placeholder.set(el, el.getAttribute("placeholder") || "");
    });
  }

  /* ========================================================================
     1. PIN Gate Logic (Remembered in Browser)
     ======================================================================== */
  function fnv1aHex(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  function isPinValid(code) {
    const clean = String(code || "").trim();
    return fnv1aHex(clean + PIN_SALT) === PIN_HASH;
  }

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch (_) {
      // Ignore private browsing storage restriction
    }
  }

  function safeStorageRemove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (_) {
      // Ignore
    }
  }

  function unlockGuide(remember) {
    const gate = document.getElementById("pinGate");
    if (gate) gate.hidden = true;
    document.body.classList.remove("gate-locked");
    if (remember) safeStorageSet(STORAGE_UNLOCK, "1");
  }

  function lockGuide() {
    safeStorageRemove(STORAGE_UNLOCK);
    const gate = document.getElementById("pinGate");
    const input = document.getElementById("pinInput");
    const err = document.getElementById("pinError");
    if (err) err.textContent = "";
    if (input) input.value = "";
    if (gate) gate.hidden = false;
    document.body.classList.add("gate-locked");
    window.scrollTo({ top: 0, behavior: "auto" });
    if (input) input.focus();
  }

  function initPinGate() {
    const gate = document.getElementById("pinGate");
    const form = document.getElementById("pinForm");
    const input = document.getElementById("pinInput");
    const err = document.getElementById("pinError");
    const clearBtn = document.getElementById("pinClearBtn");
    const backBtn = document.getElementById("pinBackBtn");
    const lockBtn = document.getElementById("lockGuideBtn");

    if (safeStorageGet(STORAGE_UNLOCK) === "1") {
      unlockGuide(false);
    }

    function attemptUnlock() {
      if (!input) return;
      if (isPinValid(input.value)) {
        if (err) err.textContent = "";
        unlockGuide(true);
      } else {
        if (err) err.textContent = DATA.ui[currentLang].pinWrong;
        input.value = "";
        input.focus();
      }
    }

    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        attemptUnlock();
      });
    }

    if (input) {
      input.addEventListener("input", function () {
        input.value = input.value.replace(/\D/g, "").slice(0, 4);
        if (err) err.textContent = "";
        if (input.value.length === 4) {
          attemptUnlock();
        }
      });
    }

    document.querySelectorAll(".pin-key[data-digit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!input || input.value.length >= 4) return;
        input.value += btn.getAttribute("data-digit");
        if (err) err.textContent = "";
        if (input.value.length === 4) {
          setTimeout(attemptUnlock, 110);
        }
      });
    });

    if (clearBtn && input) {
      clearBtn.addEventListener("click", function () {
        input.value = "";
        if (err) err.textContent = "";
        input.focus();
      });
    }

    if (backBtn && input) {
      backBtn.addEventListener("click", function () {
        input.value = input.value.slice(0, -1);
        if (err) err.textContent = "";
        input.focus();
      });
    }

    if (lockBtn) {
      lockBtn.addEventListener("click", lockGuide);
    }

    if (gate && !gate.hidden && input) {
      setTimeout(function () {
        input.focus();
      }, 60);
    }
  }

  /* ========================================================================
     2. Language Toggle (EN <-> RU)
     ======================================================================== */
  function applyLanguage(lang) {
    currentLang = lang === "ru" ? "ru" : "en";
    safeStorageSet(STORAGE_LANG, currentLang);
    document.documentElement.lang = currentLang;
    document.title = DATA.ui[currentLang].pageTitle;

    document.querySelectorAll("[data-lang-set]").forEach(function (btn) {
      const active = btn.getAttribute("data-lang-set") === currentLang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      const key = el.getAttribute("data-i18n");
      if (currentLang === "ru" && DATA.ru[key] !== undefined) {
        el.textContent = DATA.ru[key];
      } else if (enCache.text.has(el)) {
        el.textContent = enCache.text.get(el);
      }
    });

    document.querySelectorAll("[data-i18n-html]").forEach(function (el) {
      const key = el.getAttribute("data-i18n-html");
      if (currentLang === "ru" && DATA.ru[key] !== undefined) {
        el.innerHTML = DATA.ru[key];
      } else if (enCache.html.has(el)) {
        el.innerHTML = enCache.html.get(el);
      }
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
      const key = el.getAttribute("data-i18n-placeholder");
      if (currentLang === "ru" && DATA.ru[key] !== undefined) {
        el.setAttribute("placeholder", DATA.ru[key]);
      } else if (enCache.placeholder.has(el)) {
        el.setAttribute("placeholder", enCache.placeholder.get(el));
      }
    });

    // Clear stale PIN error message when switching languages
    const pinErr = document.getElementById("pinError");
    if (pinErr && pinErr.textContent) {
      pinErr.textContent = DATA.ui[currentLang].pinWrong;
    }

    // Re-render all interactive modules in the active language
    renderTour("hw", DATA.hwTour, activeHwId);
    renderTour("desk", DATA.deskTour, activeDeskId);
    renderTranslatorFilters();
    renderTranslatorList();
    renderShortcutButtons();
    renderShortcutSelection(activeShortcutId);
    updateSearchDropdown();
  }

  function initLanguageSwitch() {
    const saved = safeStorageGet(STORAGE_LANG);
    document.querySelectorAll("[data-lang-set]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyLanguage(btn.getAttribute("data-lang-set"));
      });
    });
    applyLanguage(saved === "ru" ? "ru" : "en");
  }

  /* ========================================================================
     3. Text Size Controls (A- / A / A+)
     ======================================================================== */
  function applyScale(idx) {
    currentScaleIdx = Math.max(0, Math.min(SCALE_STEPS.length - 1, idx));
    const factor = SCALE_STEPS[currentScaleIdx];
    document.documentElement.style.setProperty("--text-scale", String(factor));
    safeStorageSet(STORAGE_SCALE, String(currentScaleIdx));

    const minusBtn = document.querySelector('.size-btn[data-size-step="-1"]');
    const resetBtn = document.querySelector('.size-btn[data-size-step="0"]');
    const plusBtn = document.querySelector('.size-btn[data-size-step="1"]');
    if (minusBtn) minusBtn.classList.toggle("is-active", currentScaleIdx === 0);
    if (resetBtn) resetBtn.classList.toggle("is-active", currentScaleIdx === 1);
    if (plusBtn) plusBtn.classList.toggle("is-active", currentScaleIdx >= 2);
  }

  function initTextSizeControls() {
    const saved = parseInt(safeStorageGet(STORAGE_SCALE) || "1", 10);
    if (!Number.isNaN(saved)) applyScale(saved);

    document.querySelectorAll(".size-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const step = parseInt(btn.getAttribute("data-size-step"), 10);
        if (step === 0) {
          applyScale(1);
        } else {
          applyScale(currentScaleIdx + step);
        }
      });
    });
  }

  /* ========================================================================
     4. Section 1: Interactive Hardware & Desktop SVG Tours
     ======================================================================== */
  function renderTour(kind, items, selectedId) {
    const pillsEl = document.getElementById(kind + "Pills");
    const titleEl = document.getElementById(kind + "DetailTitle");
    const winEl = document.getElementById(kind + "DetailWin");
    const bodyEl = document.getElementById(kind + "DetailBody");
    const tipEl = document.getElementById(kind + "DetailTip");
    if (!pillsEl || !titleEl) return;

    const item = items.find(function (x) { return x.id === selectedId; }) || items[0];

    pillsEl.innerHTML = "";
    items.forEach(function (entry) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tour-pill" + (entry.id === item.id ? " is-active" : "");
      btn.textContent = entry.pill[currentLang];
      btn.setAttribute("aria-pressed", entry.id === item.id ? "true" : "false");
      btn.addEventListener("click", function () {
        if (kind === "hw") activeHwId = entry.id;
        else activeDeskId = entry.id;
        renderTour(kind, items, entry.id);
      });
      pillsEl.appendChild(btn);
    });

    document.querySelectorAll('.hotspot-group[data-tour="' + kind + '"]').forEach(function (pin) {
      const isMatch = pin.getAttribute("data-id") === item.id;
      pin.classList.toggle("is-active", isMatch);
    });

    titleEl.textContent = item.title[currentLang];
    winEl.textContent = item.win[currentLang];
    bodyEl.textContent = item.body[currentLang];
    tipEl.textContent = item.tip[currentLang];
  }

  function initSvgHotspots() {
    document.querySelectorAll(".hotspot-group").forEach(function (pin) {
      function activate() {
        const kind = pin.getAttribute("data-tour");
        const id = pin.getAttribute("data-id");
        if (kind === "hw") {
          activeHwId = id;
          renderTour("hw", DATA.hwTour, id);
        } else if (kind === "desk") {
          activeDeskId = id;
          renderTour("desk", DATA.deskTour, id);
        }
      }

      pin.addEventListener("click", activate);
      pin.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      });
    });
  }

  /* ========================================================================
     5. Section 2: Interactive Windows 11 -> Mac Translator
     ======================================================================== */
  function renderTranslatorFilters() {
    const bar = document.getElementById("translatorFilters");
    if (!bar) return;
    bar.innerHTML = "";
    DATA.translatorCategories.forEach(function (cat) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "filter-btn" + (cat.id === activeTransCat ? " is-active" : "");
      btn.textContent = cat[currentLang];
      btn.setAttribute("aria-pressed", cat.id === activeTransCat ? "true" : "false");
      btn.addEventListener("click", function () {
        activeTransCat = cat.id;
        renderTranslatorFilters();
        renderTranslatorList();
      });
      bar.appendChild(btn);
    });
  }

  function renderTranslatorList() {
    const container = document.getElementById("translatorList");
    if (!container) return;
    const labels = DATA.ui[currentLang];
    const items = DATA.translatorItems.filter(function (item) {
      return activeTransCat === "all" || item.cat === activeTransCat;
    });

    container.innerHTML = "";
    items.forEach(function (item) {
      const row = document.createElement("article");
      row.className = "translator-row" + (item.highlight ? " is-highlight" : "");

      const colWin = document.createElement("div");
      colWin.innerHTML =
        '<span class="trans-col-label">' + labels.winLabel + "</span>" +
        '<div class="trans-win"></div>';
      colWin.querySelector(".trans-win").textContent = item.win[currentLang];

      const colArrow = document.createElement("div");
      colArrow.className = "trans-arrow";
      colArrow.setAttribute("aria-hidden", "true");
      colArrow.textContent = "→";

      const colMac = document.createElement("div");
      colMac.innerHTML =
        '<span class="trans-col-label">' + labels.macLabel + "</span>" +
        '<div class="trans-mac"></div>';
      colMac.querySelector(".trans-mac").textContent = item.mac[currentLang];

      const colDesc = document.createElement("div");
      colDesc.innerHTML =
        '<span class="trans-col-label">' + labels.howLabel + "</span>" +
        '<p class="trans-desc"></p>';
      colDesc.querySelector(".trans-desc").textContent = item.desc[currentLang];

      row.appendChild(colWin);
      row.appendChild(colArrow);
      row.appendChild(colMac);
      row.appendChild(colDesc);
      container.appendChild(row);
    });
  }

  /* ========================================================================
     6. Section 3: Interactive Mac Keyboard Coach
     ======================================================================== */
  function renderShortcutButtons() {
    const wrap = document.getElementById("shortcutButtons");
    if (!wrap) return;
    wrap.innerHTML = "";
    DATA.shortcuts.forEach(function (sc) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shortcut-btn" + (sc.id === activeShortcutId ? " is-active" : "");
      btn.textContent = sc.label[currentLang];
      btn.setAttribute("aria-pressed", sc.id === activeShortcutId ? "true" : "false");
      btn.addEventListener("click", function () {
        activeShortcutId = sc.id;
        renderShortcutButtons();
        renderShortcutSelection(sc.id);
      });
      wrap.appendChild(btn);
    });
  }

  function renderShortcutSelection(id) {
    const readout = document.getElementById("keyboardReadout");
    if (!readout) return;
    const sc = DATA.shortcuts.find(function (x) { return x.id === id; }) || DATA.shortcuts[0];
    const labels = DATA.ui[currentLang];

    // Light up exact SVG keys
    document.querySelectorAll(".kb-key").forEach(function (k) {
      const keyId = k.getAttribute("data-key");
      k.classList.toggle("is-lit", sc.keys.indexOf(keyId) !== -1);
    });

    readout.innerHTML = "";
    const left = document.createElement("div");
    left.className = "readout-compare";

    const winBadge = document.createElement("span");
    winBadge.className = "readout-badge win";
    winBadge.textContent = labels.kbWinPrefix + " " + sc.win;

    const arrow = document.createElement("strong");
    arrow.textContent = "→";
    arrow.setAttribute("aria-hidden", "true");

    const macBadge = document.createElement("span");
    macBadge.className = "readout-badge mac";
    macBadge.textContent = labels.kbMacPrefix + " " + sc.mac;

    left.appendChild(winBadge);
    left.appendChild(arrow);
    left.appendChild(macBadge);

    const right = document.createElement("p");
    right.style.margin = "0";
    right.textContent = sc.tip[currentLang];

    readout.appendChild(left);
    readout.appendChild(right);
  }

  /* ========================================================================
     7. Section 5: Daily Work Apps Tabs (with Show All option)
     ======================================================================== */
  function selectAppTab(tabId) {
    activeAppTab = tabId;
    document.querySelectorAll("[data-app-tab]").forEach(function (btn) {
      const isMatch = btn.getAttribute("data-app-tab") === tabId;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-selected", isMatch ? "true" : "false");
    });

    document.querySelectorAll("[data-app-panel]").forEach(function (panel) {
      const show = tabId === "all" || panel.getAttribute("data-app-panel") === tabId;
      panel.hidden = !show;
    });
  }

  function initAppTabs() {
    document.querySelectorAll("[data-app-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectAppTab(btn.getAttribute("data-app-tab"));
      });
    });
    selectAppTab(activeAppTab);
  }

  /* ========================================================================
     8. Bilingual Live Search ("How do I...?")
     ======================================================================== */
  function buildSearchEntries() {
    const entries = [
      {
        en: "USB-C Ports, Charger, Adapter & Headphones",
        ru: "Порты USB-C, зарядка, переходник и наушники",
        metaEn: "Section 1 · Hardware Tour",
        metaRu: "Раздел 1 · Обзор корпуса",
        keywords: "usb-c thunderbolt charger power port adapter hdmi headphones зарядка порт переходник флешка",
        action: function () { activeHwId = "ports"; renderTour("hw", DATA.hwTour, "ports"); scrollToId("start"); }
      },
      {
        en: "Touch Bar (Brightness, Volume, Mute) & Touch ID",
        ru: "Touch Bar (яркость, громкость, звук) и Touch ID",
        metaEn: "Section 1 · Hardware Tour",
        metaRu: "Раздел 1 · Обзор корпуса",
        keywords: "touch bar touchid fingerprint unlock brightness volume mute sound яркость громкость звук отпечаток",
        action: function () { activeHwId = "touchbar"; renderTour("hw", DATA.hwTour, "touchbar"); scrollToId("start"); }
      },
      {
        en: "Top Menu Bar, Traffic Lights & Dock",
        ru: "Верхнее меню, цветные кнопки окна и панель Dock",
        metaEn: "Section 1 · Desktop Tour",
        metaRu: "Раздел 1 · Рабочий стол",
        keywords: "menu bar dock taskbar red yellow green close minimize quit window меню док закрыть окно",
        action: function () { activeDeskId = "lights"; renderTour("desk", DATA.deskTour, "lights"); scrollToId("start"); }
      },
      {
        en: "Windows 11 → Mac Translator (Red X vs ⌘+Q, Finder, Right-Click)",
        ru: "Переводчик Windows 11 → Mac (Красный ×, Finder, правый клик)",
        metaEn: "Section 2 · Translator",
        metaRu: "Раздел 2 · Переводчик",
        keywords: "windows 11 file explorer finder right click taskbar start menu quit close проводник правый клик выйти",
        action: function () { activeTransCat = "all"; renderTranslatorFilters(); renderTranslatorList(); scrollToId("translator"); }
      },
      {
        en: "How to Add Russian Keyboard & Switch English ↔ Russian",
        ru: "Как добавить русскую клавиатуру и переключать EN ↔ РУС",
        metaEn: "Section 3 · Russian Typing",
        metaRu: "Раздел 3 · Русская раскладка",
        keywords: "russian keyboard layout phonetic input source language switch control space русский язык раскладка фонетическая клавиатура",
        action: function () { scrollToId("russian-keyboard"); }
      },
      {
        en: "OneDrive vs. iCloud — Where My Work Files Live",
        ru: "OneDrive и iCloud — где хранятся мои рабочие файлы",
        metaEn: "Section 4 · Files & OneDrive",
        metaRu: "Раздел 4 · Файлы и OneDrive",
        keywords: "onedrive icloud cloud sync files documents folder finder path bar status bar облако файлы папки документы",
        action: function () { scrollToId("files"); }
      },
      {
        en: "Plug In & Safely Eject USB Flash Drives",
        ru: "Подключение и безопасное извлечение USB-флешек",
        metaEn: "Section 4 · General Operations",
        metaRu: "Раздел 4 · Файлы и основы",
        keywords: "usb flash drive thumb stick eject safely unplug adapter флешка извлечь безопасно диск",
        action: function () { scrollToId("files"); }
      },
      {
        en: "Microsoft 365 (Word, Excel, PowerPoint, Outlook, AutoSave, PDF)",
        ru: "Microsoft 365 (Word, Excel, PowerPoint, Outlook, AutoSave)",
        metaEn: "Section 5 · Daily Work Apps",
        metaRu: "Раздел 5 · Ежедневные программы",
        keywords: "microsoft 365 office word excel powerpoint outlook autosave save pdf ворд эксель офис сохранить",
        action: function () { selectAppTab("m365"); scrollToId("apps"); }
      },
      {
        en: "Zoom Meetings, FaceTime Video Calls & Messages (Texts)",
        ru: "Видеозвонки Zoom, FaceTime и Сообщения (SMS/iMessage)",
        metaEn: "Section 5 · Calls & Messaging",
        metaRu: "Раздел 5 · Звонки и сообщения",
        keywords: "zoom meeting facetime video call messages text sms imessage mute camera зум видеозвонок сообщения смс камера микрофон",
        action: function () { selectAppTab("calls"); scrollToId("apps"); }
      },
      {
        en: "Safari vs. Google Chrome, Grammarly, Tabs & Text Zoom",
        ru: "Safari и Google Chrome, Grammarly, вкладки и масштаб текста",
        metaEn: "Section 5 · Web Browsing",
        metaRu: "Раздел 5 · Браузеры",
        keywords: "safari chrome browser grammarly bookmarks downloads zoom text bigger tab браузер сафари хром закладки загрузки крупнее",
        action: function () { selectAppTab("web"); scrollToId("apps"); }
      },
      {
        en: "Fill Out & Sign PDFs with Built-In Preview (Free)",
        ru: "Заполнение и подпись PDF в программе Preview (бесплатно)",
        metaEn: "Section 5 · PDFs",
        metaRu: "Раздел 5 · Работа с PDF",
        keywords: "pdf preview sign signature form highlight adobe annotate подпись бланк пдф подписать",
        action: function () { selectAppTab("pdf"); scrollToId("apps"); }
      },
      {
        en: "Print & Scan on HP OfficeJet Pro 8620 Printer",
        ru: "Печать и сканирование на принтере HP OfficeJet Pro 8620",
        metaEn: "Section 5 · Printing",
        metaRu: "Раздел 5 · Печать",
        keywords: "hp officejet pro 8620 print printer airprint scan double sided color black white принтер печать распечатать скан",
        action: function () { selectAppTab("printer"); scrollToId("apps"); }
      },
      {
        en: "iPad Guide: Edit the Exact Same OneDrive Files on Mac & iPad",
        ru: "Ваш iPad: редактирование одних и тех же файлов OneDrive на Mac и iPad",
        metaEn: "Section 6 · iPad Guide",
        metaRu: "Раздел 6 · Ваш iPad",
        keywords: "ipad sync same file edit onedrive word excel gestures home swipe планшет айпад редактировать синхронизация жесты",
        action: function () { scrollToId("ipad"); }
      },
      {
        en: "Sidecar: Use Your iPad as a Wireless 2nd Monitor",
        ru: "Sidecar: iPad как второй беспроводной экран для MacBook",
        metaEn: "Section 6 · iPad Guide",
        metaRu: "Раздел 6 · Ваш iPad",
        keywords: "sidecar second monitor screen mirroring display extend ipad второй экран монитор расширить дисплей",
        action: function () { scrollToId("ipad"); }
      },
      {
        en: "AirDrop, Universal Clipboard, iPhone Scanning & Handoff",
        ru: "AirDrop, общий буфер обмена, сканирование iPhone и Handoff",
        metaEn: "Section 7 · Mac + iPad + iPhone",
        metaRu: "Раздел 7 · Mac + iPad + iPhone",
        keywords: "airdrop clipboard copy paste iphone scan document continuity camera handoff phone calls эирдроп буфер скан звонки",
        action: function () { scrollToId("ecosystem"); }
      },
      {
        en: "Don’t Panic: Force Quit Frozen App, Lost File, Reopen Tab",
        ru: "Без паники: зависла программа, потерялся файл, закрыл вкладку",
        metaEn: "Section 8 · Troubleshooting",
        metaRu: "Раздел 8 · Быстрые решения",
        keywords: "frozen force quit ctrl alt del lost file trash reopen tab sound wifi mouse scroll зависло пропал файл корзина звук",
        action: function () { scrollToId("help"); }
      },
      {
        en: "Scam & Fake Virus Pop-Up Safety Shield",
        ru: "Защита от мошенников и фальшивых окон про «вирусы»",
        metaEn: "Section 8 · Safety",
        metaRu: "Раздел 8 · Безопасность",
        keywords: "scam virus popup warning fake norton mcafee mackeeper xprotect security вирус мошенники окно антивирус безопасность",
        action: function () { scrollToId("help"); }
      },
      {
        en: "Printable 1-Page Desk Cheat Sheet",
        ru: "Шпаргалка на 1 страницу для печати рядом с ноутбуком",
        metaEn: "Section 9 · Print Sheet",
        metaRu: "Раздел 9 · Печать шпаргалки",
        keywords: "print cheat sheet one page summary fridge desk shortcuts шпаргалка распечатать памятка 1 страница",
        action: function () { scrollToId("cheatsheet"); }
      }
    ];

    // Also include all 15 interactive Keyboard Coach shortcuts directly in search!
    DATA.shortcuts.forEach(function (sc) {
      entries.push({
        en: "Shortcut: " + sc.label.en + " (" + sc.mac + ")",
        ru: "Клавиши: " + sc.label.ru + " (" + sc.mac + ")",
        metaEn: "Section 3 · Keyboard Coach (Old: " + sc.win + ")",
        metaRu: "Раздел 3 · Клавиатура (Windows: " + sc.win + ")",
        keywords: (sc.label.en + " " + sc.label.ru + " " + sc.win + " " + sc.mac + " " + sc.tip.en + " " + sc.tip.ru).toLowerCase(),
        action: function () {
          activeShortcutId = sc.id;
          renderShortcutButtons();
          renderShortcutSelection(sc.id);
          scrollToId("keyboard");
        }
      });
    });

    return entries;
  }

  const SEARCH_INDEX = buildSearchEntries();

  function scrollToId(id) {
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function updateSearchDropdown() {
    const input = document.getElementById("guideSearch");
    const box = document.getElementById("searchResults");
    const clearBtn = document.getElementById("searchClear");
    if (!input || !box) return;

    const q = input.value.trim().toLowerCase();
    if (clearBtn) clearBtn.hidden = q.length === 0;

    if (q.length < 1) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }

    const terms = q.split(/\s+/).filter(Boolean);
    const matches = SEARCH_INDEX.filter(function (entry) {
      const hay = (entry.en + " " + entry.ru + " " + entry.keywords).toLowerCase();
      return terms.every(function (t) { return hay.indexOf(t) !== -1; });
    }).slice(0, 8);

    box.innerHTML = "";
    if (matches.length === 0) {
      const empty = document.createElement("div");
      empty.className = "search-empty";
      empty.textContent = DATA.ui[currentLang].searchEmpty;
      box.appendChild(empty);
    } else {
      matches.forEach(function (item) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "search-result-item";

        const title = document.createElement("span");
        title.className = "search-result-title";
        title.textContent = currentLang === "ru" ? item.ru : item.en;

        const meta = document.createElement("span");
        meta.className = "search-result-meta";
        meta.textContent = currentLang === "ru" ? item.metaRu : item.metaEn;

        btn.appendChild(title);
        btn.appendChild(meta);
        btn.addEventListener("click", function () {
          box.hidden = true;
          item.action();
        });
        box.appendChild(btn);
      });
    }
    box.hidden = false;
  }

  function initSearch() {
    const input = document.getElementById("guideSearch");
    const box = document.getElementById("searchResults");
    const clearBtn = document.getElementById("searchClear");
    if (!input || !box) return;

    input.addEventListener("input", updateSearchDropdown);
    input.addEventListener("focus", function () {
      if (input.value.trim().length > 0) updateSearchDropdown();
    });

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        input.value = "";
        updateSearchDropdown();
        input.focus();
      });
    }

    document.addEventListener("click", function (e) {
      if (!e.target.closest(".topbar-search")) {
        box.hidden = true;
      }
    });

    input.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        box.hidden = true;
        input.blur();
      }
    });
  }

  /* ========================================================================
     9. Mobile Sidebar Drawer, Scroll-Spy & Print Buttons
     ======================================================================== */
  function initNavigationAndPrint() {
    const toggle = document.getElementById("menuToggle");
    const sidebar = document.getElementById("sidebarNav");
    const backdrop = document.getElementById("sidebarBackdrop");

    function closeDrawer() {
      if (sidebar) sidebar.classList.remove("is-open");
      if (backdrop) backdrop.classList.remove("is-open");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
    }

    if (toggle && sidebar) {
      toggle.addEventListener("click", function () {
        const open = sidebar.classList.toggle("is-open");
        if (backdrop) backdrop.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }

    if (backdrop) {
      backdrop.addEventListener("click", closeDrawer);
    }

    document.querySelectorAll(".toc-link, .sidebar-panic").forEach(function (link) {
      link.addEventListener("click", closeDrawer);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeDrawer();
    });

    // Print buttons
    ["topPrintBtn", "mainPrintBtn"].forEach(function (id) {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener("click", function () {
          window.print();
        });
      }
    });

    // Scroll spy for sidebar links
    const tocLinks = Array.from(document.querySelectorAll(".toc-link"));
    const sections = tocLinks
      .map(function (a) {
        const id = a.getAttribute("href").slice(1);
        return document.getElementById(id);
      })
      .filter(Boolean);

    if ("IntersectionObserver" in window && sections.length) {
      const observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              const id = entry.target.id;
              tocLinks.forEach(function (link) {
                link.classList.toggle("is-active", link.getAttribute("href") === "#" + id);
              });
            }
          });
        },
        { rootMargin: "-18% 0px -70% 0px", threshold: 0 }
      );
      sections.forEach(function (sec) { observer.observe(sec); });
      window.addEventListener("scroll", function () {
        if (window.scrollY < 160) {
          tocLinks.forEach(function (link) {
            link.classList.toggle("is-active", link.getAttribute("href") === "#start");
          });
        }
      }, { passive: true });
    }
  }

  /* ========================================================================
     Bootstrap Everything
     ======================================================================== */
  document.addEventListener("DOMContentLoaded", function () {
    captureEnglishDefaults();
    initPinGate();
    initTextSizeControls();
    initSvgHotspots();
    initAppTabs();
    initSearch();
    initNavigationAndPrint();
    initLanguageSwitch(); // Also renders initial tours, translator & keyboard coach
  });
})();
