/**
 * The nine widths of the UI round (claude-dev/2026-10-17-ui-v2/roadmap.md). The four `design`
 * widths are the ones drawn and reviewed; their screenshots are kept, the others only on failure.
 */
export const VIEWPORTS = [
  { name: "m360", width: 360, height: 780, scale: 1, mobile: true, design: false },
  { name: "m390", width: 390, height: 844, scale: 2, mobile: true, design: true },
  { name: "t768", width: 768, height: 1024, scale: 1, mobile: false, design: true },
  { name: "t1024", width: 1024, height: 768, scale: 1, mobile: false, design: false },
  { name: "l1366", width: 1366, height: 768, scale: 1, mobile: false, design: false },
  { name: "d1440", width: 1440, height: 900, scale: 2, mobile: false, design: true },
  { name: "d1920", width: 1920, height: 1080, scale: 1, mobile: false, design: true },
  { name: "w2560", width: 2560, height: 1440, scale: 1, mobile: false, design: false },
  { name: "u3840", width: 3840, height: 2160, scale: 1, mobile: false, design: false },
] as const;

export const DESIGN_VIEWPORTS = VIEWPORTS.filter((v) => v.design).map((v) => v.name);

/** One fixed instant for every run: Wednesday morning in Vietnam, the "today" of the gallery's week mocks. */
export const FIXED_NOW = new Date("2026-10-14T09:00:00+07:00");
