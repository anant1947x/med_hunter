const express = require("express");
const router = express.Router();
const Medicine = require("../models/Medicine");
const Inventory = require("../models/Inventory");
const Shop = require("../models/Shop");

/* ── Fetch road route from OSRM (free, no API key) ── */
async function fetchRoadRoute(waypoints) {
  // waypoints = [{lat, lng}, {lat, lng}, ...]
  if (waypoints.length < 2) return null;

  // OSRM expects lng,lat (not lat,lng)
  const coords = waypoints.map((w) => `${w.lng},${w.lat}`).join(";");
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data.code !== "Ok" || !data.routes || data.routes.length === 0) return null;

    const route = data.routes[0];
    return {
      // GeoJSON coordinates are [lng, lat] → convert to {lat, lng}
      geometry: route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
      distanceMetres: route.distance,      // real road distance in metres
      distanceKm: (route.distance / 1000).toFixed(2),
      durationSeconds: route.duration,     // estimated drive time in seconds
      durationMin: Math.round(route.duration / 60),
    };
  } catch (err) {
    console.error("OSRM fetch error:", err.message);
    return null;
  }
}

// ──────────────────────────────────────────────
//  SMART MULTI-MEDICINE SEARCH WITH ROUTE OPTIMISATION
//  POST /api/medicine/smart-search
//
//  Body: { medicines: ["paracetamol","ibuprofen"], lat, lng, maxDistance }
//
//  Algorithm:
//   1. Find all approved shops within range that carry ANY of the medicines.
//   2. Build an adjacency-weighted graph of user ↔ shops (Haversine distance).
//   3. Greedy weighted set-cover: pick the best combo of shops that covers
//      all requested medicines while minimising total travel distance.
//   4. Also calculate "route-aware" combos – shops that lie on the same
//      approximate heading from the user (within ±30°) get a discount factor
//      because the user can visit them in a single trip direction.
//   5. Return ranked options.
// ──────────────────────────────────────────────

