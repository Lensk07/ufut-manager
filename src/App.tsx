import { useEffect, lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { isTauri } from "@tauri-apps/api/core";
import { useSettingsStore } from "./store/settingsStore";
import i18n, { changeAppLanguage } from "./i18n";
import { formatAppVersion } from "./lib/appVersion";
import { PHONE_MEDIA_QUERY, rootFontSizeFor, rootFontSizeOnPhone } from "./lib/uiScale";
import "./App.css";

const MainMenu = lazy(() => import("./pages/MainMenu"));
const TeamSelection = lazy(() => import("./pages/TeamSelection"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const MatchSimulation = lazy(() => import("./pages/MatchSimulation"));
const Settings = lazy(() => import("./pages/Settings"));
const SimLab = lazy(() => import("./pages/SimLab"));
const WorldEditorPage = lazy(() => import("./pages/WorldEditor"));

function LazyFallback() {
  return (
    <div className="min-h-screen bg-gray-100 dark:bg-navy-900 flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full motion-safe:animate-spin" />
    </div>
  );
}

function App() {
  const { settings, loaded, loadSettings } = useSettingsStore();

  useEffect(() => {
    if (!loaded) loadSettings();
  }, [loaded, loadSettings]);

  // The static title in tauri.conf.json cannot carry the channel/commit, so the
  // real one is applied here from the build-time version constants.
  useEffect(() => {
    if (!isTauri()) return;

    void (async () => {
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        await getCurrentWindow().setTitle(`UFUT ${formatAppVersion()}`);
      } catch (error) {
        console.error("Failed to set window title:", error);
      }
    })();
  }, []);

  // A phone held sideways is ~390px tall: the root takes the compact density and a smaller font,
  // and follows the window when it is turned (the `phone` variant in App.css reads the same query).
  useEffect(() => {
    // jsdom (the tests) has no matchMedia: a window that cannot say is a desktop one.
    const query = window.matchMedia?.(PHONE_MEDIA_QUERY);
    const apply = () => {
      const phone = query?.matches ?? false;
      const root = document.documentElement;
      root.classList.toggle("phone", phone);
      root.classList.toggle("density-compact", phone);
      root.style.fontSize = phone
        ? rootFontSizeOnPhone(settings.ui_scale)
        : rootFontSizeFor(settings.ui_scale);
    };
    apply();
    query?.addEventListener("change", apply);
    return () => query?.removeEventListener("change", apply);
  }, [settings.ui_scale]);

  useEffect(() => {
    document.documentElement.classList.toggle("high-contrast", settings.high_contrast);
  }, [settings.high_contrast]);

  // Apply saved language from settings once loaded (overrides OS detection)
  useEffect(() => {
    if (loaded && settings.language && settings.language !== i18n.language) {
      void changeAppLanguage(settings.language);
    }
  }, [loaded, settings.language]);

  return (
    <BrowserRouter>
      <Suspense fallback={<LazyFallback />}>
        <Routes>
          <Route path="/" element={<MainMenu />} />
          <Route path="/select-team" element={<TeamSelection />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/match" element={<MatchSimulation />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/sim-lab" element={<SimLab />} />
          <Route path="/world-editor" element={<WorldEditorPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
