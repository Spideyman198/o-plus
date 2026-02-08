# Weather API Setup Guide

## Overview
The app now automatically fetches weather based on your location using the OpenWeatherMap API.

## Setup Steps

### 1. Get a Free API Key
1. Go to https://openweathermap.org/api
2. Sign up for a free account (no credit card required)
3. Navigate to "API keys" in your account dashboard
4. Copy your API key

### 2. Add API Key to the App

**Option A: Direct in Code (Quick Start)**
- Open `src/services/weatherService.ts`
- Replace `YOUR_OPENWEATHERMAP_API_KEY` on line 38 with your actual API key:
  ```typescript
  const API_KEY = "your-actual-api-key-here";
  ```

**Option B: Environment Variable (Recommended)**
- Create a `.env` file in the root directory
- Add: `EXPO_PUBLIC_WEATHER_API_KEY=your-actual-api-key-here`
- Update `weatherService.ts` to use:
  ```typescript
  const API_KEY = process.env.EXPO_PUBLIC_WEATHER_API_KEY || "";
  ```

### 3. Install Dependencies
Run:
```bash
npm install
```

This will install `expo-location` which is needed for location services.

### 4. Permissions
The app will automatically request location permissions when you first open it. Make sure to:
- **iOS**: Grant "Location When In Use" permission
- **Android**: Grant location permission when prompted

## How It Works

1. **Automatic Detection**: On app load, the app requests your location and fetches current weather
2. **Manual Override**: If you manually change temperature or weather condition, it switches to manual mode
3. **Refresh Button**: When in auto mode, a "🔄 Refresh" button appears to update weather
4. **Location Display**: Shows your current location name when weather is auto-detected

## Features

- ✅ Automatic weather detection on app load
- ✅ Manual override option (change temp/condition manually)
- ✅ Refresh button to update weather
- ✅ Location name display
- ✅ Graceful fallback if location permission denied

## Free Tier Limits

OpenWeatherMap Free Tier:
- 60 API calls per minute
- 1,000,000 calls per month
- More than enough for personal use!

## Troubleshooting

**"Invalid API key" error:**
- Make sure you've replaced `YOUR_OPENWEATHERMAP_API_KEY` with your actual key
- Wait a few minutes after creating the key (it may take time to activate)

**Location permission denied:**
- The app will fall back to default values (20°C, clear)
- You can still manually set weather

**Weather not updating:**
- Check your internet connection
- Verify your API key is correct
- Check console logs for error messages
