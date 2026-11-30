import { useEffect, useState } from "react";
import { X } from "lucide-react";

export type Prefs = {
  theme: "light" | "dark";
  size: "small" | "normal" | "large";
  accent: "default" | "blue" | "green" | "purple";
};

const defaults: Prefs = { theme: "light", size: "normal", accent: "default" };
const storageKey = "august-prefs";

function load(): Prefs {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem(storageKey) ?? "{}"),
    };
  } catch {
    return defaults;
  }
}

export function usePrefs() {
  const [prefs, setPrefs] = useState(load);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = prefs.theme;
    root.dataset.size = prefs.size;
    root.dataset.accent = prefs.accent;
    try {
      localStorage.setItem(storageKey, JSON.stringify(prefs));
    } catch {
      // Storage can be blocked inside an iframe; settings just won't persist.
    }
  }, [prefs]);

  return [prefs, setPrefs] as const;
}

const themes = [
  ["light", "Light"],
  ["dark", "Dark"],
] as const;
const sizes = [
  ["small", "Small"],
  ["normal", "Normal"],
  ["large", "Large"],
] as const;
const accents = [
  ["default", "Default"],
  ["blue", "Blue"],
  ["green", "Green"],
  ["purple", "Purple"],
] as const;

export function SettingsPanel({
  prefs,
  onChange,
  onClose,
}: {
  prefs: Prefs;
  onChange: (prefs: Prefs) => void;
  onClose: () => void;
}) {
  const set = <K extends keyof Prefs>(key: K, value: Prefs[K]) =>
    onChange({ ...prefs, [key]: value });

  return (
    <div className="settings" role="dialog" aria-label="Appearance settings">
      <div className="settings-head">
        <h2>Appearance</h2>
        <button
          className="icon-button"
          aria-label="Close settings"
          onClick={onClose}
        >
          <X size={16} />
        </button>
      </div>

      <p className="settings-label">Theme</p>
      <div className="segmented">
        {themes.map(([value, label]) => (
          <button
            key={value}
            aria-pressed={prefs.theme === value}
            onClick={() => set("theme", value)}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="settings-label">Text size</p>
      <div className="segmented">
        {sizes.map(([value, label]) => (
          <button
            key={value}
            aria-pressed={prefs.size === value}
            onClick={() => set("size", value)}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="settings-label">Colour</p>
      <div className="swatches">
        {accents.map(([value, label]) => (
          <button
            key={value}
            className={`swatch swatch-${value}`}
            aria-label={label}
            aria-pressed={prefs.accent === value}
            onClick={() => set("accent", value)}
          />
        ))}
      </div>

      <button className="text-button" onClick={() => onChange(defaults)}>
        Reset to default
      </button>
    </div>
  );
}
