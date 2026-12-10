# Weather Application — Atmos

## Project Description

A responsive weather application that fetches current conditions and forecast data from a public weather API. Features include current weather, a five-day forecast, city search with autocomplete, temperature conversion and a responsive interface.

Atmos is built with HTML5, CSS3 and vanilla JavaScript ES modules. It uses Open-Meteo for weather and geocoding data, browser APIs for location and sharing, localStorage for caching and favorites, and Leaflet 1.9.4 with OpenStreetMap raster tiles for the interactive location map.

## Project Overview and Objectives

### Objectives

- Connect a frontend application to public HTTP APIs.
- Retrieve JSON data asynchronously using Fetch API.
- Display current conditions and a five-day forecast.
- Support city search and autocomplete.
- Convert Celsius/Fahrenheit and corresponding wind display units.
- Persist cache, favorite locations and preferences in localStorage.
- Handle loading, network, API and geolocation errors.
- Organize the code into reusable modules.
- Build a responsive desktop, tablet and mobile interface.

### Features

- Current conditions: temperature, feels-like, humidity, wind speed/direction, pressure, cloud cover and UV index.
- Daily sunrise and sunset information.
- Next-12-hour temperature trend and hourly precipitation probability.
- Five-day forecast with high/low temperatures and precipitation probability.
- City autocomplete backed by the Open-Meteo geocoding endpoint.
- Celsius/Fahrenheit switching and km/h/mph wind display.
- Favorite cities stored locally.
- Weather response cache with a 10-minute freshness window and stale-cache fallback.
- Browser geolocation after permission.
- Day/night automatic theme with manual light/dark control.
- Shareable links that preserve the selected location coordinates.
- Leaflet/OpenStreetMap map centered on the selected location.
- Loading state, error banner, retry action and readable empty/search states.
- Visible Open-Meteo attribution.

## API Used

### Open-Meteo Weather Forecast API

Documentation: https://open-meteo.com/en/docs

### Open-Meteo Geocoding API

Documentation: https://open-meteo.com/en/docs/geocoding-api

The project uses the free, public endpoints, which do not require an API key. The free endpoint is for non-commercial use and is subject to provider request limits and CC BY 4.0 attribution terms:

https://open-meteo.com/en/terms

The app visibly credits Open-Meteo with a link. No private API key is stored in the browser or repository.

### Leaflet and OpenStreetMap

Leaflet 1.9.4 renders an interactive 2D map using the standard OpenStreetMap raster tile endpoint. The selected latitude and longitude are shown with a marker and the map includes visible OpenStreetMap contributor attribution. The map is a location map, not a weather-radar layer. The tile service is best-effort and must be used in accordance with the [OpenStreetMap Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/).

## Setup Instructions

### Requirements

- Modern web browser with JavaScript modules, Fetch API, localStorage and Geolocation API.
- Python 3 to run a local HTTP server.
- Node.js 20 or later for the automated test suite.

### Run locally

1. Clone the repository:

   ```bash
   git clone https://github.com/abhi1228-DAM/week4-weather-app.git
   ```

2. Enter the folder:

   ```bash
   cd week4-weather-app
   ```

3. Start the server:

   ```bash
   python3 -m http.server 8000
   ```

4. Open http://localhost:8000.

The application has no npm runtime dependencies and no API key setup step. A local server is recommended instead of opening `index.html` directly because the project uses ES modules and browser APIs.

### Environment configuration

The included `.env.example` documents that the selected Open-Meteo endpoints do not need an API key. The file is not loaded by the browser. Do not place a private provider key in browser-side JavaScript. If switching to an API that requires a secret, use a backend proxy.

## How to Use

1. Type a city name in the search box and choose a suggestion. Press Enter to load the first match.
2. Select **Use my location** and allow the browser's location permission to request nearby weather.
3. Review current weather, details, sunrise/sunset, hourly trend and the five-day forecast.
4. Toggle °C/°F. Wind speed switches between km/h and mph.
5. Select the star next to the city to add/remove it from favorites.
6. Select a pinned city to load its forecast.
7. Select the theme control to switch between light and dark. By default, the initial theme follows the API's day/night indicator.
8. Select Share to use the browser share sheet or copy a location link.
9. Use the map panel to open the selected location in OpenStreetMap.

## Code Structure

```text
week4-weather-app/
├── index.html
├── css/
│   ├── style.css
│   ├── weather-icons.css
│   └── responsive.css
├── js/
│   ├── app.js
│   ├── weatherService.js
│   ├── ui.js
│   ├── storage.js
│   └── config.js
├── assets/
│   ├── icons/
│   └── images/
│       ├── desktop.png
│       └── mobile.png
├── tests/
│   └── weather.test.mjs
├── docs/
│   └── PROJECT_DOCUMENTATION.md
├── .env.example
├── package.json
├── README.md
└── .gitignore
```

- **index.html:** Semantic page structure, search form, loading/error states, current-weather display, details, hourly chart, forecast, map and attribution.
- **style.css:** Theme tokens, panels, cards, search, chart and layout.
- **weather-icons.css:** CSS-generated condition icons.
- **responsive.css:** Tablet/mobile breakpoints and reduced-motion support.
- **app.js:** App controller, current location, search/autocomplete, city selection, favorite handling, unit/theme controls and share.
- **weatherService.js:** API requests, JSON checks, HTTP/network error handling and cached response retrieval.
- **ui.js:** Weather-code mapping, conversions, DOM rendering, hourly chart, daily cards, map, theme and status messages.
- **storage.js:** Cache, favorites, unit, theme and last-location localStorage functions.
- **config.js:** Endpoint URLs, requested data variables and default city.
- **weather.test.mjs:** Automated tests for utilities and API/cache logic.

