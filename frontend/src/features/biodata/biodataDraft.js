import { INITIAL_VALUES } from "./biodataOptions";

const STORAGE_KEY = "namma_devanga_biodata_draft";

const STORAGE_VERSION = 1;

// Enable only in local development

const PERSISTENCE_ENABLED = import.meta.env.DEV;

// Restore biodata from localStorage

export const loadBiodataDraft = () => {
  if (!PERSISTENCE_ENABLED) return undefined;

  try {
    const savedData = localStorage.getItem(STORAGE_KEY);

    if (!savedData) return undefined;

    const parsedData = JSON.parse(savedData);

    if (parsedData.version !== STORAGE_VERSION) {
      return undefined;
    }

    const savedValues = parsedData.values ?? {};

    // Retain existing values and initialize newly
    // introduced fields from INITIAL_VALUES.

    const values = Object.fromEntries(
      Object.entries(INITIAL_VALUES).map(([key, defaultValue]) => {
        const savedValue = savedValues[key];

        const isValid = Array.isArray(defaultValue)
          ? Array.isArray(savedValue) &&
            savedValue.every((item) => typeof item === "string")
          : typeof savedValue === typeof defaultValue;

        return [key, isValid ? savedValue : defaultValue];
      }),
    );

    // Require fresh consent after restoring a draft

    values.consent = false;

    const step =
      Number.isInteger(parsedData.step) &&
      parsedData.step >= 0 &&
      parsedData.step <= 4
        ? parsedData.step
        : 0;

    return {
      values,
      step,
    };
  } catch {
    return undefined;
  }
};

// Save biodata to localStorage

export const saveBiodataDraft = (biodataState) => {
  if (!PERSISTENCE_ENABLED) return;

  try {
    const draft = {
      version: STORAGE_VERSION,
      step: biodataState.step,
      values: {
        ...biodataState.values,
        consent: false,
      },
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch (error) {
    console.warn("Unable to save biodata draft.", error);
  }
};

// Remove biodata from localStorage

export const clearBiodataDraft = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn("Unable to clear biodata draft.", error);
  }
};
