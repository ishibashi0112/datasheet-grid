var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// ../scripts/checker/checker.ts
var checker_exports = {};
__export(checker_exports, {
  expectedCount: () => expectedCount,
  match: () => match
});
module.exports = __toCommonJS(checker_exports);

// src/data.ts
var CATEGORIES = ["\u6587\u5177", "\u96FB\u5B50\u90E8\u54C1", "\u5DE5\u5177", "\u68B1\u5305\u6750", "\u4E8B\u52D9\u6A5F\u5668"];
var WAREHOUSES = ["\u6771\u4EAC", "\u5927\u962A", "\u540D\u53E4\u5C4B", "\u798F\u5CA1"];
var OWNERS = ["\u5C71\u7530 \u592A\u90CE", "\u9234\u6728 \u82B1\u5B50", "\u4F50\u85E4 \u5065", "\u7530\u4E2D \u7F8E\u54B2", "\u9AD8\u6A4B \u8AA0", "\u4F0A\u85E4 \u3055\u304F\u3089", "\u3084\u307E\u3060 \u6B21\u90CE"];
var NAMES = [
  "\u30DC\u30FC\u30EB\u30DA\u30F3 \u9ED2",
  "\u30DC\u30FC\u30EB\u30DA\u30F3 \u8D64",
  "\u30B7\u30E3\u30FC\u30D7\u30DA\u30F3",
  "\u62B5\u6297 10k\u03A9",
  "\u30B3\u30F3\u30C7\u30F3\u30B5 100\xB5F",
  "\u30C9\u30E9\u30A4\u30D0\u30FC +2",
  "\u30B9\u30D1\u30CA 13mm",
  "\u6BB5\u30DC\u30FC\u30EB \u5927",
  "\u7DE9\u885D\u6750 \u30ED\u30FC\u30EB",
  "\u30DB\u30C3\u30C1\u30AD\u30B9",
  "\u30E9\u30D9\u30EB\u30D7\u30EA\u30F3\u30BF",
  "USB \u30B1\u30FC\u30D6\u30EB",
  "\uFF2D\uFF13 \u306D\u3058",
  "\u30C6\u30FC\u30D7 \u900F\u660E"
];
var MEMOS = ["", "", "", "\u81F3\u6025", "\u8981\u78BA\u8A8D", "\u8FD4\u54C1\u3042\u308A", "\u68DA\u5378\u3057\u6E08\u307F"];
function createRandom(seed) {
  let a = seed;
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function createItems(count, seed = 20261207) {
  const random = createRandom(seed);
  const pick = (values) => values[Math.floor(random() * values.length)];
  return Array.from({ length: count }, (_, index) => {
    const id = index + 1;
    const month = 1 + Math.floor(random() * 12);
    const day = 1 + Math.floor(random() * 28);
    const blankPrice = random() < 0.03;
    const blankStock = random() < 0.04;
    const blankArrival = random() < 0.05;
    return {
      id,
      code: `P-${String(id).padStart(5, "0")}`,
      name: pick(NAMES),
      category: pick(CATEGORIES),
      warehouse: pick(WAREHOUSES),
      price: blankPrice ? null : (1 + Math.floor(random() * 500)) * 20,
      stock: blankStock ? null : Math.floor(random() * 300),
      arrival: blankArrival ? null : `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      updated: `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")} ${String(Math.floor(random() * 24)).padStart(2, "0")}:00`,
      owner: pick(OWNERS),
      rank: 1 + Math.floor(random() * 5),
      memo: pick(MEMOS)
    };
  });
}

// src/columns.ts
var READINGS = { \u5C71\u7530: "\u3084\u307E\u3060", \u9234\u6728: "\u3059\u305A\u304D", \u4F50\u85E4: "\u3055\u3068\u3046", \u7530\u4E2D: "\u305F\u306A\u304B", \u9AD8\u6A4B: "\u305F\u304B\u306F\u3057", \u4F0A\u85E4: "\u3044\u3068\u3046" };
var ownerMatches = (owner, text2) => {
  const q = text2.trim();
  if (!q) return true;
  if (owner.includes(q)) return true;
  const family = owner.split(" ")[0] ?? "";
  return (READINGS[family] ?? "").startsWith(q);
};

// ../scripts/checker/checker.ts
var isBlank = (v) => v === null || v === void 0 || v === "";
function num(value, p) {
  if (p.mode === "blank") return isBlank(value);
  if (p.mode === "notBlank") return !isBlank(value);
  if (isBlank(value)) return false;
  const n = Number(value);
  if (p.mode === "range") return n >= p.min && n <= p.max;
  switch (p.operator) {
    case ">":
      return n > p.value;
    case ">=":
      return n >= p.value;
    case "<":
      return n < p.value;
    case "<=":
      return n <= p.value;
    case "=":
      return n === p.value;
    case "!=":
      return n !== p.value;
  }
  throw new Error("op " + p.operator);
}
function text(value, c) {
  const s = String(value ?? "").toLowerCase();
  const mode = c.mode ?? "contains";
  if (mode === "blank") return isBlank(value);
  if (mode === "notBlank") return !isBlank(value);
  const q = String(c.value ?? "").trim().toLowerCase();
  if (mode === "contains") return s.includes(q);
  if (mode === "equals") return s === q;
  if (mode === "startsWith") return s.startsWith(q);
  if (mode === "endsWith") return s.endsWith(q);
  throw new Error("mode " + mode);
}
function date(value, c) {
  const v = isBlank(value) ? "" : String(value);
  switch (c.mode) {
    case "blank":
      return v === "";
    case "notBlank":
      return v !== "";
    case "range":
      return v !== "" && v >= c.from && v <= c.to;
    case "onOrAfter":
      return v !== "" && v >= c.value;
    case "onOrBefore":
      return v !== "" && v <= c.value;
    case "equals":
      return v === c.value;
    case "notEquals":
      return v !== c.value;
  }
  throw new Error("date mode " + c.mode);
}
function set(value, s) {
  if (!s) return true;
  const hit = s.values.includes(isBlank(value) ? "" : String(value));
  return s.mode === "exclude" ? !hit : hit;
}
function joined(first, second, fn) {
  if (!second) return first;
  const b = fn(second.condition);
  return second.join === "or" ? first || b : first && b;
}
function match(value, f, row) {
  switch (f.kind) {
    case "text":
    case "date":
      return joined(text(value, { mode: f.mode, value: f.value }), f.second, (c) => text(value, c));
    case "select":
      return String(value ?? "") === f.value;
    case "set":
      return set(value, f);
    case "number":
      if (!f.parsed) return true;
      return joined(num(value, f.parsed), f.second, (c) => num(value, c));
    case "numberSet":
      return (f.condition ? joined(num(value, f.condition), f.second, (c) => num(value, c)) : true) && set(value, f.set);
    case "textSet":
      return (f.condition ? joined(text(value, f.condition), f.second, (c) => text(value, c)) : true) && set(value, f.set);
    case "dateSet":
      return (f.condition ? joined(date(value, f.condition), f.second, (c) => date(value, c)) : true) && set(isBlank(value) ? "" : String(value), f.set);
    case "custom":
      return typeof f.value === "string" ? ownerMatches(row.owner, f.value) : true;
  }
  throw new Error("kind " + f.kind);
}
function expectedCount(count, seed, filters, edits) {
  const rows = createItems(count, seed);
  edits?.(rows);
  const g = String(filters.globalText ?? "").trim().toLowerCase();
  return rows.filter((row) => {
    for (const [k, f] of Object.entries(filters.columnFilters ?? {})) if (!match(row[k], f, row)) return false;
    return true;
  }).length;
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  expectedCount,
  match
});
