// "Log activity" (6.9): type, description, when it happened and an optional follow-up date.
import { format } from "date-fns";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { ManualType, TimelineEntry } from "../api/types";
import { useSaveActivity } from "../api/queries";
import { DialogClose } from "../components/Dialog";
import { Field } from "../components/Field";
import { useNotify } from "../components/Toasts";
import { applyServerErrors } from "./serverErrors";

type Values = { type: ManualType; description: string; occurred_at: string; follow_up_date: string };

export const ACTIVITY_TYPES: { key: ManualType; name: string }[] = [
  { key: "note", name: "Note" },
  { key: "call", name: "Call" },
  { key: "email", name: "Email" },
];

const toLocalInput = (iso: string | Date) => format(new Date(iso), "yyyy-MM-dd'T'HH:mm");

export function ActivityForm({
  target,
  activity,
  onSaved,
}: {
  target: { contact_id: number } | { deal_id: number };
  activity?: TimelineEntry;
  onSaved: () => void;
}) {
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    defaultValues: {
      type: (activity?.type as ManualType) ?? "note",
      description: activity?.description ?? "",
      occurred_at: toLocalInput(activity?.occurred_at ?? new Date()),
      follow_up_date: activity?.follow_up_date ?? "",
    },
  });
  const save = useSaveActivity();
  const notify = useNotify();
  const [formError, setFormError] = useState<string | null>(null);
  const errors = formState.errors;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const body = {
      type: values.type,
      description: values.description.trim(),
      occurred_at: new Date(values.occurred_at).toISOString(),
      follow_up_date: values.follow_up_date || null,
    };
    try {
      await save.mutateAsync({ id: activity?.id, body: activity ? body : { ...body, ...target } });
      notify(activity ? "Activity saved" : "Activity logged");
      onSaved();
    } catch (error) {
      setFormError(applyServerErrors(error, setError));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="form-grid">
        <fieldset className="field full" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="field-label" style={{ marginBottom: 6 }}>
            Type
          </legend>
          <div className="filters" role="radiogroup">
            {ACTIVITY_TYPES.map((t) => (
              <label key={t.key} className="filter" style={{ cursor: "pointer" }}>
                <input type="radio" value={t.key} {...register("type")} />
                {t.name}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Description" required error={errors.description?.message} className="full">
          {(p) => (
            <textarea
              className="textarea"
              rows={3}
              {...p}
              {...register("description", {
                validate: (v) => v.trim() !== "" || "Required",
                maxLength: { value: 5000, message: "Use 5,000 characters or fewer." },
              })}
            />
          )}
        </Field>
        <Field label="When it happened" required error={errors.occurred_at?.message}>
          {(p) => (
            <input
              className="input"
              type="datetime-local"
              {...p}
              {...register("occurred_at", { required: "Required" })}
            />
          )}
        </Field>
        <Field label="Follow-up date" error={errors.follow_up_date?.message} hint="Optional. Shows on the dashboard until done.">
          {(p) => <input className="input" type="date" {...p} {...register("follow_up_date")} />}
        </Field>
      </div>
      {formError && <p className="form-error" role="alert">{formError}</p>}
      <div className="dialog-actions">
        <DialogClose className="btn btn-secondary">Cancel</DialogClose>
        <button type="submit" className="btn btn-primary" disabled={formState.isSubmitting}>
          {activity ? "Save changes" : "Log activity"}
        </button>
      </div>
    </form>
  );
}
