// FitCastle – pure game logic (no DOM). Used by the browser app and Node tests.

export const RESOURCES = ["wood", "ore", "food", "water", "energy"];

export const RESOURCE_META = {
  wood:   { icon: "🪵", color: "#b07a45", name: { de: "Holz",    en: "Wood" } },
  ore:    { icon: "⛏️", color: "#8d99ae", name: { de: "Erz",     en: "Ore" } },
  food:   { icon: "🌾", color: "#e0a526", name: { de: "Nahrung", en: "Food" } },
  water:  { icon: "💧", color: "#3a9ad9", name: { de: "Wasser",  en: "Water" } },
  energy: { icon: "⚡", color: "#8b5cf6", name: { de: "Energie", en: "Energy" } },
};

export const INTENSITIES = [
  { id: "relaxed", factor: 0.8,  name: { de: "Locker",        en: "Relaxed" } },
  { id: "moderate", factor: 1.0, name: { de: "Moderat",       en: "Moderate" } },
  { id: "intense", factor: 1.35, name: { de: "Intensiv",      en: "Intense" } },
  { id: "peak", factor: 1.7,     name: { de: "Spitzenbereich", en: "Peak" } },
];

// yields: resources per minute at intensity factor 1.0.
// Every sport grants a minimum set of ALL resources (base 0.12/min each)
// plus a clear specialty bonus, so no sport is ever "useless" for a resource.
const B = 0.12; // base yield per minute for every resource
function yields(specialty) {
  const y = { wood: B, ore: B, food: B, water: B, energy: B };
  for (const [k, v] of Object.entries(specialty)) y[k] += v;
  return y;
}

export const SPORTS = [
  { id: "hike",     icon: "🥾", pace: "km/h", basePace: 4.5,  name: { de: "Wandern",       en: "Hiking" },        yields: yields({ wood: 0.43, food: 0.33 }) },
  { id: "run",      icon: "🏃", pace: "min/km", basePace: 6.0, name: { de: "Joggen",        en: "Running" },       yields: yields({ energy: 0.58, food: 0.13 }) },
  { id: "cycle",    icon: "🚴", pace: "km/h", basePace: 22,   name: { de: "Radfahren",     en: "Cycling" },       yields: yields({ energy: 0.43, ore: 0.28 }) },
  { id: "climb",    icon: "🧗", pace: "m/h",  basePace: 180,  name: { de: "Klettern",      en: "Climbing" },      yields: yields({ ore: 0.63, energy: 0.18 }) },
  { id: "swim",     icon: "🏊", pace: "min/100m", basePace: 2.2, name: { de: "Schwimmen",  en: "Swimming" },      yields: yields({ water: 0.63, energy: 0.18 }) },
  { id: "strength", icon: "🏋️", pace: "Sätze", basePace: 12,  name: { de: "Krafttraining", en: "Strength" },      yields: yields({ ore: 0.43, food: 0.33 }) },
  { id: "ski",      icon: "⛷️", pace: "km/h", basePace: 28,   name: { de: "Skifahren",     en: "Skiing" },        yields: yields({ wood: 0.38, water: 0.38 }) },
  { id: "xc",       icon: "🎿", pace: "km/h", basePace: 14,   name: { de: "Langlauf",      en: "Cross-country" }, yields: yields({ energy: 0.48, wood: 0.28 }) },
  { id: "row",      icon: "🚣", pace: "min/500m", basePace: 2.4, name: { de: "Rudern",      en: "Rowing" },        yields: yields({ water: 0.43, energy: 0.33 }) },
  { id: "yoga",     icon: "🧘", pace: "Atemzüge", basePace: 8, name: { de: "Yoga",          en: "Yoga" },          yields: yields({ energy: 0.33, food: 0.23 }) },
  { id: "boxing",   icon: "🥊", pace: "Runden", basePace: 6,   name: { de: "Boxen",         en: "Boxing" },        yields: yields({ ore: 0.33, energy: 0.43 }) },
  { id: "walk",     icon: "🚶", pace: "km/h", basePace: 5.0,  name: { de: "Spazieren",     en: "Walking" },       yields: yields({ food: 0.23, wood: 0.23 }) },
];

export const sportById = (id) => SPORTS.find((s) => s.id === id);
export const intensityById = (id) => INTENSITIES.find((i) => i.id === id) ?? INTENSITIES[1];

