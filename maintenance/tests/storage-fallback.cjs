// Run from the repository root with node maintenance/tests/storage-fallback.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

function load(file, dependencies) {
  const out = {};
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  new Function("exports", "require", code)(out, (id) => dependencies[id] ?? require(id));
  return out;
}

const key = "test-only";
let data, fail, warnings;
function read(side) {
  if (fail.has(side)) throw new Error("read denied");
  return data[side];
}
function save(side, value) {
  if (fail.has(side + "Write")) throw new Error("quota");
  data[side] = value;
}
const local = {
  getItem: () => read("backup") ?? null,
  setItem: (_, value) => save("backup", value),
  removeItem: () => delete data.backup,
};
global.window = { localStorage: local };
async function open(...errors) {
  fail = new Set(errors);
  const { indexedDBStorage: storage } = load("app/utils/indexedDB-storage.ts", {
    "idb-keyval": {
      get: async () => read("primary"),
      set: async (_, value) => save("primary", value),
    },
    "./safe-storage": { safeLocalStorage: () => local },
  });
  storage.onFailure(() => warnings++);
  const { createPersistStore } = load("app/utils/store.ts", {
    "./clone": { deepClone: (s) => ({ ...s }) },
    "@/app/utils/indexedDB-storage": { indexedDBStorage: storage },
  });
  const store = createPersistStore({ text: "" }, () => ({}), { name: key });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Hydration timeout")), 3000);
    store.persist.onFinishHydration(() => { clearTimeout(timer); resolve(); });
  });
  await storage.flush();
  return {
    text: store.getState().text,
    async write(text) {
      store.getState().update((s) => { s.text = text; });
      await storage.flush();
    },
  };
}

(async () => {
  warnings = 0;
  for (const failed of ["primary", "backup"]) {
    data = {};
    await (await open(failed)).write("new");
    assert.equal(data[failed], undefined);
    assert.equal((await open(failed)).text, "new");
    assert.equal((await open()).text, "new");

    const old = JSON.stringify({ state: { text: "old" }, version: 0 });
    data = { [failed]: old };
    await open(failed);
    assert.deepEqual(data, { [failed]: old });
    assert.equal((await open()).text, "old");
    data = { [failed]: old };
    await (await open(failed)).write("edited");
    assert.equal(data[failed], old);
    assert.equal((await open(failed)).text, "edited");
  }
  assert.equal(warnings, 0);
  data = {};
  await (await open("primary", "backup")).write("blocked");
  assert.deepEqual(data, {});
  assert.equal(warnings, 1);
  await (await open("primary", "backupWrite")).write("blocked");
  assert.equal(warnings, 2);
  data = { primary: "corrupt" };
  await (await open()).write("recoverable");
  assert.equal(data.primary, "corrupt");
  assert.equal((await open()).text, "recoverable");
  data = {};
  await (await open("primaryWrite")).write("fallback");
  assert.equal((await open()).text, "fallback");
  console.log("Storage fallback and hydration tests passed");
})().catch((error) => { console.error(error); process.exitCode = 1; });