## Component Architecture

```mermaid
flowchart TD
    U[User] --> A[app.js / AtmosApp]
    A --> S[weatherService.js]
    A --> UI[ui.js]
    A --> LS[storage.js]
    CFG[config.js] --> A
    CFG --> S
    S --> G[Open-Meteo Geocoding API]
    S --> W[Open-Meteo Forecast API]
    S <--> LS
    LS <--> DB[(localStorage)]
    UI --> D[DOM / Weather dashboard]
    UI --> MAP[Leaflet + OpenStreetMap tiles]
```

### Data flow

1. Search or geolocation produces a location object containing latitude, longitude and timezone.
2. The app controller asks WeatherService for data at that location.
3. WeatherService checks the 10-minute local cache and requests live JSON if the entry is missing or stale.
4. The response is validated. If the network fails and a prior response exists, the saved forecast is returned as a stale fallback.
5. UI functions map WMO condition codes to text/icons, render the current weather, hourly strip and daily forecast, and update the map.
6. Storage functions persist the forecast response and the user's favorites and display preferences.

## Technical Details

### REST-style API requests and JSON

The Geocoding API accepts a city name and returns candidate locations with coordinates, country, administrative region and timezone. The Forecast API is queried with the selected coordinates and requested current, hourly and daily variables. The five-day parameter limits the daily forecast to five entries.

### Asynchronous programming

API calls use `async/await` and Fetch API. Autocomplete is debounced and outdated requests are cancelled with AbortController. A new location request cancels the previous weather request.

### Error handling

- Search input shorter than two characters is not sent.
- Empty city results show a no-match message.
- HTTP 400, 429 and server errors have separate messages.
- Network failure produces a connection message.
- Incomplete forecast JSON is rejected.
- Saved weather may be displayed as a stale fallback when live data is not reachable.
- Geolocation denial, timeout and unsupported browsers have separate messages.

### Temperature and wind conversion

The API response is requested in Celsius and km/h. The app converts the values for display when Fahrenheit is selected:

```text
°F = (°C × 9 / 5) + 32
mph = km/h × 0.621371
```

The original cached API response is preserved in metric units.

### localStorage caching and favorites

- Forecast cache key: rounded latitude and longitude.
- Cache freshness window: 10 minutes.
- Stale entries can be shown if a refresh request fails.
- Favorite locations are stored separately.
- Unit, theme preference and last-selected location are stored separately.
- Storage errors are caught so the page can still show live results if local persistence is unavailable.

### Theme and location

The initial theme uses Open-Meteo's current `is_day` field. The user can override it manually. Location detection uses the browser's Geolocation API only after the user chooses the location button and grants permission.

### Map and share links

The map view uses Leaflet with OpenStreetMap tiles and a marker at the selected coordinates. Share links encode the selected coordinates and location labels in query parameters so another browser can load the same place.

## Screenshots of the Working Application

### Desktop view

![Atmos desktop screenshot](../assets/images/desktop.png)

### Mobile view

![Atmos mobile screenshot](../assets/images/mobile.png)

## Testing Evidence

Run the automated suite:

```bash
npm test
```

The Node.js test suite passes **9 tests** covering:
1. Celsius/Fahrenheit conversion.
2. km/h/mph conversion.
3. Wind direction mapping.
4. WMO weather-code interpretation.
5. Geocoding request and suggestion normalization.
6. Weather forecast request parameters and five-day response.
7. Fresh cache reuse.
8. Stale-cache fallback after a network failure.
9. HTTP and incomplete-response errors.

A separate browser run passed **15 interaction checks** against live API data:
- Current weather loaded.
- Five-day forecast rendered.
- Hourly forecast strip rendered.
- Leaflet loaded and the interactive OpenStreetMap map initialized at the selected coordinates.
- Fahrenheit and Celsius toggles.
- Favorite city addition and local persistence.
- City autocomplete suggestions.
- Selecting a second city and refreshing its forecast.
- Manual theme switching.
- Weather response cache saved in localStorage.

The browser checks and Node tests were run during local project development. They do not amount to a formal accessibility audit or certification across every browser.

## Limitations and Data Notes

- The Open-Meteo free endpoint is for non-commercial use, has request limits and requires attribution under the provider's CC BY 4.0 data terms. Review the terms before any commercial deployment.
- This app displays model forecast guidance, not official emergency warnings. No official alert feed is integrated; consult local weather authorities for warnings.
- The Leaflet/OpenStreetMap map displays geographic location only, not live radar or precipitation overlays.
- Favorite cities and cached data remain in the current browser's localStorage and do not synchronize between devices.
- Browser geolocation requires permission and a supported browser context.
- Forecast values and service availability are provided by the external data provider and may change.

## Remarks

The project separates the API layer, application controller, UI rendering, storage and configuration. This demonstrates JavaScript async programming, JSON parsing, REST-style requests, browser storage and responsive front-end integration while keeping the application dependency-light.

## Repository

[Open the public GitHub repository](https://github.com/abhi1228-DAM/week4-weather-app)
