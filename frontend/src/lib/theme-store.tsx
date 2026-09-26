import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type ThemeMode = "light" | "dark" | "system";
type ThemeContext = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  accent: "emerald" | "rose" | "gold";
  setAccent: (accent: "emerald" | "rose" | "gold") => void;
  reducedMotion: boolean;
  setReducedMotion: (value: boolean) => void;
  largeText: boolean;
  setLargeText: (value: boolean) => void;
  highContrast: boolean;
  setHighContrast: (value: boolean) => void;
};
const Context = createContext<ThemeContext | null>(null);
const KEY = "frashioncart.preferences";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>("light");
  const [accent, setAccent] = useState<"emerald" | "rose" | "gold">("gold");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
      if (["light", "dark", "system"].includes(saved.mode)) setMode(saved.mode);
      if (["emerald", "rose", "gold"].includes(saved.accent)) setAccent(saved.accent);
      setReducedMotion(Boolean(saved.reducedMotion));
      setLargeText(Boolean(saved.largeText));
      setHighContrast(Boolean(saved.highContrast));
    } catch {
      // Default preferences are safe when browser storage is unavailable.
    }
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    const dark =
      mode === "dark" ||
      (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    root.classList.toggle("dark", dark);
    root.classList.toggle("light", !dark);
    root.classList.toggle("large-text", largeText);
    root.classList.toggle("high-contrast", highContrast);
    root.classList.toggle("reduced-motion", reducedMotion);
    root.setAttribute("data-accent", accent);
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({ mode, accent, reducedMotion, largeText, highContrast }),
      );
    } catch {
      // Preferences remain active for this session when storage is unavailable.
    }
  }, [mode, accent, reducedMotion, largeText, highContrast]);
  useEffect(() => {
    if (mode !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      document.documentElement.classList.toggle("dark", media.matches);
      document.documentElement.classList.toggle("light", !media.matches);
    };
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [mode]);
  return (
    <Context.Provider
      value={{
        mode,
        setMode,
        accent,
        setAccent,
        reducedMotion,
        setReducedMotion,
        largeText,
        setLargeText,
        highContrast,
        setHighContrast,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useTheme() {
  const value = useContext(Context);
  if (!value) throw new Error("useTheme must be used within ThemeProvider");
  return value;
}