// --- Reward formula -------------------------------------------------------
// reward = yieldPerMin(sport) × effectiveMinutes × intensityFactor × completionBonus
// effectiveMinutes: full value up to 90 min, then only 35% (anti-overtraining).
// completionBonus: +10% for activities of at least 10 minutes.
// A daily cap keeps the economy (and the athlete) healthy.
export const FULL_VALUE_MINUTES = 90;
export const DIMINISHING_FACTOR = 0.35;
export const COMPLETION_BONUS = 1.1;
export const COMPLETION_MIN_MINUTES = 10;
export const DAILY_RESOURCE_CAP = 420; // total resources earnable per day

export function effectiveMinutes(minutes) {
  const m = Math.max(0, minutes);
  return Math.min(m, FULL_VALUE_MINUTES) +
    Math.max(0, m - FULL_VALUE_MINUTES) * DIMINISHING_FACTOR;
}

/**
 * @param {string} sportId
 * @param {number} minutes  active minutes (pauses excluded)
 * @param {string} intensityId
 * @param {number} earnedToday total resources already earned today (for the cap)
 * @returns {{resources:Object, xp:number, capped:boolean, effectiveMinutes:number}}
 */
export function calculateReward(sportId, minutes, intensityId, earnedToday = 0) {
  const sport = sportById(sportId);
  if (!sport) throw new Error(`unknown sport: ${sportId}`);
  const factor = intensityById(intensityId).factor;
  const eff = effectiveMinutes(minutes);
  const bonus = minutes >= COMPLETION_MIN_MINUTES ? COMPLETION_BONUS : 1;

  const raw = {};
  let total = 0;
  for (const r of RESOURCES) {
    raw[r] = sport.yields[r] * eff * factor * bonus;
    total += raw[r];
  }

  // Daily cap: scale everything down proportionally once the cap is hit.
  const remaining = Math.max(0, DAILY_RESOURCE_CAP - earnedToday);
  const capScale = total > remaining && total > 0 ? remaining / total : 1;

  const resources = {};
  for (const r of RESOURCES) resources[r] = Math.floor(raw[r] * capScale);

  return {
    resources,
    xp: Math.round(eff * factor * 1.2),
    capped: capScale < 1,
    effectiveMinutes: eff,
  };
}

