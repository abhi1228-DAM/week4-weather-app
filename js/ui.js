import { API } from "./config.js";

export function weatherInfo(code, isDay = 1) {
  const groups = [
    { codes:[0], label:"Clear sky", icon:isDay ? "clear" : "clear-night", glyph:isDay ? "☼" : "☾" },
    { codes:[1], label:"Mainly clear", icon:"partly", glyph:"◐" },
    { codes:[2], label:"Partly cloudy", icon:"partly", glyph:"◐" },
    { codes:[3], label:"Overcast", icon:"cloudy", glyph:"☁" },
    { codes:[45,48], label:"Fog", icon:"fog", glyph:"≋" },
    { codes:[51,53,55,56,57], label:"Drizzle", icon:"rain", glyph:"⋰" },
    { codes:[61,63,65,66,67], label:"Rain", icon:"rain", glyph:"☂" },
    { codes:[71,73,75,77,85,86], label:"Snow", icon:"snow", glyph:"❄" },
    { codes:[80,81,82], label:"Rain showers", icon:"rain", glyph:"☂" },
    { codes:[95,96,99], label:"Thunderstorm", icon:"storm", glyph:"ϟ" }
  ];
  return groups.find((group) => group.codes.includes(Number(code)))
    ?? { label:"Variable conditions", icon:"cloudy", glyph:"☁" };
}

export function temperatureValue(value, unit = "celsius") {
  if (!Number.isFinite(Number(value))) return "—";
  const converted = unit === "fahrenheit" ? (Number(value) * 9 / 5) + 32 : Number(value);
  return String(Math.round(converted));
}

export function windValue(kmh, unit = "celsius") {
  if (!Number.isFinite(Number(kmh))) return "—";
  const value = unit === "fahrenheit" ? Number(kmh) * 0.621371 : Number(kmh);
  return `${Math.round(value)} ${unit === "fahrenheit" ? "mph" : "km/h"}`;
}

export function windDirection(degrees) {
  if (!Number.isFinite(Number(degrees))) return "Direction unavailable";
  const directions = ["N","NE","E","SE","S","SW","W","NW"];
  return directions[Math.round((Number(degrees) % 360) / 45) % 8];
}

export function renderCurrent(location, data, unit, source) {
  const current = data.current;
  const isDay = Number(current.is_day ?? 1) === 1;
  const condition = weatherInfo(current.weather_code, Number(current.is_day ?? 1));
  const degrees = unit === "fahrenheit" ? "°F" : "°C";

  setText("locationName", [location.name, location.admin1 || location.country].filter(Boolean).join(", "));
  setText("currentTemperature", temperatureValue(current.temperature_2m, unit));
  setText("currentUnit", degrees);
  setText("currentDescription", condition.label);
  setText("feelsLike", `Feels like ${temperatureValue(current.apparent_temperature, unit)}${degrees}`);
  setText("currentDay", getTodayLabel(location.timezone));
  setText("currentDate", getDateLabel(location.timezone));
  setText("conditionGlyph", condition.glyph);
  setText("conditionSummary", condition.label);
  setText("updatedLabel", source === "network" ? "UPDATED JUST NOW" : source === "cache" ? "SAVED FORECAST" : "CACHED · OFFLINE");
  setText("localTime", `LOCAL TIME · ${getLocalTime(location.timezone)}`);

  const icon = createWeatherIcon(condition.icon, "large");
  const iconHost = document.getElementById("heroWeatherIcon");
  iconHost.replaceChildren(...icon.childNodes);
  iconHost.className = `hero-weather-icon weather-icon ${condition.icon}`;

  setText("detailFeels", `${temperatureValue(current.apparent_temperature, unit)}${degrees}`);
  setText("detailHumidity", `${Math.round(Number(current.relative_humidity_2m) || 0)}%`);
  setText("detailWind", windValue(current.wind_speed_10m, unit));
  setText("windDirection", `${windDirection(current.wind_direction_10m)} · Gusts ${windValue(current.wind_gusts_10m, unit)}`);
  setText("detailPressure", `${Math.round(Number(current.pressure_msl) || 0)} hPa`);
  setText("detailCloud", `${Math.round(Number(current.cloud_cover) || 0)}%`);

  const uv = Number(data.daily?.uv_index_max?.[0]);
  setText("detailUv", Number.isFinite(uv) ? uv.toFixed(1) : "—");
  setText("uvLabel", uvLabel(uv));
  setText("sunriseTime", timeOnly(data.daily?.sunrise?.[0]));
  setText("sunsetTime", timeOnly(data.daily?.sunset?.[0]));

  const favoriteButton = document.getElementById("favoriteToggle");
  favoriteButton.setAttribute("aria-label", "Add this city to favorites");
}

