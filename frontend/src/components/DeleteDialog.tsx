// The delete dialog loads delete-check and follows R2.
import { Link } from "react-router";
import { ConflictError } from "../api/client";
import type { Blocker } from "../api/client";
import { useDelete, useDeleteCheck } from "../api/queries";
import type { Kind } from "../api/queries";
import { Dialog, DialogClose } from "./Dialog";
import { useNotify } from "./Toasts";

const NOUN: Record<Kind, string> = { organizations: "Organization", contacts: "Contact", deals: "Deal" };
const PATH: Record<Blocker["kind"], string> = {
  organization: "/organizations",
  contact: "/contacts",
  deal: "/deals",
};
const BLOCKED_HELP: Record<Kind, string> = {
  organizations: "It still has these contacts and deals. Move or delete them first.",
  contacts:
    "They're the main contact of these deals. Give each deal another main contact, or delete it, first.",
  deals: "",
};

function activities(n: number): string {
  return n === 1 ? "This also deletes 1 activity." : `This also deletes ${n} activities.`;
}

export function DeleteDialog({
  kind,
  target,
  onClose,
  onDeleted,
}: {
  kind: Kind;
  target: { id: number; name: string } | null;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const check = useDeleteCheck(kind, target?.id ?? null);
  const remove = useDelete(kind);
  const notify = useNotify();
  const conflict = remove.error instanceof ConflictError ? remove.error : null;
  const blockers = conflict?.blockers ?? check.data?.blockers ?? [];
  const blocked = blockers.length > 0;
  // Without the check, the dialog can't say what's linked, so it offers no Delete button.
  const unchecked = !blocked && check.isError;
  const name = target?.name ?? "";

  const close = (open: boolean) => {
    if (!open) {
      remove.reset();
      onClose();
    }
  };

  return (
    <Dialog
      open={target !== null}
      onOpenChange={close}
      title={blocked ? `${name} can't be deleted` : unchecked ? `${name} can't be deleted right now` : `Delete ${name}?`}
      description={blocked ? BLOCKED_HELP[kind] : unchecked ? undefined : "This can't be undone."}
    >
      {check.isPending ? (
        <p className="muted">Checking what's linked to it…</p>
      ) : unchecked ? (
        <p className="form-error" role="alert">
          Couldn't check what's linked to it, so it can't be deleted now. Close this and try again.
        </p>
      ) : blocked ? (
        <ul className="dialog-list">
          {blockers.map((b) => (
            <li key={`${b.kind}-${b.id}`}>
              <span className="kind">{b.kind === "contact" ? "Contact" : "Deal"}</span>
              <Link to={`${PATH[b.kind]}/${b.id}`} onClick={() => close(false)}>
                {b.name}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        check.data &&
        check.data.activity_count > 0 && <p className="dialog-note">{activities(check.data.activity_count)}</p>
      )}
      {remove.error && !conflict && <p className="form-error">{remove.error.message}</p>}
      <div className="dialog-actions">
        {blocked || unchecked ? (
          <DialogClose className="btn btn-secondary">Close</DialogClose>
        ) : (
          <>
            <DialogClose className="btn btn-secondary">Cancel</DialogClose>
            <button
              type="button"
              className="btn btn-danger"
              disabled={check.isPending || remove.isPending}
              onClick={() =>
                target &&
                remove.mutate(target.id, {
                  onSuccess: () => {
                    notify(`${NOUN[kind]} deleted`);
                    onClose();
                    onDeleted?.();
                  },
                })
              }
            >
              Delete
            </button>
          </>
        )}
      </div>
    </Dialog>
  );
}

/** A plain confirm, for deleting a manual activity. */
export function ConfirmDelete({
  open,
  title,
  onCancel,
  onConfirm,
  busy,
}: {
  open: boolean;
  title: string;
  onCancel: () => void;
  onConfirm: () => void;
  busy?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()} title={title} description="This can't be undone.">
      <div className="dialog-actions">
        <DialogClose className="btn btn-secondary">Cancel</DialogClose>
        <button type="button" className="btn btn-danger" disabled={busy} onClick={onConfirm}>
          Delete
        </button>
      </div>
    </Dialog>
  );
}
