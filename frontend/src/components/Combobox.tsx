// A Downshift picker for organizations and contacts, searched on the server.
import { useQuery } from "@tanstack/react-query";
import { useCombobox } from "downshift";
import { ChevronDown, CircleAlert } from "lucide-react";
import { forwardRef, useId, useState } from "react";
import type { Ref as Option } from "../api/types";

type Props = {
  label: string;
  required?: boolean;
  value: Option | null;
  onChange: (value: Option | null) => void;
  onBlur?: () => void;
  /** Part of the query key: options change when this does. */
  optionsKey: readonly unknown[];
  fetchOptions: (q: string) => Promise<Option[]>;
  disabled?: boolean;
  placeholder?: string;
  error?: string;
};

export const Combobox = forwardRef<HTMLInputElement, Props>(function Combobox(
  { label, required, value, onChange, onBlur, optionsKey, fetchOptions, disabled, placeholder, error },
  ref,
) {
  const [inputValue, setInputValue] = useState(value?.name ?? "");
  const [shownFor, setShownFor] = useState<Option | null>(value);
  const errorId = useId();

  // Keep the text in step when the value is set from outside (such as being cleared).
  if (shownFor !== value) {
    setShownFor(value);
    setInputValue(value?.name ?? "");
  }

  const search = value && inputValue === value.name ? "" : inputValue.trim();
  const options = useQuery({
    queryKey: ["combobox", ...optionsKey, search],
    queryFn: () => fetchOptions(search),
    enabled: !disabled,
    staleTime: 5_000,
  });
  const items = options.data ?? [];

  const combobox = useCombobox<Option>({
    items,
    inputValue,
    selectedItem: value,
    itemToString: (item) => item?.name ?? "",
    itemToKey: (item) => item?.id,
    // Typing is taken from the input's own onChange (below): Downshift reports it a step later,
    // so a fast typist could lose letters. This handles Downshift's own changes, such as a choice.
    onInputValueChange: ({ inputValue: next, type }) => {
      if (type !== useCombobox.stateChangeTypes.InputChange) setInputValue(next ?? "");
    },
    onSelectedItemChange: ({ selectedItem }) => onChange(selectedItem ?? null),
    onIsOpenChange: ({ isOpen, selectedItem }) => {
      // Leaving without choosing puts the chosen name back.
      if (!isOpen) setInputValue(selectedItem?.name ?? "");
    },
  });

  return (
    <div className="field">
      <label className="field-label" {...combobox.getLabelProps()}>
        {label}
        {required && <span className="field-required">Required</span>}
      </label>
      <div className="combo">
        <input
          className="combo-input"
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          {...combobox.getInputProps({
            ref,
            onBlur,
            onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
              const next = event.currentTarget.value;
              setInputValue(next);
              if (next === "" && value) onChange(null);
            },
          })}
        />
        <button
          type="button"
          className="icon-btn combo-toggle"
          disabled={disabled}
          {...combobox.getToggleButtonProps({ "aria-label": `Show ${label.toLowerCase()} choices` })}
        >
          <ChevronDown className="icon" aria-hidden />
        </button>
        <ul className="combo-menu" {...combobox.getMenuProps()}>
          {combobox.isOpen &&
            items.map((item, index) => (
              <li
                key={item.id}
                className={`combo-item${combobox.highlightedIndex === index ? " is-highlighted" : ""}${
                  value?.id === item.id ? " is-selected" : ""
                }`}
                {...combobox.getItemProps({ item, index })}
              >
                {item.name}
              </li>
            ))}
          {combobox.isOpen && !options.isPending && items.length === 0 && (
            <li className="combo-empty" aria-disabled>
              {search ? `Nothing matches "${search}".` : "Nothing to choose yet."}
            </li>
          )}
        </ul>
      </div>
      {error && (
        <span className="field-error" id={errorId}>
          <CircleAlert className="icon" aria-hidden />
          {error}
        </span>
      )}
    </div>
  );
});
