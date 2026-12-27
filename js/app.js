// FitCastle app – state, rendering and interaction. Pure rules live in logic.js.
import {
  RESOURCES, RESOURCE_META, SPORTS, INTENSITIES, BUILDINGS, SKINS,
  START_RESOURCES, MAX_BUILDING_LEVEL, DAILY_RESOURCE_CAP,
  sportById, intensityById, buildingById, calculateReward,
  missingRequirements, canAfford, payCost, addResources, upgradeCost,
  dailyBonus, xpProgress, settlementTier, skinUnlocked,
} from "./logic.js";
import { t } from "./i18n.js";
import { renderMap } from "./map.js";

const STORAGE_KEY = "fitcastle-v1";
const todayStr = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD local
const yesterdayStr = () => {
  const d = new Date(); d.setDate(d.getDate() - 1);
  return d.toLocaleDateString("sv-SE");
};

function defaultState() {
  return {
    resources: { ...START_RESOURCES },
    buildings: {},           // id -> level
    xp: 0,
    lang: "de",
    theme: "day",
    skin: "classic",
    loginStreak: 0,
    lastLoginClaim: null,    // date string
    activityStreak: 0,
    lastActivityDay: null,
    earnedToday: 0,
    earnedDay: todayStr(),
    totalActivities: 0,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return { ...defaultState(), ...JSON.parse(raw) };
  } catch { return defaultState(); }
}

let state = loadState();
if (state.earnedDay !== todayStr()) { state.earnedDay = todayStr(); state.earnedToday = 0; }

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
const lang = () => state.lang;
const level = () => xpProgress(state.xp).level;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// --- activity session (not persisted) -------------------------------------
let activity = null; // { sportId, intensityId, startedAt, accumulatedMs, running, simulatedMs }
let timerHandle = null;

function activityMs() {
  if (!activity) return 0;
  const live = activity.running ? Date.now() - activity.startedAt : 0;
  return activity.accumulatedMs + activity.simulatedMs + live;
}

// --- rendering -------------------------------------------------------------
function resourceChips(resources, { showZero = true } = {}) {
  return RESOURCES
    .filter((r) => showZero || (resources[r] ?? 0) > 0)
    .map((r) => `<span class="res-chip"><span aria-hidden="true">${RESOURCE_META[r].icon}</span>` +
      `<span class="res-name">${RESOURCE_META[r].name[lang()]}</span>${resources[r] ?? 0}</span>`)
    .join("");
}

function renderHeader() {
  document.documentElement.lang = lang();
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.dataset.skin = state.skin;
  $("tagline").textContent = t(lang(), "tagline");
  const tier = settlementTier(level(), state.buildings);
  const prog = xpProgress(state.xp);
  $("tier-label").textContent = `🏰 ${tier.name[lang()]}`;
  $("level-label").textContent = `${t(lang(), "level")} ${prog.level}` +
    (prog.needed ? ` · ${prog.into}/${prog.needed} XP` : " · MAX");
  $("xp-fill").style.width = prog.needed ? `${Math.min(100, (prog.into / prog.needed) * 100)}%` : "100%";
  $("streak-box").textContent = `🔥 ${state.activityStreak}`;
  $("streak-box").title = `${t(lang(), "activityStreak")}: ${state.activityStreak} ${t(lang(), "streakDays")}`;
  $("resource-bar").innerHTML = resourceChips(state.resources);
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(lang(), el.dataset.i18n); });
}

function renderMapView() {
  $("map-wrap").innerHTML = renderMap(state.buildings, lang());
  $("map-hint").textContent = t(lang(), "mapHint");
  // next goal: cheapest unlocked, unbuilt building (or next upgrade)
  const candidates = BUILDINGS
    .filter((b) => !(state.buildings[b.id] >= 1) && missingRequirements(b, state.buildings).length === 0)
    .sort((a, b) => Object.values(a.cost).reduce((x, y) => x + y, 0) - Object.values(b.cost).reduce((x, y) => x + y, 0));
  const goal = candidates[0];
  $("next-goal").innerHTML = goal
    ? `<div class="goal-icon">${goal.icon}</div><div>
         <p><strong>${t(lang(), "nextGoal")}:</strong> ${esc(goal.name[lang()])}</p>
         <p class="hint">${esc(goal.desc[lang()])}</p>
         <div class="cost-row">${costChips(goal.cost)}</div></div>`
    : `<div class="goal-icon">👑</div><div><p><strong>${settlementTier(level(), state.buildings).name[lang()]}</strong></p></div>`;
}