/* ── Haversine distance in metres ── */
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371e3; // earth radius in metres
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/* ── Bearing from point A → B (degrees 0-360) ── */
function bearing(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const dLng = toRad(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/* ── Simple TSP for small N (≤ 8) using bitmask DP ── */
function tspRoute(distMatrix) {
  const n = distMatrix.length;
  if (n <= 1) return { cost: n === 1 ? distMatrix[0][0] : 0, order: n === 1 ? [0] : [] };

  // distMatrix[0] = user → shops, distMatrix[i][j] = shop_i → shop_j
  // We start from node 0 (user) and must visit all other nodes.
  const ALL = (1 << n) - 1;
  const dp = Array.from({ length: 1 << n }, () => new Float64Array(n).fill(Infinity));
  const parent = Array.from({ length: 1 << n }, () => new Int8Array(n).fill(-1));

  // Start at node 0
  dp[1][0] = 0;

  for (let mask = 1; mask <= ALL; mask++) {
    for (let u = 0; u < n; u++) {
      if (!(mask & (1 << u))) continue;
      if (dp[mask][u] === Infinity) continue;
      for (let v = 0; v < n; v++) {
        if (mask & (1 << v)) continue;
        const newMask = mask | (1 << v);
        const cost = dp[mask][u] + distMatrix[u][v];
        if (cost < dp[newMask][v]) {
          dp[newMask][v] = cost;
          parent[newMask][v] = u;
        }
      }
    }
  }

  // Find the best final node (we don't need to return to start)
  let bestCost = Infinity;
  let lastNode = 0;
  for (let u = 1; u < n; u++) {
    if (dp[ALL][u] < bestCost) {
      bestCost = dp[ALL][u];
      lastNode = u;
    }
  }

  // Reconstruct path
  const order = [];
  let mask = ALL;
  let cur = lastNode;
  while (cur !== -1) {
    order.push(cur);
    const prev = parent[mask][cur];
    mask ^= 1 << cur;
    cur = prev;
  }
  order.reverse();

  return { cost: bestCost, order };
}

/* ──────────────────────────────────────────────
   Greedy Weighted Set-Cover
   Given shops with their medicine sets and distances,
   find combos that cover all required medicines.
   ────────────────────────────────────────────── */
function findCombos(shopNodes, requiredSet, userLat, userLng) {
  const requiredArr = [...requiredSet];
  const combos = [];

  // ─── 1. Single-shop solutions ───
  for (const shop of shopNodes) {
    const covers = requiredArr.filter((m) => shop.medicineSet.has(m));
    if (covers.length === requiredArr.length) {
      combos.push({
        type: "single",
        shops: [shop],
        coveredMedicines: covers,
        missingMedicines: [],
        totalDistance: shop.distance,
        routeDistance: shop.distance,
        score: 0, // will be computed
      });
    }
  }

  // ─── 2. Multi-shop combinations (greedy set cover) ───
  // We try multiple greedy runs with different starting priorities
  const strategies = ["nearest-first", "coverage-first", "balanced"];

  for (const strategy of strategies) {
    let uncovered = new Set(requiredArr);
    const chosen = [];
    const remaining = [...shopNodes];

    while (uncovered.size > 0 && remaining.length > 0) {
      let bestIdx = -1;
      let bestScore = -Infinity;

      for (let i = 0; i < remaining.length; i++) {
        const s = remaining[i];
        const covers = [...uncovered].filter((m) => s.medicineSet.has(m)).length;
        if (covers === 0) continue;

        let score;
        if (strategy === "nearest-first") {
          score = covers / (s.distance + 1); // maximise coverage per metre
        } else if (strategy === "coverage-first") {
          score = covers * 1000 - s.distance; // strongly prefer coverage
        } else {
          score = covers * 500 - s.distance * 0.5; // balanced
        }

        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }

      if (bestIdx === -1) break;

      const pick = remaining.splice(bestIdx, 1)[0];
      chosen.push(pick);
      const covers = [...uncovered].filter((m) => pick.medicineSet.has(m));
      covers.forEach((m) => uncovered.delete(m));
    }

    if (chosen.length > 0) {
      const coveredMedicines = requiredArr.filter((m) =>
        chosen.some((s) => s.medicineSet.has(m))
      );

      combos.push({
        type: chosen.length === 1 ? "single" : "multi",
        shops: chosen,
        coveredMedicines,
        missingMedicines: requiredArr.filter((m) => !coveredMedicines.includes(m)),
        totalDistance: chosen.reduce((sum, s) => sum + s.distance, 0),
        routeDistance: 0, // computed below
        score: 0,
      });
    }
  }

  // ─── 3. Partial single-shop solutions (if no full cover exists) ───
  if (!combos.some((c) => c.missingMedicines.length === 0)) {
    // add top-3 nearest shops as partial options
    const sorted = [...shopNodes].sort((a, b) => a.distance - b.distance);
    for (const shop of sorted.slice(0, 3)) {
      const covers = requiredArr.filter((m) => shop.medicineSet.has(m));
      if (covers.length > 0) {
        combos.push({
          type: "partial",
          shops: [shop],
          coveredMedicines: covers,
          missingMedicines: requiredArr.filter((m) => !covers.includes(m)),
          totalDistance: shop.distance,
          routeDistance: shop.distance,
          score: 0,
        });
      }
    }
  }

  // ─── 4. Compute route distances using TSP for multi-shop combos ───
  for (const combo of combos) {
    if (combo.shops.length <= 1) {
      combo.routeDistance = combo.totalDistance;
      continue;
    }

    // Build distance matrix: node 0 = user, nodes 1..n = shops
    const nodes = combo.shops;
    const n = nodes.length + 1; // +1 for user

    if (n <= 9) {
      // TSP with bitmask DP (fast for ≤ 8 shops)
      const dist = Array.from({ length: n }, () => new Float64Array(n));
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if (i === j) { dist[i][j] = 0; continue; }
          const latI = i === 0 ? userLat : nodes[i - 1].lat;
          const lngI = i === 0 ? userLng : nodes[i - 1].lng;
          const latJ = j === 0 ? userLat : nodes[j - 1].lat;
          const lngJ = j === 0 ? userLng : nodes[j - 1].lng;
          dist[i][j] = haversine(latI, lngI, latJ, lngJ);
        }
      }
      const { cost, order } = tspRoute(dist);
      combo.routeDistance = cost;
      // Re-order shops by optimal visit order
      combo.shops = order.filter((i) => i > 0).map((i) => nodes[i - 1]);
    } else {
      // Nearest-neighbour heuristic for larger sets
      combo.routeDistance = combo.totalDistance; // fallback
    }
  }

  // ─── 5. Route-direction bonus ───
  // Shops on the same heading from user get a bonus (same trip direction)
  for (const combo of combos) {
    if (combo.shops.length >= 2) {
      const bearings = combo.shops.map((s) => bearing(userLat, userLng, s.lat, s.lng));
      let maxDiff = 0;
      for (let i = 0; i < bearings.length; i++) {
        for (let j = i + 1; j < bearings.length; j++) {
          let diff = Math.abs(bearings[i] - bearings[j]);
          if (diff > 180) diff = 360 - diff;
          maxDiff = Math.max(maxDiff, diff);
        }
      }
      // If all shops within 30° → strong bonus; within 60° → mild bonus
      combo.sameDirection = maxDiff <= 30;
      combo.directionSpread = maxDiff;
    } else {
      combo.sameDirection = true;
      combo.directionSpread = 0;
    }
  }

  // ─── 6. Score & rank ───
  // Lower score = better option
  for (const combo of combos) {
    const coverageRatio = combo.coveredMedicines.length / requiredArr.length;
    const distPenalty = combo.routeDistance / 1000; // in km
    const shopCountPenalty = (combo.shops.length - 1) * 0.5; // penalty per extra shop
    const directionBonus = combo.sameDirection ? -0.5 : combo.directionSpread < 60 ? -0.2 : 0;

    combo.score =
      (1 - coverageRatio) * 100 + // massive penalty for missing meds
      distPenalty * 2 +
      shopCountPenalty +
      directionBonus;
  }

  // Sort: lower score first, then deduplicate
  combos.sort((a, b) => a.score - b.score);

  // Deduplicate: same set of shopIds → keep the best score
  const seen = new Set();
  const unique = [];
  for (const c of combos) {
    const key = c.shops
      .map((s) => s.shopId)
      .sort()
      .join(",");
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(c);
    }
  }

  return unique.slice(0, 5); // top 5 options
}

