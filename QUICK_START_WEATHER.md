# Quick Start: Weather Integration

## Step-by-Step Instructions

### Step 1: Get a Free Weather API Key

1. **Go to:** https://openweathermap.org/api
2. **Click:** "Sign Up" (top right)
3. **Create account:** Use any email (free, no credit card needed)
4. **Verify email:** Check your inbox and click the verification link
5. **Get API key:**
   - After logging in, go to "API keys" tab
   - You'll see a default key (or create a new one)
   - **Copy this key** - you'll need it in Step 3

### Step 2: Install the Location Package

Open your terminal/command prompt in the project folder and run:

```bash
npm install
```

This installs `expo-location` which is needed for getting your device's location.

**Note:** If you're using Expo Go, you may need to restart the app after installing.

### Step 3: Add Your API Key to the Code

1. **Open the file:** `src/services/weatherService.ts`
2. **Find line 38** (or search for: `YOUR_OPENWEATHERMAP_API_KEY`)
3. **Replace it** with your actual API key:

   **Before:**
   ```typescript
   const API_KEY = "YOUR_OPENWEATHERMAP_API_KEY";
   ```

   **After:**
   ```typescript
   const API_KEY = "abc123def456ghi789"; // Your actual key here
   ```

4. **Save the file**

### Step 4: Test It!

1. **Restart your Expo app** (if it's running)
2. **Open the Home screen**
3. **Grant location permission** when prompted
4. **Weather should automatically load!**

You should see:
- Your current temperature
- Weather condition (clear/cloudy/rain/etc.)
- Your location name (e.g., "📍 New York")
- A "🔄 Refresh" button

### Troubleshooting

**"Invalid API key" error:**
- Make sure you copied the entire API key (it's long, ~32 characters)
- Wait 5-10 minutes after creating the key (it needs time to activate)
- Check for extra spaces before/after the key

**Location permission denied:**
- The app will use default values (20°C, clear)
- You can still manually set weather
- On iOS: Go to Settings → O+ → Location → Allow

**Weather not loading:**
- Check your internet connection
- Check the console for error messages
- Make sure the API key is correct

### That's It!

Once you've added your API key, the weather will automatically update every time you open the app!
