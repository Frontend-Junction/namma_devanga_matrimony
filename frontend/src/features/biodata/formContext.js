import { createContext, useContext } from "react";

export const BiodataFormContext = createContext(null);
export function useBiodataForm() {
  return useContext(BiodataFormContext);
}