function costChips(cost) {
  return Object.entries(cost).map(([r, v]) =>
    `<span class="cost-chip${state.resources[r] < v ? " missing" : ""}">${RESOURCE_META[r].icon} ${v}</span>`).join("");
}

function renderBuildView() {
  $("build-title").textContent = t(lang(), "buildTitle");
  $("build-intro").textContent = t(lang(), "buildIntro");
  $("build-list").innerHTML = BUILDINGS.map((b) => {
    const lvl = state.buildings[b.id] ?? 0;
    const missing = missingRequirements(b, state.buildings);
    const locked = missing.length > 0 && lvl === 0;
    const maxed = lvl >= MAX_BUILDING_LEVEL;
    const cost = lvl === 0 ? b.cost : maxed ? null : upgradeCost(b, lvl + 1);
    const afford = cost ? canAfford(state.resources, cost) : false;
    const prod = Object.entries(b.daily)
      .map(([r, v]) => `${RESOURCE_META[r].icon} +${v * Math.max(lvl, 1)}`).join(" · ");
    return `<article class="build-card${locked ? " locked" : ""}">
      <div class="build-head"><span class="build-icon">${b.icon}</span>
        <div><div class="build-name">${esc(b.name[lang()])}</div>
        <div class="level-pips">${lvl ? "●".repeat(lvl) + "○".repeat(MAX_BUILDING_LEVEL - lvl) + ` ${t(lang(), "owned")} ${lvl}` : ""}</div></div>
      </div>
      <p class="build-desc">${esc(b.desc[lang()])}</p>
      <p class="prod-line">${t(lang(), "production")}: ${prod}${t(lang(), "perDay")}</p>
      ${locked
        ? `<p class="req-line">🔒 ${t(lang(), "requires")}: ${missing.map((id) => esc(buildingById(id).name[lang()])).join(", ")}</p>`
        : maxed
          ? `<button class="btn" disabled>${t(lang(), "maxLevel")}</button>`
          : `<div class="cost-row">${costChips(cost)}</div>
             <button class="btn primary" data-build="${b.id}" ${afford ? "" : "disabled"}>
               ${lvl === 0 ? t(lang(), "build") : `${t(lang(), "upgrade")} → ${t(lang(), "owned")} ${lvl + 1}`}
               ${afford ? "" : `· ${t(lang(), "notEnough")}`}</button>`}
    </article>`;
  }).join("");
  document.querySelectorAll("[data-build]").forEach((btn) =>
    btn.addEventListener("click", () => buildOrUpgrade(btn.dataset.build)));

  $("skins-title").textContent = t(lang(), "skinsTitle");
  const swatches = {
    classic: "linear-gradient(135deg,#bfe3f2 40%,#7fbf5a 40%)",
    autumn: "linear-gradient(135deg,#f6d9a8 40%,#d96f2e 40%)",
    winter: "linear-gradient(135deg,#cfe6f4 40%,#e8f1f6 40%)",
    royal: "linear-gradient(135deg,#d9ccf5 40%,#6d3bbf 40%)",
  };
  $("skin-list").innerHTML = SKINS.map((skin) => {
    const unlocked = skinUnlocked(skin, level(), state.buildings);
    const active = state.skin === skin.id;
    const lockText = skin.unlock.type === "level"
      ? `🔒 ${t(lang(), "skinUnlockLevel")} ${skin.unlock.level}`
      : skin.unlock.type === "building"
        ? `🔒 ${t(lang(), "skinUnlockBuilding")} ${buildingById(skin.unlock.building).name[lang()]}`
        : "";
    return `<div class="skin-card">
      <div class="skin-swatch" style="background:${swatches[skin.id]}"></div>
      <div class="skin-name">${esc(skin.name[lang()])}</div>
      ${unlocked
        ? `<button class="btn small${active ? "" : " primary"}" data-skin="${skin.id}" ${active ? "disabled" : ""}>${active ? t(lang(), "skinActive") : t(lang(), "skinUse")}</button>`
        : `<span class="hint">${lockText}</span>`}
    </div>`;
  }).join("");
  document.querySelectorAll("[data-skin]").forEach((btn) =>
    btn.addEventListener("click", () => { state.skin = btn.dataset.skin; save(); renderAll(); }));
}

