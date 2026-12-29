import { MASTER_GROUPS } from "../masters/masters.constants.js";
import { PROFILE_FIELDS } from "./biodata.fields.js";
import { blank, invalid, textValue } from "./biodata.validation.js";

const groups = {
  ...MASTER_GROUPS,
  districts: { table: "shared.districts", parentColumn: "state_id" },
  courses: { table: "shared.courses", parentColumn: "qualification_id" },
};

export async function findMaster(db, group, value, field, parentId) {
  if (blank(value)) return null;
  const meta = groups[group];
  if (!meta) throw new Error("Unknown internal master group");
  if (!(Number.isSafeInteger(value) && value > 0) &&
      !(typeof value === "string" && value.trim().length <= 150 && !value.includes("\0"))) {
    throw invalid(field, "Select a valid option.");
  }
  if (meta.parentColumn && !parentId) throw invalid(field, "Select the parent option first.");
  const byId = typeof value === "number";
  const args = [byId ? value : value.trim()];
  const parentWhere = meta.parentColumn ? " AND " + meta.parentColumn + " = $2" : "";
  if (meta.parentColumn) args.push(parentId);
  const { rows } = await db.query(
    "SELECT id, code, requires_other" + (meta.numeric ? ", numeric_value" : "") +
    " FROM " + meta.table + " WHERE is_active AND " + (byId ? "id" : "name") + " = $1" + parentWhere,
    args,
  );
  if (rows.length !== 1) throw invalid(field, "Select an active database option.");
  return rows[0];
}

export async function resolveMasters(db, input) {
  const { values: v, fields } = input;
  const selected = {};
  const otherText = (row, value, field, supported = true) => {
    if (!row?.requires_other) return null;
    if (!supported) throw invalid(field, "Select a specific option.");
    return textValue(value, field + "Other", 150, true);
  };

  for (const [table, specs] of Object.entries(PROFILE_FIELDS)) {
    for (const f of specs.filter(x => x.kind === "master")) {
      const value = f.key === "weightUnit" && fields.member_profiles.weight == null ? null : v[f.key];
      if (f.key === "weightUnit" && fields.member_profiles.weight != null && blank(value)) throw invalid(f.key, "Select a weight unit.");
      const row = await findMaster(db, f.group, value, f.key, selected[f.parent]?.id);
      selected[f.key] = row;
      fields[table][f.column] = row?.id ?? null;
      const other = otherText(row, v[f.key + "Other"], f.key, Boolean(f.otherColumn));
      if (f.otherColumn) fields[table][f.otherColumn] = other;
    }
  }

  const employment = selected.employmentStatus?.code;
  if (["EMPLOYED", "SELF_EMPLOYED_BUSINESS"].includes(employment) && !fields.member_education.occupation) {
    throw invalid("occupation", "Enter your occupation.");
  }
  for (const [min, max] of [
    ["partnerAgeMin", "partnerAgeMax"], ["partnerHeightMin", "partnerHeightMax"],
  ]) {
    const a = selected[min]?.numeric_value, b = selected[max]?.numeric_value;
    if (a != null && b != null && Number(a) > Number(b)) throw invalid(max, "Maximum must be at least the minimum.");
  }
  for (const [total, married] of [
    ["brothersCount", "marriedBrothersCount"], ["sistersCount", "marriedSistersCount"],
  ]) {
    const t = selected[total], m = selected[married];
    let n = t?.numeric_value;
    if (t?.requires_other) {
      const custom = v[total + "Other"].trim();
      if (!/^\d{1,2}$/.test(custom) || Number(custom) < 11) throw invalid(total + "Other", "Enter a count from 11 to 99.");
      n = Number(custom);
    }
    if (m && (n == null || Number(m.numeric_value) > Number(n))) throw invalid(married, "Married count cannot exceed total siblings.");
  }

  const languages = [];
  const seen = new Set();
  for (const value of v.languages ?? []) {
    const row = await findMaster(db, "languages", value, "languages");
    if (!row || seen.has(row.id)) throw invalid("languages", "Select distinct, valid languages.");
    seen.add(row.id);
    languages.push({ language_id: row.id, language_other: otherText(row, v.languagesOther, "languages") });
  }
  return { fields, languages };
}
