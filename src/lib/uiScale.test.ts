import { describe, expect, it } from "vitest";
import {
  PHONE_MEDIA_QUERY,
  rootFontSizeFor,
  rootFontSizeOnPhone,
} from "./uiScale";

describe("rootFontSizeOnPhone", () => {
  /**
   * Given a phone held sideways, a window only about 390px tall,
   * when the player's scale is Normal or Large,
   * then the root font size steps down to the Small size so the screens fit.
   */
  it("steps Normal and Large down to the Small size", () => {
    expect(rootFontSizeOnPhone("normal")).toBe(rootFontSizeFor("small"));
    expect(rootFontSizeOnPhone("large")).toBe(rootFontSizeFor("small"));
  });

  /**
   * Given a player who chose Small or Extra large on purpose,
   * when the window is a phone,
   * then their choice is kept.
   */
  it("keeps a deliberate Small or Extra large", () => {
    expect(rootFontSizeOnPhone("small")).toBe(rootFontSizeFor("small"));
    expect(rootFontSizeOnPhone("xlarge")).toBe(rootFontSizeFor("xlarge"));
  });

  /**
   * Given an unknown stored scale,
   * when the window is a phone,
   * then it falls back like the desktop does, to the Normal size.
   */
  it("falls back to the Normal size for an unknown scale", () => {
    expect(rootFontSizeOnPhone("huge")).toBe(rootFontSizeFor("huge"));
  });

  /**
   * Given the phone breakpoint,
   * when App.css and the code both use it,
   * then the media query names the same height.
   */
  it("keeps the phone media query in step with its height", () => {
    expect(PHONE_MEDIA_QUERY).toContain("520px");
  });
});
