import pool from "../../config/database.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { createMastersRepository } from "./masters.repository.js";
import { createMastersService } from "./masters.service.js";
import {
  groupParamsSchema,
  stateParamsSchema,
  qualificationParamsSchema,
} from "./masters.validation.js";

const service = createMastersService(createMastersRepository(pool));

export async function getAllMasters(req, res) {
  return sendSuccess(res, {
    message: "Master data retrieved successfully.",
    data: await service.getAll(),
  });
}

export async function getMasterGroup(req, res) {
  const { group } = groupParamsSchema.parse(req.params);

  return sendSuccess(res, {
    message: "Master options retrieved successfully.",
    data: await service.getGroup(group),
  });
}

export async function getDistrictOptions(req, res) {
  const { stateId } = stateParamsSchema.parse(req.params);

  return sendSuccess(res, {
    message: "Districts retrieved successfully.",
    data: await service.getDistricts(stateId),
  });
}

export async function getCourseOptions(req, res) {
  const { qualificationId } = qualificationParamsSchema.parse(req.params);

  return sendSuccess(res, {
    message: "Courses retrieved successfully.",
    data: await service.getCourses(qualificationId),
  });
}
