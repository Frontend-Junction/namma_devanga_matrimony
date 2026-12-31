import { MASTER_GROUPS } from "../masters/masters.constants.js";
import { PROFILE_FIELDS } from "./biodata.fields.js";
import { blank, invalid, textValue, ageOn } from "./biodata.validation.js";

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
  const parentWhere = group === "courses"
    ? " AND EXISTS (SELECT 1 FROM shared.qualification_course_options link WHERE link.course_id=shared.courses.id AND link.qualification_id" + (Array.isArray(parentId) ? "=ANY($2::integer[])" : "=$2") + ")"
    : meta.parentColumn ? " AND " + meta.parentColumn + " = $2" : "";
  if (meta.parentColumn) args.push(parentId);
  const { rows } = await db.query(
    "SELECT id, code, name, requires_other" + (meta.numeric ? ", numeric_value" : "") +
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
      const other = f.key === "partnerQualification" && row?.requires_other
        ? textValue(v[f.key + "Other"], f.key + "Other", 150, false)
        : otherText(row, v[f.key + "Other"], f.key, Boolean(f.otherColumn));
      if (f.otherColumn) fields[table][f.otherColumn] = other;
    }
  }

  const minAge = selected.gender?.code === "MALE_GROOM" ? 21 : 18;
  if (ageOn(v.dateOfBirth, input.today ?? new Date()) < minAge) throw invalid("dateOfBirth", "Minimum age is " + minAge + " years.");
  const prefs = fields.member_partner_preferences;
  const qualifications = [];
  const courses = [];
  for (const id of v.partnerQualifications ?? []) {
    if (qualifications.some(q => q.id === id)) throw invalid("partnerQualifications", "Choose distinct options.");
    qualifications.push(await findMaster(db, "qualifications", id, "partnerQualifications"));
  }
  for (const id of v.partnerCourses ?? []) {
    if (courses.some(c => c.id === id)) throw invalid("partnerCourses", "Choose distinct options.");
    const { rows } = await db.query("SELECT id, code, requires_other FROM shared.courses WHERE is_active AND id=$1 AND EXISTS (SELECT 1 FROM shared.qualification_course_options link WHERE link.course_id=shared.courses.id AND link.qualification_id=ANY($2::integer[]))", [id, qualifications.map(q=>q.id)]);
    if (rows.length !== 1) throw invalid("partnerCourses", "Choose courses from the selected qualifications.");
    courses.push(rows[0]);
  }
  prefs.partner_qualification_ids = qualifications.map(q=>q.id);
  prefs.partner_course_ids = courses.map(c=>c.id);
  prefs.partner_qualifications_other = qualifications.some(q=>q.requires_other)
    ? textValue(v.partnerQualificationsOther, "partnerQualificationsOther", 150, false) : null;
  prefs.partner_courses_other = otherText(courses.find(c=>c.requires_other), v.partnerCoursesOther, "partnerCourses");
  const occupations = [];
  for (const id of v.partnerOccupations ?? []) {
    if (occupations.some(o=>o.id===id)) throw invalid("partnerOccupations", "Choose distinct options.");
    occupations.push(await findMaster(db,"occupations",id,"partnerOccupations"));
  }
  prefs.partner_occupation_ids=occupations.map(o=>o.id);
  prefs.partner_occupations_other=otherText(occupations.find(o=>o.requires_other),v.partnerOccupationsOther,"partnerOccupations");
  // Legacy text is preserved for old clients, and newly chosen IDs replace it.
  if (occupations.length) prefs.partner_occupation=null;
  const job=selected.occupationId;
  if(job) fields.member_education.occupation=job.requires_other
    ?fields.member_education.occupation_other:job.name;
  const employment = selected.employmentStatus?.code;
  if (["EMPLOYED", "SELF_EMPLOYED_BUSINESS"].includes(employment) && !fields.member_education.occupation) {
    throw invalid("occupationId", "Select your occupation.");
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
