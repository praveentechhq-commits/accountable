// A Radix dialog: focus starts on the first field, stays inside, and goes back where it was.
import * as RDialog from "@radix-ui/react-dialog";
import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  wide,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  // Dialogs here are opened from state, not a Radix trigger, so remember what had focus.
  const returnTo = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (open && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      returnTo.current = document.activeElement;
    }
  }, [open]);

  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      <RDialog.Portal>
        <RDialog.Overlay className="dialog-overlay" />
        <RDialog.Content
          className={`dialog${wide ? " dialog-wide" : ""}`}
          {...(description ? {} : { "aria-describedby": undefined })}
          onCloseAutoFocus={(event) => {
            const target = returnTo.current;
            returnTo.current = null;
            // If the opener has gone (its row was deleted), Radix's default applies.
            if (target?.isConnected) {
              event.preventDefault();
              target.focus();
            }
          }}
        >
          <RDialog.Title className="dialog-title">{title}</RDialog.Title>
          {description ? (
            <RDialog.Description className="dialog-desc">{description}</RDialog.Description>
          ) : (
            <div style={{ height: 14 }} />
          )}
          {children}
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}

export const DialogClose = RDialog.Close;
