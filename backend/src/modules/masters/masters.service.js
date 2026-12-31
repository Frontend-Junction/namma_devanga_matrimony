import { AppError } from "../../utils/apiResponse.js";
import { MASTER_GROUP_KEYS } from "./masters.constants.js";

export function toOption(row) {
  return {
    id: row.id,
    code: row.code,
    label: row.name,
    value: row.name,
    sortOrder: row.sort_order,
    requiresOther: row.requires_other,
    ...(row.numeric_value != null ? { numericValue: row.numeric_value } : {}),
    ...(row.kind != null ? { kind: row.kind } : {}),
    ...(row.category != null ? { category: row.category, aliases: row.aliases || "" } : {}),
  };
}

export function createMastersService(repository) {
  return {
    async getAll() {
      const grouped = Object.fromEntries(
        MASTER_GROUP_KEYS.map((key) => [key, []]),
      );

      const rows = await repository.getAll();

      for (const row of rows) {
        grouped[row.group_key].push(toOption(row));
      }

      return grouped;
    },

    async getGroup(group) {
      const rows = await repository.getGroup(group);
      return rows.map(toOption);
    },

    async getDistricts(stateId) {
      const rows = await repository.getDistricts(stateId);

      if (rows.length === 0) {
        throw new AppError(
          "The selected state or union territory was not found.",
          404,
          "STATE_NOT_FOUND",
        );
      }

      // LEFT JOIN distinguishes an existing parent with no active options.
      return {
        stateId,
        options: rows.filter((row) => row.id != null).map(toOption),
      };
    },

    async getCourses(qualificationId) {
      const rows = await repository.getCourses(qualificationId);

      if (rows.length === 0) {
        throw new AppError(
          "The selected qualification was not found.",
          404,
          "QUALIFICATION_NOT_FOUND",
        );
      }

      return {
        qualificationId,
        options: rows.filter((row) => row.id != null).map(toOption),
      };
    },
  };
}
