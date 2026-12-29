import pool from "../../config/database.js";
import { authConfig } from "../../config/auth.config.js";
import { createAuthService } from "./auth.service.js";
export const authService=createAuthService({pool,config:authConfig});
