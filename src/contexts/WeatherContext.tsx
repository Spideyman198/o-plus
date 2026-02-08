import React, { createContext, ReactNode, useContext, useState } from "react";
import { Occasion } from "../logic/outfitGenerator";

interface WeatherContextType {
  occasion: Occasion;
  setOccasion: (occasion: Occasion) => void;
}

const WeatherContext = createContext<WeatherContextType | undefined>(undefined);

export function WeatherProvider({ children }: { children: ReactNode }) {
  const [occasion, setOccasion] = useState<Occasion>("casual");

  return (
    <WeatherContext.Provider value={{ occasion, setOccasion }}>
      {children}
    </WeatherContext.Provider>
  );
}

export function useWeatherContext() {
  const context = useContext(WeatherContext);
  if (!context) {
    throw new Error("useWeatherContext must be used within WeatherProvider");
  }
  return context;
}
