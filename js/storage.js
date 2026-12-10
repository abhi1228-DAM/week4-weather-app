import { API } from "./config.js";

const KEYS = Object.freeze({
  weatherPrefix: "atmos.weather.v1.",
  favorites: "atmos.favorites.v1",
  unit: "atmos.unit.v1",
  theme: "atmos.theme.v1",
  lastLocation: "atmos.lastLocation.v1"
});

export function readWeatherCache(key) {
  try {
    const raw = localStorage.getItem(KEYS.weatherPrefix + key);
    if (!raw) return null;
    const item = JSON.parse(raw);
    if (!item || typeof item.savedAt !== "number" || !item.data) return null;
    const age = Date.now() - item.savedAt;
    return {
      data: item.data,
      savedAt: item.savedAt,
      fresh: age >= 0 && age < API.cacheDurationMs,
      ageMs: Math.max(0, age)
    };
  } catch {
    return null;
  }
}

export function writeWeatherCache(key, data) {
  try {
    localStorage.setItem(KEYS.weatherPrefix + key, JSON.stringify({
      savedAt: Date.now(),
      data
    }));
    return true;
  } catch {
    return false;
  }
}

export function getFavorites() {
  try {
    const value = JSON.parse(localStorage.getItem(KEYS.favorites) || "[]");
    return Array.isArray(value) ? value.filter(isValidLocation).slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function saveFavorites(favorites) {
  try {
    localStorage.setItem(KEYS.favorites, JSON.stringify(favorites.filter(isValidLocation).slice(0, 8)));
    return true;
  } catch {
    return false;
  }
}

export function getUnit() {
  try {
    return localStorage.getItem(KEYS.unit) === "fahrenheit" ? "fahrenheit" : "celsius";
  } catch {
    return "celsius";
  }
}

export function saveUnit(unit) {
  try {
    localStorage.setItem(KEYS.unit, unit === "fahrenheit" ? "fahrenheit" : "celsius");
    return true;
  } catch {
    return false;
  }
}

export function getThemePreference() {
  try {
    const theme = localStorage.getItem(KEYS.theme);
    return theme === "light" || theme === "dark" ? theme : "auto";
  } catch {
    return "auto";
  }
}

export function saveThemePreference(theme) {
  try {
    localStorage.setItem(KEYS.theme, ["light", "dark", "auto"].includes(theme) ? theme : "auto");
    return true;
  } catch {
    return false;
  }
}

export function getLastLocation() {
  try {
    const value = JSON.parse(localStorage.getItem(KEYS.lastLocation) || "null");
    return isValidLocation(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveLastLocation(location) {
  try {
    if (!isValidLocation(location)) return false;
    localStorage.setItem(KEYS.lastLocation, JSON.stringify(location));
    return true;
  } catch {
    return false;
  }
}

function isValidLocation(value) {
  return Boolean(
    value &&
    typeof value.name === "string" &&
    Number.isFinite(value.latitude) &&
    Number.isFinite(value.longitude) &&
    Math.abs(value.latitude) <= 90 &&
    Math.abs(value.longitude) <= 180
  );
}
