// DressUp Main Interactive Application Controller
// Connects all 7 wireframes, 6-Layer Mannequin Studio, 4-Step Engine & Local Persistence

window.DressUpApp = (function () {
  const D = window.DRESSUP_DATA;
  const Engine = window.DressUpEngine;

  const STORAGE_KEYS = {
    CUSTOM_ITEMS: "dressup_custom_wardrobe_v1",
    SAVED_OUTFITS: "dressup_saved_outfits_v1",
    MARKET_POSTS: "dressup_custom_market_v1",
    USER_AUTH: "dressup_user_auth_v1",
    USER_ACCOUNTS: "dressup_user_accounts_v1",
    MANNEQUIN_PREFS: "dressup_mannequin_prefs_v1",
    REVIEWS: "dressup_customer_reviews_v1",
    ACTIVITIES: "dressup_activity_regs_v1",
    MARKET_CHATS: "dressup_market_chats_v1",
    ANON_FEEDBACK: "dressup_anon_feedback_v1"
  };

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Category filter bar icons (matching Sketch: ALL, Áo, Áo khoác, Quần, Váy, Giày dép, Phụ kiện)
  const CATEGORIES = [
    { key: "ALL", label: "ALL", full: "Tất cả", icon: "grid" },
    { key: "Áo", label: "Áo", full: "Áo", icon: "shirt" },
    { key: "Áo khoác", label: "Khoác", full: "Áo khoác", icon: "layers" },
    { key: "Quần", label: "Quần", full: "Quần", icon: "columns" },
    { key: "Váy", label: "Váy", full: "Váy & Đầm", icon: "sparkles" },
    { key: "Giày dép", label: "Giày", full: "Giày dép", icon: "footprints" },
    { key: "Phụ kiện", label: "Phụ kiện", full: "Phụ kiện", icon: "shopping-bag" }
  ];

  const PAGE_IDS = ["studio", "market", "community", "about-us"];

  // App State
  const state = {
    activePage: "studio",
    activeTab: "items", // items | outfits | shop
    wardrobeCategory: "ALL",
    mobileWardrobeExpanded: false,
    mannequin: {
      gender: "Nữ",
      skinTone: "#514B5C", // Muted Plum Velvet Tailor Form default
      displayMode: "stand", // 'stand' (Khung ma-nơ-canh) | 'flatlay' (Chỉ xếp đồ)
      tuckMode: "tucked" // 'tucked' (Sơ vin) | 'untucked' (Thả áo đồng bộ eo)
    },
    builder: {
      top: null,
      outer: null,
      bottom: null,
      dress: null,
      shoes: null,
      accessories: []
    },
    heroLookbookIdx: 0,
    sugFilters: {
      gender: "Nữ",
      weather: "Nóng",
      occasion: "Đi học",
      style: "Năng động"
    },
    sugResult: null,
    sugIdx: 0,
    marketSort: "default",
    marketType: "all",
    marketCategory: "all",
    marketVisibleCount: 24,
    activeChatPostId: null,
    user: null,
    authMode: "signin",
    pendingAfterAuth: null,
    pendingConfirmCb: null,
    uploadedItemDataUrl: null,
    uploadedMarketDataUrl: null
  };

  // Safe localStorage helpers
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
  function saveJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch { /* storage full */ }
  }

  function getFullWardrobe() {
    const custom = loadJSON(STORAGE_KEYS.CUSTOM_ITEMS, []);
    return [...custom, ...D.wardrobe];
  }

  function getSavedOutfits() {
    return loadJSON(STORAGE_KEYS.SAVED_OUTFITS, []);
  }

  function getFullMarketplace() {
    const custom = loadJSON(STORAGE_KEYS.MARKET_POSTS, []);
    return [...custom, ...D.marketplace];
  }

  function findItemById(id) {
    if (!id || id === "Không") return null;
    return getFullWardrobe().find(i => i.id.toUpperCase() === id.trim().toUpperCase()) || null;
  }

  // Toast Notification (Uses exact DOCX copywriting!)
  function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    const isErr = type === "error";
    toast.className = `du-toast-enter du-glass-modal pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs sm:text-sm font-semibold ${
      isErr ? "border-red-300/80 text-red-900" : "border-[#B9DDCE]/85 text-[#514B5C]"
    }`;
    toast.innerHTML = `
      <span class="w-2.5 h-2.5 rounded-full shrink-0 ${isErr ? "bg-red-500" : "bg-[#B9DDCE] ring-2 ring-[#2C5E4F]/30"}"></span>
      <span>${message}</span>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 200ms ease";
      setTimeout(() => toast.remove(), 220);
    }, 3200);
  }

  // Confirmation Dialog
  function openConfirm(message, onConfirm) {
    state.pendingConfirmCb = onConfirm;
    document.getElementById("confirm-modal-message").textContent = message;
    document.getElementById("confirm-modal").classList.remove("hidden");
  }

  function resolveConfirm(confirmed) {
    document.getElementById("confirm-modal").classList.add("hidden");
    const cb = state.pendingConfirmCb;
    state.pendingConfirmCb = null;
    if (confirmed && typeof cb === "function") cb();
  }

  // Boutique Tailor's Dress Form Stand SVG (No uncanny face/arms/toes, modeled after studio dress form)
  function buildMannequinSVG(gender, bustColor) {
    const isMale = gender === "Nam";
    const fillMain = bustColor || "#514B5C";
    const isLight = fillMain === "#EFE8DC" || fillMain === "#FFF9F5";
    const seamStroke = isLight ? "rgba(81,75,92,0.16)" : "rgba(255,255,255,0.16)";
    const highlight = isLight ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.10)";
    const poleFill = "url(#duBrassPole)";
    const baseFill = "url(#duBrassBase)";

    // Tailor bust torso curves matched smoothly inside garment shoulders & high waist
    const bustPath = isMale
      ? "M231 156 L231 171 C215 180 196 190 192 203 C188 215 194 246 199 276 C203 308 205 350 201 398 C199 410 214 416 250 416 C286 416 301 410 299 398 C295 350 297 308 301 276 C306 246 312 215 308 203 C304 190 285 180 269 171 L269 156 Z"
      : "M235 156 L235 171 C223 180 209 191 206 203 C203 215 208 247 213 275 C218 303 219 318 216 338 C210 368 202 394 203 406 C205 414 219 418 250 418 C281 418 295 414 297 406 C298 394 290 368 284 338 C281 318 282 303 287 275 C292 247 297 215 294 203 C291 191 277 180 265 171 L265 156 Z";

    return `
      <svg class="layer-mannequin" viewBox="0 0 500 1000" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="duBrassPole" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#9A7B4F"/>
            <stop offset="45%" stop-color="#DFC496"/>
            <stop offset="100%" stop-color="#876A41"/>
          </linearGradient>
          <linearGradient id="duBrassBase" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#C8A977"/>
            <stop offset="50%" stop-color="#DFC496"/>
            <stop offset="100%" stop-color="#8D7045"/>
          </linearGradient>
          <linearGradient id="duBustGrad" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stop-color="${fillMain}"/>
            <stop offset="100%" stop-color="#332E3C" stop-opacity="${isLight ? '0.08' : '0.45'}"/>
          </linearGradient>
        </defs>

        <!-- Studio Pedestal Shadow -->
        <ellipse cx="250" cy="954" rx="108" ry="15" fill="rgba(81,75,92,0.09)"/>

        <!-- Turned Wood / Brushed Brass Stand Pole & Floor Base -->
        <ellipse cx="250" cy="946" rx="82" ry="17" fill="${baseFill}"/>
        <ellipse cx="250" cy="942" rx="74" ry="12" fill="rgba(255,255,255,0.22)"/>
        <rect x="244" y="414" width="12" height="530" rx="4" fill="${poleFill}"/>

        <!-- Tailor's Torso Dress Form -->
        <path d="${bustPath}" fill="${fillMain}"/>
        <path d="${bustPath}" fill="url(#duBustGrad)"/>

        <!-- Subtle Couture Center & Princess Seam Lines -->
        <line x1="250" y1="164" x2="250" y2="414" stroke="${seamStroke}" stroke-width="1.5"/>
        <path d="M225 178 Q232 276 218 412" stroke="${seamStroke}" stroke-width="1.2" stroke-dasharray="4 4"/>
        <path d="M275 178 Q268 276 282 412" stroke="${seamStroke}" stroke-width="1.2" stroke-dasharray="4 4"/>
        <path d="M210 322 Q250 329 290 322" stroke="${seamStroke}" stroke-width="1.2"/>

        <!-- Sculpted Satin Highlight on Chest -->
        <ellipse cx="232" cy="240" rx="15" ry="36" fill="${highlight}" opacity="0.5"/>

        <!-- Top Brass Collar Ring & Finial Knob -->
        <rect x="230" y="147" width="40" height="10" rx="5" fill="${baseFill}"/>
        <rect x="246" y="130" width="8" height="19" fill="${poleFill}"/>
        <circle cx="250" cy="122" r="9.5" fill="${baseFill}"/>
        <circle cx="247" cy="119" r="3" fill="rgba(255,255,255,0.45)"/>
      </svg>
    `;
  }

  // Per-item anthropometric anchor calibration (measured from cutout PNG ratios, collar seams & waistlines)
  const GARMENT_FIT_MAP = {
    // Tops: slim croptops & tanks hug upper torso; shirts & hoodies align by collar/hood height
    AO_001: { top: "16.0%", width: "49%", height: "25.8%" },
    AO_002: { top: "16.0%", width: "47%", height: "25.5%" },
    AO_003: { top: "14.8%", width: "45.5%", height: "26.2%" },
    AO_004: { top: "14.8%", width: "44.5%", height: "25.5%" },
    AO_005: { top: "14.8%", width: "46.5%", height: "26.0%" },
    AO_006: { top: "14.8%", width: "45%", height: "25.8%" },
    AO_007: { top: "14.8%", width: "40%", height: "25.5%" },
    AO_008: { top: "15.5%", width: "26.5%", height: "24.8%" },
    AO_009: { top: "14.8%", width: "25%", height: "19.0%" },
    AO_010: { top: "16.0%", width: "45.5%", height: "27.8%" },
    AO_011: { top: "15.4%", width: "41.5%", height: "18.2%" },
    AO_012: { top: "15.5%", width: "48%", height: "26.2%" },
    AO_013: { top: "15.0%", width: "47%", height: "26.5%" },
    AO_014: { top: "13.6%", width: "49%", height: "27.5%" },
    AO_015: { top: "13.6%", width: "48%", height: "27.8%" },
    // Outerwear
    AK_001: { top: "14.2%", width: "53.5%", height: "25.2%" },
    AK_002: { top: "14.4%", width: "53%", height: "27.5%" },
    AK_003: { top: "14.2%", width: "55%", height: "29.5%" },
    AK_004: { top: "14.6%", width: "54%", height: "27.0%" },
    AK_005: { top: "14.6%", width: "52.5%", height: "25.2%" },
    AK_006: { top: "13.2%", width: "57%", height: "32.5%" },
    AK_007: { top: "14.6%", width: "53%", height: "26.5%" },
    AK_008: { top: "14.4%", width: "53%", height: "28.5%" },
    AK_009: { top: "15.0%", width: "51%", height: "27.0%" },
    AK_010: { top: "14.6%", width: "55.5%", height: "24.5%" },
    // Bottoms: anchored at natural Dress Form waist & reaching ankle/shoe collar
    QU_001: { top: "33.5%", width: "49.5%", height: "54.0%" },
    QU_002: { top: "33.5%", width: "44.5%", height: "54.0%" },
    QU_003: { top: "33.5%", width: "42.5%", height: "54.0%" },
    QU_004: { top: "33.6%", width: "35.5%", height: "54.0%" },
    QU_005: { top: "33.8%", width: "38.0%", height: "53.5%" },
    QU_006: { top: "32.8%", width: "35%", height: "17.5%" },
    QU_007: { top: "33.8%", width: "41%", height: "28.5%" },
    QU_008: { top: "33.8%", width: "36%", height: "17.8%" },
    QU_009: { top: "33.6%", width: "36%", height: "16.8%" },
    QU_0010: { top: "33.5%", width: "47.5%", height: "54.0%" },
    VA_001: { top: "32.8%", width: "35%", height: "16.5%" },
    VA_002: { top: "33.0%", width: "45%", height: "44.0%" },
    VA_007: { top: "32.8%", width: "35%", height: "16.8%" },
    VA_008: { top: "33.0%", width: "48%", height: "43.0%" },
    // Dresses: top-anchored at shoulders/collar with proportional bodice coverage
    VA_003: { top: "15.5%", width: "42%", height: "50.0%" },
    VA_004: { top: "15.5%", width: "46%", height: "47.0%" },
    VA_005: { top: "14.6%", width: "46.5%", height: "46.5%" },
    VA_006: { top: "14.6%", width: "44%", height: "50.0%" },
    VA_009: { top: "15.5%", width: "46%", height: "46.0%" },
    VA_0010: { top: "16.0%", width: "40%", height: "54.0%" },
    // Necklaces aligned to collar ring
    PK_008: { top: "15.3%", width: "10.5%", height: "6.5%" }
  };

  // Measured garment torso-waist / bottom-waistband stage width (%) for automatic waistline sync
  const WAIST_WIDTH_PCT = {
    AO_001: 24.5, AO_002: 22.8, AO_003: 25.0, AO_004: 24.8, AO_005: 25.0,
    AO_006: 25.0, AO_007: 24.0, AO_008: 24.3, AO_009: 21.7, AO_010: 22.8,
    AO_011: 21.9, AO_012: 26.5, AO_013: 27.0, AO_014: 27.8, AO_015: 27.5,
    QU_001: 26.2, QU_002: 24.1, QU_003: 25.1, QU_004: 24.3, QU_005: 23.8,
    QU_006: 21.6, QU_007: 20.2, QU_008: 19.7, QU_009: 19.0, QU_0010: 22.8,
    VA_001: 20.5, VA_002: 19.8, VA_007: 19.3, VA_008: 18.1
  };
  const UN_TUCKABLE_TOP_IDS = ["AO_009", "AO_010", "AO_011", "AO_012", "AO_013", "AO_014", "AO_015"];
  const LONG_SLEEVE_TUCK_IDS = ["AO_001", "AO_003", "AO_004", "AO_005"];

  function canTopBeTucked(topItem, outfit) {
    if (!topItem || !outfit || !outfit.bottom || outfit.dress) return false;
    if (outfit.outer) return false;
    if (UN_TUCKABLE_TOP_IDS.includes(topItem.id.toUpperCase())) return false;
    return state.mannequin.tuckMode === "tucked";
  }

  function getLayerStyleAttr(item, outfit) {
    if (!item || !item.id) return "";
    // Flatlay uses responsive CSS coordinates for shoes; otherwise apply exact calibrated fit
    if (state.mannequin.displayMode === "flatlay" && item.slot === "shoes") return "";
    const iid = item.id.toUpperCase();
    const bottomItem = outfit ? outfit.bottom : null;

    // Tall boots worn under long/flare trousers: hide upper calf shaft inside pant legs even if shoe uses CSS class defaults
    if (iid === "GI_008" && bottomItem && bottomItem.fitPose === "long-pants" && !outfit.dress) {
      return `style="clip-path:inset(64% 0 0 0);"`;
    }

    const fit = GARMENT_FIT_MAP[iid];
    if (!fit) return "";
    let topVal = fit.top;
    const styles = [];
    const outerItem = outfit ? outfit.outer : null;
    const topItem = outfit ? outfit.top : null;
    const tucked = canTopBeTucked(topItem, outfit);

    // 1. Inner top inside outerwear
    if (outerItem && item.slot === "top") {
      const isShortSleeveBlazer = outerItem.id === "AK_001";
      const isCardiganOrDenim = ["AK_004", "AK_005", "AK_009"].includes(outerItem.id);
      const isHoodedCoat = ["AK_006", "AK_007"].includes(outerItem.id);
      const sx = isShortSleeveBlazer ? 0.78 : isCardiganOrDenim ? 0.72 : isHoodedCoat ? 0.44 : 0.56;
      const sy = isShortSleeveBlazer ? 0.92 : isCardiganOrDenim ? 0.92 : isHoodedCoat ? 0.66 : 0.72;
      if (!isShortSleeveBlazer && !isCardiganOrDenim) {
        topVal = (parseFloat(fit.top) + (isHoodedCoat ? 4.8 : 2.8)).toFixed(1) + "%";
      }
      // Trim flaring inner side-sleeves cleanly behind long-sleeve coats so cuffs never stick out between arms & hips
      const sleeveClip = isShortSleeveBlazer ? "" : "clip-path:inset(0 21% 0 21%);";
      styles.push(`transform:translateX(-50%) scale(${sx},${sy});transform-origin:center top;${sleeveClip}`);
    } else if (tucked && item.slot === "top") {
      // 2. Sơ vin: place tucked shirt neatly inside bottom waistband (z-26 < bottom z-30)
      styles.push("z-index:26;");
      const bw = WAIST_WIDTH_PCT[bottomItem.id.toUpperCase()] || 23.0;
      const tw = WAIST_WIDTH_PCT[iid] || 24.0;
      if (!LONG_SLEEVE_TUCK_IDS.includes(iid)) {
        const sx = tw > bw * 0.95 ? Math.max(0.84, (bw * 0.92) / tw).toFixed(3) : "0.96";
        styles.push(`transform:translateX(-50%) scaleX(${sx});transform-origin:center top;clip-path:inset(0 0 14% 0);`);
      } else {
        // Keep long sleeves full length down the sides while tucking only the center shirttail cleanly into waistband
        styles.push("clip-path:polygon(0 0,100% 0,100% 100%,80% 100%,76% 82%,24% 82%,20% 100%,0 100%);");
      }
    } else if (item.slot === "bottom" && topItem && !tucked) {
      // 3. Untucked waist sync: ensure bottom waistband never pokes out wider than top's waist
      const isShortCrop = ["AO_009", "AO_010", "AO_011"].includes(topItem.id.toUpperCase());
      if (!isShortCrop) {
        topVal = (parseFloat(fit.top) + 1.3).toFixed(1) + "%";
        const tw = WAIST_WIDTH_PCT[topItem.id.toUpperCase()] || 24.0;
        const bw = WAIST_WIDTH_PCT[iid] || 24.0;
        if (bw > tw * 0.90) {
          const sx = Math.max(0.76, (tw * 0.88) / bw).toFixed(3);
          styles.push(`transform:translateX(-50%) scaleX(${sx});transform-origin:center top;`);
        }
      }
    }

    return `style="top:${topVal};width:${fit.width};height:${fit.height};${styles.join("")}"`;
  }

  function getLayerClassForItem(item) {
    if (!item) return "";
    if (item.slot === "shoes") {
      if (item.id === "GI_008") return "layer-boots";
      return "layer-shoes";
    }
    if (item.slot === "outer") return "layer-outer";
    if (item.slot === "dress" || item.fitPose === "dress") return "layer-dress";
    if (item.slot === "top") return "layer-top";
    if (item.slot === "bottom") {
      if (item.fitPose === "short-pants") return "layer-short-pants";
      if (item.fitPose === "capri-pants") return "layer-capri-pants";
      if (item.fitPose === "short-skirt") return "layer-short-skirt";
      if (item.fitPose === "long-skirt") return "layer-long-skirt";
      return "layer-long-pants";
    }
    if (item.slot === "accessory") {
      if (item.subType === "hat") return "layer-acc-hat";
      if (item.subType === "glasses") return "layer-acc-glasses";
      if (item.subType === "necklace") return "layer-acc-necklace";
      if (item.subType === "belt") return "layer-acc-belt";
      if (item.subType === "backpack") return "layer-acc-backpack";
      return "layer-acc-bag";
    }
    return "layer-top";
  }

  // Render an Outfit Set onto any target Mannequin container
  function renderOutfitOnStage(containerId, outfit, genderOverride) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const g = genderOverride || state.mannequin.gender;
    const isMale = g === "Nam";
    el.classList.toggle("is-male", isMale);
    el.classList.toggle("is-flatlay", state.mannequin.displayMode === "flatlay");
    const svg = buildMannequinSVG(g, state.mannequin.skinTone);

    const layers = [];
    if (outfit) {
      if (outfit.shoes) layers.push(outfit.shoes);
      if (outfit.bottom && !outfit.dress) layers.push(outfit.bottom);
      if (outfit.dress) layers.push(outfit.dress);
      else if (outfit.top) layers.push(outfit.top);
      if (outfit.outer) layers.push(outfit.outer);
      if (outfit.accessories && outfit.accessories.length) {
        outfit.accessories.slice(0, 2).forEach(acc => layers.push(acc));
      }
    }

    const SINGLE_SHOE_IDS = ["GI_001", "GI_003"];
    const imgsHtml = layers.map(item => {
      const src = item.cutoutImage || item.image;
      if (item.slot === "shoes" && SINGLE_SHOE_IDS.includes(item.id)) {
        return `
          <img src="${src}" alt="${item.name} (Trái)" class="garment-layer layer-shoe-left" title="${item.name}" />
          <img src="${src}" alt="${item.name} (Phải)" class="garment-layer layer-shoe-right" title="${item.name}" />
        `;
      }
      const cls = getLayerClassForItem(item);
      const styleAttr = getLayerStyleAttr(item, outfit);
      return `<img src="${src}" alt="${item.name}" class="garment-layer ${cls}" ${styleAttr} title="${item.name}" />`;
    }).join("");

    el.innerHTML = svg + imgsHtml;
  }

  // Convert Excel Lookbook row into resolved Outfit Object
  function resolveLookbookRow(row) {
    const bottomOrDress = findItemById(row.bottom);
    const isDress = bottomOrDress && (bottomOrDress.slot === "dress" || bottomOrDress.fitPose === "dress");
    return {
      id: row.id,
      gender: row.gender,
      occasion: row.occasion,
      weather: row.weather,
      style: row.style,
      top: isDress ? null : findItemById(row.top),
      outer: findItemById(row.outer),
      bottom: isDress ? null : bottomOrDress,
      dress: isDress ? bottomOrDress : null,
      shoes: findItemById(row.shoes),
      accessories: row.accessory && row.accessory !== "Không" ? [findItemById(row.accessory)].filter(Boolean) : []
    };
  }

  // =========================================================
  // HERO SECTION INTERACTIVE PREVIEW
  // =========================================================
  function renderHeroPreview() {
    const idx = state.heroLookbookIdx % D.lookbook.length;
    const lb = D.lookbook[idx];
    const resolved = resolveLookbookRow(lb);
    renderOutfitOnStage("hero-mannequin-stage", resolved, lb.gender);
    const num = String(idx + 1).padStart(2, "0");
    const total = String(D.lookbook.length).padStart(2, "0");
    document.getElementById("hero-lookbook-badge").textContent = `Lookbook ${num} / ${total}`;
    document.getElementById("hero-lookbook-title").textContent = `${lb.gender} - ${lb.occasion}, trời ${lb.weather.toLowerCase()} (${lb.style})`;
    const names = [resolved.top, resolved.dress, resolved.outer, resolved.bottom, resolved.shoes]
      .filter(Boolean).map(i => i.name).slice(0, 3).join(" + ");
    const heroItemsEl = document.getElementById("hero-lookbook-items");
    if (heroItemsEl) {
      heroItemsEl.textContent = names;
      heroItemsEl.title = names;
    }
  }

  function cycleHeroLookbook() {
    state.heroLookbookIdx = (state.heroLookbookIdx + 1) % D.lookbook.length;
    renderHeroPreview();
  }

  function loadHeroLookbookIntoStudio() {
    const lb = D.lookbook[state.heroLookbookIdx % D.lookbook.length];
    applyOutfitToBuilder(resolveLookbookRow(lb), lb.gender);
    switchWorkspaceTab("items");
    switchPageTab("studio-wardrobe");
  }

  // =========================================================
  // WORKSPACE TABS & WARDROBE CATALOG
  // =========================================================
  function switchWorkspaceTab(tab) {
    state.activeTab = tab;
    const panels = ["items", "outfits", "shop"];
    panels.forEach(p => {
      const panelEl = document.getElementById(`workspace-panel-${p}`);
      const btnEl = document.getElementById(`tab-btn-${p}`);
      if (panelEl) panelEl.classList.toggle("hidden", p !== tab);
      if (btnEl) {
        if (p === tab) {
          btnEl.className = "min-h-[42px] md:min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-display font-bold transition bg-[#514B5C] text-[#FFF9F5] shadow-sm";
        } else {
          btnEl.className = "min-h-[42px] md:min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-display font-bold transition text-[#686175] hover:text-[#514B5C]";
        }
      }
    });
    const titles = {
      items: "Tủ đồ của tôi",
      outfits: "Outfit yêu thích",
      shop: "Gợi ý mua sắm hoàn thiện"
    };
    const h = document.getElementById("studio-main-heading");
    if (h) h.textContent = titles[tab] || "Tủ đồ của tôi";

    if (tab === "outfits") {
      renderSavedOutfits();
      renderLookbookGrid();
    } else if (tab === "shop") {
      renderShoppingGrid();
    }
    if (window.lucide) window.lucide.createIcons();
  }

  function renderCategoryPills() {
    const el = document.getElementById("wardrobe-category-pills");
    if (!el) return;
    el.innerHTML = CATEGORIES.map(cat => {
      const active = state.wardrobeCategory === cat.key;
      return `
        <button onclick="DressUpApp.setWardrobeCategory('${cat.key}')" class="shrink-0 px-2.5 lg:px-3 py-1.5 rounded-xl border text-xs font-display font-bold inline-flex items-center gap-1.5 transition ${
          active
            ? "bg-[#EFA8B8]/90 text-[#3E3847] border-white/80 shadow-[0_6px_16px_-6px_rgba(239,168,184,0.65),inset_0_1px_0_rgba(255,255,255,0.75)]"
            : "du-glass-pill text-[#686175] hover:border-[#C7B8E5] hover:text-[#514B5C]"
        }">
          <i data-lucide="${cat.icon}" class="w-3.5 h-3.5"></i>
          <span>${cat.full}</span>
        </button>
      `;
    }).join("");
    if (window.lucide) window.lucide.createIcons();
  }

  function setWardrobeCategory(cat) {
    state.wardrobeCategory = cat;
    renderCategoryPills();
    renderWardrobeGrid();
  }

  function handleWardrobeFilter() {
    renderWardrobeGrid();
  }

  function isItemWorn(item) {
    const b = state.builder;
    if (b.top?.id === item.id) return true;
    if (b.outer?.id === item.id) return true;
    if (b.bottom?.id === item.id) return true;
    if (b.dress?.id === item.id) return true;
    if (b.shoes?.id === item.id) return true;
    if (b.accessories.some(a => a.id === item.id)) return true;
    const chatBox = document.getElementById("market-chat-box");
    if (chatBox && !chatBox.classList.contains("hidden")) {
      closeMarketChat();
      return true;
    }
    return false;
  }

  function renderWardrobeGrid() {
    const grid = document.getElementById("wardrobe-grid");
    if (!grid) return;
    const allItems = getFullWardrobe();
    const q = (document.getElementById("wardrobe-search-input")?.value || "").trim().toLowerCase();
    const gFilter = document.getElementById("wardrobe-gender-filter")?.value || "Tất cả";

    const filtered = allItems.filter(it => {
      if (state.wardrobeCategory !== "ALL" && it.category !== state.wardrobeCategory) return false;
      if (gFilter !== "Tất cả" && it.gender !== gFilter) return false;
      if (q && !(it.name.toLowerCase().includes(q) || it.style.toLowerCase().includes(q) || it.color.toLowerCase().includes(q))) return false;
      return true;
    });

    const countEl = document.getElementById("wardrobe-result-count");
    if (countEl) countEl.textContent = `Đang hiển thị ${filtered.length} / ${allItems.length} món đồ`;

    const statCount = document.getElementById("stat-wardrobe-count");
    if (statCount) statCount.textContent = String(allItems.length);

    const loadMoreWrap = document.getElementById("wardrobe-load-more-wrap");
    if (allItems.length === 0) {
      grid.innerHTML = `<div class="col-span-full du-card p-8 text-center text-sm text-[#686175]">${D.copy.empty.wardrobe}</div>`;
      if (loadMoreWrap) loadMoreWrap.innerHTML = "";
      return;
    }
    if (filtered.length === 0) {
      grid.innerHTML = `<div class="col-span-full du-card p-8 text-center text-sm text-[#686175]">Không tìm thấy món đồ phù hợp với bộ lọc hiện tại.</div>`;
      if (loadMoreWrap) loadMoreWrap.innerHTML = "";
      return;
    }

    const isCompactMobile = window.innerWidth < 768 && state.wardrobeCategory === "ALL" && gFilter === "Tất cả" && !q;
    const MOBILE_COLLAPSE_LIMIT = 12;
    const visibleItems = (isCompactMobile && !state.mobileWardrobeExpanded && filtered.length > MOBILE_COLLAPSE_LIMIT)
      ? filtered.slice(0, MOBILE_COLLAPSE_LIMIT)
      : filtered;

    if (loadMoreWrap) {
      if (isCompactMobile && filtered.length > MOBILE_COLLAPSE_LIMIT) {
        const remaining = filtered.length - MOBILE_COLLAPSE_LIMIT;
        loadMoreWrap.innerHTML = state.mobileWardrobeExpanded
          ? `<button onclick="DressUpApp.toggleMobileWardrobe(false)" class="du-btn-secondary w-full min-h-[44px] py-2.5 text-xs inline-flex items-center justify-center gap-1.5"><i data-lucide="chevron-up" class="w-4 h-4"></i> Thu gọn danh sách</button>`
          : `<button onclick="DressUpApp.toggleMobileWardrobe(true)" class="du-btn-secondary w-full min-h-[44px] py-2.5 text-xs inline-flex items-center justify-center gap-1.5 tabular-nums"><i data-lucide="chevron-down" class="w-4 h-4 text-[#9E435E]"></i> Xem thêm ${remaining} món đồ trong tủ (${filtered.length} món)</button>`;
      } else {
        loadMoreWrap.innerHTML = "";
      }
    }

    grid.innerHTML = visibleItems.map(item => {
      const worn = isItemWorn(item);
      const isCustom = item.id.startsWith("USR_");
      return `
        <div class="du-card du-card-interactive overflow-hidden flex flex-col justify-between ${worn ? "ring-2 ring-[#EFA8B8] border-[#EFA8B8]" : ""}">
          <div class="wardrobe-thumb-box h-36 sm:h-40 p-3 flex items-center justify-center relative cursor-pointer" onclick="DressUpApp.toggleWearItem('${item.id}')">
            <img src="${item.cutoutImage || item.image}" alt="${item.name}" loading="lazy" class="max-h-full max-w-full object-contain transition-transform duration-200 hover:scale-105" />
            ${worn ? `<span class="absolute top-2.5 right-2.5 text-[10px] font-display font-bold px-2 py-0.5 rounded-md bg-[#EFA8B8]/95 border border-white/75 text-[#3E3847] shadow-xs">Đang mặc</span>` : ""}
          </div>
          <div class="p-3 space-y-2 flex-1 flex flex-col justify-between">
            <div>
              <h4 class="font-display text-xs sm:text-sm font-bold text-[#514B5C] line-clamp-1" title="${item.name}">${item.name}</h4>
              <div class="flex flex-wrap items-center gap-1 mt-1 text-[11px] text-[#686175]">
                <span>${item.category}</span> · <span>${item.color}</span> · <span class="text-[#6D5698] font-semibold">${item.style}</span>
              </div>
            </div>
            <div class="flex items-center justify-between gap-1.5 pt-2 border-t border-white/75">
              <button onclick="DressUpApp.toggleWearItem('${item.id}')" class="flex-1 min-h-[38px] sm:min-h-[34px] py-1.5 rounded-xl text-xs font-display font-bold transition ${
                worn ? "bg-[#514B5C] text-[#FFF9F5] shadow-sm" : "du-glass-well hover:bg-[#EFA8B8]/80 hover:text-[#3E3847] text-[#514B5C]"
              }">
                ${worn ? "Bỏ chọn" : "Mặc thử"}
              </button>
              ${isCustom ? `
                <button onclick="DressUpApp.deleteCustomItem('${item.id}')" title="Xóa món đồ" aria-label="Xóa ${item.name}" class="min-w-[38px] min-h-[38px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center rounded-lg border border-[#E9E4EE] text-[#686175] hover:text-red-600">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              ` : ""}
            </div>
          </div>
        </div>
      `;
    }).join("");
    if (window.lucide) window.lucide.createIcons();
  }

  function toggleMobileWardrobe(expanded) {
    state.mobileWardrobeExpanded = typeof expanded === "boolean" ? expanded : !state.mobileWardrobeExpanded;
    renderWardrobeGrid();
  }

  // =========================================================
  // MANNEQUIN BUILDER & RULE ENFORCEMENT (Formula 1 & 2!)
  // =========================================================
  function toggleWearItem(itemId) {
    const item = findItemById(itemId);
    if (!item) return;
    const b = state.builder;

    // Formula 2: Selecting a Dress locks/clears Top & Bottom
    if (item.slot === "dress" || item.fitPose === "dress") {
      if (b.dress?.id === item.id) {
        b.dress = null;
      } else {
        b.dress = item;
        b.top = null;
        b.bottom = null;
        showToast("Đã kích hoạt Công thức 2 (Đồ liền thân): Tự động gỡ Áo rời và Quần.", "success");
      }
    } else if (item.slot === "top") {
      if (b.top?.id === item.id) b.top = null;
      else {
        b.dress = null;
        b.top = item;
      }
    } else if (item.slot === "bottom") {
      if (b.bottom?.id === item.id) b.bottom = null;
      else {
        b.dress = null;
        b.bottom = item;
      }
    } else if (item.slot === "outer") {
      b.outer = b.outer?.id === item.id ? null : item;
    } else if (item.slot === "shoes") {
      b.shoes = b.shoes?.id === item.id ? null : item;
    } else if (item.slot === "accessory") {
      const idx = b.accessories.findIndex(a => a.id === item.id);
      if (idx >= 0) {
        b.accessories.splice(idx, 1);
      } else {
        if (b.accessories.length >= 2) {
          b.accessories.shift();
          showToast("Tối đa 2 phụ kiện mỗi bộ theo Công thức trang phục chuẩn.", "success");
        }
        b.accessories.push(item);
      }
    }

    // Auto-adapt Mannequin gender if item is explicitly Nam/Nữ
    if (item.gender === "Nam" || item.gender === "Nữ") {
      state.mannequin.gender = item.gender;
      syncMannequinGenderButtons();
    }

    updateBuilderUI();
  }

  function applyOutfitToBuilder(outfit, genderOverride) {
    state.builder = {
      top: outfit.top || null,
      outer: outfit.outer || null,
      bottom: outfit.bottom || null,
      dress: outfit.dress || null,
      shoes: outfit.shoes || null,
      accessories: outfit.accessories ? [...outfit.accessories].slice(0, 2) : []
    };
    if (genderOverride && (genderOverride === "Nữ" || genderOverride === "Nam")) {
      state.mannequin.gender = genderOverride;
      syncMannequinGenderButtons();
    }
    updateBuilderUI();
  }

  function updateBuilderUI() {
    renderOutfitOnStage("studio-mannequin-stage", state.builder, state.mannequin.gender);
    renderWardrobeGrid();

    // Update validation panel
    const v = Engine.validateOutfitStructure(state.builder);
    const badgeEl = document.getElementById("builder-formula-badge");
    if (badgeEl) badgeEl.textContent = v.formula;

    const valBox = document.getElementById("builder-validation-box");
    if (valBox) {
      if (v.itemCount === 0) {
        valBox.innerHTML = `<div class="text-[#686175]">${D.copy.empty.builder}</div>`;
      } else {
        const missingHtml = v.missing.length
          ? `<div class="text-amber-800 font-semibold flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Còn thiếu bắt buộc: ${v.missing.join(", ")}</div>`
          : `<div class="text-[#2C5E4F] font-bold flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-[#2C5E4F]"></span>Đủ khung trang phục chuẩn!</div>`;
        const warnList = [...v.colorEval.warnings, ...v.styleEval.warnings];
        const warnHtml = warnList.length
          ? warnList.map(w => `<div class="text-[#9E435E] font-medium">• ${w}</div>`).join("")
          : `<div class="text-[#686175]">• ${v.colorEval.highlights[0] || "Màu sắc & phong cách hài hòa."} (Điểm phối: <strong class="text-[#514B5C]">${v.colorEval.score}/100</strong>)</div>`;
        valBox.innerHTML = missingHtml + warnHtml;
      }
    }

    // Update Selected Items ("Đồ đã chọn" 2x2 tray matching Thử đồ sketch!)
    const selected = [
      state.builder.top,
      state.builder.dress,
      state.builder.outer,
      state.builder.bottom,
      state.builder.shoes,
      ...state.builder.accessories
    ].filter(Boolean);

    const countEl = document.getElementById("selected-items-count");
    if (countEl) countEl.textContent = String(selected.length);

    const tray = document.getElementById("selected-items-tray");
    if (tray) {
      if (selected.length === 0) {
        tray.innerHTML = `<div class="col-span-full du-glass-well text-xs text-[#686175] rounded-xl p-3 border-dashed text-center">Chưa chọn món đồ nào. Bấm vào quần áo bên trái để thử ngay!</div>`;
      } else {
        tray.innerHTML = selected.map(it => `
          <div class="du-glass-well flex items-center gap-2 rounded-xl p-2">
            <img src="${it.cutoutImage || it.image}" alt="${it.name}" class="w-9 h-9 rounded-lg object-contain bg-white/85 p-0.5 border border-white/90 shrink-0" />
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-bold text-[#514B5C] truncate">${it.name}</div>
              <div class="text-[10px] text-[#686175]">${it.category} • ${it.color}</div>
            </div>
            <button onclick="DressUpApp.toggleWearItem('${it.id}')" title="Gỡ món này" class="text-[#686175] hover:text-[#9E435E] p-1">
              <i data-lucide="x" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        `).join("");
      }
    }

    if (window.lucide) window.lucide.createIcons();
  }

  function clearBuilder() {
    state.builder = { top: null, outer: null, bottom: null, dress: null, shoes: null, accessories: [] };
    updateBuilderUI();
  }

  function randomizeOutfit() {
    const res = Engine.generateSuggestions(getFullWardrobe(), D.shopping, {
      gender: state.mannequin.gender,
      weather: "Mát",
      occasion: "Đi học",
      style: "Tất cả"
    });
    if (res.outfits.length > 0) {
      const pick = res.outfits[Math.floor(Math.random() * res.outfits.length)];
      applyOutfitToBuilder(pick, state.mannequin.gender);
      showToast("Đã phối một bộ trang phục mới cho bạn!", "success");
    } else {
      showToast(D.copy.error.noOutfitFound, "error");
    }
  }

  function saveCurrentOutfit() {
    const v = Engine.validateOutfitStructure(state.builder);
    if (v.itemCount === 0) {
      showToast(D.copy.error.emptyWardrobe, "error");
      return;
    }
    const saved = getSavedOutfits();
    const items = [state.builder.top, state.builder.dress, state.builder.outer, state.builder.bottom, state.builder.shoes, ...state.builder.accessories].filter(Boolean);
    saved.unshift({
      id: "SAVED_" + Date.now(),
      createdAt: new Date().toLocaleDateString("vi-VN"),
      gender: state.mannequin.gender,
      top: state.builder.top?.id || null,
      outer: state.builder.outer?.id || null,
      bottom: state.builder.bottom?.id || null,
      dress: state.builder.dress?.id || null,
      shoes: state.builder.shoes?.id || null,
      accessories: state.builder.accessories.map(a => a.id),
      score: v.colorEval.score,
      summary: items.map(i => i.name).slice(0, 3).join(" + ")
    });
    saveJSON(STORAGE_KEYS.SAVED_OUTFITS, saved);
    showToast(D.copy.success.saveOutfit, "success");
    if (state.activeTab === "outfits") renderSavedOutfits();
  }

  function setMannequinGender(g) {
    state.mannequin.gender = g;
    saveJSON(STORAGE_KEYS.MANNEQUIN_PREFS, state.mannequin);
    syncMannequinGenderButtons();
    renderOutfitOnStage("studio-mannequin-stage", state.builder, state.mannequin.gender);
    renderOutfitOnStage("profile-mannequin-preview", state.builder, state.mannequin.gender);
  }

  function setMannequinTone(tone) {
    state.mannequin.skinTone = tone;
    saveJSON(STORAGE_KEYS.MANNEQUIN_PREFS, state.mannequin);
    renderHeroPreview();
    renderOutfitOnStage("studio-mannequin-stage", state.builder, state.mannequin.gender);
    renderOutfitOnStage("profile-mannequin-preview", state.builder, state.mannequin.gender);
    showToast("Đã cập nhật chất liệu khung treo đồ!", "success");
  }

  function toggleDisplayMode(mode) {
    state.mannequin.displayMode = mode || (state.mannequin.displayMode === "flatlay" ? "stand" : "flatlay");
    saveJSON(STORAGE_KEYS.MANNEQUIN_PREFS, state.mannequin);
    syncMannequinGenderButtons();
    renderHeroPreview();
    renderOutfitOnStage("studio-mannequin-stage", state.builder, state.mannequin.gender);
    renderOutfitOnStage("sug-mannequin-stage", state.sugResult?.outfits?.[state.sugIdx % Math.max(1, state.sugResult?.outfits?.length || 1)] || state.builder, state.sugFilters.gender);
    renderOutfitOnStage("profile-mannequin-preview", state.builder, state.mannequin.gender);
  }

  function toggleTuckMode(mode) {
    state.mannequin.tuckMode = mode || (state.mannequin.tuckMode === "tucked" ? "untucked" : "tucked");
    saveJSON(STORAGE_KEYS.MANNEQUIN_PREFS, state.mannequin);
    syncMannequinGenderButtons();
    renderHeroPreview();
    renderOutfitOnStage("studio-mannequin-stage", state.builder, state.mannequin.gender);
    renderOutfitOnStage("sug-mannequin-stage", state.sugResult?.outfits?.[state.sugIdx % Math.max(1, state.sugResult?.outfits?.length || 1)] || state.builder, state.sugFilters.gender);
    renderOutfitOnStage("profile-mannequin-preview", state.builder, state.mannequin.gender);
  }

  function syncMannequinGenderButtons() {
    const tkBtn = document.getElementById("mq-tuck-tucked");
    const utBtn = document.getElementById("mq-tuck-untucked");
    if (tkBtn && utBtn) {
      const isTuck = state.mannequin.tuckMode !== "untucked";
      tkBtn.className = isTuck ? "px-2.5 py-1.5 md:py-1 rounded-lg bg-white/90 shadow-sm text-[#514B5C]" : "px-2.5 py-1.5 md:py-1 rounded-lg text-[#686175]";
      utBtn.className = !isTuck ? "px-2.5 py-1.5 md:py-1 rounded-lg bg-white/90 shadow-sm text-[#514B5C]" : "px-2.5 py-1.5 md:py-1 rounded-lg text-[#686175]";
    }
    const nu = document.getElementById("mq-gender-nu");
    const nam = document.getElementById("mq-gender-nam");
    if (nu && nam) {
      if (state.mannequin.gender === "Nữ") {
        nu.className = "px-2.5 py-1.5 md:py-1 rounded-lg bg-white/90 shadow-sm text-[#514B5C]";
        nam.className = "px-2.5 py-1.5 md:py-1 rounded-lg text-[#686175] hover:text-[#514B5C]";
      } else {
        nam.className = "px-2.5 py-1.5 md:py-1 rounded-lg bg-white/90 shadow-sm text-[#514B5C]";
        nu.className = "px-2.5 py-1.5 md:py-1 rounded-lg text-[#686175] hover:text-[#514B5C]";
      }
    }
    const stBtn = document.getElementById("mq-mode-stand");
    const flBtn = document.getElementById("mq-mode-flatlay");
    if (stBtn && flBtn) {
      const isFlat = state.mannequin.displayMode === "flatlay";
      stBtn.className = !isFlat ? "px-2.5 py-1.5 md:py-1 rounded-lg bg-white/90 shadow-sm text-[#514B5C]" : "px-2.5 py-1.5 md:py-1 rounded-lg text-[#686175]";
      flBtn.className = isFlat ? "px-2.5 py-1.5 md:py-1 rounded-lg bg-white/90 shadow-sm text-[#514B5C]" : "px-2.5 py-1.5 md:py-1 rounded-lg text-[#686175]";
    }
  }

  // =========================================================
  // TAB B: OUTFITS (SAVED & 15 LOOKBOOKS)
  // =========================================================
  function renderSavedOutfits() {
    const container = document.getElementById("saved-outfits-container");
    const countEl = document.getElementById("saved-outfits-count");
    if (!container) return;
    const saved = getSavedOutfits();
    if (countEl) countEl.textContent = `${saved.length} bộ đã lưu`;

    if (saved.length === 0) {
      container.innerHTML = `<div class="du-glass-well rounded-2xl border-dashed p-6 text-center text-sm text-[#686175]">${D.copy.empty.savedOutfits}</div>`;
      return;
    }

    container.innerHTML = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">` + saved.map(o => {
      const pieces = [findItemById(o.top), findItemById(o.dress), findItemById(o.outer), findItemById(o.bottom), findItemById(o.shoes)].filter(Boolean);
      return `
        <div class="du-card du-card-interactive p-4 space-y-3">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-[#2C5E4F]">${o.gender} · Điểm phối ${o.score || 95}/100</span>
            <span class="text-[#686175]">${o.createdAt}</span>
          </div>
          <div class="flex items-center gap-2 overflow-x-auto pb-1">
            ${pieces.map(p => `<img src="${p.cutoutImage || p.image}" alt="${p.name}" class="du-glass-well w-12 h-12 rounded-xl object-contain p-1 shrink-0" />`).join("")}
          </div>
          <div class="text-xs font-semibold text-[#514B5C] line-clamp-1">${o.summary}</div>
          <div class="flex gap-2">
            <button onclick="DressUpApp.loadSavedOutfit('${o.id}')" class="du-btn-primary flex-1 py-2 text-xs">Xem outfit</button>
            <button onclick="DressUpApp.deleteSavedOutfit('${o.id}')" class="du-btn-secondary px-3 py-2 text-xs text-red-700">Xóa</button>
          </div>
        </div>
      `;
    }).join("") + `</div>`;
  }

  function loadSavedOutfit(id) {
    const o = getSavedOutfits().find(x => x.id === id);
    if (!o) return;
    applyOutfitToBuilder({
      top: findItemById(o.top),
      outer: findItemById(o.outer),
      bottom: findItemById(o.bottom),
      dress: findItemById(o.dress),
      shoes: findItemById(o.shoes),
      accessories: (o.accessories || []).map(findItemById).filter(Boolean)
    }, o.gender);
    scrollToMannequin();
  }

  function deleteSavedOutfit(id) {
    openConfirm(D.copy.confirm.removeSavedOutfit, () => {
      const next = getSavedOutfits().filter(x => x.id !== id);
      saveJSON(STORAGE_KEYS.SAVED_OUTFITS, next);
      renderSavedOutfits();
      showToast("Đã bỏ outfit khỏi danh sách yêu thích.", "success");
    });
  }

  function renderLookbookGrid() {
    const grid = document.getElementById("lookbook-grid");
    if (!grid) return;
    grid.innerHTML = D.lookbook.map((lb, idx) => {
      const res = resolveLookbookRow(lb);
      const thumbs = [res.top, res.dress, res.outer, res.bottom, res.shoes, ...res.accessories].filter(Boolean);
      return `
        <div class="du-card du-card-interactive p-4 flex flex-col justify-between gap-3">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1.5">
              <span class="text-[11px] font-display font-bold uppercase tracking-[0.1em] text-[#686175] tabular-nums">Lookbook ${String(idx + 1).padStart(2, "0")}</span>
              <span class="text-[11px] font-semibold text-[#6D5698]">${lb.style}</span>
            </div>
            <div class="text-xs font-bold text-[#514B5C] mb-2.5">${lb.gender} - ${lb.occasion}, trời ${lb.weather.toLowerCase()}</div>
            <div class="flex items-center gap-1.5 flex-wrap">
              ${thumbs.map(t => `<img src="${t.cutoutImage || t.image}" alt="${t.name}" title="${t.name}" class="du-glass-well w-12 h-12 rounded-xl object-contain p-1" />`).join("")}
            </div>
          </div>
          <button onclick="DressUpApp.loadLookbookByIndex(${idx})" class="du-btn-secondary w-full py-2 text-xs hover:border-[#EFA8B8] hover:text-[#9E435E]">
            Mặc thử bộ ${lb.id}
          </button>
        </div>
      `;
    }).join("");
  }

  function loadLookbookByIndex(idx) {
    const lb = D.lookbook[idx];
    if (!lb) return;
    applyOutfitToBuilder(resolveLookbookRow(lb), lb.gender);
    scrollToMannequin();
  }

  // =========================================================
  // TAB C: SHOPPING SUGGESTIONS GRID (25 real products!)
  // =========================================================
  function formatPriceVND(val) {
    if (typeof val === "number") return val.toLocaleString("vi-VN") + "đ";
    return String(val)
      .replace(/,/g, ".")
      .replace(/\s*-\s*/g, "đ - ") + "đ";
  }

  function formatPlatform(p) {
    if (!p) return "Shopee";
    if (p.toLowerCase().includes("tiktok")) return "TikTok Shop";
    return p;
  }

  function renderShoppingProductCard(p) {
    return `
      <div class="du-card du-card-interactive p-3.5 flex gap-3.5 items-center">
        <div class="du-glass-well w-20 h-24 rounded-xl p-1.5 shrink-0 flex items-center justify-center">
          <img src="${p.cutoutImage || p.image}" alt="${p.name}" loading="lazy" class="max-h-full max-w-full object-contain" />
        </div>
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex items-center justify-between gap-1.5 text-[11px]">
            <span class="font-semibold text-[#686175]">${p.category}</span>
            <span class="font-bold text-[#2C5E4F]">${formatPlatform(p.platform)}</span>
          </div>
          <h4 class="font-display text-xs sm:text-sm font-bold text-[#514B5C] line-clamp-2">${p.name}</h4>
          <div class="text-[11px] text-[#686175] truncate">${p.color} · ${p.style}</div>
          <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1.5">
            <span class="font-display text-xs sm:text-sm font-extrabold text-[#9E435E] whitespace-nowrap tabular-nums">${formatPriceVND(p.price)}</span>
            <a href="${p.buyUrl}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-[#514B5C] hover:bg-[#EFA8B8] hover:text-[#3E3847] text-[#FFF9F5] text-[11px] font-bold whitespace-nowrap transition shadow-xs">
              Xem nơi bán →
            </a>
          </div>
        </div>
      </div>
    `;
  }

  function renderShoppingGrid() {
    const grid = document.getElementById("shopping-grid");
    if (!grid) return;
    const cat = document.getElementById("shop-category-filter")?.value || "Tất cả";
    const items = cat === "Tất cả" ? D.shopping : D.shopping.filter(x => x.category === cat);
    grid.innerHTML = items.map(renderShoppingProductCard).join("");
  }

  function openMissingShopModal() {
    const b = state.builder;
    const missing = Engine.validateOutfitStructure(b).missing;
    const anchor = b.top || b.dress || b.bottom;
    let catHint = "";
    if (missing.includes("Áo")) catHint = "Áo";
    else if (missing.includes("Quần hoặc Chân váy")) catHint = "Váy";
    else if (missing.includes("Giày dép")) catHint = "Giày";
    else if (!b.outer) catHint = "Áo khoác";

    const recs = Engine.getShoppingSuggestions(D.shopping, {
      categoryNeeded: catHint,
      gender: state.mannequin.gender,
      weather: "Quanh năm",
      occasion: "Đi chơi",
      style: anchor?.style || "Minimalist",
      colorHint: anchor?.color || ""
    });

    document.getElementById("missing-shop-subtitle").textContent = missing.length
      ? `Bộ đồ đang thiếu (${missing.join(", ")}). Dưới đây là các gợi ý hợp tone màu ${anchor?.color || "trung tính"} & phong cách ${anchor?.style || "trẻ trung"}:`
      : `Gợi ý mua thêm phụ kiện hoặc áo khoác để nâng cấp set đồ hiện tại.`;
    document.getElementById("missing-shop-grid").innerHTML = recs.map(renderShoppingProductCard).join("");
    document.getElementById("missing-shop-modal").classList.remove("hidden");
  }

  // =========================================================
  // 4-STEP AUTO OUTFIT SUGGESTION SECTION ("Gợi ý đồ" Sketch!)
  // =========================================================
  function renderSugTagRow(containerId, options, activeVal, field) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = options.map(opt => {
      const isAct = opt === activeVal;
      return `
        <button onclick="DressUpApp.setSugFilter('${field}', '${opt}')" class="px-3.5 py-2 rounded-xl text-xs font-display font-bold border transition ${
          isAct
            ? "bg-[#514B5C] text-[#FFF9F5] border-[#514B5C] shadow-sm"
            : "du-glass-pill text-[#686175] hover:border-[#C7B8E5] hover:text-[#514B5C]"
        }">${opt}</button>
      `;
    }).join("");
  }

  function setSugFilter(field, val) {
    state.sugFilters[field] = val;
    if (field === "gender" && (val === "Nữ" || val === "Nam")) {
      state.mannequin.gender = val;
      syncMannequinGenderButtons();
    }
    state.sugIdx = 0;
    runSuggestionsEngine();
  }

  function runSuggestionsEngine() {
    renderSugTagRow("sug-gender-tags", ["Nữ", "Nam", "Tất cả"], state.sugFilters.gender, "gender");
    renderSugTagRow("sug-weather-tags", ["Nóng", "Mát", "Lạnh", "Mưa"], state.sugFilters.weather, "weather");
    renderSugTagRow("sug-occasion-tags", ["Đi học", "Đi làm", "Đi chơi", "Dự tiệc", "Thể thao"], state.sugFilters.occasion, "occasion");
    renderSugTagRow("sug-style-tags", ["Minimalist", "Năng động", "Công sở", "Streetwear", "Vintage", "Nữ tính", "Tất cả"], state.sugFilters.style, "style");

    const f = state.sugFilters;
    const ruleText = {
      "Nóng": "Chỉ chọn áo mỏng nhẹ (thun/polo/croptop), tự động loại bỏ áo khoác dày & bốt cổ cao.",
      "Mát": "Phối áo dài tay mỏng hoặc áo ngắn tay khoác cardigan/blazer nhẹ.",
      "Lạnh": "Ưu tiên lớp giữ nhiệt hoặc áo khoác ngoài kết hợp quần dài và giày kín mũi, loại bỏ quần short & sandal.",
      "Mưa": "Ưu tiên quần tối màu hoặc váy ngắn dễ di chuyển, loại bỏ quần ống rộng sáng màu."
    };
    document.getElementById("sug-rule-explanation").textContent =
      `Thời tiết ${f.weather}: ${ruleText[f.weather]} Phù hợp dịp "${f.occasion}" (${f.style === "Tất cả" ? "Đa phong cách" : f.style}).`;

    const res = Engine.generateSuggestions(getFullWardrobe(), D.shopping, state.sugFilters);
    state.sugResult = res;
    renderCurrentSuggestion();
  }

  function renderCurrentSuggestion() {
    const res = state.sugResult;
    if (!res || res.outfits.length === 0) {
      document.getElementById("sug-mannequin-stage").innerHTML = buildMannequinSVG(state.sugFilters.gender === "Nam" ? "Nam" : "Nữ", state.mannequin.skinTone);
      document.getElementById("sug-outfit-breakdown").innerHTML = `<div class="text-xs text-red-600 font-semibold">${D.copy.error.noOutfitFound}</div>`;
      return;
    }

    const outfit = res.outfits[state.sugIdx % res.outfits.length];
    document.getElementById("sug-index-label").textContent = `Gợi ý ${(state.sugIdx % res.outfits.length) + 1} / ${res.outfits.length}`;
    document.getElementById("sug-outfit-headline").textContent = `${state.sugFilters.occasion}, trời ${state.sugFilters.weather.toLowerCase()}`;

    const mg = state.sugFilters.gender === "Tất cả" ? "Nữ" : state.sugFilters.gender;
    renderOutfitOnStage("sug-mannequin-stage", outfit, mg);

    const pieces = [outfit.outer, outfit.top, outfit.dress, outfit.bottom, outfit.shoes, ...(outfit.accessories || [])].filter(Boolean);
    document.getElementById("sug-outfit-breakdown").innerHTML = pieces.map(p => `
      <div class="du-glass-well flex items-center gap-2.5 rounded-xl p-2">
        <img src="${p.cutoutImage || p.image}" alt="${p.name}" class="w-10 h-10 rounded-lg object-contain bg-white/85 border border-white/90 p-0.5" />
        <div class="min-w-0 flex-1">
          <div class="text-xs font-bold text-[#514B5C] truncate">${p.name}</div>
          <div class="text-[11px] text-[#686175]">${p.category} • ${p.color}</div>
        </div>
      </div>
    `).join("");

    document.getElementById("sug-harmony-badges").innerHTML = `
      <div class="text-[11px] font-bold text-[#2C5E4F]">✓ Hợp quy tắc 10 màu (${outfit.colorEval.score}/100)</div>
      <div class="text-[11px] text-[#686175]">${outfit.colorEval.highlights[0] || ""}</div>
    `;

    // Shopping complement section
    const reasonEl = document.getElementById("sug-shopping-reason");
    if (reasonEl) {
      reasonEl.textContent = res.missingReasons.length
        ? res.missingReasons[0]
        : `Đề xuất từ kho Shopee / TikTok Shop đồng bộ phong cách ${state.sugFilters.style}.`;
    }
    const shopCards = document.getElementById("sug-shopping-cards");
    if (shopCards) {
      shopCards.innerHTML = res.suggestedProducts.slice(0, 2).map(renderShoppingProductCard).join("");
    }
  }

  function cycleSuggestion() {
    if (!state.sugResult || !state.sugResult.outfits.length) return;
    state.sugIdx = (state.sugIdx + 1) % state.sugResult.outfits.length;
    renderCurrentSuggestion();
  }

  function applySuggestionToStudio() {
    if (!state.sugResult || !state.sugResult.outfits.length) return;
    const outfit = state.sugResult.outfits[state.sugIdx % state.sugResult.outfits.length];
    const mg = state.sugFilters.gender === "Tất cả" ? "Nữ" : state.sugFilters.gender;
    applyOutfitToBuilder(outfit, mg);
    switchPageTab("studio", { skipScroll: true });
    setTimeout(() => {
      const target = window.innerWidth < 768
        ? document.getElementById("mannequin-builder-panel")
        : document.getElementById("studio-wardrobe");
      target?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  }

  function saveSuggestedOutfit() {
    if (!state.sugResult || !state.sugResult.outfits.length) return;
    const outfit = state.sugResult.outfits[state.sugIdx % state.sugResult.outfits.length];
    const mg = state.sugFilters.gender === "Tất cả" ? "Nữ" : state.sugFilters.gender;
    applyOutfitToBuilder(outfit, mg);
    saveCurrentOutfit();
  }

  function triggerBuilderSmartSuggest() {
    runSuggestionsEngine();
    switchPageTab("suggestions");
  }

  // =========================================================
  // 4. CHỢ ĐỒ DRESSUP (MARKETPLACE & EXCHANGE)
  // =========================================================
  const MARKET_CAT_BTN_MAP = {
    all: "mkt-cat-all",
    "Áo": "mkt-cat-ao",
    "Áo khoác": "mkt-cat-ao-khoac",
    "Quần": "mkt-cat-quan",
    "Váy": "mkt-cat-vay",
    "Giày dép": "mkt-cat-giay-dep",
    "Phụ kiện": "mkt-cat-phu-kien"
  };

  function setMarketSort(sort) {
    state.marketSort = sort;
    state.marketVisibleCount = 24;
    ["default", "location", "price", "condition"].forEach(s => {
      const btn = document.getElementById(`mkt-sort-${s}`);
      if (!btn) return;
      btn.className = s === sort
        ? "text-left px-3 py-2 rounded-xl bg-[#514B5C] text-[#FFF9F5] shadow-sm transition"
        : "du-glass-well text-left px-3 py-2 rounded-xl text-[#686175] hover:text-[#514B5C] transition";
    });
    renderMarketplace();
  }

  function setMarketCategory(cat) {
    state.marketCategory = cat;
    state.marketVisibleCount = 24;
    Object.entries(MARKET_CAT_BTN_MAP).forEach(([key, btnId]) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      btn.className = key === cat
        ? "px-2.5 py-1.5 rounded-xl bg-[#514B5C] text-[#FFF9F5] shadow-sm transition"
        : "du-glass-well px-2.5 py-1.5 rounded-xl text-[#686175] hover:text-[#514B5C] transition";
    });
    renderMarketplace();
  }

  function onMarketSearchInput() {
    state.marketVisibleCount = 24;
    renderMarketplace();
  }

  function resetMarketFilters() {
    const input = document.getElementById("market-search-input");
    if (input) input.value = "";
    state.marketSort = "default";
    state.marketType = "all";
    state.marketCategory = "all";
    state.marketVisibleCount = 24;
    setMarketSort("default");
    setMarketType("all");
    setMarketCategory("all");
  }

  function loadMoreMarketplace(showAll) {
    const allCount = getFullMarketplace().length;
    state.marketVisibleCount = showAll ? Math.max(allCount, state.marketVisibleCount + 200) : state.marketVisibleCount + 24;
    renderMarketplace();
  }

  function setMarketType(t) {
    state.marketType = t;
    state.marketVisibleCount = 24;
    ["all", "thanh-ly", "trao-doi", "mien-phi"].forEach(k => {
      const btn = document.getElementById(`mkt-type-${k}`);
      if (!btn) return;
      if (k === t) {
        btn.className = k === "mien-phi"
          ? "text-left px-3 py-2 rounded-xl bg-[#B9DDCE]/85 text-[#2C5E4F] border border-white/80 shadow-sm font-bold"
          : "text-left px-3 py-2 rounded-xl bg-[#EFA8B8]/40 text-[#3E3847] border border-white/85 shadow-sm font-bold";
      } else {
        btn.className = k === "mien-phi"
          ? "text-left px-3 py-2 rounded-xl bg-[#B9DDCE]/35 text-[#2C5E4F] border border-white/75"
          : "du-glass-well text-left px-3 py-2 rounded-xl text-[#686175]";
      }
    });
    renderMarketplace();
  }

  function renderMarketplace() {
    const grid = document.getElementById("market-grid");
    if (!grid) return;
    const allPosts = getFullMarketplace();
    const statEl = document.getElementById("stat-market-count");
    if (statEl) statEl.textContent = String(allPosts.length);

    const q = (document.getElementById("market-search-input")?.value || "").trim().toLowerCase();
    let list = allPosts.filter(item => {
      if (state.marketType !== "all" && item.type !== state.marketType) return false;
      if (state.marketCategory !== "all" && item.category !== state.marketCategory) return false;
      if (q && !(item.title.toLowerCase().includes(q) || item.district.toLowerCase().includes(q) || item.category.toLowerCase().includes(q))) return false;
      return true;
    });

    if (state.marketSort === "location") {
      list.sort((a, b) => a.district.localeCompare(b.district, "vi"));
    } else if (state.marketSort === "price") {
      list.sort((a, b) => a.price - b.price);
    } else if (state.marketSort === "condition") {
      list.sort((a, b) => b.conditionPercent - a.conditionPercent);
    }

    const visibleList = list.slice(0, state.marketVisibleCount);
    const countEl = document.getElementById("market-result-count");
    if (countEl) {
      countEl.textContent = list.length === allPosts.length
        ? `Đang hiển thị ${visibleList.length} / ${allPosts.length} tin đăng`
        : `Tìm thấy ${list.length} / ${allPosts.length} tin (đang hiện ${visibleList.length})`;
    }
    const resetBtn = document.getElementById("market-reset-btn");
    if (resetBtn) {
      const hasFilter = state.marketType !== "all" || state.marketCategory !== "all" || state.marketSort !== "default" || q.length > 0;
      resetBtn.classList.toggle("hidden", !hasFilter);
    }

    const loadMoreWrap = document.getElementById("market-load-more-wrap");
    if (list.length === 0) {
      grid.innerHTML = `<div class="col-span-full du-card p-8 text-center text-sm text-[#686175]">${D.copy.empty.market}</div>`;
      if (loadMoreWrap) loadMoreWrap.innerHTML = "";
      return;
    }

    grid.innerHTML = visibleList.map(post => {
      const badgeCls = post.type === "mien-phi"
        ? "bg-[#B9DDCE] text-[#2C5E4F] border border-[#96CAB4]"
        : post.type === "trao-doi"
          ? "bg-[#C7B8E5] text-[#3E3847]"
          : "bg-[#EFA8B8] text-[#3E3847]";
      const badgeLabel = post.type === "trao-doi" ? "Trao đổi đồ" : `${post.typeName} · ${post.priceText}`;
      const isCustom = post.id.startsWith("USR_MKT_");
      return `
        <article class="du-card du-card-interactive overflow-hidden flex flex-col justify-between">
          <div class="relative aspect-[4/3] bg-[#FFF9F5] overflow-hidden cursor-pointer" onclick="DressUpApp.openMarketDetail('${post.id}')">
            <img src="${post.image}" alt="${post.title}" loading="lazy" class="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
            <span class="absolute top-3 left-3 text-[11px] font-display font-bold px-2.5 py-1 rounded-lg shadow-sm tabular-nums ${badgeCls}">
              ${badgeLabel}
            </span>
          </div>

          <div class="p-4 flex-1 flex flex-col justify-between space-y-3">
            <div>
              <h3 class="font-display text-sm font-extrabold text-[#514B5C] line-clamp-1 cursor-pointer hover:text-[#9E435E]" onclick="DressUpApp.openMarketDetail('${post.id}')">${post.title}</h3>
              <div class="text-xs text-[#686175] mt-1 flex items-center gap-1.5">
                <i data-lucide="map-pin" class="w-3.5 h-3.5 text-[#9E435E] shrink-0"></i>
                <span class="truncate">${post.district} · ${post.size} · Mới ${post.conditionPercent}%</span>
              </div>
              <p class="text-xs text-[#686175] line-clamp-2 mt-2 leading-relaxed">${post.description}</p>
            </div>

            <div class="pt-3 border-t border-[#E9E4EE] flex items-center justify-between gap-2">
              <a href="tel:${post.contact}" class="text-xs font-semibold text-[#514B5C] hover:text-[#9E435E] inline-flex items-center gap-1 tabular-nums" title="Gọi trực tiếp ${post.contact}">
                <i data-lucide="phone" class="w-3.5 h-3.5 text-[#9E435E] shrink-0"></i>
                ${post.contact}
              </a>
              <div class="flex items-center gap-1.5">
                ${isCustom ? `<button onclick="DressUpApp.deleteMarketPost('${post.id}')" class="p-1.5 rounded-lg border border-[#E9E4EE] text-red-500 hover:bg-red-50" title="Xóa bài"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>` : ""}
                <button onclick="DressUpApp.openMarketChat('${post.id}')" class="du-btn-primary px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
                  <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                  Nhắn tin
                </button>
                <button onclick="DressUpApp.openMarketDetail('${post.id}')" class="du-btn-secondary px-2.5 py-1.5 text-xs">
                  Chi tiết
                </button>
              </div>
            </div>
          </div>
        </article>
      `;
    }).join("");
    if (loadMoreWrap) {
      const remaining = list.length - visibleList.length;
      if (remaining > 0) {
        const nextBatch = Math.min(24, remaining);
        loadMoreWrap.innerHTML = `
          <button onclick="DressUpApp.loadMoreMarketplace(false)" class="du-btn-primary px-5 py-2.5 text-xs sm:text-sm inline-flex items-center gap-2">
            Xem thêm ${nextBatch} tin (còn ${remaining})
          </button>
          <button onclick="DressUpApp.loadMoreMarketplace(true)" class="du-btn-secondary px-4 py-2.5 text-xs sm:text-sm">
            Xem tất cả ${list.length} tin
          </button>
        `;
      } else {
        loadMoreWrap.innerHTML = list.length > 24
          ? `<span class="text-xs text-[#686175]">Đã hiển thị đủ ${list.length} tin đăng phù hợp</span>`
          : "";
      }
    }
    if (window.lucide) window.lucide.createIcons();
  }

  function openMarketDetail(id) {
    const post = getFullMarketplace().find(p => p.id === id);
    if (!post) return;
    const container = document.getElementById("market-detail-content");
    const badgeCls = post.type === "mien-phi" ? "bg-[#B9DDCE] text-[#2C5E4F]" : post.type === "trao-doi" ? "bg-[#C7B8E5] text-[#3E3847]" : "bg-[#EFA8B8] text-[#3E3847]";
    const badgeLabel = post.type === "trao-doi" ? "Trao đổi đồ" : `${post.typeName} - ${post.priceText}`;
    container.innerHTML = `
      <button onclick="DressUpApp.closeModal('market-detail-modal')" aria-label="Đóng" class="du-glass-pill absolute top-3.5 right-3.5 w-10 h-10 sm:w-9 sm:h-9 rounded-full hover:bg-white flex items-center justify-center text-[#514B5C]">
        <i data-lucide="x" class="w-4 h-4"></i>
      </button>
      <div class="space-y-4">
        <div class="du-glass-well aspect-[16/10] rounded-2xl overflow-hidden">
          <img src="${post.image}" alt="${post.title}" class="w-full h-full object-cover" />
        </div>
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-xs font-display font-bold px-3 py-1 rounded-lg tabular-nums ${badgeCls}">${badgeLabel}</span>
          <span class="text-xs font-semibold text-[#686175] inline-flex items-center gap-1"><i data-lucide="map-pin" class="w-3.5 h-3.5 text-[#9E435E] shrink-0"></i>${post.address}</span>
        </div>
        <h3 class="font-display text-xl font-extrabold text-[#514B5C]">${post.title}</h3>
        <p class="text-sm text-[#686175] leading-relaxed">${post.description}</p>
        <div class="du-glass-well rounded-xl p-3.5 space-y-1 text-xs text-[#514B5C]">
          <div><strong>Kích cỡ:</strong> ${post.size}</div>
          <div><strong>Tình trạng:</strong> ${post.conditionText}</div>
          ${(post.specs || []).map(s => `<div>- ${s}</div>`).join("")}
          <div class="pt-1 text-[#9E435E] font-bold inline-flex items-center gap-1.5 tabular-nums"><i data-lucide="phone" class="w-3.5 h-3.5 shrink-0"></i>SĐT liên hệ: ${post.contact}</div>
        </div>
        <div class="flex flex-wrap gap-2.5 pt-2">
          <button onclick="DressUpApp.closeModal('market-detail-modal')" class="du-btn-secondary px-4 py-2.5">Đóng</button>
          <button onclick="DressUpApp.openMarketChat('${post.id}')" class="du-btn-secondary flex-1 py-2.5 inline-flex items-center justify-center gap-1.5">
            <i data-lucide="message-circle" class="w-4 h-4 text-[#9E435E]"></i>
            Nhắn tin
          </button>
          <button onclick="DressUpApp.sendExchangeRequest('${post.id}')" class="du-btn-primary flex-1 py-2.5">Gửi yêu cầu trao đổi</button>
        </div>
      </div>
    `;
    document.getElementById("market-detail-modal").classList.remove("hidden");
    if (window.lucide) window.lucide.createIcons();
  }

  function generateRandomMarketPhone() {
    const prefixes = ["09", "08", "02", "03"];
    const pre = prefixes[Math.floor(Math.random() * prefixes.length)];
    let rest = "";
    for (let i = 0; i < 8; i++) rest += String(Math.floor(Math.random() * 10));
    return pre + rest;
  }

  function getMarketChats() {
    return loadJSON(STORAGE_KEYS.MARKET_CHATS, {});
  }

  function renderMarketChatMessages(post) {
    const box = document.getElementById("mkt-chat-messages");
    if (!box || !post) return;
    const allChats = getMarketChats();
    let msgs = allChats[post.id];
    if (!msgs || msgs.length === 0) {
      msgs = [
        {
          sender: "seller",
          text: `Chào bạn! Mình là người đăng "${post.title}". Món này hiện vẫn đang ở khu vực ${post.district} (${post.conditionText}). Bạn cần hỏi thêm gì cứ nhắn mình hoặc gọi ${post.contact} nha!`,
          time: "Vừa xong"
        }
      ];
      allChats[post.id] = msgs;
      saveJSON(STORAGE_KEYS.MARKET_CHATS, allChats);
    }

    box.innerHTML = msgs.map(m => {
      const isMe = m.sender === "me";
      return `
        <div class="flex flex-col ${isMe ? "items-end" : "items-start"}">
          <div class="max-w-[85%] px-3 py-2 rounded-2xl text-xs leading-relaxed ${
            isMe
              ? "bg-[#514B5C] text-[#FFF9F5] rounded-br-sm"
              : "du-glass-pill text-[#514B5C] rounded-bl-sm"
          }">
            ${escapeHTML(m.text)}
          </div>
          <span class="text-[10px] text-[#8E869B] mt-0.5 px-1">${escapeHTML(m.time || "")}</span>
        </div>
      `;
    }).join("");
    box.scrollTop = box.scrollHeight;
  }

  function openMarketChat(postId) {
    const post = getFullMarketplace().find(p => p.id === postId);
    if (!post) return;
    closeModal("market-detail-modal");
    state.activeChatPostId = post.id;

    const thumbEl = document.getElementById("mkt-chat-thumb");
    const titleEl = document.getElementById("mkt-chat-title");
    const phoneEl = document.getElementById("mkt-chat-phone");
    if (thumbEl) thumbEl.src = post.image;
    if (titleEl) titleEl.textContent = post.title;
    if (phoneEl) phoneEl.textContent = `SĐT: ${post.contact} - ${post.district}`;

    renderMarketChatMessages(post);
    const chatBox = document.getElementById("market-chat-box");
    if (chatBox) {
      chatBox.classList.remove("hidden");
      if (window.lucide) window.lucide.createIcons();
      setTimeout(() => document.getElementById("mkt-chat-input")?.focus(), 60);
    }
  }

  function closeMarketChat() {
    state.activeChatPostId = null;
    document.getElementById("market-chat-box")?.classList.add("hidden");
  }

  function appendMarketChatMessage(text) {
    const clean = String(text || "").trim();
    if (!clean || !state.activeChatPostId) return;
    const post = getFullMarketplace().find(p => p.id === state.activeChatPostId);
    if (!post) return;

    const allChats = getMarketChats();
    const msgs = allChats[post.id] || [];
    const nowLabel = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    msgs.push({ sender: "me", text: clean, time: nowLabel });
    allChats[post.id] = msgs;
    saveJSON(STORAGE_KEYS.MARKET_CHATS, allChats);
    renderMarketChatMessages(post);

    const targetId = post.id;
    setTimeout(() => {
      const latestChats = getMarketChats();
      const thread = latestChats[targetId] || [];
      thread.push({
        sender: "seller",
        text: `Mình đã nhận được tin nhắn nhé! Món này size ${post.size}, giao tại ${post.address}. Bạn có thể gọi ${post.contact} hoặc nhắn giờ qua xem đồ nha.`,
        time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
      });
      latestChats[targetId] = thread;
      saveJSON(STORAGE_KEYS.MARKET_CHATS, latestChats);
      if (state.activeChatPostId === targetId) {
        renderMarketChatMessages(post);
      }
    }, 450);
  }

  function sendQuickMarketChat(text) {
    appendMarketChatMessage(text);
  }

  function submitMarketChat(e) {
    e.preventDefault();
    const input = document.getElementById("mkt-chat-input");
    if (!input) return;
    const val = input.value.trim();
    if (!val) return;
    input.value = "";
    appendMarketChatMessage(val);
  }

  function sendExchangeRequest(id) {
    closeModal("market-detail-modal");
    showToast(D.copy.success.sendExchange, "success");
  }

  // =========================================================
  // MODALS: ADD ITEM, POST MARKET, AUTH, PROFILE
  // =========================================================
  function openItemModal() {
    state.uploadedItemDataUrl = null;
    document.getElementById("item-edit-id").value = "";
    document.getElementById("item-name-input").value = "";
    document.getElementById("item-cat-input").value = "";
    document.getElementById("item-file-input").value = "";
    document.getElementById("item-preview-thumb").classList.add("hidden");
    document.getElementById("item-modal").classList.remove("hidden");
  }

  function handleItemImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast(D.copy.error.invalidImage, "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      state.uploadedItemDataUrl = reader.result;
      const thumb = document.getElementById("item-preview-thumb");
      thumb.src = reader.result;
      thumb.classList.remove("hidden");
    };
    reader.readAsDataURL(file);
  }

  function submitWardrobeItem(e) {
    e.preventDefault();
    const name = document.getElementById("item-name-input").value.trim();
    const cat = document.getElementById("item-cat-input").value;
    if (!state.uploadedItemDataUrl) {
      showToast(D.copy.error.noImage, "error");
      return;
    }
    if (!cat) {
      showToast(D.copy.error.noCategory, "error");
      return;
    }
    if (!name) {
      showToast(D.copy.error.missingInfo, "error");
      return;
    }

    const slotMap = {
      "Áo": ["top", "top", 40],
      "Áo khoác": ["outer", "outer", 50],
      "Quần": ["bottom", "pants", 30],
      "Váy": ["bottom", "skirt", 30],
      "Giày dép": ["shoes", "shoes", 20],
      "Phụ kiện": ["accessory", "bag", 60]
    };
    const [slot, subType, zIndex] = slotMap[cat] || ["top", "top", 40];

    const newItem = {
      id: "USR_" + Date.now(),
      name,
      category: cat,
      gender: document.getElementById("item-gender-input").value,
      weather: document.getElementById("item-weather-input").value,
      occasion: document.getElementById("item-occasion-input").value || "Đi chơi",
      style: document.getElementById("item-style-input").value,
      color: document.getElementById("item-color-input").value,
      slot,
      subType,
      fitPose: subType === "pants" ? "long-pants" : subType,
      zIndex,
      image: state.uploadedItemDataUrl,
      cutoutImage: state.uploadedItemDataUrl
    };

    const custom = loadJSON(STORAGE_KEYS.CUSTOM_ITEMS, []);
    custom.unshift(newItem);
    saveJSON(STORAGE_KEYS.CUSTOM_ITEMS, custom);
    closeModal("item-modal");
    renderWardrobeGrid();
    showToast(D.copy.success.addItem, "success");
  }

  function deleteCustomItem(id) {
    openConfirm(D.copy.confirm.deleteItem, () => {
      const next = loadJSON(STORAGE_KEYS.CUSTOM_ITEMS, []).filter(x => x.id !== id);
      saveJSON(STORAGE_KEYS.CUSTOM_ITEMS, next);
      renderWardrobeGrid();
      showToast(D.copy.success.deleteItem, "success");
    });
  }

  function _openMarketPostModalDirect() {
    state.uploadedMarketDataUrl = null;
    document.getElementById("mkt-title-input").value = "";
    const phoneInput = document.getElementById("mkt-phone-input");
    if (phoneInput) phoneInput.value = "";
    document.getElementById("mkt-file-input").value = "";
    document.getElementById("market-post-modal").classList.remove("hidden");
  }

  function openMarketPostModal() {
    if (!state.user) {
      openAuthModal("signin", {
        nextAction: "openMarketPost",
        reason: "Bạn chưa đăng nhập! Vui lòng đăng nhập (hoặc đăng ký tài khoản mới) để đăng bán, trao đổi hoặc tặng món đồ trên Chợ DressUp."
      });
      showToast("Vui lòng đăng nhập hoặc đăng ký trước khi đăng món đồ.", "info");
      return;
    }
    _openMarketPostModalDirect();
  }

  function toggleMarketPriceField() {
    const t = document.getElementById("mkt-type-input").value;
    document.getElementById("mkt-price-wrap").classList.toggle("hidden", t !== "thanh-ly");
  }

  function handleMarketImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => { state.uploadedMarketDataUrl = reader.result; };
    reader.readAsDataURL(file);
  }

  function submitMarketPost(e) {
    e.preventDefault();
    const title = document.getElementById("mkt-title-input").value.trim();
    if (!title) {
      showToast(D.copy.error.missingInfo, "error");
      return;
    }
    const type = document.getElementById("mkt-type-input").value;
    const rawPrice = Number(document.getElementById("mkt-price-input").value || 0);
    const price = type === "mien-phi" ? 0 : type === "trao-doi" ? 1 : rawPrice;
    const priceText = type === "mien-phi" ? "0đ" : type === "trao-doi" ? "Trao đổi" : rawPrice.toLocaleString("vi-VN") + "đ";
    const typeName = type === "mien-phi" ? "Tặng miễn phí" : type === "trao-doi" ? "Trao đổi" : "Thanh lý";
    const district = document.getElementById("mkt-district-input").value;
    const cond = Number(document.getElementById("mkt-cond-input").value || 90);
    const desc = document.getElementById("mkt-desc-input").value.trim() || "Món đồ cá nhân còn sử dụng tốt, ưu tiên giao dịch trực tiếp tại Hà Nội.";
    const rawPhone = (document.getElementById("mkt-phone-input")?.value || "").replace(/\s+/g, "");
    const phone = /^0[2389]\d{8}$/.test(rawPhone) ? rawPhone : generateRandomMarketPhone();

    const newPost = {
      id: "USR_MKT_" + Date.now(),
      type,
      typeName,
      title,
      category: "Áo",
      price,
      priceText,
      district,
      address: `${district}, Hà Nội`,
      conditionPercent: cond,
      conditionText: `Độ mới: ${cond}%`,
      size: "Free size / M",
      specs: [`Đăng bởi ${state.user?.name || "Thành viên DressUp"}`],
      description: desc,
      contact: phone,
      image: state.uploadedMarketDataUrl || "./assets/dressup/market/mkt-01.jpg"
    };

    const custom = loadJSON(STORAGE_KEYS.MARKET_POSTS, []);
    custom.unshift(newPost);
    saveJSON(STORAGE_KEYS.MARKET_POSTS, custom);
    closeModal("market-post-modal");
    renderMarketplace();
    showToast(D.copy.success.postMarket, "success");
  }

  function deleteMarketPost(id) {
    openConfirm(D.copy.confirm.deletePost, () => {
      const next = loadJSON(STORAGE_KEYS.MARKET_POSTS, []).filter(x => x.id !== id);
      saveJSON(STORAGE_KEYS.MARKET_POSTS, next);
      renderMarketplace();
      renderProfilePosts();
      showToast("Đã xóa bài đăng khỏi Chợ đồ.", "success");
    });
  }

  // Auth & Account
  const TESTER_ACCOUNT = {
    name: "Tester DressUp",
    email: "tester@dressup.vn",
    password: "123456",
    isTester: true
  };

  function getStoredAccounts() {
    return loadJSON(STORAGE_KEYS.USER_ACCOUNTS, []);
  }

  function setAuthError(msg) {
    const box = document.getElementById("auth-error-box");
    if (!box) return;
    if (msg) {
      box.textContent = msg;
      box.classList.remove("hidden");
    } else {
      box.textContent = "";
      box.classList.add("hidden");
    }
  }

  function fillTesterCredentials() {
    const emailEl = document.getElementById("auth-email-input");
    const passEl = document.getElementById("auth-pass-input");
    if (emailEl) emailEl.value = TESTER_ACCOUNT.email;
    if (passEl) {
      passEl.value = TESTER_ACCOUNT.password;
      passEl.type = "password";
    }
    const eyeEl = document.getElementById("auth-pass-eye");
    if (eyeEl) eyeEl.setAttribute("data-lucide", "eye");
    setAuthError("");
    if (window.lucide) window.lucide.createIcons();
  }

  function toggleAuthPassVisibility() {
    const passEl = document.getElementById("auth-pass-input");
    const confirmEl = document.getElementById("auth-confirm-input");
    const eyeEl = document.getElementById("auth-pass-eye");
    if (!passEl) return;
    const nextType = passEl.type === "password" ? "text" : "password";
    passEl.type = nextType;
    if (confirmEl) confirmEl.type = nextType;
    if (eyeEl) eyeEl.setAttribute("data-lucide", nextType === "text" ? "eye-off" : "eye");
    if (window.lucide) window.lucide.createIcons();
  }

  function openAuthModal(mode = "signin", opts = {}) {
    state.pendingAfterAuth = opts.nextAction || null;
    const banner = document.getElementById("auth-context-banner");
    const bannerText = document.getElementById("auth-context-text");
    if (banner && bannerText) {
      if (opts.reason) {
        bannerText.textContent = opts.reason;
        banner.classList.remove("hidden");
      } else {
        banner.classList.add("hidden");
      }
    }
    switchAuthMode(mode);
    document.getElementById("auth-modal")?.classList.remove("hidden");
    if (window.lucide) window.lucide.createIcons();
  }

  function openAccountOrAuth() {
    if (state.user) {
      document.getElementById("profile-user-name").textContent = state.user.name + (state.user.isTester ? " (Demo)" : "");
      document.getElementById("profile-user-email").textContent = state.user.email;
      document.getElementById("profile-avatar-initial").textContent = (state.user.name[0] || "D").toUpperCase();
      renderOutfitOnStage("profile-mannequin-preview", state.builder, state.mannequin.gender);
      renderProfilePosts();
      document.getElementById("profile-modal").classList.remove("hidden");
    } else {
      openAuthModal("signin");
    }
  }

  function switchAuthMode(mode) {
    state.authMode = mode;
    const isUp = mode === "signup";
    setAuthError("");

    document.getElementById("auth-name-wrap")?.classList.toggle("hidden", !isUp);
    document.getElementById("auth-confirm-wrap")?.classList.toggle("hidden", !isUp);
    document.getElementById("auth-tester-card")?.classList.toggle("hidden", isUp);
    document.getElementById("auth-forgot-btn")?.classList.toggle("hidden", isUp);

    const nameEl = document.getElementById("auth-name-input");
    const emailEl = document.getElementById("auth-email-input");
    const passEl = document.getElementById("auth-pass-input");
    const confirmEl = document.getElementById("auth-confirm-input");

    if (nameEl) nameEl.required = isUp;
    if (confirmEl) confirmEl.required = isUp;

    if (isUp) {
      if (nameEl) nameEl.value = "";
      if (emailEl) emailEl.value = "";
      if (passEl) {
        passEl.value = "";
        passEl.type = "password";
      }
      if (confirmEl) {
        confirmEl.value = "";
        confirmEl.type = "password";
      }
    } else {
      fillTesterCredentials();
    }

    const headingEl = document.getElementById("auth-heading");
    const subEl = document.getElementById("auth-subtext");
    const submitEl = document.getElementById("auth-submit-btn");
    const footerEl = document.getElementById("auth-footer-switch");
    if (headingEl) headingEl.textContent = isUp ? "Đăng ký tài khoản" : "Đăng nhập";
    if (subEl) {
      subEl.textContent = isUp
        ? "Tạo tài khoản cá nhân để lưu tủ đồ và đăng món đồ lên Chợ DressUp."
        : "Khám phá tủ đồ điện tử và đăng bán trên Chợ đồ DressUp.";
    }
    if (submitEl) submitEl.textContent = isUp ? "Đăng ký ngay" : "Đăng nhập";
    if (footerEl) {
      footerEl.innerHTML = isUp
        ? `Đã có tài khoản? <button type="button" onclick="DressUpApp.switchAuthMode('signin')" class="font-bold text-[#9E435E] hover:underline">Đăng nhập ngay</button>`
        : `Chưa có tài khoản? <button type="button" onclick="DressUpApp.switchAuthMode('signup')" class="font-bold text-[#9E435E] hover:underline">Đăng ký tài khoản mới</button>`;
    }

    const tabIn = document.getElementById("auth-tab-signin");
    const tabUp = document.getElementById("auth-tab-signup");
    if (tabIn) tabIn.className = !isUp ? "px-4 py-1.5 rounded-lg text-xs font-display font-bold bg-white shadow-2xs text-[#514B5C]" : "px-4 py-1.5 rounded-lg text-xs font-display font-bold text-[#686175]";
    if (tabUp) tabUp.className = isUp ? "px-4 py-1.5 rounded-lg text-xs font-display font-bold bg-white shadow-2xs text-[#514B5C]" : "px-4 py-1.5 rounded-lg text-xs font-display font-bold text-[#686175]";
    if (window.lucide) window.lucide.createIcons();
  }

  function submitAuth(e) {
    e.preventDefault();
    setAuthError("");

    const email = (document.getElementById("auth-email-input")?.value || "").trim().toLowerCase();
    const password = document.getElementById("auth-pass-input")?.value || "";
    const isSignup = state.authMode === "signup";
    const accounts = getStoredAccounts();

    if (!email || !password) {
      setAuthError("Vui lòng nhập đầy đủ email và mật khẩu.");
      return;
    }

    if (isSignup) {
      const nameInput = (document.getElementById("auth-name-input")?.value || "").trim();
      const confirmPass = document.getElementById("auth-confirm-input")?.value || "";
      if (!nameInput) {
        setAuthError("Vui lòng nhập tên hiển thị của bạn.");
        return;
      }
      if (password.length < 6) {
        setAuthError("Mật khẩu cần tối thiểu 6 ký tự.");
        return;
      }
      if (password !== confirmPass) {
        setAuthError("Mật khẩu xác nhận chưa khớp. Vui lòng kiểm tra lại.");
        return;
      }
      const duplicate = email === TESTER_ACCOUNT.email || accounts.some(a => a.email.toLowerCase() === email);
      if (duplicate) {
        setAuthError("Email này đã tồn tại trên hệ thống. Vui lòng chuyển sang tab Đăng nhập.");
        return;
      }
      const created = { name: nameInput, email, password, createdAt: Date.now() };
      accounts.push(created);
      saveJSON(STORAGE_KEYS.USER_ACCOUNTS, accounts);
      state.user = { name: created.name, email: created.email, isTester: false };
    } else {
      const pool = [TESTER_ACCOUNT, ...accounts];
      const matched = pool.find(a => a.email.toLowerCase() === email);
      if (!matched) {
        setAuthError("Tài khoản chưa được đăng ký. Hãy chuyển sang tab Đăng ký hoặc bấm Điền nhanh Tester.");
        return;
      }
      if (matched.password !== password) {
        setAuthError("Mật khẩu chưa chính xác. Bạn có thể bấm Điền nhanh để dùng tài khoản Tester.");
        return;
      }
      state.user = { name: matched.name, email: matched.email, isTester: !!matched.isTester };
    }

    saveJSON(STORAGE_KEYS.USER_AUTH, state.user);
    syncHeaderAccount();
    const resumeAction = state.pendingAfterAuth;
    state.pendingAfterAuth = null;
    closeModal("auth-modal");
    showToast(isSignup ? D.copy.success.register : D.copy.success.login, "success");

    if (resumeAction === "openMarketPost") {
      setTimeout(() => _openMarketPostModalDirect(), 120);
    }
  }

  function logoutUser() {
    state.user = null;
    localStorage.removeItem(STORAGE_KEYS.USER_AUTH);
    syncHeaderAccount();
    closeModal("profile-modal");
    showToast("Đã đăng xuất khỏi tài khoản.", "success");
  }

  function syncHeaderAccount() {
    const lbl = document.getElementById("header-account-label");
    if (lbl) lbl.textContent = state.user ? state.user.name : "Đăng nhập";
  }

  function switchProfileTab(tab) {
    ["mannequin", "posts", "password"].forEach(t => {
      document.getElementById(`prof-panel-${t}`).classList.toggle("hidden", t !== tab);
      document.getElementById(`prof-tab-${t}`).className = t === tab
        ? "px-4 py-2 rounded-xl text-xs font-display font-bold bg-[#514B5C] text-[#FFF9F5]"
        : "px-4 py-2 rounded-xl text-xs font-display font-bold bg-[#FFF9F5] text-[#686175]";
    });
  }

  function renderProfilePosts() {
    const el = document.getElementById("profile-posted-list");
    if (!el) return;
    const customPosts = loadJSON(STORAGE_KEYS.MARKET_POSTS, []);
    const customItems = loadJSON(STORAGE_KEYS.CUSTOM_ITEMS, []);
    if (!customPosts.length && !customItems.length) {
      el.innerHTML = `<div class="text-xs text-[#686175] bg-[#FFF9F5] rounded-xl p-4 border border-[#E9E4EE]">Bạn chưa đăng bài chợ đồ hay thêm món đồ cá nhân nào. Thử bấm "+ Thêm vào tủ đồ" hoặc "Đăng món đồ" nhé!</div>`;
      return;
    }
    el.innerHTML = `
      <div class="text-xs font-bold text-[#514B5C]">Món đồ đã thêm (${customItems.length}) • Bài đăng chợ đồ (${customPosts.length})</div>
      ${customPosts.map(p => `
        <div class="flex items-center justify-between gap-2 bg-[#FFF9F5] p-2.5 rounded-xl border border-[#E9E4EE] text-xs">
          <span class="font-semibold truncate">${p.title} (${p.priceText})</span>
          <button onclick="DressUpApp.deleteMarketPost('${p.id}')" class="text-red-500 font-bold shrink-0">Xóa</button>
        </div>
      `).join("")}
    `;
  }

  function submitPasswordChange(e) {
    e.preventDefault();
    if (!state.user) return;
    if (state.user.isTester) {
      showToast("Tài khoản Tester Demo giữ nguyên mật khẩu mặc định (123456).", "info");
      return;
    }
    const oldPass = document.getElementById("prof-old-pass-input")?.value || "";
    const newPass = document.getElementById("prof-new-pass-input")?.value || "";
    const accounts = getStoredAccounts();
    const idx = accounts.findIndex(a => a.email.toLowerCase() === state.user.email.toLowerCase());
    if (idx === -1) {
      showToast("Không tìm thấy thông tin tài khoản lưu cục bộ.", "error");
      return;
    }
    if (accounts[idx].password !== oldPass) {
      showToast("Mật khẩu hiện tại chưa chính xác.", "error");
      return;
    }
    accounts[idx].password = newPass;
    saveJSON(STORAGE_KEYS.USER_ACCOUNTS, accounts);
    e.target.reset();
    showToast("Mật khẩu đã được cập nhật thành công!", "success");
    closeModal("profile-modal");
  }

  // Static Copy Sections (Features, Onboarding, About Us)
  function renderStaticSections() {
    const fGrid = document.getElementById("features-grid");
    const featureBadges = [
      "bg-[#EFA8B8]/35 text-[#3E3847]",
      "bg-[#C7B8E5]/40 text-[#3E3847]",
      "bg-[#B9DDCE]/50 text-[#2C5E4F]",
      "bg-[#EFA8B8]/35 text-[#3E3847]"
    ];
    if (fGrid) {
      fGrid.innerHTML = D.features.map((f, idx) => `
        <div class="du-card du-card-interactive p-5 space-y-3">
          <div class="du-glass-pill w-10 h-10 rounded-xl ${featureBadges[idx % featureBadges.length]} flex items-center justify-center">
            <i data-lucide="${f.icon}" class="w-5 h-5"></i>
          </div>
          <h3 class="font-display text-base font-extrabold text-[#514B5C]">${f.title}</h3>
          <p class="text-xs sm:text-sm text-[#686175] leading-relaxed">${f.desc}</p>
        </div>
      `).join("");
    }

    const obGrid = document.getElementById("onboarding-steps-grid");
    if (obGrid) {
      obGrid.innerHTML = D.onboarding.map(s => `
        <div class="du-card du-card-interactive p-5 space-y-2">
          <div class="font-display text-xs font-extrabold tracking-[0.12em] uppercase text-[#2C5E4F] tabular-nums">Bước ${String(s.step).padStart(2, "0")}</div>
          <h3 class="font-display text-sm font-bold text-[#514B5C]">${s.title}</h3>
          <p class="text-xs text-[#686175] leading-relaxed">${s.desc}</p>
        </div>
      `).join("");
    }

    const abEl = document.getElementById("about-us-paragraphs");
    if (abEl) {
      abEl.innerHTML = D.aboutUs.paragraphs.map(p => `<p>${p}</p>`).join("");
    }
  }

  // =========================================================
  // 6. CUSTOMER REVIEWS & ACTIVITY REGISTRATION
  // =========================================================
  function renderReviews() {
    const grid = document.getElementById("reviews-grid");
    if (!grid) return;
    const custom = loadJSON(STORAGE_KEYS.REVIEWS, []);
    const list = [...custom, ...(D.reviews || [])];

    const avg = list.length
      ? (list.reduce((sum, r) => sum + Number(r.rating || 5), 0) / list.length).toFixed(1)
      : "5.0";
    const avgEl = document.getElementById("reviews-avg-score");
    const cntEl = document.getElementById("reviews-total-count");
    if (avgEl) avgEl.textContent = avg;
    if (cntEl) cntEl.textContent = `${list.length} đánh giá`;

    grid.innerHTML = list.map(r => {
      const stars = Array.from({ length: 5 }, (_, idx) => {
        const filled = idx < Number(r.rating || 5);
        return `<i data-lucide="star" class="w-3.5 h-3.5 ${filled ? "text-[#9E435E] fill-current" : "text-[#C7B8E5]"}"></i>`;
      }).join("");
      return `
        <article class="du-card du-card-interactive p-5 space-y-3 flex flex-col justify-between">
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-0.5" aria-label="${Number(r.rating || 5)} trên 5 sao">${stars}</div>
              <span class="text-[11px] font-semibold text-[#6D5698]">${escapeHTML(r.feature)}</span>
            </div>
            <p class="text-xs sm:text-sm text-[#514B5C] leading-relaxed">"${escapeHTML(r.comment)}"</p>
          </div>
          <div class="pt-3 border-t border-white/75 flex items-center justify-between gap-2">
            <div>
              <div class="font-display text-xs sm:text-sm font-bold text-[#514B5C]">${escapeHTML(r.name)}</div>
              <div class="text-[11px] text-[#686175]">${escapeHTML(r.role || "Người dùng DressUp")}</div>
            </div>
            <span class="text-[11px] font-semibold text-[#2C5E4F]">Đã trải nghiệm</span>
          </div>
        </article>
      `;
    }).join("");
    if (window.lucide) window.lucide.createIcons();
  }

  function toggleReviewForm(force) {
    const panel = document.getElementById("review-form-panel");
    if (!panel) return;
    const willShow = typeof force === "boolean" ? force : panel.classList.contains("hidden");
    panel.classList.toggle("hidden", !willShow);
  }

  function submitCustomerReview(e) {
    e.preventDefault();
    const name = document.getElementById("rev-name-input")?.value.trim();
    const role = document.getElementById("rev-role-input")?.value.trim() || "Thành viên cộng đồng DressUp";
    const feature = document.getElementById("rev-feature-input")?.value || "Phối đồ 6 lớp";
    const rating = Number(document.getElementById("rev-rating-input")?.value || 5);
    const comment = document.getElementById("rev-comment-input")?.value.trim();

    if (!name || !comment) {
      showToast(D.copy.error.missingInfo, "error");
      return;
    }

    const custom = loadJSON(STORAGE_KEYS.REVIEWS, []);
    custom.unshift({
      id: `USR_REV_${Date.now()}`,
      name,
      role,
      rating,
      feature,
      comment
    });
    saveJSON(STORAGE_KEYS.REVIEWS, custom);
    e.target.reset();
    toggleReviewForm(false);
    renderReviews();
    showToast("Cảm ơn bạn đã gửi đánh giá trải nghiệm DressUp!", "success");
  }

  function renderActivities() {
    const listEl = document.getElementById("activities-list");
    const selectEl = document.getElementById("act-event-input");
    const acts = D.activities || [];

    if (listEl) {
      listEl.innerHTML = acts.map((act, idx) => `
        <div class="du-card du-card-interactive p-4 space-y-1">
          <div class="text-[11px] font-display font-bold uppercase tracking-[0.1em] text-[#2C5E4F] tabular-nums">Hoạt động 0${idx + 1}</div>
          <h3 class="font-display text-sm font-bold text-[#514B5C]">${escapeHTML(act.title)}</h3>
          <p class="text-xs text-[#686175] flex items-center gap-1.5">
            <i data-lucide="calendar" class="w-3.5 h-3.5 text-[#9E435E] shrink-0"></i>
            <span>${escapeHTML(act.schedule)}</span>
          </p>
        </div>
      `).join("");
    }

    if (selectEl && selectEl.options.length === 0) {
      selectEl.innerHTML = acts.map(act =>
        `<option value="${escapeHTML(act.title)}">${escapeHTML(act.title)} (${escapeHTML(act.schedule)})</option>`
      ).join("");
    }

    const regListEl = document.getElementById("activity-reg-list");
    if (regListEl) {
      const regs = loadJSON(STORAGE_KEYS.ACTIVITIES, []);
      if (regs.length === 0) {
        regListEl.innerHTML = "";
      } else {
        regListEl.innerHTML = `
          <div class="pt-3 border-t border-white/75 space-y-2">
            <div class="text-xs font-display font-bold text-[#2C5E4F]">Hoạt động bạn đã đăng ký (${regs.length})</div>
            ${regs.slice(0, 3).map(reg => `
              <div class="du-glass-well rounded-xl px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div class="font-semibold text-[#514B5C]">${escapeHTML(reg.eventTitle)}</div>
                <div class="text-[#686175] shrink-0">${escapeHTML(reg.name)} - ${escapeHTML(reg.mode)}</div>
              </div>
            `).join("")}
          </div>
        `;
      }
    }
    if (window.lucide) window.lucide.createIcons();
  }

  function submitActivityRegistration(e) {
    e.preventDefault();
    const name = document.getElementById("act-name-input")?.value.trim();
    const phone = document.getElementById("act-phone-input")?.value.trim();
    const email = document.getElementById("act-email-input")?.value.trim();
    const mode = document.getElementById("act-mode-input")?.value || "Trực tiếp tại Hà Nội";
    const eventTitle = document.getElementById("act-event-input")?.value;
    const note = document.getElementById("act-note-input")?.value.trim() || "";

    if (!name || !phone || !email || !eventTitle) {
      showToast(D.copy.error.missingInfo, "error");
      return;
    }

    const regs = loadJSON(STORAGE_KEYS.ACTIVITIES, []);
    regs.unshift({
      id: `REG_${Date.now()}`,
      name,
      phone,
      email,
      mode,
      eventTitle,
      note,
      createdAt: new Date().toLocaleDateString("vi-VN")
    });
    saveJSON(STORAGE_KEYS.ACTIVITIES, regs);
    e.target.reset();
    renderActivities();
    showToast(`Đăng ký thành công "${eventTitle}"! DressUp sẽ liên hệ xác nhận qua ${phone}.`, "success");
  }

  const POLICIES = {
    privacy: {
      title: "Chính sách bảo mật & Dữ liệu",
      updated: "Cập nhật lần cuối: 12/2026",
      sections: [
        "1. Phạm vi & Lưu trữ cục bộ: DressUp chỉ lưu thông tin bạn chủ động nhập (tên hiển thị, ảnh món đồ, bài đăng Chợ đồ, đánh giá và đăng ký hoạt động) trực tiếp trên trình duyệt (localStorage), không bán dữ liệu hay cài cookie quảng cáo bên thứ ba.",
        "2. Bảo vệ số điện thoại Chợ đồ: Số điện thoại liên hệ chỉ hiển thị để người mua/đổi đồ kết nối trực tiếp khi giao dịch.",
        "3. Quyền kiểm soát dữ liệu: Bạn có thể xóa từng mục hoặc toàn bộ dữ liệu trình duyệt bất kỳ lúc nào. Liên hệ hỗ trợ: 0868354469 hoặc dressup.service.vn@gmail.com."
      ]
    },
    terms: {
      title: "Điều khoản sử dụng nền tảng",
      updated: "Cập nhật lần cuối: 12/2026",
      sections: [
        "1. Mục đích sử dụng: DressUp hỗ trợ quản lý tủ đồ điện tử, phối đồ 6 lớp, gợi ý outfit và kết nối trao đổi quần áo bền vững cho học sinh, sinh viên.",
        "2. Trách nhiệm nội dung: Người dùng cam kết chỉ đăng tải hình ảnh trang phục phù hợp và chịu trách nhiệm về tính trung thực của bài đăng.",
        "3. Liên kết mua sắm bên thứ ba: Các gợi ý sản phẩm sang Shopee, TikTok Shop, Lazada mang tính tham khảo; giá bán và tồn kho do nhà bán quyết định tại thời điểm truy cập."
      ]
    },
    market: {
      title: "Quy định giao dịch Chợ đồ",
      updated: "Cập nhật lần cuối: 12/2026",
      sections: [
        "1. Minh bạch tình trạng: Tin thanh lý, trao đổi hoặc tặng 0đ cần mô tả đúng độ mới (%), kích cỡ và lỗi nhỏ (nếu có).",
        "2. An toàn giao dịch: Khuyến khích kiểm tra đồ trực tiếp tại điểm công cộng hoặc khuôn viên trường học trước khi thanh toán hoặc đổi đồ.",
        "3. Nghiêm cấm: Không đăng hàng giả, không đặt cọc qua link lạ và không spam tin nhắn làm phiền người đăng."
      ]
    },
    community: {
      title: "Quy định cộng đồng",
      updated: "Cập nhật lần cuối: 12/2026",
      sections: [
        "1. Giao tiếp văn minh: Giữ thái độ tôn trọng, lịch sự khi gửi đánh giá, đăng ký workshop hoặc nhắn tin trao đổi đồ.",
        "2. Nội dung phù hợp: Không sử dụng ngôn từ công kích, kỳ thị, quảng cáo trái phép hoặc đăng nội dung không liên quan đến trang phục.",
        "3. Báo cáo vi phạm: Phản hồi qua nút Góp ý ẩn danh hoặc hotline 0868354469."
      ]
    }
  };

  function openPolicyModal(key) {
    const p = POLICIES[key] || POLICIES.privacy;
    const titleEl = document.getElementById("policy-modal-title");
    const updEl = document.getElementById("policy-modal-updated");
    const bodyEl = document.getElementById("policy-modal-body");
    if (titleEl) titleEl.textContent = p.title;
    if (updEl) updEl.textContent = p.updated;
    if (bodyEl) {
      bodyEl.innerHTML = p.sections.map(s => `<p>${escapeHTML(s)}</p>`).join("");
    }
    document.getElementById("policy-modal")?.classList.remove("hidden");
    if (window.lucide) window.lucide.createIcons();
  }

  function openFeedbackModal() {
    const msgEl = document.getElementById("fb-message-input");
    if (msgEl) msgEl.value = "";
    document.getElementById("feedback-modal")?.classList.remove("hidden");
    if (window.lucide) window.lucide.createIcons();
    setTimeout(() => msgEl?.focus(), 60);
  }

  function submitAnonymousFeedback(e) {
    e.preventDefault();
    const topic = document.getElementById("fb-topic-input")?.value || "Góp ý chung";
    const msg = document.getElementById("fb-message-input")?.value.trim();
    if (!msg) {
      showToast(D.copy.error.missingInfo, "error");
      return;
    }
    const list = loadJSON(STORAGE_KEYS.ANON_FEEDBACK, []);
    list.unshift({
      id: `FB_${Date.now()}`,
      topic,
      msg,
      createdAt: new Date().toLocaleString("vi-VN")
    });
    saveJSON(STORAGE_KEYS.ANON_FEEDBACK, list);
    e.target.reset();
    closeModal("feedback-modal");
    showToast("Đã gửi góp ý ẩn danh thành công. Cảm ơn bạn đã đồng hành cùng DressUp!", "success");
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.add("hidden");
    if (id === "auth-modal") {
      state.pendingAfterAuth = null;
      document.getElementById("auth-context-banner")?.classList.add("hidden");
      setAuthError("");
    }
  }

  function closeTopmostModal() {
    const order = [
      "confirm-modal",
      "feedback-modal",
      "policy-modal",
      "missing-shop-modal",
      "market-detail-modal",
      "market-post-modal",
      "item-modal",
      "profile-modal",
      "auth-modal"
    ];
    for (const id of order) {
      const el = document.getElementById(id);
      if (el && !el.classList.contains("hidden")) {
        if (id === "confirm-modal") {
          resolveConfirm(false);
        } else {
          closeModal(id);
        }
        return true;
      }
    }
    const chatBox = document.getElementById("market-chat-box");
    if (chatBox && !chatBox.classList.contains("hidden")) {
      closeMarketChat();
      return true;
    }
    return false;
  }

  function switchPageTab(pageId, opts = {}) {
    const raw = (pageId || "studio").replace(/^#/, "");
    const studioAnchors = ["home", "studio-wardrobe", "suggestions"];
    const targetPage = raw === "activities"
      ? "community"
      : studioAnchors.includes(raw)
        ? "studio"
        : (PAGE_IDS.includes(raw) ? raw : "studio");
    state.activePage = targetPage;

    document.querySelectorAll("[data-page-section='true']").forEach(sec => {
      const isMatch = sec.id === targetPage;
      sec.classList.toggle("hidden", !isMatch);
      sec.classList.remove("du-page-enter");
      if (isMatch) {
        void sec.offsetWidth;
        sec.classList.add("du-page-enter");
      }
    });

    document.querySelectorAll("[data-nav-section]").forEach(link => {
      link.classList.toggle("is-active", link.dataset.navSection === targetPage);
    });

    document.querySelectorAll("#mobile-nav-drawer a[href^='#']").forEach(link => {
      const hrefTarget = (link.getAttribute("href") || "").replace(/^#/, "");
      const active = hrefTarget === targetPage;
      link.classList.toggle("bg-[#FFF9F5]", active);
      link.classList.toggle("text-[#9E435E]", active);
    });

    toggleMobileMenu(false);

    if (opts.updateHash !== false) {
      const nextHash = (raw === "suggestions" || raw === "studio-wardrobe") ? `#${raw}` : `#${targetPage}`;
      if (window.location.hash !== nextHash) {
        try {
          history.pushState({ page: targetPage }, "", nextHash);
        } catch {
          window.location.hash = nextHash;
        }
      }
    }

    if (!opts.skipScroll) {
      if (raw === "activities" || raw === "suggestions" || raw === "studio-wardrobe") {
        setTimeout(() => document.getElementById(raw)?.scrollIntoView({ behavior: "smooth" }), 50);
      } else {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    }
  }

  function setupModalAndNavPolish() {
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (closeTopmostModal()) return;
        const drawer = document.getElementById("mobile-nav-drawer");
        if (drawer && !drawer.classList.contains("hidden")) {
          toggleMobileMenu(false);
        }
      }
    });

    document.querySelectorAll("[data-modal-backdrop='true']").forEach(modalEl => {
      modalEl.addEventListener("click", (e) => {
        if (e.target !== modalEl) return;
        if (modalEl.id === "confirm-modal") {
          resolveConfirm(false);
        } else {
          closeModal(modalEl.id);
        }
      });
    });

    // Route all internal section links as discrete tabs
    const subAnchors = ["home", "activities", "suggestions", "studio-wardrobe"];
    document.addEventListener("click", (e) => {
      const anchor = e.target.closest("a[href^='#']");
      if (!anchor) return;
      const target = (anchor.getAttribute("href") || "").replace(/^#/, "");
      if (PAGE_IDS.includes(target) || subAnchors.includes(target)) {
        e.preventDefault();
        switchPageTab(target);
      }
    });

    window.addEventListener("hashchange", () => {
      const hashPage = window.location.hash.replace(/^#/, "");
      if (PAGE_IDS.includes(hashPage) || subAnchors.includes(hashPage)) {
        switchPageTab(hashPage, { updateHash: false });
      }
    });

    window.addEventListener("popstate", () => {
      const hashPage = window.location.hash.replace(/^#/, "") || "studio";
      switchPageTab(hashPage, { updateHash: false });
    });

    let lastIsMobile = window.innerWidth < 768;
    window.addEventListener("resize", () => {
      const isMobile = window.innerWidth < 768;
      if (isMobile !== lastIsMobile) {
        lastIsMobile = isMobile;
        renderWardrobeGrid();
      }
    });
  }

  function toggleMobileMenu(force) {
    const m = document.getElementById("mobile-nav-drawer");
    const btn = document.getElementById("mobile-menu-toggle");
    if (!m) return;
    const willOpen = typeof force === "boolean" ? force : m.classList.contains("hidden");
    m.classList.toggle("hidden", !willOpen);
    if (btn) btn.setAttribute("aria-expanded", String(willOpen));
  }

  function focusSearch() {
    switchWorkspaceTab("items");
    switchPageTab("studio-wardrobe");
    setTimeout(() => document.getElementById("wardrobe-search-input")?.focus(), 220);
  }

  function scrollToMannequin() {
    if (state.activePage !== "studio") {
      switchPageTab("studio");
    }
    setTimeout(() => document.getElementById("mannequin-builder-panel")?.scrollIntoView({ behavior: "smooth" }), 60);
  }

  // BOOTSTRAP
  function init() {
    state.user = loadJSON(STORAGE_KEYS.USER_AUTH, null);
    const prefs = loadJSON(STORAGE_KEYS.MANNEQUIN_PREFS, null);
    if (prefs) state.mannequin = { ...state.mannequin, ...prefs };

    syncHeaderAccount();
    syncMannequinGenderButtons();
    switchWorkspaceTab("items");
    renderHeroPreview();
    renderCategoryPills();

    // Load OUT_01 initially onto Studio Mannequin so it showcases live layered garments immediately
    if (D.lookbook.length > 0) {
      applyOutfitToBuilder(resolveLookbookRow(D.lookbook[0]), D.lookbook[0].gender);
    } else {
      updateBuilderUI();
    }

    runSuggestionsEngine();
    renderMarketplace();
    renderStaticSections();
    renderReviews();
    renderActivities();
    setupModalAndNavPolish();

    const initialHash = window.location.hash.replace(/^#/, "");
    const scrollAnchors = ["activities", "suggestions", "studio-wardrobe"];
    switchPageTab(PAGE_IDS.includes(initialHash) || scrollAnchors.includes(initialHash) ? initialHash : "studio", {
      updateHash: false,
      skipScroll: !scrollAnchors.includes(initialHash)
    });
    if (window.lucide) window.lucide.createIcons();
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    switchPageTab,
    switchWorkspaceTab,
    setWardrobeCategory,
    handleWardrobeFilter,
    toggleMobileWardrobe,
    toggleWearItem,
    clearBuilder,
    randomizeOutfit,
    saveCurrentOutfit,
    setMannequinGender,
    setMannequinTone,
    toggleDisplayMode,
    toggleTuckMode,
    cycleHeroLookbook,
    loadHeroLookbookIntoStudio,
    loadLookbookByIndex,
    loadSavedOutfit,
    deleteSavedOutfit,
    renderShoppingGrid,
    openMissingShopModal,
    setSugFilter,
    cycleSuggestion,
    applySuggestionToStudio,
    saveSuggestedOutfit,
    triggerBuilderSmartSuggest,
    setMarketSort,
    setMarketType,
    renderMarketplace,
    openMarketDetail,
    openMarketChat,
    closeMarketChat,
    sendQuickMarketChat,
    submitMarketChat,
    sendExchangeRequest,
    openMarketPostModal,
    toggleMarketPriceField,
    handleMarketImageUpload,
    submitMarketPost,
    deleteMarketPost,
    openItemModal,
    handleItemImageUpload,
    submitWardrobeItem,
    deleteCustomItem,
    openAccountOrAuth,
    openAuthModal,
    fillTesterCredentials,
    toggleAuthPassVisibility,
    switchAuthMode,
    submitAuth,
    logoutUser,
    switchProfileTab,
    submitPasswordChange,
    closeModal,
    resolveConfirm,
    showToast,
    toggleMobileMenu,
    focusSearch,
    scrollToMannequin,
    toggleReviewForm,
    submitCustomerReview,
    submitActivityRegistration,
    openPolicyModal,
    openFeedbackModal,
    submitAnonymousFeedback,
    setMarketCategory,
    onMarketSearchInput,
    resetMarketFilters,
    loadMoreMarketplace
  };
})();
