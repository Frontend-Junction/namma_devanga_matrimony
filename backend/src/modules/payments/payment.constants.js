export const schema = "namma_devanga_matrimony";
export const ORDER_ID = /^ndm_[a-f0-9]{32}$/;
export const ACCOUNT_CODE = /^[A-Z][A-Z0-9_]{0,39}$/;
export const PLAN_CODE = /^[A-Z][A-Z0-9_]{0,39}$/;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const STATUSES = new Set(["SUCCESS","FAILED","PENDING","NOT_ATTEMPTED","USER_DROPPED","VOID","CANCELLED"]);
export const MAX_PAISE = 1000000000;
