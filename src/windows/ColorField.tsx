import { useEffect, useState } from "react";

interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const PRESETS = ["#ffffff", "#f2c14e", "#ef4444", "#22c55e", "#007cf0", "#a855f7", "#000000"];

function normalizeHex(raw: string): string {
  const body = raw.replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
  return `#${body}`;
}

/**
 * Colour input with three independent ways in: native swatch, hex text, presets.
 * The caption is a <span>, not a <label> — a <label> wrapping the swatch makes
 * WebKit re-dispatch the click and the native picker never stays open.
 */
export function ColorField({ label, value, onChange }: ColorFieldProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => setDraft(value), [value]);

  function handleTextChange(raw: string) {
    const next = normalizeHex(raw);
    setDraft(next);
    if (HEX_RE.test(next)) onChange(next);
  }

  function handleTextBlur() {
    if (!HEX_RE.test(draft)) setDraft(value);
  }

  return (
    <div className="field-label">
      <span>{label}</span>
      <div className="color-field">
        <input
          type="color"
          value={HEX_RE.test(value) ? value : "#ffffff"}
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          type="text"
          className="color-field-hex"
          value={draft}
          spellCheck={false}
          onChange={(e) => handleTextChange(e.target.value)}
          onBlur={handleTextBlur}
        />
      </div>
      <div className="color-presets">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            className={`color-preset${preset.toLowerCase() === value.toLowerCase() ? " active" : ""}`}
            style={{ background: preset }}
            title={preset}
            onClick={() => onChange(preset)}
          />
        ))}
      </div>
    </div>
  );
}
