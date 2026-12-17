import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import type { Organization } from "../api/types";
import { useIndustries, useSaveOrganization } from "../api/queries";
import { DialogClose } from "../components/Dialog";
import { Field } from "../components/Field";
import { useNotify } from "../components/Toasts";
import { applyServerErrors, trimOrNull } from "./serverErrors";

type Values = { name: string; website: string; industry: string; notes: string };

const required = { validate: (v: string) => v.trim() !== "" || "Required" };

export function OrganizationForm({
  organization,
  onSaved,
}: {
  organization?: Organization;
  onSaved: (saved: Organization) => void;
}) {
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });
  const save = useSaveOrganization();
  const industries = useIndustries();
  const notify = useNotify();
  const listId = useId();
  const [formError, setFormError] = useState<string | null>(null);
  const errors = formState.errors;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync({
        id: organization?.id,
        body: {
          name: values.name.trim(),
          website: trimOrNull(values.website),
          industry: trimOrNull(values.industry),
          notes: trimOrNull(values.notes),
        },
      });
      notify("Organization saved");
      onSaved(saved);
    } catch (error) {
      setFormError(applyServerErrors(error, setError));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="form-grid">
        <Field label="Name" required error={errors.name?.message} className="full">
          {(p) => (
            <input
              className="input"
              autoComplete="off"
              {...p}
              {...register("name", {
                ...required,
                maxLength: { value: 200, message: "Use 200 characters or fewer." },
              })}
            />
          )}
        </Field>
        <Field label="Industry" error={errors.industry?.message}>
          {(p) => (
            <>
              <input className="input" list={listId} autoComplete="off" {...p} {...register("industry")} />
              <datalist id={listId}>
                {industries.data?.map((name) => <option key={name} value={name} />)}
              </datalist>
            </>
          )}
        </Field>
        <Field label="Website" error={errors.website?.message} hint="Such as acme.example">
          {(p) => <input className="input" autoComplete="off" {...p} {...register("website")} />}
        </Field>
        <Field label="Notes" error={errors.notes?.message} className="full">
          {(p) => <textarea className="textarea" rows={4} {...p} {...register("notes")} />}
        </Field>
      </div>
      {formError && <p className="form-error" role="alert">{formError}</p>}
      <div className="dialog-actions">
        <DialogClose className="btn btn-secondary">Cancel</DialogClose>
        <button type="submit" className="btn btn-primary" disabled={formState.isSubmitting}>
          {organization ? "Save changes" : "Add organization"}
        </button>
      </div>
    </form>
  );
}
