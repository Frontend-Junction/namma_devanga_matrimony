import {env} from "./environment.js";
import {parsePaymentConfig} from "../modules/payments/payment.validation.js";
export const paymentConfig = parsePaymentConfig(process.env, env);
