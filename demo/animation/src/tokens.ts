import { loadFont as loadPlexSans } from "@remotion/google-fonts/IBMPlexSans";
import { loadFont as loadPlexMono } from "@remotion/google-fonts/IBMPlexMono";
import { loadFont as loadNewsreader } from "@remotion/google-fonts/Newsreader";

export const COLORS = {
  ink: "#1b2430",
  inkSoft: "#3a4453",
  paper: "#f1f2ec",
  panel: "#ffffff",
  border: "#d9dad2",
  evidence: "#0f6e6a",
  evidenceBg: "#e2efee",
  blocker: "#9c2e24",
  blockerBg: "#f7e7e4",
  approved: "#33593f",
  approvedBg: "#e3ebe3",
  muted: "#565a61",
};

const ui = loadPlexSans();
const mono = loadPlexMono();
const document_ = loadNewsreader();

export const fontUi = ui.fontFamily;
export const fontMono = mono.fontFamily;
export const fontDocument = document_.fontFamily;

export const waitForFonts = Promise.all([
  ui.waitUntilDone(),
  mono.waitUntilDone(),
  document_.waitUntilDone(),
]);