let selectedSport = "hike";
let selectedIntensity = "moderate";

function renderActivityView() {
  $("activity-title").textContent = t(lang(), "activityTitle");
  $("activity-intro").textContent = t(lang(), "activityIntro");
  $("simulation-note").textContent = "🧪 " + t(lang(), "simulationNote");
  $("choose-sport").textContent = t(lang(), "chooseSport");
  $("intensity-label").textContent = t(lang(), "intensity");
  $("duration-label").textContent = t(lang(), "duration");
  $("pace-label").textContent = t(lang(), "pace");
  $("live-yield-label").textContent = t(lang(), "liveYield");
  $("formula-title").textContent = t(lang(), "formulaTitle");
  $("formula-text").textContent = t(lang(), "formulaText");
  $("btn-simulate").textContent = t(lang(), "simulate10");
  $("today-earned").textContent =
    `${t(lang(), "todayEarned")}: ${state.earnedToday} ${t(lang(), "ofCap")} ${DAILY_RESOURCE_CAP}`;

  const busy = !!activity;
  $("sport-grid").innerHTML = SPORTS.map((s) => {
    const top = Object.entries(s.yields).sort((a, b) => b[1] - a[1]).slice(0, 2)
      .map(([r]) => RESOURCE_META[r].icon).join(" ");
    return `<button class="sport-btn${s.id === selectedSport ? " selected" : ""}" data-sport="${s.id}" ${busy ? "disabled" : ""}>
      <span class="sport-icon">${s.icon}</span>
      <span class="sport-name">${esc(s.name[lang()])}</span>
      <span class="sport-bonus">${top}</span></button>`;
  }).join("");
  document.querySelectorAll("[data-sport]").forEach((btn) =>
    btn.addEventListener("click", () => { selectedSport = btn.dataset.sport; renderActivityView(); updateActivityUI(); }));

  $("intensity-row").innerHTML = INTENSITIES.map((i) =>
    `<button class="seg${i.id === selectedIntensity ? " selected" : ""}" data-intensity="${i.id}" ${busy ? "disabled" : ""}>
       ${esc(i.name[lang()])} ×${i.factor.toLocaleString(lang() === "de" ? "de-DE" : "en-US")}</button>`).join("");
  document.querySelectorAll("[data-intensity]").forEach((btn) =>
    btn.addEventListener("click", () => { selectedIntensity = btn.dataset.intensity; renderActivityView(); updateActivityUI(); }));

  updateActivityUI();
}

function fmtTime(ms) {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600), m = Math.floor((totalSec % 3600) / 60), s = totalSec % 60;
  const mm = String(m).padStart(2, "0"), ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function simulatedPace() {
  const sport = sportById(activity?.sportId ?? selectedSport);
  const factor = intensityById(activity?.intensityId ?? selectedIntensity).factor;
  const wobble = 1 + Math.sin(Date.now() / 4000) * 0.06;
  // pace units differ per sport; higher intensity = faster (or more reps)
  const value = sport.pace.startsWith("min") ? sport.basePace / factor * wobble : sport.basePace * factor * wobble;
  return `${value.toLocaleString(lang() === "de" ? "de-DE" : "en-US", { maximumFractionDigits: 1 })} ${sport.pace}`;
}