// --- Buildings ------------------------------------------------------------
// plot: [gridX, gridY] on the isometric map. requires: building ids that
// must exist (level >= 1) first. daily: passive production claimed with the
// daily bonus, per building level.
export const BUILDINGS = [
  { id: "lumber",    icon: "🪓", kind: "hut",     plot: [1, 2], cost: { wood: 20, food: 10 },                 requires: [],                    daily: { wood: 4 },   name: { de: "Holzfällerlager", en: "Lumber camp" },   desc: { de: "Fällt Bäume im nahen Wald.", en: "Fells trees in the nearby forest." } },
  { id: "well",      icon: "🪣", kind: "well",    plot: [4, 4], cost: { wood: 15, ore: 5 },                   requires: [],                    daily: { water: 4 },  name: { de: "Brunnen",         en: "Well" },          desc: { de: "Frisches Wasser für die Siedlung.", en: "Fresh water for the settlement." } },
  { id: "farm",      icon: "🚜", kind: "farm",    plot: [2, 5], cost: { wood: 25, water: 10 },                requires: [],                    daily: { food: 4 },   name: { de: "Farm",            en: "Farm" },          desc: { de: "Felder ernähren deine Leute.", en: "Fields feed your people." } },
  { id: "mine",      icon: "⛏️", kind: "mine",    plot: [0, 0], cost: { wood: 30, ore: 10, energy: 10 },      requires: ["lumber"],            daily: { ore: 4 },    name: { de: "Mine",            en: "Mine" },          desc: { de: "Erz aus dem Berghang.", en: "Ore from the mountainside." } },
  { id: "sawmill",   icon: "🪚", kind: "house",   plot: [2, 1], cost: { wood: 40, ore: 20 },                  requires: ["lumber"],            daily: { wood: 7 },   name: { de: "Sägewerk",        en: "Sawmill" },       desc: { de: "Verarbeitet Stämme zu Balken.", en: "Turns logs into beams." } },
  { id: "granary",   icon: "🏚️", kind: "house",   plot: [3, 6], cost: { wood: 35, food: 20 },                 requires: ["farm"],              daily: { food: 6 },   name: { de: "Kornspeicher",    en: "Granary" },       desc: { de: "Lagert die Ernte sicher ein.", en: "Stores the harvest safely." } },
  { id: "aqueduct",  icon: "🌉", kind: "aqueduct",plot: [6, 3], cost: { ore: 40, wood: 25 },                  requires: ["well"],              daily: { water: 8 },  name: { de: "Aquädukt",        en: "Aqueduct" },      desc: { de: "Bringt Flusswasser in die Stadt.", en: "Carries river water into town." } },
  { id: "windmill",  icon: "🌬️", kind: "mill",    plot: [1, 6], cost: { wood: 45, ore: 15, energy: 10 },      requires: ["farm"],              daily: { energy: 6 }, name: { de: "Windmühle",       en: "Windmill" },      desc: { de: "Mahlt Korn und gewinnt Energie.", en: "Mills grain and harvests energy." } },
  { id: "forge",     icon: "🔥", kind: "forge",   plot: [1, 0], cost: { ore: 50, wood: 30, energy: 20 },      requires: ["mine"],              daily: { ore: 6 },    name: { de: "Schmiede",        en: "Forge" },         desc: { de: "Werkzeuge und Beschläge aus Erz.", en: "Tools and fittings from ore." } },
  { id: "carpentry", icon: "🪑", kind: "house",   plot: [3, 1], cost: { wood: 70, ore: 25 },                  requires: ["sawmill"],           daily: { wood: 10 },  name: { de: "Schreinerei",     en: "Carpentry" },     desc: { de: "Feine Holzarbeit für große Bauten.", en: "Fine woodwork for great buildings." } },
  { id: "market",    icon: "🏪", kind: "market",  plot: [5, 5], cost: { wood: 60, food: 40, water: 20 },      requires: ["granary"],           daily: { food: 8, energy: 4 }, name: { de: "Markt",     en: "Market" },        desc: { de: "Händler bringen Leben in die Stadt.", en: "Traders bring the town to life." } },
  { id: "tavern",    icon: "🍺", kind: "house",   plot: [6, 5], cost: { wood: 55, food: 35 },                 requires: ["market"],            daily: { energy: 7 }, name: { de: "Taverne",         en: "Tavern" },        desc: { de: "Geschichten, Musik und Met.", en: "Stories, music and mead." } },
  { id: "watchtower",icon: "🗼", kind: "tower",   plot: [7, 1], cost: { ore: 60, wood: 45 },                  requires: ["mine", "sawmill"],   daily: { energy: 5 }, name: { de: "Wachturm",        en: "Watchtower" },    desc: { de: "Blick über Wald und Fluss.", en: "View over forest and river." } },
  { id: "armory",    icon: "⚔️", kind: "house",   plot: [2, 0], cost: { ore: 90, wood: 40, energy: 30 },      requires: ["forge"],             daily: { ore: 9 },    name: { de: "Waffenkammer",    en: "Armory" },        desc: { de: "Rüstungen für die Stadtwache.", en: "Armor for the town guard." } },
  { id: "magetower", icon: "🧙", kind: "mage",    plot: [7, 6], cost: { ore: 70, energy: 80, wood: 40 },      requires: ["windmill"],          daily: { energy: 12 },name: { de: "Magierturm",      en: "Mage tower" },    desc: { de: "Wo Energie zu Magie wird.", en: "Where energy becomes magic." } },
  { id: "harbor",    icon: "⚓", kind: "harbor",  plot: [7, 4], cost: { wood: 80, ore: 40, water: 30 },       requires: ["aqueduct", "market"],daily: { water: 10, food: 6 }, name: { de: "Hafen",   en: "Harbor" },        desc: { de: "Schiffe bringen Waren aus fernen Landen.", en: "Ships bring goods from distant lands." } },
  { id: "castle",    icon: "🏰", kind: "castle",  plot: [5, 1], cost: { ore: 150, wood: 120, energy: 60, food: 60 }, requires: ["armory", "market"], daily: { energy: 15 }, name: { de: "Burg",     en: "Castle" },        desc: { de: "Das Herz deiner Hauptstadt.", en: "The heart of your capital." } },
];

