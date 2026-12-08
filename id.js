// A short, stable id for a catalogue item, from its link (FNV-1a), for share links like day.html#c/1x2y3z.
export const itemId = url => { let h = 0x811c9dc5; for (const c of url) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0; return h.toString(36); };