function updateActivityUI() {
  const ms = activityMs();
  const minutes = ms / 60000;
  $("timer").textContent = fmtTime(ms);
  $("pace").textContent = activity ? simulatedPace() : "–";
  const preview = calculateReward(
    activity?.sportId ?? selectedSport, minutes,
    activity?.intensityId ?? selectedIntensity, state.earnedToday);
  $("live-yield").innerHTML = resourceChips(preview.resources);

  const running = activity?.running;
  $("btn-start").hidden = !!activity;
  $("btn-start").textContent = `▶ ${t(lang(), "start")}`;
  $("btn-pause").hidden = !activity;
  $("btn-pause").textContent = running ? `⏸ ${t(lang(), "pause")}` : `▶ ${t(lang(), "resume")}`;
  $("btn-finish").hidden = !activity;
  $("btn-finish").textContent = `🏁 ${t(lang(), "finish")}`;
  $("btn-cancel").hidden = !activity;
  $("btn-cancel").textContent = t(lang(), "cancelActivity");
  $("btn-simulate").hidden = !activity;
}

function renderSettingsView() {
  $("settings-title").textContent = t(lang(), "settingsTitle");
  $("language-label").textContent = t(lang(), "language");
  $("theme-label").textContent = t(lang(), "theme");
  $("about-title").textContent = t(lang(), "aboutTitle");
  $("about-text").textContent = t(lang(), "aboutText");
  $("reset-title").textContent = t(lang(), "resetTitle");
  $("reset-text").textContent = t(lang(), "resetText");
  $("btn-reset").textContent = t(lang(), "resetButton");
  document.querySelectorAll("#language-row .seg").forEach((b) =>
    b.classList.toggle("selected", b.dataset.lang === lang()));
  document.querySelectorAll("#theme-row .seg").forEach((b) =>
    b.classList.toggle("selected", b.dataset.themeBtn === state.theme));
}

function renderAll() {
  renderHeader(); renderMapView(); renderBuildView(); renderActivityView(); renderSettingsView();
}

// --- actions ---------------------------------------------------------------
function toast(msg) {
  const el = $("toast");
  el.textContent = msg; el.hidden = false;
  clearTimeout(toast._h);
  toast._h = setTimeout(() => { el.hidden = true; }, 2600);
}

function showModal(title, bodyHtml, buttonText, onClose) {
  $("modal-title").textContent = title;
  $("modal-body").innerHTML = bodyHtml;
  const btn = $("modal-btn");
  btn.textContent = buttonText;
  $("modal-backdrop").hidden = false;
  btn.onclick = () => { $("modal-backdrop").hidden = true; onClose?.(); };
}

function buildOrUpgrade(id) {
  const b = buildingById(id);
  const lvl = state.buildings[id] ?? 0;
  if (lvl >= MAX_BUILDING_LEVEL) return;
  if (lvl === 0 && missingRequirements(b, state.buildings).length) return;
  const cost = lvl === 0 ? b.cost : upgradeCost(b, lvl + 1);
  if (!canAfford(state.resources, cost)) return;
  const tierBefore = settlementTier(level(), state.buildings).id;
  state.resources = payCost(state.resources, cost);
  state.buildings[id] = lvl + 1;
  state.xp += lvl === 0 ? 25 : 15;
  save(); renderAll();
  toast(`${b.icon} ${b.name[lang()]} ${lvl === 0 ? t(lang(), "builtToast") : t(lang(), "upgradedToast")}`);
  const tierAfter = settlementTier(level(), state.buildings);
  if (tierAfter.id !== tierBefore) {
    showModal("🎉", `<p>${t(lang(), "newTier")} <strong>${tierAfter.name[lang()]}</strong></p>`, t(lang(), "close"));
  }
}

function startActivity() {
  activity = {
    sportId: selectedSport, intensityId: selectedIntensity,
    startedAt: Date.now(), accumulatedMs: 0, simulatedMs: 0, running: true,
  };
  timerHandle = setInterval(updateActivityUI, 500);
  renderActivityView();
}

function togglePause() {
  if (!activity) return;
  if (activity.running) {
    activity.accumulatedMs += Date.now() - activity.startedAt;
    activity.running = false;
  } else {
    activity.startedAt = Date.now();
    activity.running = true;
  }
  updateActivityUI();
}

