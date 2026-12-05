// Prende o app Android na horizontal (paisagem) depois de `tauri android init`.
// O init gera a pasta src-tauri/gen/android; este script marca a atividade principal com
// screenOrientation="sensorLandscape" (gira entre os dois lados da horizontal, nunca fica em pe).
// Roda de novo sem problema: se a marca ja existe, nao mexe.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const MANIFEST = "src-tauri/gen/android/app/src/main/AndroidManifest.xml";

if (!existsSync(MANIFEST)) {
  console.error(`Nao achei ${MANIFEST}. Rode antes: npm run mobile:android:init`);
  process.exit(1);
}

const xml = readFileSync(MANIFEST, "utf-8");
if (xml.includes("android:screenOrientation")) {
  console.log("Orientacao ja definida; nada a fazer.");
  process.exit(0);
}

const next = xml.replace(
  /<activity\b/,
  '<activity\n            android:screenOrientation="sensorLandscape"',
);
if (next === xml) {
  console.error("Nao achei a tag <activity> no AndroidManifest.xml.");
  process.exit(1);
}
writeFileSync(MANIFEST, next);
console.log("Pronto: o app Android agora abre sempre na horizontal.");
