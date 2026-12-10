import test from "node:test";
import assert from "node:assert/strict";
import { temperatureValue, weatherInfo, windDirection, windValue } from "../js/ui.js";
import { WeatherService } from "../js/weatherService.js";

function mockStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
    values
  };
}

const sampleWeather = {
  current: {
    time: "2026-12-10T15:00",
    temperature_2m: 18.5,
    relative_humidity_2m: 50,
    apparent_temperature: 17.2,
    is_day: 1,
    precipitation: 0,
    weather_code: 2,
    cloud_cover: 35,
    pressure_msl: 1017,
    wind_speed_10m: 12.5,
    wind_direction_10m: 315,
    wind_gusts_10m: 18
  },
  hourly: {
    time: ["2026-12-10T15:00", "2026-12-10T16:00"],
    temperature_2m: [18.5, 17.4],
    precipitation_probability: [5, 10],
    weather_code: [2, 2]
  },
  daily: {
    time: ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"],
    weather_code: [2, 0, 61, 3, 1],
    temperature_2m_max: [20, 22, 16, 18, 21],
    temperature_2m_min: [12, 13, 9, 10, 12],
    sunrise: ["2026-12-10T07:10"],
    sunset: ["2026-12-10T17:25"],
    uv_index_max: [3.5],
    precipitation_probability_max: [10, 0, 75, 5, 0],
    wind_speed_10m_max: [18, 14, 20, 12, 10]
  },
  timezone: "America/Chicago"
};

const dallas = {
  name: "Dallas",
  admin1: "Texas",
  country: "United States",
  latitude: 32.78306,
  longitude: -96.80667,
  timezone: "America/Chicago"
};

function response(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() { return body; }
  };
}

test("temperature conversion handles Celsius, Fahrenheit and invalid input", () => {
  assert.equal(temperatureValue(0, "celsius"), "0");
  assert.equal(temperatureValue(0, "fahrenheit"), "32");
  assert.equal(temperatureValue(20, "fahrenheit"), "68");
  assert.equal(temperatureValue("not a number", "celsius"), "—");
});

test("wind conversion uses km/h and mph consistently", () => {
  assert.equal(windValue(16.09, "celsius"), "16 km/h");
  assert.equal(windValue(16.09, "fahrenheit"), "10 mph");
});

test("wind direction maps degrees to compass points", () => {
  assert.equal(windDirection(0), "N");
  assert.equal(windDirection(45), "NE");
  assert.equal(windDirection(315), "NW");
  assert.equal(windDirection(360), "N");
});

test("WMO weather codes map to readable conditions and icons", () => {
  assert.equal(weatherInfo(0, 1).label, "Clear sky");
  assert.equal(weatherInfo(0, 0).icon, "clear-night");
  assert.equal(weatherInfo(61).label, "Rain");
  assert.equal(weatherInfo(95).icon, "storm");
  assert.equal(weatherInfo(45).label, "Fog");
  assert.equal(weatherInfo(999).label, "Variable conditions");
});

test("city search uses Open-Meteo geocoding and normalizes suggestions", async () => {
  let requestedUrl = "";
  const service = new WeatherService(async (url) => {
    requestedUrl = String(url);
    return response({ results: [{
      id: 123,
      name: "Dallas",
      admin1: "Texas",
      country: "United States",
      country_code: "US",
      latitude: 32.7,
      longitude: -96.8,
      timezone: "America/Chicago"
    }] });
  });
  const results = await service.searchCities("Dallas");
  assert.equal(results.length, 1);
  assert.equal(results[0].name, "Dallas");
  assert.equal(results[0].timezone, "America/Chicago");
  assert.match(requestedUrl, /geocoding-api\.open-meteo\.com/);
  assert.deepEqual(await service.searchCities(" "), []);
});

test("weather request asks for current, hourly and five-day daily data", async () => {
  globalThis.localStorage = mockStorage();
  let requestedUrl = "";
  const service = new WeatherService(async (url) => {
    requestedUrl = String(url);
    return response(sampleWeather);
  });
  const result = await service.getWeather(dallas);
  const parsed = new URL(requestedUrl);
  assert.equal(parsed.hostname, "api.open-meteo.com");
  assert.equal(parsed.searchParams.get("forecast_days"), "5");
  assert.match(parsed.searchParams.get("current"), /temperature_2m/);
  assert.match(parsed.searchParams.get("hourly"), /precipitation_probability/);
  assert.match(parsed.searchParams.get("daily"), /temperature_2m_max/);
  assert.equal(result.source, "network");
  assert.equal(result.data.daily.time.length, 5);
  delete globalThis.localStorage;
});

test("fresh forecast cache avoids a second network request", async () => {
  globalThis.localStorage = mockStorage();
  let requests = 0;
  const service = new WeatherService(async () => {
    requests++;
    return response(sampleWeather);
  });
  await service.getWeather(dallas);
  const cached = await service.getWeather(dallas);
  assert.equal(requests, 1);
  assert.equal(cached.source, "cache");
  delete globalThis.localStorage;
});

test("saved forecast is used as a stale fallback when the API is offline", async () => {
  globalThis.localStorage = mockStorage();
  const key = "atmos.weather.v1.forecast_32.783_-96.807";
  globalThis.localStorage.setItem(key, JSON.stringify({
    savedAt: Date.now() - 60 * 60 * 1000,
    data: sampleWeather
  }));
  const service = new WeatherService(async () => { throw new Error("offline"); });
  const result = await service.getWeather(dallas);
  assert.equal(result.source, "stale-cache");
  assert.equal(result.data.current.temperature_2m, 18.5);
  assert.match(result.warning, /saved forecast/i);
  delete globalThis.localStorage;
});

test("HTTP and incomplete forecast errors are surfaced", async () => {
  const failing = new WeatherService(async () => response({}, 429));
  await assert.rejects(() => failing.getWeather(dallas), /too many requests/i);
  const incomplete = new WeatherService(async () => response({ current:{}, daily:{time:["2026-01-01"]} }));
  await assert.rejects(() => incomplete.getWeather(dallas), /incomplete forecast/i);
});
