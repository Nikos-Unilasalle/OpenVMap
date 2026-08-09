import { ReactNode, useCallback, useState } from "react";

const STORAGE_PREFIX = "openvmap.section.";

function readStored(id: string, fallback: boolean): boolean {
  try {
    const stored = localStorage.getItem(STORAGE_PREFIX + id);
    return stored === null ? fallback : stored === "open";
  } catch {
    return fallback;
  }
}

interface CollapsibleSectionProps {
  id: string;
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** Parameter group that remembers whether it was left open. */
export function CollapsibleSection({ id, title, defaultOpen = true, children }: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(() => readStored(id, defaultOpen));

  const toggle = useCallback(() => {
    setIsOpen((open) => {
      const next = !open;
      try {
        localStorage.setItem(STORAGE_PREFIX + id, next ? "open" : "closed");
      } catch {
        // Storage unavailable — the section still toggles for this session.
      }
      return next;
    });
  }, [id]);

  return (
    <section className={`collapsible${isOpen ? " open" : ""}`}>
      <button className="collapsible-header" onClick={toggle} aria-expanded={isOpen}>
        <span className="collapsible-chevron" aria-hidden="true">
          ▸
        </span>
        {title}
      </button>
      {isOpen && <div className="collapsible-body">{children}</div>}
    </section>
  );
}
