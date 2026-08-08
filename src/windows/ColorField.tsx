import { useEffect, useState } from "react";

interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function ColorField({ label, value, onChange }: ColorFieldProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => setDraft(value), [value]);

  function handleTextChange(raw: string) {
    const next = raw.startsWith("#") ? raw : `#${raw}`;
    setDraft(next);
    if (HEX_RE.test(next)) onChange(next);
  }

  return (
    <label className="field-label">
      {label}
      <div className="color-field">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
        <input
          type="text"
          className="color-field-hex"
          value={draft}
          onChange={(e) => handleTextChange(e.target.value)}
        />
      </div>
    </label>
  );
}
