export type UiScale = "small" | "normal" | "large" | "xlarge";

/** The root font size each ui_scale setting applies. Every rem in the app follows it. */
const UI_SCALE_ROOT_FONT_SIZE: Record<UiScale, string> = {
  small: "14px",
  normal: "16px",
  large: "18px",
  xlarge: "20px",
};

export function rootFontSizeFor(scale: string): string {
  return UI_SCALE_ROOT_FONT_SIZE[scale as UiScale] ?? UI_SCALE_ROOT_FONT_SIZE.normal;
}

/** The tallest window still treated as a phone held sideways, in CSS px. A tablet is taller. */
const PHONE_MAX_HEIGHT_PX = 520;

/** The media query the `phone` Tailwind variant in App.css uses; the two must agree. */
export const PHONE_MEDIA_QUERY = `(max-height: ${PHONE_MAX_HEIGHT_PX}px) and (orientation: landscape)`;

/**
 * The root font size on a phone held sideways: the window is only ~390px tall, so Normal and
 * Large step down to the Small size. A player who chose Small or Extra large keeps their choice.
 */
export function rootFontSizeOnPhone(scale: string): string {
  return scale === "normal" || scale === "large"
    ? UI_SCALE_ROOT_FONT_SIZE.small
    : rootFontSizeFor(scale);
}
