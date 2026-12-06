#!/usr/bin/env node
// Takes a screenshot of each screen the page harness can show, in a phone held sideways, and
// writes a small gallery page (index.html) beside the pictures.
//
//   npm run preview:web && npx vite preview --config vite.preview.config.ts --port 4173 &
//   node scripts/ui-screenshots.mjs http://127.0.0.1:4173 ui-shots
//
// Arguments: the address the preview is served from (with its base path, no trailing slash) and
// the folder to write to. Needs google-chrome on PATH and Node 22 or later (built-in WebSocket).
// SHOTS_THEME picks light or dark (dark by default); SHOTS_LANG picks the language (pt-BR).
//
// Not a gate: it takes pictures and never judges them. page-layout-check.mjs is the one that fails.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "node:process";

/** Phones held sideways: a common Android size, and a small one. Both are under the app's phone height. */
const WINDOWS = [
  { name: "850x390", width: 850, height: 390 },
  { name: "740x360", width: 740, height: 360 },
];

/** The screens, with the query each one is opened by (see harnessPage.ts and mountWorlds.tsx). */
const SCREENS = [
  { id: "home", title: "Início", query: { page: "home" } },
  { id: "squad", title: "Elenco", query: { page: "squad" } },
  { id: "players", title: "Jogadores", query: { page: "players" } },
  { id: "teams", title: "Times", query: { page: "teams" } },
  { id: "managers", title: "Treinadores", query: { page: "managers" } },
  { id: "staff", title: "Comissão", query: { page: "staff" } },
  { id: "tactics", title: "Tática", query: { page: "tactics" } },
  { id: "profile", title: "Perfil do jogador", query: { page: "profile", player: "own" } },
  { id: "worlds", title: "Editor de mundos", query: { page: "worlds", library: "populated" } },
  { id: "styleguide", title: "Guia de estilo", query: {} },
];

const theme = env.SHOTS_THEME === "light" ? "light" : "dark";
const lang = env.SHOTS_LANG || "pt-BR";

function screenUrl(base, screen) {
  const query = new URLSearchParams({ theme, scale: "normal", lang, ...screen.query });
  return `${base}/style-guide.html?${query}`;
}

