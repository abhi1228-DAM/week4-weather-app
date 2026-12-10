export const API = Object.freeze({
  geocodingBase: "https://geocoding-api.open-meteo.com/v1",
  forecastBase: "https://api.open-meteo.com/v1/forecast",
  attribution: "https://open-meteo.com/",
  cacheDurationMs: 10 * 60 * 1000,
  autocompleteLimit: 6,
  autocompleteDebounceMs: 280
});

export const DEFAULT_LOCATION = Object.freeze({
  name: "Dallas",
  admin1: "Texas",
  country: "United States",
  country_code: "US",
  latitude: 32.78306,
  longitude: -96.80667,
  timezone: "America/Chicago"
});

export const CURRENT_VARIABLES = [
  "temperature_2m",
  "relative_humidity_2m",
  "apparent_temperature",
  "is_day",
  "precipitation",
  "weather_code",
  "cloud_cover",
  "pressure_msl",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m"
];

export const HOURLY_VARIABLES = [
  "temperature_2m",
  "precipitation_probability",
  "weather_code"
];

export const DAILY_VARIABLES = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "sunrise",
  "sunset",
  "uv_index_max",
  "precipitation_probability_max",
  "wind_speed_10m_max"
];
