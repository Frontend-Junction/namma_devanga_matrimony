import test from "node:test";
import assert from "node:assert/strict";
import { MASTER_GROUP_KEYS } from "../src/modules/masters/masters.constants.js";
import { createMastersRepository } from "../src/modules/masters/masters.repository.js";
import { createMastersService, toOption } from "../src/modules/masters/masters.service.js";

const row = {
  id: 1, code: "EXAMPLE", name: "Example",
  sort_order: 1, requires_other: false, numeric_value: 60,
};

test("option keeps current UI string value and numeric comparison value", () => {
  assert.deepEqual(toOption(row), {
    id: 1, code: "EXAMPLE", label: "Example", value: "Example",
    sortOrder: 1, requiresOther: false, numericValue: 60,
  });
});

test("one DB call returns grouped options, including castes", async () => {
  let calls = 0;
  const db = { async query(sql) {
    calls++;
    assert.match(sql, /namma_devanga_matrimony\.castes/);
    assert.match(sql, /shared\.languages/);
    assert.match(sql, /WHERE is_active = true/);
    return { rows: [{ ...row, group_key: "heightOptions" }] };
  } };
  const service = createMastersService(createMastersRepository(db));
  const data = await service.getAll();
  assert.deepEqual(Object.keys(data), MASTER_GROUP_KEYS);
  assert.equal(data.heightOptions[0].numericValue, 60);
  assert.equal(calls, 1);
});

test("unknown group cannot become a SQL identifier", async () => {
  const repo = createMastersRepository({ async query() { assert.fail("No DB call expected"); } });
  await assert.rejects(repo.getGroup("__proto__"), /Unknown master/);
  await assert.rejects(repo.getGroup("castes; DROP TABLE x"), /Unknown master/);
});

test("dependent district and course endpoints use bound parent IDs", async () => {
  const calls = [];
  const repo = createMastersRepository({
    async query(sql, params) {
      calls.push({ sql, params });
      return { rows: [row] };
    },
  });
  const service = createMastersService(repo);
  assert.equal((await service.getDistricts(12)).stateId, 12);
  assert.equal((await service.getCourses(4)).qualificationId, 4);
  assert.match(calls[0].sql, /s\.id = \$1/);
  assert.match(calls[1].sql, /q\.id = \$1/);
  assert.deepEqual(calls[0].params, [12]);
  assert.deepEqual(calls[1].params, [4]);
});

test("missing parent gives a 404; existing parent with no active children gives an empty list", async () => {
  const missing = createMastersService({ getDistricts: async () => [], getCourses: async () => [] });
  await assert.rejects(missing.getDistricts(999), { status: 404, code: "STATE_NOT_FOUND" });
  await assert.rejects(missing.getCourses(999), { status: 404, code: "QUALIFICATION_NOT_FOUND" });
  const empty = createMastersService({ getDistricts: async () => [{ id: null }], getCourses: async () => [{ id: null }] });
  assert.deepEqual(await empty.getDistricts(1), { stateId: 1, options: [] });
  assert.deepEqual(await empty.getCourses(1), { qualificationId: 1, options: [] });
});