// ══════════════════════════════════════════════
//  POST /api/medicine/smart-search
// ══════════════════════════════════════════════
router.post("/", async (req, res) => {
  try {
    const { medicines, lat, lng, maxDistance = 10000 } = req.body;

    if (!medicines || !Array.isArray(medicines) || medicines.length === 0) {
      return res.status(400).json({ message: "medicines array is required" });
    }
    if (!lat || !lng) {
      return res.status(400).json({ message: "lat and lng are required" });
    }

    const userLat = parseFloat(lat);
    const userLng = parseFloat(lng);

    // 1. Find matching medicine documents
    const normalizedNames = medicines.map((m) => m.trim().toLowerCase());
    const medicineDocs = await Medicine.find({
      normalizedName: { $in: normalizedNames },
    });

    // Also try regex for partial matches
    const regexMatches = await Medicine.find({
      normalizedName: {
        $regex: normalizedNames.map((n) => `(${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`).join("|"),
        $options: "i",
      },
    });

    // Merge unique
    const allMedicineMap = new Map();
    [...medicineDocs, ...regexMatches].forEach((m) => allMedicineMap.set(m._id.toString(), m));
    const allMedicines = [...allMedicineMap.values()];

    if (allMedicines.length === 0) {
      return res.json({
        count: 0,
        combos: [],
        searched: normalizedNames,
        totalShopsInRange: 0,
        shopsWithStock: 0,
        message: "No medicines found matching your search",
      });
    }

    const medicineIds = allMedicines.map((m) => m._id);

    // Map normalizedName → medicine ids that match
    const nameToIds = {};
    for (const name of normalizedNames) {
      nameToIds[name] = allMedicines
        .filter((m) => m.normalizedName.includes(name) || name.includes(m.normalizedName))
        .map((m) => m._id.toString());
    }

    // 2. Find approved shops within range
    const approvedShops = await Shop.find({
      status: "APPROVED",
      location: {
        $near: {
          $geometry: { type: "Point", coordinates: [userLng, userLat] },
          $maxDistance: parseInt(maxDistance),
        },
      },
    }).populate("owner", "name");

    if (approvedShops.length === 0) {
      return res.json({
        count: 0,
        combos: [],
        searched: normalizedNames,
        totalShopsInRange: 0,
        shopsWithStock: 0,
        message: "No approved shops found within range",
      });
    }

    const shopIds = approvedShops.map((s) => s._id);

    // 3. Fetch inventory for these shops + medicines
    const inventoryItems = await Inventory.find({
      shop: { $in: shopIds },
      medicine: { $in: medicineIds },
      isAvailable: true,
    }).populate("medicine", "name normalizedName");

    // 4. Build shop nodes (graph nodes) with their medicine sets
    const shopMap = new Map(); // shopId → { ...shopInfo, medicineSet }
    for (const inv of inventoryItems) {
      const sid = inv.shop.toString();
      if (!shopMap.has(sid)) {
        const shopDoc = approvedShops.find((s) => s._id.toString() === sid);
        if (!shopDoc) continue;
        const sLat = shopDoc.location.coordinates[1];
        const sLng = shopDoc.location.coordinates[0];
        shopMap.set(sid, {
          shopId: sid,
          shopName: shopDoc.shopName,
          shopPhoto: shopDoc.shopPhoto,
          ownerName: shopDoc.owner?.name || "",
          lat: sLat,
          lng: sLng,
          distance: haversine(userLat, userLng, sLat, sLng),
          medicineSet: new Set(),
          medicineNames: [],
        });
      }
      const node = shopMap.get(sid);
      // Add the normalizedName of the matched medicine as a "covered" search term
      for (const name of normalizedNames) {
        if (
          inv.medicine.normalizedName.includes(name) ||
          name.includes(inv.medicine.normalizedName)
        ) {
          node.medicineSet.add(name);
        }
      }
      node.medicineNames.push(inv.medicine.name);
    }

    const shopNodes = [...shopMap.values()];

    if (shopNodes.length === 0) {
      return res.json({
        count: 0,
        combos: [],
        searched: normalizedNames,
        totalShopsInRange: approvedShops.length,
        shopsWithStock: 0,
        message: "No shops have the requested medicines in stock",
      });
    }

    // 5. Find optimal combos using graph-based algorithm
    const requiredSet = new Set(normalizedNames);
    const combos = findCombos(shopNodes, requiredSet, userLat, userLng);

    // 6. Fetch real road routes from OSRM for each combo
    const formattedCombos = [];
    for (let idx = 0; idx < combos.length; idx++) {
      const c = combos[idx];

      // Build waypoints: user → shop1 → shop2 → ...
      const waypoints = [
        { lat: userLat, lng: userLng },
        ...c.shops.map((s) => ({ lat: s.lat, lng: s.lng })),
      ];

      // Fetch real road route from OSRM
      const roadRoute = await fetchRoadRoute(waypoints);

      formattedCombos.push({
        rank: idx + 1,
        type: c.type,
        score: Math.round(c.score * 100) / 100,
        // Straight-line (haversine) distances as fallback
        routeDistance: Math.round(c.routeDistance),
        routeDistanceKm: (c.routeDistance / 1000).toFixed(2),
        // Real road distance & duration
        roadDistanceKm: roadRoute ? roadRoute.distanceKm : (c.routeDistance / 1000).toFixed(2),
        roadDurationMin: roadRoute ? roadRoute.durationMin : null,
        sameDirection: c.sameDirection,
        directionSpread: Math.round(c.directionSpread || 0),
        coveredMedicines: c.coveredMedicines,
        missingMedicines: c.missingMedicines,
        coveragePercent: Math.round(
          (c.coveredMedicines.length / normalizedNames.length) * 100
        ),
        shops: c.shops.map((s) => ({
          shopId: s.shopId,
          shopName: s.shopName,
          shopPhoto: s.shopPhoto,
          ownerName: s.ownerName,
          lat: s.lat,
          lng: s.lng,
          distance: Math.round(s.distance),
          distanceKm: (s.distance / 1000).toFixed(2),
          medicines: s.medicineNames,
          coveredSearchTerms: [...s.medicineSet],
        })),
        // Waypoints for fallback straight-line polyline
        routePoints: [
          { lat: userLat, lng: userLng, label: "You" },
          ...c.shops.map((s) => ({ lat: s.lat, lng: s.lng, label: s.shopName })),
        ],
        // Detailed road geometry from OSRM (hundreds of points following the road)
        roadGeometry: roadRoute ? roadRoute.geometry : null,
      });
    }

    res.json({
      count: formattedCombos.length,
      searched: normalizedNames,
      totalShopsInRange: approvedShops.length,
      shopsWithStock: shopNodes.length,
      combos: formattedCombos,
    });
  } catch (err) {
    console.error("Smart search error:", err);
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
