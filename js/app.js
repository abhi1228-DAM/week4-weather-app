import { API, DEFAULT_LOCATION } from "./config.js";
import {
  getFavorites,
  getLastLocation,
  getThemePreference,
  getUnit,
  saveFavorites,
  saveLastLocation,
  saveThemePreference,
  saveUnit
} from "./storage.js";
import { WeatherService } from "./weatherService.js";
import {
  applyTheme,
  hideError,
  hideSuggestions,
  isSameLocation,
  renderFavorites,
  setLoading,
  showError,
  showSuggestions,
  showToast,
  showWeather,
  updateFavoriteButton,
  updateThemeTime
} from "./ui.js";

class AtmosApp {
  constructor() {
    this.weatherService = new WeatherService();
    this.location = null;
    this.weather = null;
    this.unit = getUnit();
    this.themePreference = getThemePreference();
    this.favorites = getFavorites();
    this.suggestions = [];
    this.suggestionIndex = -1;
    this.suggestionController = null;
    this.weatherController = null;
    this.searchTimer = null;
    this.isLoading = false;
    this.init();
  }

  init() {
    this.bindEvents();
    const sharedLocation = this.locationFromUrl();
    this.loadLocation(sharedLocation || getLastLocation() || DEFAULT_LOCATION);
  }

  bindEvents() {
    document.getElementById("searchForm").addEventListener("submit", (event) => this.handleSearch(event));
    document.getElementById("citySearch").addEventListener("input", () => this.handleAutocomplete());
    document.getElementById("citySearch").addEventListener("keydown", (event) => this.handleSearchKeys(event));
    document.addEventListener("pointerdown", (event) => {
      if (!event.target.closest(".search-form")) hideSuggestions();
    });

    document.getElementById("locationButton").addEventListener("click", () => this.useMyLocation());
    document.getElementById("unitToggle").addEventListener("click", () => this.toggleUnit());
    document.getElementById("themeToggle").addEventListener("click", () => this.toggleTheme());
    document.getElementById("favoriteToggle").addEventListener("click", () => this.toggleFavorite());
    document.getElementById("favoritesList").addEventListener("click", (event) => this.handleFavoriteClick(event));
    document.getElementById("manageFavorites").addEventListener("click", () => this.clearFavorites());
    document.getElementById("shareButton").addEventListener("click", () => this.shareLocation());
    document.getElementById("retryButton").addEventListener("click", () => {
      if (this.location) this.loadLocation(this.location, { forceRefresh: true });
    });
    document.getElementById("dismissError").addEventListener("click", hideError);
  }

  async loadLocation(location, { forceRefresh = false } = {}) {
    if (!location || !Number.isFinite(Number(location.latitude)) || !Number.isFinite(Number(location.longitude))) {
      showError("Location unavailable", "Choose a city from search or allow location access.");
      return;
    }

    this.location = {
      ...location,
      latitude: Number(location.latitude),
      longitude: Number(location.longitude),
      timezone: location.timezone || "auto"
    };
    this.weatherController?.abort();
    const requestController = new AbortController();
    this.weatherController = requestController;
    this.isLoading = true;
    hideSuggestions();
    hideError();
    setLoading(true);
    document.getElementById("connectionStatus").textContent = "CONNECTING";

    try {
      const result = await this.weatherService.getWeather(this.location, {
        signal: requestController.signal,
        forceRefresh
      });
      if (requestController.signal.aborted) return;
      this.weather = result.data;
      saveLastLocation(this.location);
      showWeather(this.location, this.weather, this.unit, result.source);
      updateFavoriteButton(this.isFavorite(this.location));
      renderFavorites(this.favorites, this.location);
      updateThemeTime(this.location, this.themePreference, Number(this.weather.current?.is_day) === 1);
      document.getElementById("connectionStatus").textContent = result.source === "network" ? "LIVE DATA" : "SAVED DATA";
      if (result.warning) showError("Showing saved forecast", result.warning);
    } catch (error) {
      if (error?.name === "AbortError") return;
      document.getElementById("connectionStatus").textContent = "OFFLINE";
      showError("Weather unavailable", error.message || "Something went wrong while loading the forecast.");
    } finally {
      if (this.weatherController === requestController && !requestController.signal.aborted) {
        this.isLoading = false;
        setLoading(false);
      }
    }
  }

