import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { Contact, Ref, Status } from "../api/types";
import { fetchOrganizationOptions, useSaveContact } from "../api/queries";
import { Combobox } from "../components/Combobox";
import { DialogClose } from "../components/Dialog";
import { Field } from "../components/Field";
import { useNotify } from "../components/Toasts";
import { STATUSES } from "../lib/stages";
import { applyServerErrors, trimOrNull } from "./serverErrors";

type Values = {
  name: string;
  organization: Ref | null;
  job_title: string;
  email: string;
  phone: string;
  status: Status;
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function ContactForm({
  contact,
  organization,
  onSaved,
}: {
  contact?: Contact & { organization?: Ref };
  /** For a new contact from an organization's page. */
  organization?: Ref;
  onSaved: (saved: Contact) => void;
}) {
  const { register, control, handleSubmit, setError, formState } = useForm<Values>({
    defaultValues: {
      name: contact?.name ?? "",
      organization: contact?.organization ?? organization ?? null,
      job_title: contact?.job_title ?? "",
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      status: contact?.status ?? "lead",
    },
  });
  const save = useSaveContact();
  const notify = useNotify();
  const [formError, setFormError] = useState<string | null>(null);
  const errors = formState.errors;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync({
        id: contact?.id,
        body: {
          name: values.name.trim(),
          organization_id: values.organization?.id ?? null,
          job_title: trimOrNull(values.job_title),
          email: trimOrNull(values.email),
          phone: trimOrNull(values.phone),
          status: values.status,
        },
      });
      notify("Contact saved");
      onSaved(saved);
    } catch (error) {
      setFormError(applyServerErrors(error, setError, { organization_id: "organization" }));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="form-grid">
        <Field label="Name" required error={errors.name?.message}>
          {(p) => (
            <input
              className="input"
              autoComplete="off"
              {...p}
              {...register("name", {
                validate: (v) => v.trim() !== "" || "Required",
                maxLength: { value: 200, message: "Use 200 characters or fewer." },
              })}
            />
          )}
        </Field>
        <Controller
          control={control}
          name="organization"
          rules={{ validate: (v) => v !== null || "Required" }}
          render={({ field }) => (
            <Combobox
              ref={field.ref}
              label="Organization"
              required
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              optionsKey={["organizations"]}
              fetchOptions={fetchOrganizationOptions}
              placeholder="Search organizations"
              error={errors.organization?.message}
            />
          )}
        />
        <Field label="Job title" error={errors.job_title?.message}>
          {(p) => <input className="input" autoComplete="off" {...p} {...register("job_title")} />}
        </Field>
        <Field label="Status" error={errors.status?.message}>
          {(p) => (
            <select className="select" {...p} {...register("status")}>
              {STATUSES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Email" error={errors.email?.message}>
          {(p) => (
            <input
              className="input"
              type="email"
              autoComplete="off"
              {...p}
              {...register("email", {
                validate: (v) =>
                  v.trim() === "" || EMAIL.test(v.trim()) || "Enter an email address such as name@example.com.",
              })}
            />
          )}
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          {(p) => <input className="input" type="tel" autoComplete="off" {...p} {...register("phone")} />}
        </Field>
      </div>
      {formError && <p className="form-error" role="alert">{formError}</p>}
      <div className="dialog-actions">
        <DialogClose className="btn btn-secondary">Cancel</DialogClose>
        <button type="submit" className="btn btn-primary" disabled={formState.isSubmitting}>
          {contact ? "Save changes" : "Add contact"}
        </button>
      </div>
    </form>
  );
}