export const buildingById = (id) => BUILDINGS.find((b) => b.id === id);
export const MAX_BUILDING_LEVEL = 3;

// Upgrade to level n (2 or 3) costs the base cost scaled up.
export function upgradeCost(building, toLevel) {
  const mult = toLevel === 2 ? 1.6 : 2.6;
  const cost = {};
  for (const [r, v] of Object.entries(building.cost)) cost[r] = Math.ceil(v * mult);
  return cost;
}

export function missingRequirements(building, ownedLevels) {
  return building.requires.filter((id) => !(ownedLevels[id] >= 1));
}

export function canAfford(resources, cost) {
  return Object.entries(cost).every(([r, v]) => (resources[r] ?? 0) >= v);
}

export function payCost(resources, cost) {
  const next = { ...resources };
  for (const [r, v] of Object.entries(cost)) next[r] = (next[r] ?? 0) - v;
  return next;
}

export function addResources(resources, gain) {
  const next = { ...resources };
  for (const r of RESOURCES) next[r] = (next[r] ?? 0) + (gain[r] ?? 0);
  return next;
}

// Passive daily production from all owned buildings (per level).
export function dailyProduction(ownedLevels) {
  const total = { wood: 0, ore: 0, food: 0, water: 0, energy: 0 };
  for (const b of BUILDINGS) {
    const lvl = ownedLevels[b.id] ?? 0;
    if (!lvl) continue;
    for (const [r, v] of Object.entries(b.daily)) total[r] += v * lvl;
  }
  return total;
}

// --- Progression ----------------------------------------------------------
export const START_RESOURCES = { wood: 70, ore: 30, food: 45, water: 45, energy: 35 };

// Cumulative XP needed to REACH each level (index = level - 1).
export const LEVEL_XP = [0, 60, 150, 280, 450, 680, 980, 1360, 1830, 2400];

export function levelForXp(xp) {
  let level = 1;
  for (let i = 0; i < LEVEL_XP.length; i++) if (xp >= LEVEL_XP[i]) level = i + 1;
  return level;
}

export function xpProgress(xp) {
  const level = levelForXp(xp);
  const cur = LEVEL_XP[level - 1];
  const next = LEVEL_XP[level] ?? null;
  return { level, into: xp - cur, needed: next === null ? null : next - cur, nextAt: next };
}

// Settlement tier from level + building count.
export const TIERS = [
  { id: "camp",    name: { de: "Lager",      en: "Camp" } },
  { id: "village", name: { de: "Dorf",       en: "Village" } },
  { id: "town",    name: { de: "Stadt",      en: "Town" } },
  { id: "capital", name: { de: "Hauptstadt", en: "Capital" } },
];

export function settlementTier(level, ownedLevels) {
  const count = Object.values(ownedLevels).filter((l) => l >= 1).length;
  if (ownedLevels.castle >= 1 && level >= 6) return TIERS[3];
  if (level >= 4 && count >= 7) return TIERS[2];
  if (level >= 2 && count >= 3) return TIERS[1];
  return TIERS[0];
}

// --- Daily bonus & streak -------------------------------------------------
// Login bonus grows with the login streak (capped), plus building production.
export function dailyBonus(loginStreak, ownedLevels) {
  const base = 6 + Math.min(loginStreak, 7) * 2; // 8..20 of each resource
  const prod = dailyProduction(ownedLevels);
  const total = {};
  for (const r of RESOURCES) total[r] = base + prod[r];
  return total;
}

// --- Skins (cosmetic map/building themes) ---------------------------------
export const SKINS = [
  { id: "classic", name: { de: "Klassisch",   en: "Classic" },   unlock: { type: "always" } },
  { id: "autumn",  name: { de: "Herbstwald",  en: "Autumn forest" }, unlock: { type: "level", level: 3 } },
  { id: "winter",  name: { de: "Winterreich", en: "Winter realm" },  unlock: { type: "level", level: 5 } },
  { id: "royal",   name: { de: "Königspurpur", en: "Royal purple" }, unlock: { type: "building", building: "castle" } },
];

export function skinUnlocked(skin, level, ownedLevels) {
  if (skin.unlock.type === "always") return true;
  if (skin.unlock.type === "level") return level >= skin.unlock.level;
  if (skin.unlock.type === "building") return (ownedLevels[skin.unlock.building] ?? 0) >= 1;
  return false;
}