  async handleSearch(event) {
    event.preventDefault();
    const query = document.getElementById("citySearch").value.trim();
    if (query.length < 2) {
      showError("Enter a city", "Type at least two letters to search for a place.");
      return;
    }

    const selected = this.suggestions.find((item) =>
      item.name.toLowerCase() === query.toLowerCase()
    );
    if (selected) {
      await this.loadLocation(selected);
      document.getElementById("citySearch").value = "";
      this.suggestions = [];
      return;
    }

    this.suggestionController?.abort();
    this.suggestionController = new AbortController();
    hideError();
    document.getElementById("searchButton").disabled = true;
    try {
      const results = await this.weatherService.searchCities(query, { signal: this.suggestionController.signal });
      if (!results.length) {
        showError("No city found", "Try a nearby city name, region or country.");
        return;
      }
      await this.loadLocation(results[0]);
      document.getElementById("citySearch").value = "";
      this.suggestions = [];
    } catch (error) {
      if (error?.name !== "AbortError") showError("Search unavailable", error.message);
    } finally {
      document.getElementById("searchButton").disabled = false;
    }
  }

  handleAutocomplete() {
    const input = document.getElementById("citySearch");
    const query = input.value.trim();
    window.clearTimeout(this.searchTimer);
    this.suggestionController?.abort();
    this.suggestions = [];
    this.suggestionIndex = -1;

    if (query.length < 2) {
      hideSuggestions();
      return;
    }

    this.searchTimer = window.setTimeout(async () => {
      const controller = new AbortController();
      this.suggestionController = controller;
      try {
        const results = await this.weatherService.searchCities(query, { signal: controller.signal });
        if (controller.signal.aborted || input.value.trim() !== query) return;
        this.suggestions = results;
        showSuggestions(results, (location) => this.chooseSuggestion(location));
      } catch (error) {
        if (error?.name !== "AbortError") {
          this.suggestions = [];
          showSuggestions([], () => {});
        }
      }
    }, API.autocompleteDebounceMs);
  }

  handleSearchKeys(event) {
    if (event.key === "ArrowDown" && !document.getElementById("suggestions").hidden) {
      event.preventDefault();
      this.moveSuggestion(1);
    } else if (event.key === "ArrowUp" && !document.getElementById("suggestions").hidden) {
      event.preventDefault();
      this.moveSuggestion(-1);
    } else if (event.key === "Enter" && !document.getElementById("suggestions").hidden) {
      const chosen = this.suggestions[this.suggestionIndex];
      if (chosen) {
        event.preventDefault();
        this.chooseSuggestion(chosen);
      }
    } else if (event.key === "Escape") {
      hideSuggestions();
    }
  }

  moveSuggestion(direction) {
    const buttons = [...document.querySelectorAll(".suggestion-option")];
    if (!buttons.length) return;
    if (this.suggestionIndex < 0) {
      this.suggestionIndex = direction > 0 ? 0 : buttons.length - 1;
    } else {
      this.suggestionIndex = (this.suggestionIndex + direction + buttons.length) % buttons.length;
    }
    buttons.forEach((button, index) => {
      const selected = index === this.suggestionIndex;
      button.setAttribute("aria-selected", String(selected));
      if (selected) button.scrollIntoView({ block: "nearest" });
    });
  }

  chooseSuggestion(location) {
    document.getElementById("citySearch").value = "";
    this.suggestions = [];
    this.suggestionIndex = -1;
    hideSuggestions();
    this.loadLocation(location);
  }