function endActivity(finish) {
  if (!activity) return;
  const minutes = activityMs() / 60000;
  const { sportId, intensityId } = activity;
  clearInterval(timerHandle); timerHandle = null;
  activity = null;
  if (!finish) { renderActivityView(); return; }

  const levelBefore = level();
  const tierBefore = settlementTier(levelBefore, state.buildings).id;
  const reward = calculateReward(sportId, minutes, intensityId, state.earnedToday);
  state.resources = addResources(state.resources, reward.resources);
  state.earnedToday += Object.values(reward.resources).reduce((a, b) => a + b, 0);
  state.xp += reward.xp;
  state.totalActivities += 1;
  if (state.lastActivityDay !== todayStr()) {
    state.activityStreak = state.lastActivityDay === yesterdayStr() ? state.activityStreak + 1 : 1;
    state.lastActivityDay = todayStr();
  }
  save(); renderAll();

  const sport = sportById(sportId);
  let extra = "";
  if (reward.capped) extra += `<p class="hint">⚠️ ${t(lang(), "cappedNote")}</p>`;
  if (level() > levelBefore) extra += `<p><strong>⭐ ${t(lang(), "levelUp")} ${t(lang(), "level")} ${level()}</strong></p>`;
  const tierAfter = settlementTier(level(), state.buildings);
  if (tierAfter.id !== tierBefore) extra += `<p>${t(lang(), "newTier")} <strong>${tierAfter.name[lang()]}</strong></p>`;
  showModal(`${sport.icon} ${t(lang(), "rewardTitle")}`,
    `<p>${t(lang(), "rewardText")}</p>
     <div class="reward-row">${resourceChips(reward.resources, { showZero: false })}</div>
     <p><strong>+${reward.xp} ${t(lang(), "xpGained")}</strong> · 🔥 ${state.activityStreak}</p>${extra}`,
    t(lang(), "claim"));
}

function checkDailyBonus() {
  if (state.lastLoginClaim === todayStr()) return;
  state.loginStreak = state.lastLoginClaim === yesterdayStr() ? state.loginStreak + 1 : 1;
  const bonus = dailyBonus(state.loginStreak, state.buildings);
  showModal(`🎁 ${t(lang(), "dailyBonusTitle")}`,
    `<p>${t(lang(), "dailyBonusText")}</p>
     <div class="reward-row">${resourceChips(bonus)}</div>
     <p class="hint">🔥 ${state.loginStreak} ${t(lang(), "streakDays")}</p>`,
    t(lang(), "claim"),
    () => {
      state.resources = addResources(state.resources, bonus);
      state.lastLoginClaim = todayStr();
      save(); renderAll();
    });
}

// --- wiring ----------------------------------------------------------------
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x === tab));
    for (const view of ["map", "build", "activity", "settings"]) {
      $(`view-${view}`).hidden = view !== tab.dataset.view;
    }
    window.scrollTo({ top: 0 });
  });
});
$("btn-start").addEventListener("click", startActivity);
$("btn-pause").addEventListener("click", togglePause);
$("btn-finish").addEventListener("click", () => endActivity(true));
$("btn-cancel").addEventListener("click", () => endActivity(false));
$("btn-simulate").addEventListener("click", () => {
  if (activity) { activity.simulatedMs += 10 * 60000; updateActivityUI(); }
});
document.querySelectorAll("#language-row .seg").forEach((b) =>
  b.addEventListener("click", () => { state.lang = b.dataset.lang; save(); renderAll(); }));
document.querySelectorAll("#theme-row .seg").forEach((b) =>
  b.addEventListener("click", () => { state.theme = b.dataset.themeBtn; save(); renderAll(); }));
$("btn-reset").addEventListener("click", () => {
  if (confirm(t(lang(), "resetConfirm"))) {
    const { lang: keepLang, theme: keepTheme } = state;
    state = { ...defaultState(), lang: keepLang, theme: keepTheme };
    save(); renderAll(); checkDailyBonus();
  }
});

renderAll();
// Deep link support: #map / #build / #activity / #settings
const initialView = location.hash.replace("#", "");
if (["build", "activity", "settings"].includes(initialView)) {
  document.querySelector(`.tab[data-view="${initialView}"]`)?.click();
}
checkDailyBonus();
