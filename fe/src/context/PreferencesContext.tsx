import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useLocalStorage } from "../hooks/useLocalStorage";

export type FontScale = 14 | 16 | 18 | 20;
export type ThemeMode = "light" | "dark";

export type PreferencesContextType = {
  firstName: string;
  setFirstName: (val: string) => void;
  lastName: string;
  setLastName: (val: string) => void;
  fontScale: FontScale;
  setFontScale: (val: FontScale) => void;
  theme: ThemeMode;
  setTheme: (val: ThemeMode) => void;
  toggleTheme: () => void;
};

const PreferencesContext = createContext<PreferencesContextType | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [firstName, setFirstName] = useLocalStorage("vhois-pref-firstname", "");
  const [lastName, setLastName] = useLocalStorage("vhois-pref-lastname", "");
  const [fontScale, setFontScale] = useLocalStorage<FontScale>("vhois-pref-fontscale", 14);
  const [theme, setTheme] = useLocalStorage<ThemeMode>("vhois-pref-theme", "light");

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontScale}px`;
  }, [fontScale]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0B0F16" : "#F0F3F8");
  }, [theme]);

  const toggleTheme = () => setTheme(theme === "light" ? "dark" : "light");

  return (
    <PreferencesContext.Provider
      value={{
        firstName,
        setFirstName,
        lastName,
        setLastName,
        fontScale,
        setFontScale,
        theme,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error("usePreferences must be used within a PreferencesProvider");
  return ctx;
}
