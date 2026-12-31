import { MASTER_GROUPS, MASTER_GROUP_KEYS } from "./masters.constants.js";

function projection(config) {
  return `id, code, name, sort_order, requires_other,
    ${config.numeric ? "numeric_value" : "NULL::integer AS numeric_value"},
    ${config.kind ? "kind::text AS kind" : "NULL::text AS kind"},
    ${config.occupation ? "category, aliases" : config.qualification ? "category, NULL::text AS aliases" : "NULL::text AS category, NULL::text AS aliases"}`;
}

// One round trip for all independent dropdowns.
// Both group names and table names are server-side constants.
const allMastersSql = MASTER_GROUP_KEYS.map((key) => {
  const config = MASTER_GROUPS[key];

  return `SELECT '${key}'::text AS group_key,
    ${projection(config)}
    FROM ${config.table}
    WHERE is_active = true`;
}).join("\nUNION ALL\n") + "\nORDER BY group_key, sort_order, id";

const districtsSql = `
  SELECT d.id, d.code, d.name, d.sort_order, d.requires_other
  FROM shared.states s
  LEFT JOIN shared.districts d
    ON d.state_id = s.id AND d.is_active = true
  WHERE s.id = $1 AND s.is_active = true
  ORDER BY d.sort_order, d.id
`;

const coursesSql = `
  SELECT c.id, c.code, c.name, c.sort_order, c.requires_other
  FROM shared.qualifications q
  LEFT JOIN shared.qualification_course_options link ON link.qualification_id = q.id
  LEFT JOIN shared.courses c ON c.id = link.course_id AND c.is_active = true
  WHERE q.id = $1 AND q.is_active = true
  ORDER BY c.sort_order, c.id
`;

// Accept the PostgreSQL pool (or a test substitute).
export function createMastersRepository(db) {
  return {
    async getAll() {
      const { rows } = await db.query(allMastersSql);
      return rows;
    },

    async getGroup(group) {
      // Never interpolate a request parameter as a table name.
      if (!Object.hasOwn(MASTER_GROUPS, group)) {
        throw new Error("Unknown master-data group.");
      }

      const config = MASTER_GROUPS[group];

      const { rows } = await db.query(
        `SELECT ${projection(config)}
         FROM ${config.table}
         WHERE is_active = true
         ORDER BY sort_order, id`,
      );

      return rows;
    },

    async getDistricts(stateId) {
      const { rows } = await db.query(districtsSql, [stateId]);
      return rows;
    },

    async getCourses(qualificationId) {
      const { rows } = await db.query(coursesSql, [qualificationId]);
      return rows;
    },
  };
}
