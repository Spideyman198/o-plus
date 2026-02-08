import { NavigationContainer } from "@react-navigation/native";
import { useEffect } from "react";
import { WeatherProvider } from "../contexts/WeatherContext";
import { signInAnonymouslyUser } from "../services/authService";
import RootNavigator from "./navigation/RootNavigator";

export default function AppRoot() {
  useEffect(() => {
    // Sign in anonymously once on app load
    signInAnonymouslyUser().catch((error) => {
      console.error("Failed to initialize Firebase Auth:", error);
    });
  }, []);

  return (
    <WeatherProvider>
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
    </WeatherProvider>
  );
}
