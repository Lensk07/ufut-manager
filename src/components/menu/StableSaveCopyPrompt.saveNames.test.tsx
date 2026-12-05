import { render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import i18n, { i18nReady } from "../../i18n";
import type { SaveCopyPlan } from "../../store/generated/SaveCopyPlan";

const stableSaveCopyOffer = vi.fn();

vi.mock("../../services/stableSaveCopyService", () => ({
  stableSaveCopyOffer: () => stableSaveCopyOffer(),
  answerStableSaveCopyOffer: vi.fn(),
}));

import { StableSaveCopyPrompt } from "./StableSaveCopyPrompt";

// Real i18n rather than a mocked `t`: what is under test is how a key the stable build stored
// as a save's name (#1528) is turned into text, which only the real resolver does.
beforeAll(async () => {
  await i18nReady;
  await i18n.changeLanguage("en");
});

function save(name: string, db_filename: string) {
  return {
    db_filename,
    name,
    manager_name: "Carlo Ancelotti",
    team_name: "Real Madrid",
    last_played_at: "2026-09-01T10:00:00Z",
  };
}

describe("StableSaveCopyPrompt save names", () => {
  /**
   * Given a stable build whose index stored a career's name as a translation key, and a career
   * the player renamed,
   * when the offer lists them,
   * then the generated name is shown as the player reads it ("Carlo Ancelotti's Career"), not as
   * the raw key, and the renamed career keeps its own text.
   */
  it("shows a generated save name as text and keeps a renamed one as it is", async () => {
    const offer: SaveCopyPlan = {
      copyable: [
        save("be.save.defaultName?manager=Carlo%20Ancelotti", "a.db"),
        save("My Treble", "b.db"),
      ],
      newer: [],
      unreadable: [],
    };
    stableSaveCopyOffer.mockResolvedValue(offer);

    render(<StableSaveCopyPrompt />);

    const dialog = await screen.findByRole("dialog");
    const items = within(dialog).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Carlo Ancelotti's Career");
    expect(items[0]).not.toHaveTextContent("be.save.defaultName");
    expect(items[1]).toHaveTextContent("My Treble");
  });
});