  useMyLocation() {
    if (!("geolocation" in navigator)) {
      showError("Location not supported", "This browser does not provide location access. Search for a city instead.");
      return;
    }
    hideError();
    showToast("Requesting your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const location = {
          id: "device-location",
          name: "Your location",
          admin1: "",
          country: "Nearby",
          country_code: "",
          latitude: coords.latitude,
          longitude: coords.longitude,
          timezone: "auto"
        };
        this.loadLocation(location);
      },
      (error) => {
        const message = error.code === error.PERMISSION_DENIED
          ? "Location permission was declined. You can still search for any city."
          : error.code === error.TIMEOUT
            ? "Location lookup timed out. Try again or search for a city."
            : "Your location could not be determined. Try city search instead.";
        showError("Location unavailable", message);
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }
    );
  }

  toggleUnit() {
    this.unit = this.unit === "celsius" ? "fahrenheit" : "celsius";
    saveUnit(this.unit);
    document.getElementById("unitToggle").innerHTML = this.unit === "celsius"
      ? "°C <span>/</span> °F"
      : "°F <span>/</span> °C";
    if (this.weather && this.location) {
      showWeather(this.location, this.weather, this.unit,
        document.getElementById("updatedLabel").textContent.includes("UPDATED") ? "network" : "cache");
    }
  }

  toggleTheme() {
    const current = document.documentElement.dataset.theme;
    const next = current === "dark" ? "light" : "dark";
    this.themePreference = next;
    saveThemePreference(next);
    applyTheme(next);
    showToast(`${next === "dark" ? "Dark" : "Light"} theme enabled.`);
  }

  toggleFavorite() {
    if (!this.location) return;
    const index = this.favorites.findIndex((item) => isSameLocation(item, this.location));
    if (index >= 0) {
      this.favorites.splice(index, 1);
      showToast("Removed from pinned places.");
    } else {
      this.favorites.unshift(this.location);
      this.favorites = this.favorites.slice(0, 8);
      showToast("City added to pinned places.");
    }
    saveFavorites(this.favorites);
    updateFavoriteButton(this.isFavorite(this.location));
    renderFavorites(this.favorites, this.location);
  }

  handleFavoriteClick(event) {
    const button = event.target.closest("button[data-favorite-id]");
    if (!button) return;
    const location = this.favorites.find((item) =>
      String(item.id ?? item.name) === button.dataset.favoriteId
    );
    if (location) this.loadLocation(location);
  }

  clearFavorites() {
    if (!this.favorites.length) return;
    if (!window.confirm("Remove all pinned cities?")) return;
    this.favorites = [];
    saveFavorites(this.favorites);
    renderFavorites(this.favorites, this.location);
    updateFavoriteButton(false);
    showToast("Pinned places cleared.");
  }

  isFavorite(location) {
    return this.favorites.some((item) => isSameLocation(item, location));
  }

  async shareLocation() {
    if (!this.location) return;
    const url = new URL(window.location.href);
    url.search = new URLSearchParams({
      lat: String(this.location.latitude),
      lon: String(this.location.longitude),
      name: this.location.name,
      region: this.location.admin1 || "",
      country: this.location.country || "",
      tz: this.location.timezone || "auto"
    }).toString();
    const shareData = {
      title: `Weather in ${this.location.name} — Atmos`,
      text: `Explore the weather in ${this.location.name} with Atmos.`,
      url: url.toString()
    };
    try {
      if (navigator.share && navigator.canShare?.(shareData)) {
        await navigator.share(shareData);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url.toString());
        showToast("Share link copied.");
      } else {
        window.prompt("Copy this weather link:", url.toString());
      }
    } catch (error) {
      if (error?.name !== "AbortError") showToast("Could not share this location.", "error");
    }
  }

  locationFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const latitude = Number(params.get("lat"));
    const longitude = Number(params.get("lon"));
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
    const name = params.get("name") || "Shared location";
    return {
      name: name.slice(0, 80),
      admin1: (params.get("region") || "").slice(0, 80),
      country: (params.get("country") || "").slice(0, 80),
      latitude,
      longitude,
      timezone: (params.get("tz") || "auto").slice(0, 80)
    };
  }
}

const app = new AtmosApp();
window.atmosApp = app;
