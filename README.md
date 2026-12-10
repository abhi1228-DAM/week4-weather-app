# Weather Application — Atmos

## Project Description

A responsive weather application that fetches current conditions and forecast data from a public weather API. Features include a five-day forecast, city search with autocomplete, temperature conversion, saved favorite cities and local data caching.

**Atmos** is a browser-based weather dashboard built with HTML5, CSS3 and vanilla JavaScript ES modules. It uses Open-Meteo for geocoding and forecast data, Leaflet 1.9.4 with OpenStreetMap raster tiles for the interactive location map. No weather API key or front-end framework is required.

## Features

- Current weather conditions and five-day daily forecast.
- Next-12-hour temperature trend and hourly precipitation probability.
- City autocomplete with keyboard navigation.
- Celsius/Fahrenheit conversion, including km/h and mph wind display.
- Favorite cities stored in `localStorage`.
- Weather-response caching for 10 minutes with a saved-data fallback when the API is unavailable.
- Browser geolocation with permission/error handling.
- Dark/light theme selected automatically from the weather model's day/night value, with manual override.
- Shareable location links.
- Interactive Leaflet map with OpenStreetMap tiles and visible contributor attribution.
- Loading, empty and error states.
- Responsive desktop, tablet and mobile layouts.
- WMO weather-condition labels and CSS weather icons.
- API attribution and an explicit note that forecast data is not an official emergency alert.

## Technologies Used

- HTML5
- CSS3 (custom properties, Grid, Flexbox, media queries, transitions and responsive design)
- Vanilla JavaScript ES modules
- Fetch API, URL / URLSearchParams, AbortController and browser Geolocation API
- `localStorage` for cache, favorites, unit and theme preferences
- Open-Meteo Geocoding API and Weather Forecast API
- Interactive Leaflet map with OpenStreetMap raster tiles and a location marker
- Node.js built-in test runner
- Git and GitHub

## API Used

### Open-Meteo

- Forecast API: https://open-meteo.com/en/docs
- Geocoding API: https://open-meteo.com/en/docs/geocoding-api
- Terms and privacy: https://open-meteo.com/en/terms

The free Open-Meteo endpoint is used for this educational, non-commercial project. It does not require an API key. Open-Meteo's free API terms set usage limits and require attribution under CC BY 4.0. The app displays “Weather data by Open-Meteo.com” with a link to the provider.

### OpenStreetMap

Leaflet 1.9.4 displays OpenStreetMap raster tiles centered on the selected coordinates, with a marker and visible contributor attribution. The standard tile service is best-effort and must be used in accordance with the [OpenStreetMap Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/). It is a location map, not a weather-radar or official warning layer.

## Setup and Installation

### Requirements

- A modern browser with JavaScript modules, Fetch API, `localStorage` and Geolocation API support.
- Python 3 for a local web server.
- Node.js 20 or later to run the included tests.

### Run the application

1. Clone the repository:

   ```bash
   git clone https://github.com/abhi1228-DAM/week4-weather-app.git
   ```

2. Enter the project directory:

   ```bash
   cd week4-weather-app
   ```

3. Start a local HTTP server:

   ```bash
   python3 -m http.server 8000
   ```

4. Open http://localhost:8000 in your browser.

The app uses public browser-accessible endpoints and has no installation step or private API key. A local HTTP server is recommended because ES modules and browser APIs should not be tested by opening the HTML file directly with `file://`.

### API key configuration

No API key is required for the Open-Meteo free, non-commercial endpoints used here. `.env.example` is included to document that no secret needs to be supplied. Do not put private API credentials into browser-side JavaScript. If a different provider requiring a secret key is selected, requests should go through a server-side proxy.

## How to Use

1. Search for a city by name, region or country. Choose one of the autocomplete suggestions, or press Enter to load the first result.
2. Use **Use my location** to request the browser's location permission.
3. View current conditions, feels-like temperature, humidity, wind, pressure, cloud cover, UV index and sunrise/sunset.
4. Scroll to see the next 12 hours and five-day forecast.
5. Use the **°C / °F** control to change temperature units. Wind display switches between km/h and mph with the selected unit system.
6. Select the star beside the city to add or remove it from pinned places. Select a pinned city to load it again.
7. Switch the theme manually. By default, the initial theme follows the API's day/night indicator.
8. Use **Share** to create a link to the selected coordinates.
9. The map panel displays an interactive Leaflet/OpenStreetMap map; the external link opens the selected location on OpenStreetMap.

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

