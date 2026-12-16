// DressUp Business Logic & Recommendation Engine
// Implements exact rules from Dữ liệu làm web - CNTTTT.docx Sections 1-5

window.DressUpEngine = (function () {
  const NEUTRAL_COLORS = ["Trắng", "Đen", "Xám", "Be/Kem", "Nâu"];
  const CORE_COLORS = ["Xanh dương", "Xanh rêu", "Hồng nhạt"];

  // Table 4: Style Compatibility Matrix
  const STYLE_COMPATIBILITY = {
    "Minimalist": {
      compatible: ["Minimalist", "Công sở", "Năng động", "Vintage", "Nữ tính", "Nam tính"],
      avoid: ["Streetwear"]
    },
    "Năng động": {
      compatible: ["Năng động", "Minimalist", "Streetwear", "Vintage", "Nữ tính", "Nam tính"],
      avoid: ["Công sở"]
    },
    "Công sở": {
      compatible: ["Công sở", "Minimalist", "Vintage", "Nữ tính", "Nam tính"],
      avoid: ["Streetwear", "Năng động"]
    },
    "Streetwear": {
      compatible: ["Streetwear", "Năng động", "Minimalist"],
      avoid: ["Công sở"]
    },
    "Vintage": {
      compatible: ["Vintage", "Minimalist", "Nữ tính", "Công sở", "Năng động"],
      avoid: ["Streetwear"]
    },
    "Nữ tính": {
      compatible: ["Nữ tính", "Minimalist", "Vintage", "Công sở", "Năng động"],
      avoid: []
    },
    "Nam tính": {
      compatible: ["Nam tính", "Minimalist", "Công sở", "Năng động", "Vintage"],
      avoid: []
    }
  };

  function normalizeStyle(str) {
    return (str || "").trim();
  }

  function hasTag(fieldStr, target) {
    if (!fieldStr || !target || target === "Tất cả") return true;
    const f = fieldStr.toLowerCase();
    const t = target.toLowerCase();
    if (f.includes("quanh năm") && ["nóng", "mát", "lạnh", "mưa"].includes(t)) return true;
    if (t === "mát" && (f.includes("mát") || f.includes("quanh năm"))) return true;
    return f.includes(t);
  }

  function matchesGender(itemGender, selectedGender) {
    if (!selectedGender || selectedGender === "Tất cả") return true;
    const g = (itemGender || "").trim().toLowerCase();
    const sg = selectedGender.trim().toLowerCase();
    return g === "unisex" || g === sg;
  }

  // Table 2: Hard weather exclusions
  function passesWeatherExclusion(item, weather) {
    if (!weather || weather === "Tất cả") return true;
    const name = item.name.toLowerCase();
    const id = item.id || "";
    if (weather === "Nóng") {
      // Remove heavy outerwear, hoodies, sweaters, boots
      if (id.startsWith("AK_") && !name.includes("leo núi")) return false;
      if (name.includes("len") || name.includes("hoodie") || name.includes("phao") || name.includes("bốt")) return false;
    }
    if (weather === "Lạnh") {
      // Exclude shorts & sandals
      if (name.includes("short") || name.includes("lửng") || name.includes("thể thao ngắn") || name.includes("sandal") || name.includes("ba lỗ")) return false;
    }
    if (weather === "Mưa") {
      // Exclude white/beige wide-leg pants prone to mud & suede heels
      if ((name.includes("suông") || name.includes("loe")) && (item.color === "Trắng" || item.color === "Be/Kem")) return false;
    }
    return hasTag(item.weather, weather);
  }

  // Table 3: Occasion exclusion & rules
  function passesOccasionExclusion(item, occasion) {
    if (!occasion || occasion === "Tất cả") return true;
    const name = item.name.toLowerCase();
    if (occasion === "Đi học") {
      if (name.includes("croptop") || name.includes("cao gót") || name.includes("cúp ngực")) return false;
    }
    if (occasion === "Đi làm") {
      if (name.includes("short") || name.includes("ba lỗ") || name.includes("dép") || name.includes("crocs") || name.includes("croptop")) return false;
    }
    if (occasion === "Thể thao") {
      if (name.includes("jeans") || name.includes("sơ mi") || name.includes("váy") || name.includes("đầm") || name.includes("cao gót") || name.includes("âu")) return false;
    }
    if (occasion === "Dự tiệc") {
      if (name.includes("jogger") || name.includes("balo") || name.includes("dép") || name.includes("thể thao")) return false;
    }
    return hasTag(item.occasion, occasion);
  }

  // Color harmony evaluation (Rules 1-5)
  function evaluateColorHarmony(items) {
    const validItems = items.filter(Boolean);
    if (validItems.length < 2) {
      return { score: 85, valid: true, warnings: [], highlights: ["Hãy chọn thêm món đồ để hoàn thiện phối màu."] };
    }
    const warnings = [];
    const highlights = [];
    const distinctColors = new Set();
    let hasPattern = false;
    let patternCount = 0;

    validItems.forEach((it) => {
      const c = it.color || "Trắng";
      if (c === "Họa tiết") {
        hasPattern = true;
        patternCount++;
      } else {
        distinctColors.add(c);
      }
    });

    // Rule 4: Anti pattern clash
    const topOrOuterPattern = validItems.some(it => (it.slot === "top" || it.slot === "outer") && it.color === "Họa tiết");
    const bottomOrDressPattern = validItems.some(it => (it.slot === "bottom" || it.slot === "dress") && it.color === "Họa tiết");
    if (topOrOuterPattern && bottomOrDressPattern) {
      warnings.push("Quy tắc Chống chọi họa tiết: Không nên ghép Áo họa tiết cùng Quần/Váy họa tiết.");
    } else if (hasPattern && patternCount === 1) {
      highlights.push("Phối họa tiết cùng đồ trơn giúp tổng thể cân bằng.");
    }

    // Rule 3: Max 3 colors
    if (distinctColors.size > 3) {
      warnings.push(`Quy tắc Giới hạn 3 màu: Bộ đồ hiện có ${distinctColors.size} gam màu khác nhau, nên tiết chế ≤ 3 màu.`);
    } else {
      highlights.push(`Bảng màu gọn gàng (${distinctColors.size} gam màu chính).`);
    }

    // Rule 1 & 2: Neutral + Monochrome check
    const nonNeutral = [...distinctColors].filter(c => !NEUTRAL_COLORS.includes(c));
    if (nonNeutral.length === 0) {
      highlights.push("Phối Tông xuyệt tông Trung tính thanh lịch.");
    } else if (nonNeutral.length <= 2) {
      highlights.push("Kết hợp Trung tính + Điểm nhấn màu hài hòa.");
    }

    // Rule 5: Shoes & Bag sync
    const shoes = validItems.find(it => it.slot === "shoes");
    const bag = validItems.find(it => it.subType === "bag" || it.subType === "backpack");
    if (shoes && bag) {
      if (shoes.color === bag.color || (NEUTRAL_COLORS.includes(shoes.color) && NEUTRAL_COLORS.includes(bag.color))) {
        highlights.push("Giày & túi đồng bộ tone trung tính an toàn.");
      }
    }

    const score = Math.max(40, 100 - warnings.length * 25);
    return { score, valid: warnings.length === 0, warnings, highlights };
  }

  // Style Matrix Evaluation
  function evaluateStyleCompatibility(items) {
    const validItems = items.filter(Boolean);
    const styles = [...new Set(validItems.map(i => normalizeStyle(i.style)).filter(Boolean))];
    const warnings = [];
    for (let i = 0; i < styles.length; i++) {
      for (let j = i + 1; j < styles.length; j++) {
        const s1 = styles[i];
        const s2 = styles[j];
        const rule1 = STYLE_COMPATIBILITY[s1];
        const rule2 = STYLE_COMPATIBILITY[s2];
        if ((rule1 && rule1.avoid.includes(s2)) || (rule2 && rule2.avoid.includes(s1))) {
          warnings.push(`Xung đột phong cách: Tránh ghép "${s1}" với "${s2}".`);
        }
      }
    }
    return { valid: warnings.length === 0, warnings, styles };
  }

  // Validate Formula 1 (Separated) or Formula 2 (Dress)
  function validateOutfitStructure(state) {
    const isDressMode = Boolean(state.dress);
    const missing = [];
    if (isDressMode) {
      if (!state.shoes) missing.push("Giày dép");
    } else {
      if (!state.top) missing.push("Áo");
      if (!state.bottom) missing.push("Quần hoặc Chân váy");
      if (!state.shoes) missing.push("Giày dép");
    }
    const items = [state.top, state.outer, state.bottom, state.dress, state.shoes, ...(state.accessories || [])].filter(Boolean);
    const colorEval = evaluateColorHarmony(items);
    const styleEval = evaluateStyleCompatibility(items);

    return {
      formula: isDressMode ? "Công thức 2 (Đồ liền thân)" : "Công thức 1 (Đồ rời chuẩn)",
      complete: missing.length === 0,
      missing,
      colorEval,
      styleEval,
      itemCount: items.length
    };
  }

  // Match Shopping Suggestions when slot is missing or user asks for "Gợi ý mua thêm" (Section 5.1)
  function getShoppingSuggestions(shoppingList, { categoryNeeded, gender, weather, occasion, style, colorHint }) {
    const scored = shoppingList.map(prod => {
      let pts = 0;
      if (!categoryNeeded || prod.category.toLowerCase().includes(categoryNeeded.toLowerCase())) pts += 35;
      if (matchesGender(prod.gender, gender)) pts += 20;
      if (hasTag(prod.weather, weather)) pts += 15;
      if (hasTag(prod.occasion, occasion)) pts += 15;
      if (style && style !== "Tất cả" && prod.style.toLowerCase().includes(style.toLowerCase())) pts += 15;
      if (colorHint && prod.color.toLowerCase().includes(colorHint.toLowerCase())) pts += 10;
      return { prod, pts };
    });

    const filtered = scored.filter(s => {
      if (categoryNeeded && !s.prod.category.toLowerCase().includes(categoryNeeded.toLowerCase())) return false;
      return true;
    }).sort((a, b) => b.pts - a.pts);

    return filtered.slice(0, 4).map(x => x.prod);
  }

  // EXACT 4-Step Auto Suggestion Algorithm (Table 5 & Section 5.1)
  function generateSuggestions(wardrobe, shoppingList, filters) {
    const { gender = "Tất cả", weather = "Mát", occasion = "Đi học", style = "Tất cả" } = filters || {};

    // STEP 1: Filter items matching [Gender] + [Weather] + [Occasion] (+ Weather & Occasion hard exclusions)
    const pool = wardrobe.filter(item =>
      matchesGender(item.gender, gender) &&
      passesWeatherExclusion(item, weather) &&
      passesOccasionExclusion(item, occasion)
    );

    // Filter optionally by style compatibility
    const stylePool = style === "Tất cả" ? pool : pool.filter(item => {
      const rule = STYLE_COMPATIBILITY[style];
      if (!rule) return true;
      const itemStyle = normalizeStyle(item.style);
      return rule.compatible.includes(itemStyle) || itemStyle === style;
    });

    const activePool = stylePool.length >= 4 ? stylePool : pool;

    // STEP 2: Split into buckets AO, QU/VA, AK, GI, PK
    const buckets = {
      tops: activePool.filter(i => i.slot === "top"),
      bottoms: activePool.filter(i => i.slot === "bottom"),
      dresses: activePool.filter(i => i.slot === "dress"),
      outers: activePool.filter(i => i.slot === "outer"),
      shoes: activePool.filter(i => i.slot === "shoes"),
      accessories: activePool.filter(i => i.slot === "accessory")
    };

    const missingReasons = [];
    let suggestedProducts = [];

    // Fallback check for missing required cold-weather jacket (Scenario 1 from DOCX 5.1!)
    if (weather === "Lạnh" && buckets.outers.length === 0) {
      missingReasons.push("Tủ đồ chưa có Áo khoác giữ ấm phù hợp cho điều kiện thời tiết Lạnh này.");
      suggestedProducts = getShoppingSuggestions(shoppingList, {
        categoryNeeded: "Áo khoác", gender, weather, occasion, style
      });
    }

    // Ensure minimums by falling back to broader pool for missing required bucket while logging shopping help
    const safeShoes = buckets.shoes.length ? buckets.shoes : wardrobe.filter(i => i.slot === "shoes" && matchesGender(i.gender, gender));
    const safeTops = buckets.tops.length ? buckets.tops : wardrobe.filter(i => i.slot === "top" && matchesGender(i.gender, gender));
    const safeBottoms = buckets.bottoms.length ? buckets.bottoms : wardrobe.filter(i => i.slot === "bottom" && matchesGender(i.gender, gender));

    if (buckets.shoes.length === 0) {
      missingReasons.push("Thiếu Giày dép phù hợp dịp/thời tiết - xem gợi ý mua sắm bổ sung bên dưới.");
      if (suggestedProducts.length === 0) {
        suggestedProducts = getShoppingSuggestions(shoppingList, {
          categoryNeeded: "Giày", gender, weather, occasion, style
        });
      }
    }

    // STEP 3: Pair items checking Color Rules + Style Matrix
    const candidates = [];
    const seenKeys = new Set();

    // Separated formula candidates
    for (const top of safeTops) {
      for (const bottom of safeBottoms) {
        for (const shoe of safeShoes) {
          const outer = weather === "Lạnh" || weather === "Mát" || weather === "Mưa"
            ? (buckets.outers[Math.floor((top.id.length + bottom.id.length) % Math.max(1, buckets.outers.length))] || null)
            : null;
          const acc = buckets.accessories[0] || null;
          const comboItems = [top, bottom, shoe, outer, acc].filter(Boolean);
          const colorEval = evaluateColorHarmony(comboItems);
          const styleEval = evaluateStyleCompatibility(comboItems);
          if (!colorEval.valid || !styleEval.valid) continue;

          const key = `${top.id}-${bottom.id}-${shoe.id}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);

          // Score bonus if strictly matches chosen filters
          let score = colorEval.score;
          if (hasTag(top.style, style)) score += 15;
          if (hasTag(bottom.style, style)) score += 12;
          if (hasTag(top.occasion, occasion)) score += 10;

          candidates.push({
            id: `SUG_${candidates.length + 1}`,
            top,
            outer,
            bottom,
            dress: null,
            shoes: shoe,
            accessories: acc ? [acc] : [],
            colorEval,
            styleEval,
            score
          });
          if (candidates.length >= 40) break;
        }
        if (candidates.length >= 40) break;
      }
      if (candidates.length >= 40) break;
    }

    // Also include Dress formula candidates when Nữ or Tất cả & dresses exist
    if (gender !== "Nam" && buckets.dresses.length > 0 && safeShoes.length > 0) {
      for (const dress of buckets.dresses) {
        const shoe = safeShoes[0];
        const outer = weather === "Lạnh" && buckets.outers.length ? buckets.outers[0] : null;
        const acc = buckets.accessories.find(a => a.subType === "bag" || a.subType === "necklace") || null;
        const comboItems = [dress, shoe, outer, acc].filter(Boolean);
        const colorEval = evaluateColorHarmony(comboItems);
        const styleEval = evaluateStyleCompatibility(comboItems);
        if (colorEval.valid && styleEval.valid) {
          candidates.push({
            id: `SUG_DR_${candidates.length + 1}`,
            top: null,
            outer,
            bottom: null,
            dress,
            shoes: shoe,
            accessories: acc ? [acc] : [],
            colorEval,
            styleEval,
            score: colorEval.score + 12
          });
        }
      }
    }

    // Sort & Pick 5 diverse sets (spread across different tops/dresses)
    candidates.sort((a, b) => b.score - a.score);
    const diverse = [];
    const usedAnchors = new Set();
    for (const c of candidates) {
      const anchor = c.top ? c.top.id : c.dress.id;
      if (!usedAnchors.has(anchor) || diverse.length < 3) {
        diverse.push(c);
        usedAnchors.add(anchor);
      }
      if (diverse.length >= 5) break;
    }

    // Default shopping suggestions based on style & weather even if cabinet complete
    if (suggestedProducts.length === 0) {
      suggestedProducts = getShoppingSuggestions(shoppingList, {
        categoryNeeded: weather === "Lạnh" ? "Áo khoác" : "",
        gender, weather, occasion, style
      });
    }

    return {
      outfits: diverse,
      missingReasons,
      suggestedProducts
    };
  }

  return {
    NEUTRAL_COLORS,
    CORE_COLORS,
    STYLE_COMPATIBILITY,
    evaluateColorHarmony,
    evaluateStyleCompatibility,
    validateOutfitStructure,
    generateSuggestions,
    getShoppingSuggestions
  };
})();
