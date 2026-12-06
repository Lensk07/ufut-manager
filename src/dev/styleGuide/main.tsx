import React from "react";
import ReactDOM from "react-dom/client";

import "../../App.css";
import { ThemeProvider } from "../../context/ThemeContext";
import { i18nReady } from "../../i18n";
import { PHONE_MEDIA_QUERY, rootFontSizeOnPhone } from "../../lib/uiScale";
import {
  readHarnessLanguage,
  readHarnessPage,
  readHarnessProfile,
  readHarnessWorlds,
} from "../pageHarness/harnessPage";
import { StyleGuide } from "./StyleGuide";
import {
  applyStyleGuideOptions,
  readStyleGuideOptions,
  STYLE_GUIDE_THEME_KEY,
} from "./styleGuideOptions";

const options = readStyleGuideOptions(window.location.search);
applyStyleGuideOptions(options, document.documentElement, localStorage);

// A window the size of a phone held sideways gets what the app gives it (App.tsx): the `phone`
// class, the compact density and the smaller root size. Without this the harness shows the desktop
// layout in a small window, and a phone preview would not show the phone layout. It follows the
// window when it is turned.
const phoneQuery = window.matchMedia(PHONE_MEDIA_QUERY);
function syncPhone() {
  const root = document.documentElement;
  root.classList.toggle("phone", phoneQuery.matches);
  root.classList.toggle("density-compact", phoneQuery.matches || options.density === "compact");
  root.style.fontSize = phoneQuery.matches
    ? rootFontSizeOnPhone(options.scale)
    : options.rootFontSize;
}
syncPhone();
phoneQuery.addEventListener("change", syncPhone);

const rootElement = document.getElementById("root");
const page = readHarnessPage(window.location.search);
const worlds = readHarnessWorlds(window.location.search);
if (rootElement && worlds) {
  // ?page=worlds mounts the World Editor's home on a fixture library (src/dev/pageHarness/mountWorlds).
  void i18nReady
    .then(() => import("../pageHarness/mountWorlds"))
    .then(({ mountWorldsHarness }) =>
      mountWorldsHarness(rootElement, worlds, options, readHarnessLanguage(window.location.search)),
    );
} else if (rootElement && page) {
  // ?page= mounts a real page on the fixture career instead of the guide (src/dev/pageHarness).
  void i18nReady
    .then(() => import("../pageHarness/mount"))
    .then(({ mountPageHarness }) =>
      mountPageHarness(
        rootElement,
        page,
        options,
        readHarnessLanguage(window.location.search),
        readHarnessProfile(window.location.search),
      ),
    );
} else if (rootElement) {
  void i18nReady.then(() => {
    ReactDOM.createRoot(rootElement).render(
      <React.StrictMode>
        <ThemeProvider storageKey={STYLE_GUIDE_THEME_KEY}>
          <StyleGuide options={options} />
        </ThemeProvider>
      </React.StrictMode>,
    );
  });
}
