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
    MANNEQUIN_PREFS: "dressup_mannequin_prefs_v1"
  };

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

  // App State
  const state = {
    activeTab: "items", // items | outfits | shop
    wardrobeCategory: "ALL",
    mannequin: {
      gender: "Nữ",
      skinTone: "#1E293B", // Velvet Black / Navy Tailor Form default
      displayMode: "stand" // 'stand' (Khung ma-nơ-canh) | 'flatlay' (Chỉ xếp đồ)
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
    user: null,
    authMode: "signin",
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
    toast.className = `du-toast-enter pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-lg border text-xs sm:text-sm font-semibold ${
      isErr ? "bg-red-50 border-red-200 text-red-900" : "bg-white border-[#10B981]/40 text-[#1E293B]"
    }`;
    toast.innerHTML = `
      <span class="w-2.5 h-2.5 rounded-full shrink-0 ${isErr ? "bg-red-500" : "bg-[#10B981]"}"></span>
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
    const fillMain = bustColor || "#1E293B";
    const isLight = fillMain === "#EFE8DC" || fillMain === "#FAF8F5";
    const seamStroke = isLight ? "rgba(30,41,59,0.16)" : "rgba(255,255,255,0.14)";
    const highlight = isLight ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.10)";
    const poleFill = "url(#duBrassPole)";
    const baseFill = "url(#duBrassBase)";

    // Tailor bust torso curves matched strictly inside garment bounds (never pokes out!)
    const bustPath = isMale
      ? "M228 156 L228 175 C210 183 188 190 182 204 C178 214 186 248 192 278 C196 310 198 358 194 404 C192 418 206 426 250 426 C294 426 308 418 306 404 C302 358 304 310 308 278 C314 248 322 214 318 204 C312 190 290 183 272 175 L272 156 Z"
      : "M232 156 L232 175 C215 182 194 189 190 202 C187 215 198 250 206 278 C214 306 218 322 213 348 C206 382 196 402 198 414 C200 424 218 428 250 428 C282 428 300 424 302 414 C304 402 294 382 287 348 C282 322 286 306 294 278 C302 250 313 215 310 202 C306 189 285 182 268 175 L268 156 Z";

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
            <stop offset="100%" stop-color="#0F172A" stop-opacity="${isLight ? '0.08' : '0.45'}"/>
          </linearGradient>
        </defs>

        <!-- Studio Pedestal Shadow -->
        <ellipse cx="250" cy="962" rx="108" ry="16" fill="rgba(30,41,59,0.09)"/>

        <!-- Turned Wood / Brushed Brass Stand Pole & Floor Base -->
        <ellipse cx="250" cy="954" rx="84" ry="18" fill="${baseFill}"/>
        <ellipse cx="250" cy="950" rx="76" ry="13" fill="rgba(255,255,255,0.22)"/>
        <rect x="244" y="424" width="12" height="528" rx="4" fill="${poleFill}"/>

        <!-- Tailor's Torso Dress Form -->
        <path d="${bustPath}" fill="${fillMain}"/>
        <path d="${bustPath}" fill="url(#duBustGrad)"/>

        <!-- Subtle Couture Center & Princess Seam Lines -->
        <line x1="250" y1="168" x2="250" y2="424" stroke="${seamStroke}" stroke-width="1.5"/>
        <path d="M225 182 Q232 280 218 422" stroke="${seamStroke}" stroke-width="1.2" stroke-dasharray="4 4"/>
        <path d="M275 182 Q268 280 282 422" stroke="${seamStroke}" stroke-width="1.2" stroke-dasharray="4 4"/>
        <path d="M206 322 Q250 330 294 322" stroke="${seamStroke}" stroke-width="1.2"/>

        <!-- Sculpted Satin Highlight on Chest -->
        <ellipse cx="232" cy="246" rx="16" ry="38" fill="${highlight}" opacity="0.5"/>

        <!-- Top Brass Collar Ring & Finial Knob -->
        <rect x="229" y="148" width="42" height="10" rx="5" fill="${baseFill}"/>
        <rect x="246" y="130" width="8" height="20" fill="${poleFill}"/>
        <circle cx="250" cy="122" r="10" fill="${baseFill}"/>
        <circle cx="247" cy="119" r="3" fill="rgba(255,255,255,0.45)"/>
      </svg>
    `;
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
      return `<img src="${src}" alt="${item.name}" class="garment-layer ${cls}" title="${item.name}" />`;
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
    const lb = D.lookbook[state.heroLookbookIdx % D.lookbook.length];
    const resolved = resolveLookbookRow(lb);
    renderOutfitOnStage("hero-mannequin-stage", resolved, lb.gender);
    document.getElementById("hero-lookbook-badge").textContent = `Lookbook • ${lb.id}`;
    document.getElementById("hero-lookbook-title").textContent = `${lb.gender} • ${lb.occasion} • ${lb.weather} • ${lb.style}`;
    const names = [resolved.top, resolved.dress, resolved.outer, resolved.bottom, resolved.shoes]
      .filter(Boolean).map(i => i.name).slice(0, 3).join(" + ");
    document.getElementById("hero-lookbook-items").textContent = names;
  }

  function cycleHeroLookbook() {
    state.heroLookbookIdx = (state.heroLookbookIdx + 1) % D.lookbook.length;
    renderHeroPreview();
  }

  function loadHeroLookbookIntoStudio() {
    const lb = D.lookbook[state.heroLookbookIdx % D.lookbook.length];
    applyOutfitToBuilder(resolveLookbookRow(lb), lb.gender);
    document.getElementById("studio")?.scrollIntoView({ behavior: "smooth" });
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
          btnEl.className = "px-5 py-2 rounded-xl text-sm font-display font-bold transition bg-[#1E293B] text-white";
        } else {
          btnEl.className = "px-5 py-2 rounded-xl text-sm font-display font-bold transition text-[#475569] hover:text-[#1E293B]";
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
        <button onclick="DressUpApp.setWardrobeCategory('${cat.key}')" class="shrink-0 px-3.5 py-2 rounded-xl border text-xs font-display font-bold inline-flex items-center gap-1.5 transition ${
          active
            ? "bg-[#FF6B5B] text-white border-[#FF6B5B] shadow-2xs"
            : "bg-white text-[#475569] border-[#E2E8F0] hover:border-[#FF6B5B]/50 hover:text-[#1E293B]"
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

    if (allItems.length === 0) {
      grid.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center text-sm text-[#64748B]">${D.copy.empty.wardrobe}</div>`;
      return;
    }
    if (filtered.length === 0) {
      grid.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center text-sm text-[#64748B]">Không tìm thấy món đồ phù hợp với bộ lọc hiện tại.</div>`;
      return;
    }

    grid.innerHTML = filtered.map(item => {
      const worn = isItemWorn(item);
      const isCustom = item.id.startsWith("USR_");
      return `
        <div class="du-card du-card-interactive overflow-hidden flex flex-col justify-between ${worn ? "ring-2 ring-[#FF6B5B] border-[#FF6B5B]" : ""}">
          <div class="wardrobe-thumb-box h-36 sm:h-40 p-3 flex items-center justify-center relative cursor-pointer" onclick="DressUpApp.toggleWearItem('${item.id}')">
            <img src="${item.cutoutImage || item.image}" alt="${item.name}" loading="lazy" class="max-h-full max-w-full object-contain transition-transform duration-200 hover:scale-105" />
            <span class="absolute top-2 left-2 text-[10px] font-display font-bold px-2 py-0.5 rounded-md bg-[#FAF8F5] border border-[#E2E8F0] text-[#475569]">${item.category}</span>
            ${worn ? `<span class="absolute top-2 right-2 text-[10px] font-display font-bold px-2 py-0.5 rounded-md bg-[#FF6B5B] text-white">Đang mặc</span>` : ""}
          </div>
          <div class="p-3 space-y-2 flex-1 flex flex-col justify-between">
            <div>
              <h4 class="font-display text-xs sm:text-sm font-bold text-[#1E293B] line-clamp-1" title="${item.name}">${item.name}</h4>
              <div class="flex flex-wrap items-center gap-1 mt-1 text-[11px] text-[#64748B]">
                <span>${item.gender}</span> • <span>${item.color}</span> • <span class="text-[#10B981] font-semibold">${item.style}</span>
              </div>
            </div>
            <div class="flex items-center justify-between gap-1.5 pt-2 border-t border-[#F1F5F9]">
              <button onclick="DressUpApp.toggleWearItem('${item.id}')" class="flex-1 py-1.5 rounded-lg text-xs font-display font-bold transition ${
                worn ? "bg-[#1E293B] text-white" : "bg-[#FAF8F5] hover:bg-[#FF6B5B] hover:text-white text-[#1E293B]"
              }">
                ${worn ? "Bỏ chọn" : "Mặc thử"}
              </button>
              ${isCustom ? `
                <button onclick="DressUpApp.deleteCustomItem('${item.id}')" title="Xóa món đồ" class="p-1.5 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-red-600">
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
        valBox.innerHTML = `<div class="text-[#64748B]">${D.copy.empty.builder}</div>`;
      } else {
        const missingHtml = v.missing.length
          ? `<div class="text-amber-700 font-semibold flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Còn thiếu bắt buộc: ${v.missing.join(", ")}</div>`
          : `<div class="text-[#10B981] font-bold flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>Đủ khung trang phục chuẩn!</div>`;
        const warnList = [...v.colorEval.warnings, ...v.styleEval.warnings];
        const warnHtml = warnList.length
          ? warnList.map(w => `<div class="text-[#FF6B5B] font-medium">• ${w}</div>`).join("")
          : `<div class="text-[#475569]">• ${v.colorEval.highlights[0] || "Màu sắc & phong cách hài hòa."} (Điểm phối: <strong>${v.colorEval.score}/100</strong>)</div>`;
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
        tray.innerHTML = `<div class="col-span-full text-xs text-[#64748B] bg-[#FAF8F5] rounded-xl p-3 border border-dashed border-[#CBD5E1] text-center">Chưa chọn món đồ nào. Bấm vào quần áo bên trái để thử ngay!</div>`;
      } else {
        tray.innerHTML = selected.map(it => `
          <div class="flex items-center gap-2 bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl p-2">
            <img src="${it.cutoutImage || it.image}" alt="${it.name}" class="w-9 h-9 rounded-lg object-contain bg-white p-0.5 border border-[#E2E8F0] shrink-0" />
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-bold text-[#1E293B] truncate">${it.name}</div>
              <div class="text-[10px] text-[#64748B]">${it.category} • ${it.color}</div>
            </div>
            <button onclick="DressUpApp.toggleWearItem('${it.id}')" title="Gỡ món này" class="text-[#94A3B8] hover:text-[#FF6B5B] p-1">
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

  function syncMannequinGenderButtons() {
    const nu = document.getElementById("mq-gender-nu");
    const nam = document.getElementById("mq-gender-nam");
    if (nu && nam) {
      if (state.mannequin.gender === "Nữ") {
        nu.className = "px-2.5 py-1 rounded-lg bg-white shadow-2xs text-[#1E293B]";
        nam.className = "px-2.5 py-1 rounded-lg text-[#64748B] hover:text-[#1E293B]";
      } else {
        nam.className = "px-2.5 py-1 rounded-lg bg-white shadow-2xs text-[#1E293B]";
        nu.className = "px-2.5 py-1 rounded-lg text-[#64748B] hover:text-[#1E293B]";
      }
    }
    const stBtn = document.getElementById("mq-mode-stand");
    const flBtn = document.getElementById("mq-mode-flatlay");
    if (stBtn && flBtn) {
      const isFlat = state.mannequin.displayMode === "flatlay";
      stBtn.className = !isFlat ? "px-2.5 py-1 rounded-lg bg-white shadow-2xs text-[#1E293B]" : "px-2.5 py-1 rounded-lg text-[#64748B]";
      flBtn.className = isFlat ? "px-2.5 py-1 rounded-lg bg-white shadow-2xs text-[#1E293B]" : "px-2.5 py-1 rounded-lg text-[#64748B]";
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
      container.innerHTML = `<div class="bg-white rounded-2xl border border-dashed border-[#CBD5E1] p-6 text-center text-sm text-[#64748B]">${D.copy.empty.savedOutfits}</div>`;
      return;
    }

    container.innerHTML = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">` + saved.map(o => {
      const pieces = [findItemById(o.top), findItemById(o.dress), findItemById(o.outer), findItemById(o.bottom), findItemById(o.shoes)].filter(Boolean);
      return `
        <div class="du-card p-4 space-y-3">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-[#10B981]">${o.gender} • Điểm phối ${o.score || 95}/100</span>
            <span class="text-[#94A3B8]">${o.createdAt}</span>
          </div>
          <div class="flex items-center gap-2 overflow-x-auto pb-1">
            ${pieces.map(p => `<img src="${p.cutoutImage || p.image}" alt="${p.name}" class="w-12 h-12 rounded-xl object-contain bg-[#FAF8F5] border border-[#E2E8F0] p-1 shrink-0" />`).join("")}
          </div>
          <div class="text-xs font-semibold text-[#1E293B] line-clamp-1">${o.summary}</div>
          <div class="flex gap-2">
            <button onclick="DressUpApp.loadSavedOutfit('${o.id}')" class="du-btn-primary flex-1 py-2 text-xs">Xem outfit</button>
            <button onclick="DressUpApp.deleteSavedOutfit('${o.id}')" class="du-btn-secondary px-3 py-2 text-xs text-red-600">Xóa</button>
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
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-[11px] font-display font-bold px-2 py-0.5 rounded-md bg-[#1E293B] text-white">${lb.id}</span>
              <span class="text-xs font-semibold text-[#FF6B5B]">${lb.style}</span>
            </div>
            <div class="text-xs font-bold text-[#1E293B] mb-2.5">${lb.gender} • ${lb.occasion} • Thời tiết ${lb.weather}</div>
            <div class="flex items-center gap-1.5 flex-wrap">
              ${thumbs.map(t => `<img src="${t.cutoutImage || t.image}" alt="${t.name}" title="${t.name}" class="w-12 h-12 rounded-xl object-contain bg-[#FAF8F5] border border-[#E2E8F0] p-1" />`).join("")}
            </div>
          </div>
          <button onclick="DressUpApp.loadLookbookByIndex(${idx})" class="du-btn-secondary w-full py-2 text-xs hover:border-[#FF6B5B] hover:text-[#FF6B5B]">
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
      .replace(/\s*-\s*/g, "đ – ") + "đ";
  }

  function formatPlatform(p) {
    if (!p) return "Shopee";
    if (p.toLowerCase().includes("tiktok")) return "TikTok Shop";
    return p;
  }

  function renderShoppingProductCard(p) {
    return `
      <div class="du-card du-card-interactive p-3.5 flex gap-3.5 items-center">
        <div class="w-20 h-24 rounded-xl bg-[#FAF8F5] border border-[#E2E8F0] p-1.5 shrink-0 flex items-center justify-center">
          <img src="${p.cutoutImage || p.image}" alt="${p.name}" loading="lazy" class="max-h-full max-w-full object-contain" />
        </div>
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex items-center justify-between gap-1.5">
            <span class="text-[10px] font-display font-bold px-2 py-0.5 rounded-md bg-[#FAF8F5] border border-[#E2E8F0] text-[#475569]">${p.category}</span>
            <span class="text-[10px] font-bold text-[#10B981]">${formatPlatform(p.platform)}</span>
          </div>
          <h4 class="font-display text-xs sm:text-sm font-bold text-[#1E293B] line-clamp-2">${p.name}</h4>
          <div class="text-[11px] text-[#64748B] truncate">${p.color} • ${p.style}</div>
          <div class="flex items-center justify-between gap-2 pt-1">
            <span class="font-display text-xs sm:text-sm font-extrabold text-[#FF6B5B]">${formatPriceVND(p.price)}</span>
            <a href="${p.buyUrl}" target="_blank" rel="noopener noreferrer" class="px-3 py-1 rounded-lg bg-[#1E293B] hover:bg-[#FF6B5B] text-white text-[11px] font-bold transition">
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
            ? "bg-[#1E293B] text-white border-[#1E293B] shadow-2xs"
            : "bg-white text-[#475569] border-[#E2E8F0] hover:border-[#FF6B5B]"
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
    document.getElementById("sug-outfit-headline").textContent = `${state.sugFilters.occasion} • Trời ${state.sugFilters.weather}`;

    const mg = state.sugFilters.gender === "Tất cả" ? "Nữ" : state.sugFilters.gender;
    renderOutfitOnStage("sug-mannequin-stage", outfit, mg);

    const pieces = [outfit.outer, outfit.top, outfit.dress, outfit.bottom, outfit.shoes, ...(outfit.accessories || [])].filter(Boolean);
    document.getElementById("sug-outfit-breakdown").innerHTML = pieces.map(p => `
      <div class="flex items-center gap-2.5 bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl p-2">
        <img src="${p.cutoutImage || p.image}" alt="${p.name}" class="w-10 h-10 rounded-lg object-contain bg-white border border-[#E2E8F0] p-0.5" />
        <div class="min-w-0 flex-1">
          <div class="text-xs font-bold text-[#1E293B] truncate">${p.name}</div>
          <div class="text-[11px] text-[#64748B]">${p.category} • ${p.color}</div>
        </div>
      </div>
    `).join("");

    document.getElementById("sug-harmony-badges").innerHTML = `
      <div class="text-[11px] font-bold text-[#10B981]">✓ Hợp quy tắc 10 màu (${outfit.colorEval.score}/100)</div>
      <div class="text-[11px] text-[#475569]">${outfit.colorEval.highlights[0] || ""}</div>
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
    scrollToMannequin();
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
  }

  // =========================================================
  // 4. CHỢ ĐỒ DRESSUP (MARKETPLACE & EXCHANGE)
  // =========================================================
  function setMarketSort(sort) {
    state.marketSort = sort;
    ["default", "location", "price", "condition"].forEach(s => {
      const btn = document.getElementById(`mkt-sort-${s}`);
      if (!btn) return;
      btn.className = s === sort
        ? "text-left px-3 py-2 rounded-xl bg-[#1E293B] text-white transition"
        : "text-left px-3 py-2 rounded-xl bg-[#FAF8F5] text-[#475569] hover:text-[#1E293B] transition";
    });
    renderMarketplace();
  }

  function setMarketType(t) {
    state.marketType = t;
    ["all", "thanh-ly", "trao-doi", "mien-phi"].forEach(k => {
      const btn = document.getElementById(`mkt-type-${k}`);
      if (!btn) return;
      btn.className = k === t
        ? "text-left px-3 py-2 rounded-xl bg-[#FF6B5B]/10 text-[#FF6B5B] border border-[#FF6B5B]/30"
        : "text-left px-3 py-2 rounded-xl bg-[#FAF8F5] text-[#475569]";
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

    if (list.length === 0) {
      grid.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center text-sm text-[#64748B]">${D.copy.empty.market}</div>`;
      return;
    }

    grid.innerHTML = list.map(post => {
      const badgeCls = post.type === "mien-phi"
        ? "bg-[#10B981] text-white"
        : post.type === "trao-doi"
          ? "bg-[#1E293B] text-white"
          : "bg-[#FF6B5B] text-white";
      const badgeLabel = post.type === "trao-doi" ? "Trao đổi đồ" : `${post.typeName} • ${post.priceText}`;
      const isCustom = post.id.startsWith("USR_MKT_");
      return `
        <article class="du-card du-card-interactive overflow-hidden flex flex-col justify-between">
          <div class="relative aspect-[4/3] bg-slate-100 overflow-hidden cursor-pointer" onclick="DressUpApp.openMarketDetail('${post.id}')">
            <img src="${post.image}" alt="${post.title}" loading="lazy" class="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
            <span class="absolute top-3 left-3 text-[11px] font-display font-bold px-2.5 py-1 rounded-lg shadow-xs ${badgeCls}">
              ${badgeLabel}
            </span>
            <span class="absolute bottom-3 right-3 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white/95 text-[#1E293B] shadow-2xs">
              Mới ${post.conditionPercent}%
            </span>
          </div>

          <div class="p-4 flex-1 flex flex-col justify-between space-y-3">
            <div>
              <h3 class="font-display text-sm font-extrabold text-[#1E293B] line-clamp-1 cursor-pointer hover:text-[#FF6B5B]" onclick="DressUpApp.openMarketDetail('${post.id}')">${post.title}</h3>
              <div class="text-xs text-[#64748B] mt-1 flex items-center gap-1.5">
                <i data-lucide="map-pin" class="w-3.5 h-3.5 text-[#FF6B5B] shrink-0"></i>
                <span class="truncate">${post.district}, Hà Nội • ${post.size}</span>
              </div>
              <p class="text-xs text-[#475569] line-clamp-2 mt-2 leading-relaxed">${post.description}</p>
            </div>

            <div class="pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-[#1E293B]">${post.contact}</span>
              <div class="flex items-center gap-1.5">
                ${isCustom ? `<button onclick="DressUpApp.deleteMarketPost('${post.id}')" class="p-1.5 rounded-lg border border-[#E2E8F0] text-red-500 hover:bg-red-50" title="Xóa bài"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>` : ""}
                <button onclick="DressUpApp.openMarketDetail('${post.id}')" class="du-btn-secondary px-3 py-1.5 text-xs">
                  Xem chi tiết
                </button>
              </div>
            </div>
          </div>
        </article>
      `;
    }).join("");
    if (window.lucide) window.lucide.createIcons();
  }

  function openMarketDetail(id) {
    const post = getFullMarketplace().find(p => p.id === id);
    if (!post) return;
    const container = document.getElementById("market-detail-content");
    const badgeCls = post.type === "mien-phi" ? "bg-[#10B981] text-white" : post.type === "trao-doi" ? "bg-[#1E293B] text-white" : "bg-[#FF6B5B] text-white";
    const badgeLabel = post.type === "trao-doi" ? "Trao đổi đồ" : `${post.typeName} • ${post.priceText}`;
    container.innerHTML = `
      <button onclick="DressUpApp.closeModal('market-detail-modal')" aria-label="Đóng" class="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#FAF8F5] hover:bg-slate-200 flex items-center justify-center text-[#1E293B]">
        <i data-lucide="x" class="w-4 h-4"></i>
      </button>
      <div class="space-y-4">
        <div class="aspect-[16/10] bg-slate-100 rounded-2xl overflow-hidden">
          <img src="${post.image}" alt="${post.title}" class="w-full h-full object-cover" />
        </div>
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-xs font-display font-bold px-3 py-1 rounded-lg ${badgeCls}">${badgeLabel}</span>
          <span class="text-xs font-semibold text-[#64748B]">📍 ${post.address}</span>
        </div>
        <h3 class="font-display text-xl font-extrabold text-[#1E293B]">${post.title}</h3>
        <p class="text-sm text-[#475569] leading-relaxed">${post.description}</p>
        <div class="bg-[#FAF8F5] rounded-xl border border-[#E2E8F0] p-3.5 space-y-1 text-xs text-[#1E293B]">
          <div><strong>Kích cỡ:</strong> ${post.size}</div>
          <div><strong>Tình trạng:</strong> ${post.conditionText}</div>
          ${(post.specs || []).map(s => `<div>• ${s}</div>`).join("")}
          <div class="pt-1 text-[#FF6B5B] font-bold">📩 Liên hệ: ${post.contact}</div>
        </div>
        <div class="flex gap-2.5 pt-2">
          <button onclick="DressUpApp.closeModal('market-detail-modal')" class="du-btn-secondary px-4 py-2.5">Hủy</button>
          <button onclick="DressUpApp.sendExchangeRequest('${post.id}')" class="du-btn-primary flex-1 py-2.5">Gửi yêu cầu trao đổi</button>
        </div>
      </div>
    `;
    document.getElementById("market-detail-modal").classList.remove("hidden");
    if (window.lucide) window.lucide.createIcons();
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

  function openMarketPostModal() {
    state.uploadedMarketDataUrl = null;
    document.getElementById("mkt-title-input").value = "";
    document.getElementById("mkt-file-input").value = "";
    document.getElementById("market-post-modal").classList.remove("hidden");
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
      contact: `@${(state.user?.name || "dressup.member").toLowerCase().replace(/\s+/g, "")}`,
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
  function openAccountOrAuth() {
    if (state.user) {
      document.getElementById("profile-user-name").textContent = state.user.name;
      document.getElementById("profile-user-email").textContent = state.user.email;
      document.getElementById("profile-avatar-initial").textContent = (state.user.name[0] || "D").toUpperCase();
      renderOutfitOnStage("profile-mannequin-preview", state.builder, state.mannequin.gender);
      renderProfilePosts();
      document.getElementById("profile-modal").classList.remove("hidden");
    } else {
      document.getElementById("auth-modal").classList.remove("hidden");
    }
  }

  function switchAuthMode(mode) {
    state.authMode = mode;
    const isUp = mode === "signup";
    document.getElementById("auth-name-wrap").classList.toggle("hidden", !isUp);
    document.getElementById("auth-heading").textContent = isUp ? "Đăng ký" : "Đăng nhập";
    document.getElementById("auth-submit-btn").textContent = isUp ? "Đăng ký" : "Đăng nhập";
    document.getElementById("auth-tab-signin").className = !isUp ? "px-4 py-1.5 rounded-lg text-xs font-display font-bold bg-white shadow-2xs text-[#1E293B]" : "px-4 py-1.5 rounded-lg text-xs font-display font-bold text-[#64748B]";
    document.getElementById("auth-tab-signup").className = isUp ? "px-4 py-1.5 rounded-lg text-xs font-display font-bold bg-white shadow-2xs text-[#1E293B]" : "px-4 py-1.5 rounded-lg text-xs font-display font-bold text-[#64748B]";
  }

  function submitAuth(e) {
    e.preventDefault();
    const email = document.getElementById("auth-email-input").value.trim();
    const nameInput = document.getElementById("auth-name-input").value.trim();
    const name = nameInput || email.split("@")[0];
    state.user = { name, email };
    saveJSON(STORAGE_KEYS.USER_AUTH, state.user);
    syncHeaderAccount();
    closeModal("auth-modal");
    showToast(state.authMode === "signup" ? D.copy.success.register : D.copy.success.login, "success");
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
        ? "px-4 py-2 rounded-xl text-xs font-display font-bold bg-[#1E293B] text-white"
        : "px-4 py-2 rounded-xl text-xs font-display font-bold bg-[#FAF8F5] text-[#475569]";
    });
  }

  function renderProfilePosts() {
    const el = document.getElementById("profile-posted-list");
    if (!el) return;
    const customPosts = loadJSON(STORAGE_KEYS.MARKET_POSTS, []);
    const customItems = loadJSON(STORAGE_KEYS.CUSTOM_ITEMS, []);
    if (!customPosts.length && !customItems.length) {
      el.innerHTML = `<div class="text-xs text-[#64748B] bg-[#FAF8F5] rounded-xl p-4 border border-[#E2E8F0]">Bạn chưa đăng bài chợ đồ hay thêm món đồ cá nhân nào. Thử bấm "+ Thêm vào tủ đồ" hoặc "Đăng món đồ" nhé!</div>`;
      return;
    }
    el.innerHTML = `
      <div class="text-xs font-bold text-[#1E293B]">Món đồ đã thêm (${customItems.length}) • Bài đăng chợ đồ (${customPosts.length})</div>
      ${customPosts.map(p => `
        <div class="flex items-center justify-between gap-2 bg-[#FAF8F5] p-2.5 rounded-xl border border-[#E2E8F0] text-xs">
          <span class="font-semibold truncate">${p.title} (${p.priceText})</span>
          <button onclick="DressUpApp.deleteMarketPost('${p.id}')" class="text-red-500 font-bold shrink-0">Xóa</button>
        </div>
      `).join("")}
    `;
  }

  function submitPasswordChange(e) {
    e.preventDefault();
    showToast("Mật khẩu đã được cập nhật thành công!", "success");
    closeModal("profile-modal");
  }

  // Static Copy Sections (Features, Onboarding, About Us)
  function renderStaticSections() {
    const fGrid = document.getElementById("features-grid");
    if (fGrid) {
      fGrid.innerHTML = D.features.map(f => `
        <div class="du-card p-5 space-y-3">
          <div class="w-10 h-10 rounded-xl bg-[#FF6B5B]/10 text-[#FF6B5B] flex items-center justify-center">
            <i data-lucide="${f.icon}" class="w-5 h-5"></i>
          </div>
          <h3 class="font-display text-base font-extrabold text-[#1E293B]">${f.title}</h3>
          <p class="text-xs sm:text-sm text-[#475569] leading-relaxed">${f.desc}</p>
        </div>
      `).join("");
    }

    const obGrid = document.getElementById("onboarding-steps-grid");
    if (obGrid) {
      obGrid.innerHTML = D.onboarding.map(s => `
        <div class="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2">
          <span class="inline-block font-display text-xs font-extrabold text-[#10B981] bg-[#10B981]/10 px-2.5 py-1 rounded-md">BƯỚC ${s.step}</span>
          <h3 class="font-display text-sm font-bold text-[#1E293B]">${s.title}</h3>
          <p class="text-xs text-[#475569] leading-relaxed">${s.desc}</p>
        </div>
      `).join("");
    }

    const abEl = document.getElementById("about-us-paragraphs");
    if (abEl) {
      abEl.innerHTML = D.aboutUs.paragraphs.map(p => `<p>${p}</p>`).join("");
    }
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.add("hidden");
  }

  function toggleMobileMenu(force) {
    const m = document.getElementById("mobile-nav-drawer");
    if (!m) return;
    if (typeof force === "boolean") m.classList.toggle("hidden", !force);
    else m.classList.toggle("hidden");
  }

  function focusSearch() {
    switchWorkspaceTab("items");
    document.getElementById("studio")?.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => document.getElementById("wardrobe-search-input")?.focus(), 400);
  }

  function scrollToMannequin() {
    document.getElementById("mannequin-builder-panel")?.scrollIntoView({ behavior: "smooth" });
  }

  // BOOTSTRAP
  function init() {
    state.user = loadJSON(STORAGE_KEYS.USER_AUTH, null);
    const prefs = loadJSON(STORAGE_KEYS.MANNEQUIN_PREFS, null);
    if (prefs) state.mannequin = prefs;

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
    if (window.lucide) window.lucide.createIcons();
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    switchWorkspaceTab,
    setWardrobeCategory,
    handleWardrobeFilter,
    toggleWearItem,
    clearBuilder,
    randomizeOutfit,
    saveCurrentOutfit,
    setMannequinGender,
    setMannequinTone,
    toggleDisplayMode,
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
    scrollToMannequin
  };
})();
