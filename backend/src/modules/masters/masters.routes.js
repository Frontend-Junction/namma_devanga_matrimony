import { Router } from "express";
import {
  getAllMasters,
  getMasterGroup,
  getDistrictOptions,
  getCourseOptions,
} from "./masters.controller.js";

const router = Router();

router.get("/", getAllMasters);
router.get("/options/:group", getMasterGroup);
router.get("/states/:stateId/districts", getDistrictOptions);
router.get("/qualifications/:qualificationId/courses", getCourseOptions);

export default router;
