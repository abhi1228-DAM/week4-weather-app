import {
  API,
  CURRENT_VARIABLES,
  DAILY_VARIABLES,
  HOURLY_VARIABLES
} from "./config.js";
import { readWeatherCache, writeWeatherCache } from "./storage.js";

export class WeatherService {
  constructor(fetcher = globalThis.fetch) {
    if (typeof fetcher !== "function") {
      throw new Error("This browser does not support the Fetch API.");
    }
    this.fetcher = fetcher.bind(globalThis);
  }

  async searchCities(query, { signal } = {}) {
    const cleanQuery = String(query ?? "").trim();
    if (cleanQuery.length < 2) return [];
    const url = new URL(`${API.geocodingBase}/search`);
    url.search = new URLSearchParams({
      name: cleanQuery,
      count: String(API.autocompleteLimit),
      language: "en",
      format: "json"
    }).toString();

    const payload = await this.requestJson(url, { signal });
    return (Array.isArray(payload.results) ? payload.results : [])
      .filter((item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude))
      .map((item) => ({
        id: item.id ?? `${item.latitude},${item.longitude}`,
        name: item.name,
        admin1: item.admin1 ?? "",
        country: item.country ?? "",
        country_code: item.country_code ?? "",
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: item.timezone ?? "auto"
      }));
  }

  async getWeather(location, { signal, forceRefresh = false } = {}) {
    if (!isValidLocation(location)) {
      throw new Error("The selected location is not valid.");
    }
    const lat = Number(location.latitude.toFixed(3));
    const lon = Number(location.longitude.toFixed(3));
    const cacheKey = `forecast_${lat}_${lon}`;
    const cached = readWeatherCache(cacheKey);

    if (cached?.fresh && !forceRefresh) {
      return { data: cached.data, source: "cache", ageMs: cached.ageMs };
    }

    const url = new URL(API.forecastBase);
    url.search = new URLSearchParams({
      latitude: String(location.latitude),
      longitude: String(location.longitude),
      current: CURRENT_VARIABLES.join(","),
      hourly: HOURLY_VARIABLES.join(","),
      daily: DAILY_VARIABLES.join(","),
      forecast_days: "5",
      timezone: location.timezone || "auto",
      wind_speed_unit: "kmh"
    }).toString();

    try {
      const data = await this.requestJson(url, { signal });
      this.validateForecast(data);
      writeWeatherCache(cacheKey, data);
      return { data, source: "network", ageMs: 0 };
    } catch (error) {
      if (cached && !signal?.aborted) {
        return {
          data: cached.data,
          source: "stale-cache",
          ageMs: cached.ageMs,
          warning: "Live weather could not be reached. Showing your saved forecast."
        };
      }
      throw error;
    }
  }

  async requestJson(url, { signal } = {}) {
    let response;
    try {
      response = await this.fetcher(url, {
        signal,
        headers: { Accept: "application/json" }
      });
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      throw new Error("Could not connect to the weather service. Check your internet connection.");
    }

    if (!response.ok) {
      if (response.status === 400) throw new Error("The weather service could not understand that location request.");
      if (response.status === 429) throw new Error("The weather service is receiving too many requests. Please try again shortly.");
      if (response.status >= 500) throw new Error("The weather service is temporarily unavailable. Please try again.");
      throw new Error(`Weather service request failed (HTTP ${response.status}).`);
    }

    try {
      const payload = await response.json();
      if (payload?.error) throw new Error(payload.reason || "The weather service returned an error.");
      return payload;
    } catch (error) {
      if (error instanceof SyntaxError) throw new Error("The weather service returned an unreadable response.");
      throw error;
    }
  }

  validateForecast(data) {
    if (!data || !data.current || !data.daily || !Array.isArray(data.daily.time) || data.daily.time.length < 5) {
      throw new Error("The weather service returned incomplete forecast data.");
    }
  }
}

function isValidLocation(location) {
  return Boolean(
    location &&
    typeof location.name === "string" &&
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude) &&
    Math.abs(location.latitude) <= 90 &&
    Math.abs(location.longitude) <= 180
  );
}
