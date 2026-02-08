import * as Location from "expo-location";
import { WeatherCondition } from "../logic/outfitGenerator";

export interface WeatherData {
  tempC: number;
  condition: WeatherCondition;
  city?: string;
}

/**
 * Reverse geocode coordinates to get city name
 */
async function getCityName(latitude: number, longitude: number): Promise<string | undefined> {
  try {
    const addresses = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (addresses && addresses.length > 0) {
      const address = addresses[0];
      // Try to get city, or fallback to other location fields
      return address.city || address.subAdministrativeArea || address.administrativeArea || undefined;
    }
  } catch (error) {
    console.log("⚠️ Could not reverse geocode location:", error);
  }
  return undefined;
}

/**
 * Maps Open-Meteo weather_code to our WeatherCondition type
 * Open-Meteo WMO Weather interpretation codes:
 * https://open-meteo.com/en/docs
 */
function mapWeatherCode(weatherCode: number, windSpeed: number): WeatherCondition {
  // Clear: 0, 1
  if (weatherCode === 0 || weatherCode === 1) {
    return "clear";
  }

  // Cloudy: 2, 3, 45, 48
  if (weatherCode === 2 || weatherCode === 3 || weatherCode === 45 || weatherCode === 48) {
    return "cloudy";
  }

  // Rain: 51-67, 80-82, 95, 96, 99
  if (
    (weatherCode >= 51 && weatherCode <= 67) ||
    (weatherCode >= 80 && weatherCode <= 82) ||
    weatherCode === 95 ||
    weatherCode === 96 ||
    weatherCode === 99
  ) {
    return "rain";
  }

  // Snow: 71-77, 85, 86
  if ((weatherCode >= 71 && weatherCode <= 77) || weatherCode === 85 || weatherCode === 86) {
    return "snow";
  }

  // Wind: if wind speed >= 10 m/s and not rain/snow (already checked above)
  if (windSpeed >= 10) {
    return "wind";
  }

  // Default to clear
  return "clear";
}

/**
 * Fetches live weather from Open-Meteo API (no API key required)
 * Uses device location to get current weather conditions
 */
export async function getLiveWeather(): Promise<WeatherData | null> {
  try {
    // Request location permissions
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      console.log("⚠️ Location permission denied");
      return null;
    }

    // Get current location
    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    const { latitude, longitude } = location.coords;

    // Fetch weather from Open-Meteo (free, no API key)
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,wind_speed_10m`;

    console.log("🌤️ Fetching weather from Open-Meteo...");
    const response = await fetch(url);

    if (!response.ok) {
      console.error("❌ Weather API error:", response.status, response.statusText);
      return null;
    }

    const data = await response.json();

    // Parse weather data
    const current = data.current;
    const tempC = Math.round(current.temperature_2m);
    const weatherCode = current.weather_code;
    const windSpeed = current.wind_speed_10m || 0;

    const condition = mapWeatherCode(weatherCode, windSpeed);

    // Get city name (optional, may fail silently)
    const city = await getCityName(latitude, longitude);

    console.log("✅ Weather fetched:", { tempC, condition, weatherCode, windSpeed, city });

    return {
      tempC,
      condition,
      city,
    };
  } catch (error) {
    console.error("❌ Error fetching weather:", error);
    return null;
  }
}