async function devtools(profile, chrome) {
  const portFile = join(profile, "DevToolsActivePort");
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (chrome.startError) throw chrome.startError;
    if (chrome.exitCode !== null) throw new Error(`Chrome exited (${chrome.exitCode}) on start`);
    if (existsSync(portFile)) {
      const [port] = readFileSync(portFile, "utf-8").split("\n");
      try {
        const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
        const page = targets.find((target) => target.type === "page");
        if (page) return page.webSocketDebuggerUrl;
      } catch {
        // The port file can appear a moment before the endpoint answers; try again.
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("Chrome's DevTools endpoint never came up");
}

/** Stops Chrome's whole process group; one that has already gone is not an error. */
function stopChrome(chrome) {
  try {
    process.kill(-chrome.pid);
  } catch (error) {
    if (error.code !== "ESRCH") throw error;
  }
}

function connect(url) {
  const socket = new WebSocket(url);
  let nextId = 0;
  const pending = new Map();
  socket.addEventListener("message", (event) => {
    const reply = JSON.parse(event.data);
    pending.get(reply.id)?.(reply);
    pending.delete(reply.id);
  });
  const call = (method, params = {}) =>
    new Promise((resolve) => {
      nextId += 1;
      pending.set(nextId, resolve);
      socket.send(JSON.stringify({ id: nextId, method, params }));
    });
  return new Promise((resolve) => socket.addEventListener("open", () => resolve({ socket, call })));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits until the page has drawn something and its fonts are in, up to ~12 s; reports what it saw. */
async function settle(call) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const reply = await call("Runtime.evaluate", {
      expression: `(async () => {
        await document.fonts.ready;
        const root = document.getElementById("root");
        return JSON.stringify({
          drawn: (root?.childElementCount ?? 0) > 0,
          unanswered: window.__pageHarness?.unanswered ?? [],
        });
      })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    const state = JSON.parse(reply.result?.result?.value ?? '{"drawn":false,"unanswered":[]}');
    if (state.drawn) {
      await sleep(1500);
      return state;
    }
    await sleep(300);
  }
  return { drawn: false, unanswered: [] };
}

function gallery(shots) {
  const rows = shots
    .map(
      (shot) => `
    <figure>
      <figcaption>${shot.title} <small>${shot.window}</small></figcaption>
      <a href="${shot.live}"><img src="${shot.file}" alt="${shot.title}" loading="lazy" /></a>
      ${shot.note ? `<p class="note">${shot.note}</p>` : ""}
    </figure>`,
    )
    .join("\n");
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>UFUT · prévia das telas</title>
<style>
  body { margin: 0; font-family: system-ui, sans-serif; background: #0b1530; color: #f1e6c0; }
  header { padding: 24px 20px 8px; }
  h1 { margin: 0 0 6px; font-size: 22px; letter-spacing: .08em; }
  p { margin: 4px 0; color: #c8cfe4; max-width: 70ch; line-height: 1.5; }
  main { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 18px; padding: 16px 20px 40px; }
  figure { margin: 0; }
  figcaption { margin-bottom: 6px; font-weight: 600; }
  small { color: #8d97b8; font-weight: 400; margin-left: 6px; }
  img { width: 100%; height: auto; border-radius: 10px; border: 1px solid #2a3a6b; display: block; }
  .note { font-size: 12px; color: #e0b74a; }
</style>
</head>
<body>
<header>
  <h1>UFUT · prévia das telas</h1>
  <p>Fotos do jogo num celular deitado, tiradas automaticamente a cada mudança. Os dados são de exemplo.</p>
  <p>Toque numa foto para abrir a tela de verdade no navegador. No celular, deite o aparelho para ver o layout de celular.</p>
</header>
<main>
${rows}
</main>
</body>
</html>
`;
}

async function main(base, outDir) {
  mkdirSync(outDir, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), "ui-shots-"));
  const chrome = spawn(
    "google-chrome",
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--remote-debugging-port=0",
      "--font-render-hinting=none",
      "--force-device-scale-factor=1",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: "ignore", detached: true },
  );
  const exited = new Promise((resolve) => chrome.once("exit", resolve));
  chrome.once("error", (error) => {
    chrome.startError = error;
  });
  const shots = [];
  try {
    const { socket, call } = await connect(await devtools(profile, chrome));
    await call("Page.enable");
    for (const window of WINDOWS) {
      await call("Emulation.setDeviceMetricsOverride", {
        width: window.width,
        height: window.height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      for (const screen of SCREENS) {
        const url = screenUrl(base, screen);
        await call("Page.navigate", { url });
        const state = await settle(call);
        const picture = await call("Page.captureScreenshot", { format: "png" });
        const file = `${screen.id}-${window.name}.png`;
        writeFileSync(join(outDir, file), Buffer.from(picture.result.data, "base64"));
        const note = !state.drawn
          ? "Esta tela não carregou."
          : state.unanswered.length > 0
            ? `Dados de exemplo faltando: ${state.unanswered.join(", ")}`
            : "";
        console.log(`${state.drawn ? "ok  " : "FAIL"} ${file}${note ? `: ${note}` : ""}`);
        const live = `style-guide.html?${new URLSearchParams({ theme, scale: "normal", lang, ...screen.query })}`;
        shots.push({ title: screen.title, window: window.name, file, live, note });
      }
    }
    socket.close();
  } finally {
    if (chrome.pid !== undefined && chrome.exitCode === null) {
      stopChrome(chrome);
      await exited;
    }
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
  writeFileSync(join(outDir, "index.html"), gallery(shots));
  console.log(`${shots.length} screenshots in ${outDir}`);
}

if (typeof globalThis.WebSocket !== "function") {
  console.error(
    `ui-screenshots needs Node 22 or later for the built-in WebSocket; you have ${process.version}`,
  );
  process.exit(1);
}
const [base = "http://127.0.0.1:4173", outDir = "ui-shots"] = process.argv.slice(2);
await main(base, outDir);