- `index.html`: semantic application structure, search, status states, weather panels, map and attribution.
- `css/style.css`: design tokens, layout, panels, search, forecast and visual components.
- `css/weather-icons.css`: CSS illustrations for WMO condition groups.
- `css/responsive.css`: tablet/mobile layout and reduced-motion handling.
- `js/app.js`: application state, search/autocomplete, city switching, geolocation, favorites, unit/theme controls and share links.
- `js/weatherService.js`: API requests, response validation, error translation and cache usage.
- `js/ui.js`: data-to-DOM rendering, weather labels, forecast cards, hourly chart, map, theme and status messages.
- `js/storage.js`: localStorage helpers for forecasts, favorites and preferences.
- `js/config.js`: API endpoints, requested variables and application defaults.
- `tests/weather.test.mjs`: tests for conversion, WMO mapping, geocoding, forecast requests, cache and error handling.

## Component Architecture

```mermaid
flowchart TD
  User[User interactions] --> App[app.js · AtmosApp]
  App --> Service[weatherService.js]
  App --> UI[ui.js]
  App --> Storage[storage.js]
  Service --> Geo[Open-Meteo Geocoding API]
  Service --> Forecast[Open-Meteo Forecast API]
  Service <--> Storage
  Storage --> Local[(Browser localStorage)]
  UI --> DOM[Weather dashboard DOM]
  UI --> Map[Leaflet + OpenStreetMap tiles]
  Config[config.js] --> Service
  Config --> App
```

### Data flow

1. The app initializes with a shared-link location, the last saved location or a sample default city.
2. `app.js` calls `weatherService.js` to retrieve a forecast for the selected coordinates.
3. `weatherService.js` checks the 10-minute local cache before making a network request.
4. The service validates the API response and returns live data, cached data or a stale-cache fallback.
5. `ui.js` converts WMO codes into labels/icons and renders current weather, hourly data, forecast days, details and map.
6. `storage.js` persists weather results, favorites, unit preference and theme preference.

## Technical Details

### API requests and JSON

The Geocoding API turns a typed city name into a list of locations with coordinates and timezone. The Forecast API is queried using latitude, longitude, requested current/hourly/daily variables, five forecast days and the location's automatic timezone.

### Async programming and error handling

API calls use `async/await` and `fetch`. An `AbortController` cancels outdated autocomplete requests and superseded weather requests. HTTP errors, invalid responses, network errors and incomplete data are translated into readable messages. A previous cached forecast can be shown when a live request fails.

### Unit conversion

Temperature is returned in Celsius and converted locally using:

```text
°F = (°C × 9 / 5) + 32
```

Wind speed is shown in km/h or converted to mph. Original API values remain unchanged in the cached response.

### Cache and favorites

Forecast data is keyed by rounded coordinates and saved with a timestamp. Entries are considered fresh for 10 minutes. Favorites, units and theme preference are saved separately in `localStorage`.

### Weather interpretation

Weather condition codes are mapped from the WMO interpretation codes returned by Open-Meteo. The app shows the model's forecast condition; it does not claim to be an official warning service.

## Testing Evidence

Run the automated suite:

```bash
npm test
```

The current Node.js suite passes **9 tests** covering:
- Celsius/Fahrenheit and km/h/mph conversion.
- Wind direction mapping.
- WMO weather-code mapping.
- City autocomplete result normalization.
- Forecast request variables and five-day parameter.
- Fresh-cache reuse.
- Stale-cache fallback after network failure.
- HTTP rate-limit error handling.
- Incomplete forecast-response validation.

A separate browser run passed **15 interaction checks** against live Open-Meteo responses:
- Current weather, five-day forecast and hourly strip rendered.
- Leaflet loaded and the interactive OpenStreetMap map initialized at the selected coordinates.
- Celsius/Fahrenheit conversion in both directions.
- Favorite city creation and persistence.
- City autocomplete and selection to a second city.
- Forecast refresh after city selection.
- Manual theme switching.
- Weather response saved to localStorage.

Desktop and mobile screenshots are stored in `assets/images/`.

## Privacy, Attribution and Limitations

- The browser requests location only after the user selects **Use my location** and grants permission. Coordinates are used to request a forecast; the app does not create a user account.
- Favorites and cached weather stay in the current browser's localStorage. They do not synchronize across devices.
- The free Open-Meteo API is limited to non-commercial use under its current terms, has request limits, and requires attribution. Review the provider's terms before any public commercial use.
- Forecast data can be approximate and may be revised by the provider. It is displayed as model guidance.
- The app does not provide official severe-weather alerts or emergency notifications. Consult local authorities for warnings.
- The Leaflet/OpenStreetMap tile map is for location context, not a weather-radar or warning overlay. The standard tile service is best-effort and subject to the [OSM Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/).
- API availability, browser location permissions and internet connectivity affect the live experience.
- The project was tested in a local browser and with automated checks; this is not a formal cross-browser or accessibility certification.

## Remarks

The app separates the application controller, API service, UI rendering, storage and configuration into individual modules. This makes the fetch flow, JSON handling and data persistence easier to follow while demonstrating frontend integration with a public REST-style API.

## Repository

[Open the public GitHub repository](https://github.com/abhi1228-DAM/week4-weather-app)
