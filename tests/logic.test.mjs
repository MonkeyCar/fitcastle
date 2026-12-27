import { test } from "node:test";
import assert from "node:assert/strict";
import {
  RESOURCES, SPORTS, BUILDINGS, calculateReward, effectiveMinutes,
  DAILY_RESOURCE_CAP, missingRequirements, canAfford, payCost,
  upgradeCost, buildingById, dailyProduction, dailyBonus,
  levelForXp, xpProgress, settlementTier, skinUnlocked, SKINS,
  START_RESOURCES,
} from "../js/logic.js";

test("every sport grants a minimum set of all resources", () => {
  for (const sport of SPORTS) {
    const { resources } = calculateReward(sport.id, 30, "moderate");
    for (const r of RESOURCES) assert.ok(resources[r] > 0, `${sport.id} gives no ${r}`);
  }
});

test("specialty bonus: climbing yields more ore than swimming", () => {
  const climb = calculateReward("climb", 30, "moderate").resources;
  const swim = calculateReward("swim", 30, "moderate").resources;
  assert.ok(climb.ore > swim.ore);
  assert.ok(swim.water > climb.water);
});

test("intensity scales the reward (0.8 / 1.0 / 1.35 / 1.7)", () => {
  const total = (id) => Object.values(calculateReward("run", 30, id).resources).reduce((a, b) => a + b, 0);
  assert.ok(total("relaxed") < total("moderate"));
  assert.ok(total("moderate") < total("intense"));
  assert.ok(total("intense") < total("peak"));
});

test("diminishing returns after 90 minutes", () => {
  assert.equal(effectiveMinutes(90), 90);
  assert.equal(effectiveMinutes(120), 90 + 30 * 0.35);
  const r90 = calculateReward("run", 90, "moderate").resources.energy;
  const r180 = calculateReward("run", 180, "moderate").resources.energy;
  assert.ok(r180 < r90 * 1.5, "doubling time past 90 min must not double yield");
});

test("completion bonus from 10 minutes", () => {
  const nine = calculateReward("hike", 9, "moderate").resources.wood;
  const ten = calculateReward("hike", 10, "moderate").resources.wood;
  // 10 min with +10% bonus beats plain proportional scaling of 9 min
  assert.ok(ten >= Math.floor(nine * (10 / 9) * 1.05));
});

test("daily cap limits total earnings", () => {
  const { resources, capped } = calculateReward("run", 600, "peak", DAILY_RESOURCE_CAP - 10);
  const total = Object.values(resources).reduce((a, b) => a + b, 0);
  assert.ok(capped);
  assert.ok(total <= 10);
  const full = calculateReward("run", 30, "moderate", DAILY_RESOURCE_CAP);
  assert.equal(Object.values(full.resources).reduce((a, b) => a + b, 0), 0);
});

test("30 min moderate activity is a meaningful step", () => {
  const { resources, xp } = calculateReward("hike", 30, "moderate");
  assert.ok(resources.wood >= 15 && resources.food >= 12);
  assert.ok(xp >= 30);
});

test("start resources allow building 1-2 first buildings immediately", () => {
  const lumber = buildingById("lumber");
  const well = buildingById("well");
  assert.ok(canAfford(START_RESOURCES, lumber.cost));
  const after = payCost(START_RESOURCES, lumber.cost);
  assert.ok(canAfford(after, well.cost));
});

test("prerequisites gate advanced buildings", () => {
  const sawmill = buildingById("sawmill");
  assert.deepEqual(missingRequirements(sawmill, {}), ["lumber"]);
  assert.deepEqual(missingRequirements(sawmill, { lumber: 1 }), []);
  const castle = buildingById("castle");
  assert.deepEqual(missingRequirements(castle, { armory: 1 }).sort(), ["market"]);
});

test("every requirement refers to an existing building, plots are unique", () => {
  const ids = new Set(BUILDINGS.map((b) => b.id));
  const plots = new Set();
  for (const b of BUILDINGS) {
    for (const req of b.requires) assert.ok(ids.has(req), `${b.id} requires unknown ${req}`);
    const key = b.plot.join(",");
    assert.ok(!plots.has(key), `duplicate plot ${key}`);
    plots.add(key);
  }
});

test("upgrade costs scale up", () => {
  const farm = buildingById("farm");
  assert.ok(upgradeCost(farm, 2).wood > farm.cost.wood);
  assert.ok(upgradeCost(farm, 3).wood > upgradeCost(farm, 2).wood);
});

test("daily production and bonus grow with buildings and streak", () => {
  assert.equal(dailyProduction({}).wood, 0);
  assert.equal(dailyProduction({ lumber: 2 }).wood, 8);
  const low = dailyBonus(1, {});
  const high = dailyBonus(7, { lumber: 1 });
  assert.ok(high.wood > low.wood);
});

test("levels and settlement tiers progress", () => {
  assert.equal(levelForXp(0), 1);
  assert.equal(levelForXp(60), 2);
  assert.equal(xpProgress(60).level, 2);
  assert.equal(settlementTier(1, {}).id, "camp");
  assert.equal(settlementTier(2, { lumber: 1, well: 1, farm: 1 }).id, "village");
  assert.equal(settlementTier(6, { castle: 1 }).id, "capital");
});

test("skins unlock by level / building", () => {
  const autumn = SKINS.find((s) => s.id === "autumn");
  const royal = SKINS.find((s) => s.id === "royal");
  assert.equal(skinUnlocked(autumn, 2, {}), false);
  assert.equal(skinUnlocked(autumn, 3, {}), true);
  assert.equal(skinUnlocked(royal, 9, {}), false);
  assert.equal(skinUnlocked(royal, 1, { castle: 1 }), true);
});