export function renderHourly(data, unit) {
  const times = data.hourly?.time ?? [];
  const temps = data.hourly?.temperature_2m ?? [];
  const rain = data.hourly?.precipitation_probability ?? [];
  const codes = data.hourly?.weather_code ?? [];
  if (!times.length || !temps.length) {
    document.getElementById("hourlyStrip").replaceChildren();
    setText("hourlyNote", "HOURLY DATA UNAVAILABLE");
    return;
  }

  const currentTime = data.current?.time ?? "";
  let start = times.findIndex((time) => time >= currentTime);
  if (start < 0) start = 0;
  const indices = [];
  for (let i = start; i < Math.min(times.length, start + 12); i++) indices.push(i);

  const points = indices.map((index, pointIndex) => ({
    x: indices.length === 1 ? 450 : 18 + pointIndex * (864 / (indices.length - 1)),
    value: Number(temps[index]),
    index
  })).filter((point) => Number.isFinite(point.value));

  if (points.length) {
    const min = Math.min(...points.map((p) => p.value)) - 2;
    const max = Math.max(...points.map((p) => p.value)) + 2;
    const y = (value) => 94 - ((value - min) / Math.max(1, max - min)) * 64;
    const coords = points.map((point) => ({ ...point, y: y(point.value) }));
    const d = coords.map((point, i) => `${i ? "L" : "M"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
    const area = `${d} L ${coords.at(-1).x} 120 L ${coords[0].x} 120 Z`;
    document.getElementById("chartLine").setAttribute("d", d);
    document.getElementById("chartArea").setAttribute("d", area);
    const group = document.getElementById("chartPoints");
    group.replaceChildren();
    coords.forEach((point) => {
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("cx", point.x);
      circle.setAttribute("cy", point.y);
      circle.setAttribute("r", "3.6");
      circle.setAttribute("fill", "#a7d7e4");
      circle.setAttribute("stroke", "#172637");
      circle.setAttribute("stroke-width", "2");
      group.append(circle);
    });
  }

  const strip = document.getElementById("hourlyStrip");
  strip.replaceChildren();
  for (const index of indices) {
    const item = document.createElement("div");
    item.className = "hour-item";
    const time = document.createElement("span");
    time.className = "hour-time";
    time.textContent = index === start ? "NOW" : formatHour(times[index]);
    const code = weatherInfo(codes[index], Number(data.current?.is_day ?? 1));
    const icon = createWeatherIcon(code.icon, "small");
    const temp = document.createElement("strong");
    temp.className = "hour-temp";
    temp.textContent = `${temperatureValue(temps[index], unit)}°`;
    const probability = document.createElement("span");
    probability.className = "hour-rain";
    probability.textContent = rain[index] > 0 ? `${Math.round(rain[index])}% rain` : "—";
    item.append(time, icon, temp, probability);
    strip.append(item);
  }
}

export function renderForecast(location, data, unit) {
  const list = document.getElementById("forecastList");
  list.replaceChildren();
  const daily = data.daily;
  if (!Array.isArray(daily?.time)) return;

  daily.time.slice(0, 5).forEach((date, index) => {
    const day = document.createElement("article");
    day.className = "forecast-day";

    const label = document.createElement("span");
    label.className = "forecast-name";
    label.textContent = index === 0 ? "Today" : formatDay(date, location.timezone);
    const dateLabel = document.createElement("span");
    dateLabel.className = "forecast-date";
    dateLabel.textContent = formatDate(date);

    const condition = weatherInfo(daily.weather_code[index]);
    const icon = createWeatherIcon(condition.icon, "medium");
    const temps = document.createElement("div");
    temps.className = "forecast-temps";
    const high = document.createElement("span");
    high.textContent = `${temperatureValue(daily.temperature_2m_max[index], unit)}°`;
    const low = document.createElement("span");
    low.textContent = `${temperatureValue(daily.temperature_2m_min[index], unit)}°`;
    temps.append(high, low);

    const description = document.createElement("span");
    description.className = "forecast-condition";
    description.textContent = condition.label;
    const rain = document.createElement("span");
    rain.className = "forecast-rain";
    const probability = daily.precipitation_probability_max?.[index];
    rain.textContent = Number.isFinite(probability) && probability > 0 ? `↘ ${Math.round(probability)}%` : " ";

    day.append(label, dateLabel, icon, temps, description, rain);
    list.append(day);
  });
}

let leafletMap = null;
let locationMarker = null;

export function renderMap(location) {
  const lat = Number(location.latitude);
  const lon = Number(location.longitude);
  const host = document.getElementById("weatherMap");
  document.getElementById("mapLink").href =
    `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=12/${lat}/${lon}`;
  setText("mapCoordinate", `LAT ${lat.toFixed(3)} / LON ${lon.toFixed(3)}`);

  if (!globalThis.L) {
    host.dataset.mapReady = "false";
    host.textContent = "Interactive map unavailable. Open this location in OpenStreetMap.";
    return;
  }

  if (!leafletMap) {
    leafletMap = globalThis.L.map(host, {
      scrollWheelZoom: false,
      zoomControl: true,
      attributionControl: true
    });
    globalThis.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>'
    }).addTo(leafletMap);
    locationMarker = globalThis.L.marker([lat, lon]).addTo(leafletMap);
    host.dataset.mapReady = "true";
  } else {
    leafletMap.setView([lat, lon], 11, { animate: false });
    locationMarker.setLatLng([lat, lon]);
  }

  leafletMap.setView([lat, lon], 11, { animate: false });
  window.setTimeout(() => leafletMap?.invalidateSize(), 80);
}

export function renderInsight(data, unit = "celsius") {
  const current = data.current;
  const condition = weatherInfo(current.weather_code, Number(current.is_day ?? 1));
  const temp = Math.round(Number(current.temperature_2m));
  const wind = Math.round(Number(current.wind_speed_10m));
  const rain = Number(data.daily?.precipitation_probability_max?.[0] ?? 0);
  let title = `A ${condition.label.toLowerCase()} day`;
  const tempLabel = unit === "fahrenheit" ? `${Math.round(temp * 9 / 5 + 32)}°F` : `${temp}°C`;
  const windLabel = unit === "fahrenheit" ? `${Math.round(wind * 0.621371)} mph` : `${wind} km/h`;
  let note = `Current conditions are ${condition.label.toLowerCase()} with a temperature of ${tempLabel}. Wind is around ${windLabel}.`;
  let symbol = condition.glyph;
  if ((Number(current.weather_code) >= 51 && Number(current.weather_code) <= 99) ||
      Number(current.weather_code) === 45 || Number(current.weather_code) === 48) {
    note = `Precipitation is part of the current forecast. The daily maximum chance of precipitation is ${Math.round(rain)}%. Check the hourly view before heading out.`;
    title = "Keep an eye on the sky";
    symbol = "☂";
  } else if (temp >= 30) {
    note = "Temperatures are on the warmer side. Consider shade and regular water breaks when spending time outdoors.";
    title = "A warmer stretch";
    symbol = "☀";
  } else if (temp <= 5) {
    note = "Conditions are on the colder side. An extra layer may make time outdoors more comfortable.";
    title = "A cooler stretch";
    symbol = "❄";
  }
  setText("insightTitle", title);
  setText("weatherInsight", note);
  setText("insightSymbol", symbol);
}

export function renderFavorites(favorites, currentLocation) {
  const host = document.getElementById("favoritesList");
  host.replaceChildren();
  if (!favorites.length) {
    const empty = document.createElement("span");
    empty.className = "favorite-empty";
    empty.textContent = "Your saved cities will appear here.";
    host.append(empty);
  } else {
    favorites.forEach((location) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "favorite-chip";
      button.dataset.favoriteId = location.id ?? location.name;
      if (sameLocation(location, currentLocation)) button.classList.add("is-current");
      const star = document.createElement("span");
      star.textContent = "✦";
      const label = document.createElement("span");
      label.textContent = location.name;
      button.append(star, label);
      host.append(button);
    });
  }
  document.getElementById("manageFavorites").hidden = favorites.length === 0;
}

export function updateFavoriteButton(isFavorite) {
  const button = document.getElementById("favoriteToggle");
  button.textContent = isFavorite ? "★" : "☆";
  button.classList.toggle("is-saved", isFavorite);
  button.setAttribute("aria-label", isFavorite ? "Remove city from favorites" : "Add city to favorites");
  button.title = isFavorite ? "Remove from favorites" : "Add to favorites";
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const button = document.getElementById("themeToggle");
  const icon = document.getElementById("themeIcon");
  button.setAttribute("aria-label", `Current theme: ${theme}. Switch theme`);
  button.title = `Current theme: ${theme}`;
  icon.textContent = theme === "dark" ? "☼" : "◐";
}

export function setLoading(loading) {
  document.getElementById("loadingState").hidden = !loading;
  document.getElementById("weatherContent").hidden = loading || !document.getElementById("weatherContent").dataset.loaded;
  document.getElementById("searchButton").disabled = loading;
  document.getElementById("locationButton").disabled = loading;
}

export function showError(title, message) {
  setText("errorTitle", title);
  setText("errorMessage", message);
  document.getElementById("errorBanner").hidden = false;
}

export function hideError() {
  document.getElementById("errorBanner").hidden = true;
}

export function showToast(message, type = "success") {
  const region = document.getElementById("toastRegion");
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  region.append(toast);
  window.setTimeout(() => toast.remove(), 3200);
}

export function showSuggestions(items, onChoose) {
  const host = document.getElementById("suggestions");
  host.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "suggestion-empty";
    empty.textContent = "No matching cities found.";
    host.append(empty);
  } else {
    items.forEach((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "suggestion-option";
      button.role = "option";
      button.dataset.suggestionIndex = String(index);
      button.setAttribute("aria-selected", "false");
      const pin = document.createElement("span");
      pin.className = "suggestion-pin";
      pin.textContent = "⌖";
      const text = document.createElement("span");
      text.className = "suggestion-text";
      const name = document.createElement("strong");
      name.textContent = item.name;
      const meta = document.createElement("small");
      meta.textContent = [item.admin1, item.country].filter(Boolean).join(", ");
      text.append(name, meta);
      button.append(pin, text);
      button.addEventListener("click", () => onChoose(item));
      host.append(button);
    });
  }
  host.hidden = false;
  document.getElementById("citySearch").setAttribute("aria-expanded", "true");
}

export function hideSuggestions() {
  const host = document.getElementById("suggestions");
  host.hidden = true;
  host.replaceChildren();
  document.getElementById("citySearch").setAttribute("aria-expanded", "false");
}

export function updateThemeTime(location, themePreference, isDay) {
  const theme = themePreference === "auto" ? (isDay ? "light" : "dark") : themePreference;
  applyTheme(theme);
}

export function showWeather(location, data, unit, source) {
  renderCurrent(location, data, unit, source);
  renderHourly(data, unit);
  renderForecast(location, data, unit);
  renderMap(location);
  renderInsight(data, unit);
  document.getElementById("weatherContent").dataset.loaded = "true";
  document.getElementById("weatherContent").hidden = false;
  document.getElementById("welcomePlaceholder").hidden = true;
}

export function isSameLocation(a, b) {
  return sameLocation(a, b);
}

function createWeatherIcon(iconName, size = "medium") {
  const wrapper = document.createElement("span");
  wrapper.className = `weather-icon ${size} ${iconName}`;
  wrapper.setAttribute("aria-hidden", "true");
  if (iconName === "clear-night") {
    const moon = document.createElement("i"); moon.className = "moon";
    const star = document.createElement("i"); star.className = "star";
    wrapper.append(moon, star);
  } else if (iconName === "clear") {
    const core = document.createElement("i"); core.className = "sun-core";
    const rayA = document.createElement("i"); rayA.className = "sun-ray ray-a";
    const rayB = document.createElement("i"); rayB.className = "sun-ray ray-b";
    const rayC = document.createElement("i"); rayC.className = "sun-ray ray-c";
    wrapper.append(core, rayA, rayB, rayC);
  } else {
    const precip = document.createElement("i");
    precip.className = "precip";
    const bolt = document.createElement("i");
    bolt.className = "bolt";
    const mist = document.createElement("i");
    mist.className = "mist";
    if (["rain","snow","storm"].includes(iconName)) wrapper.append(precip);
    if (iconName === "storm") wrapper.append(bolt);
    if (iconName === "fog") wrapper.append(mist);
    if (iconName === "partly") {
      const core = document.createElement("i"); core.className = "sun-core";
      wrapper.append(core);
    }
  }
  return wrapper;
}

function sameLocation(a, b) {
  return Boolean(a && b && Math.abs(Number(a.latitude) - Number(b.latitude)) < .03 &&
    Math.abs(Number(a.longitude) - Number(b.longitude)) < .03);
}

function setText(id, value) {
  const target = document.getElementById(id);
  if (target) target.textContent = String(value ?? "");
}

function uvLabel(value) {
  if (!Number.isFinite(value)) return "Daily maximum";
  if (value < 3) return "Low exposure";
  if (value < 6) return "Moderate exposure";
  if (value < 8) return "High exposure";
  if (value < 11) return "Very high exposure";
  return "Extreme exposure";
}

function getLocalTime(timezone) {
  try {
    return new Intl.DateTimeFormat(undefined, { hour:"numeric", minute:"2-digit", timeZone:timezone }).format(new Date());
  } catch {
    return "—";
  }
}

function getTodayLabel(timezone) {
  try {
    return new Intl.DateTimeFormat(undefined, { weekday:"long", timeZone:timezone }).format(new Date()).toUpperCase();
  } catch {
    return "TODAY";
  }
}

function getDateLabel(timezone) {
  try {
    return new Intl.DateTimeFormat(undefined, { month:"long", day:"numeric", year:"numeric", timeZone:timezone }).format(new Date());
  } catch {
    return "—";
  }
}

function timeOnly(value) {
  if (!value || typeof value !== "string") return "--:--";
  const time = value.split("T")[1];
  if (!time) return "--:--";
  return time.slice(0, 5);
}

function formatHour(value) {
  if (!value) return "—";
  const [date, time] = value.split("T");
  const [hour, minute] = (time ?? "").split(":").map(Number);
  if (!Number.isFinite(hour)) return "—";
  return new Intl.DateTimeFormat(undefined, { hour:"numeric" }).format(new Date(2000, 0, 1, hour, minute || 0));
}

function formatDay(value, timezone) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  try {
    return new Intl.DateTimeFormat(undefined, { weekday:"short", timeZone:"UTC" }).format(date);
  } catch {
    return value;
  }
}

function formatDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { month:"short", day:"numeric", timeZone:"UTC" })
    .format(new Date(Date.UTC(year, month - 1, day, 12)));
}
