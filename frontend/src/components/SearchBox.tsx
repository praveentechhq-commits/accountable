import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Filters as you type, after a short pause (6.2). */
export function SearchBox({
  value,
  onChange,
  label,
  delay = 300,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  delay?: number;
}) {
  const [text, setText] = useState(value);
  const timer = useRef<number | undefined>(undefined);

  // Follow the address when it changes elsewhere, such as "Clear search" or Back.
  useEffect(() => setText(value), [value]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <div className="search" role="search">
      <Search className="icon" aria-hidden />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={text}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => onChange(next.trim()), delay);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            window.clearTimeout(timer.current);
            onChange(text.trim());
          }
        }}
      />
    </div>
  );
}
