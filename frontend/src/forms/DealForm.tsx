// The deal form (6.3). It follows R5 and R6 as the stage changes, and only offers the chosen
// organization's contacts (R4).
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { Deal, Ref, Stage } from "../api/types";
import { fetchContactOptions, fetchOrganizationOptions, useSaveDeal, useToday } from "../api/queries";
import type { DealInput } from "../api/queries";
import { Combobox } from "../components/Combobox";
import { DialogClose } from "../components/Dialog";
import { Field } from "../components/Field";
import { useNotify } from "../components/Toasts";
import { applyStageChange, probabilityLocked } from "../lib/dealForm";
import { STAGES, STAGE } from "../lib/stages";
import { applyServerErrors } from "./serverErrors";

export type DealFormValues = {
  name: string;
  organization: Ref | null;
  contact: Ref | null;
  stage: Stage;
  value: string;
  probability: string;
  close_date: string;
};

export type DealStart = {
  organization?: Ref | null;
  contact?: Ref | null;
  stage?: Stage;
};

function wholeNumber(text: string): number | null {
  const cleaned = text.replace(/[$,%\s]/g, "");
  return cleaned === "" ? null : Number(cleaned);
}

const isWhole = (text: string) => /^\d+$/.test(text.replace(/[$,%\s]/g, ""));

export function DealForm({
  deal,
  start,
  today: givenToday,
  onSaved,
}: {
  deal?: Deal & { organization: Ref; contact: Ref };
  /** For a new deal: what it starts with ("Add deal" on a contact's page or in a column). */
  start?: DealStart;
  /** The server's today, when the page already has it; otherwise the form asks for it. */
  today?: string;
  onSaved: (saved: Deal) => void;
}) {
  const serverToday = useToday(givenToday === undefined);
  // Until the server answers, choosing Won or Lost leaves the date for the person to fill in.
  const today = givenToday ?? serverToday ?? "";
  const initial: DealFormValues = {
    name: deal?.name ?? "",
    organization: deal?.organization ?? start?.organization ?? null,
    contact: deal?.contact ?? start?.contact ?? null,
    stage: deal?.stage ?? start?.stage ?? "new",
    value: deal ? String(deal.value) : "",
    probability: String(deal?.probability ?? STAGE[start?.stage ?? "new"].probability),
    close_date: deal?.close_date ?? (start?.stage && !STAGE[start.stage].open ? today : ""),
  };
  const { register, control, handleSubmit, setError, setValue, getValues, watch, formState } =
    useForm<DealFormValues>({ defaultValues: initial });
  const save = useSaveDeal();
  const notify = useNotify();
  const [formError, setFormError] = useState<string | null>(null);
  const errors = formState.errors;
  const organization = watch("organization");
  const stage = watch("stage");
  const locked = probabilityLocked(stage);
  // The stage before a change: React Hook Form has already stored the new one.
  const previousStage = useRef<Stage>(initial.stage);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const body: DealInput = {
      name: values.name.trim(),
      organization_id: values.organization?.id ?? null,
      contact_id: values.contact?.id ?? null,
      stage: values.stage,
      value: wholeNumber(values.value),
      probability: wholeNumber(values.probability),
      close_date: values.close_date || null,
    };
    let toSend: Partial<DealInput> = body;
    if (deal) {
      // Send only what changed, so an untouched link isn't checked again.
      const before: DealInput = {
        name: deal.name,
        organization_id: deal.organization_id,
        contact_id: deal.contact_id,
        stage: deal.stage,
        value: deal.value,
        probability: deal.probability,
        close_date: deal.close_date,
      };
      toSend = Object.fromEntries(
        Object.entries(body).filter(([key, value]) => before[key as keyof DealInput] !== value),
      );
      if ("organization_id" in toSend) toSend.contact_id = body.contact_id;
      // With a new stage, the server would otherwise use the stage's own probability and
      // date, losing what the form shows even when it matches the old values (R5, R6).
      if ("stage" in toSend) {
        toSend.probability = body.probability;
        toSend.close_date = body.close_date;
      }
    }
    try {
      const saved = await save.mutateAsync({ id: deal?.id, body: toSend });
      notify("Deal saved");
      onSaved(saved);
    } catch (error) {
      setFormError(
        applyServerErrors(error, setError, { organization_id: "organization", contact_id: "contact" }),
      );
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
              onChange={(next) => {
                if (next?.id !== field.value?.id) setValue("contact", null);
                field.onChange(next);
              }}
              onBlur={field.onBlur}
              optionsKey={["organizations"]}
              fetchOptions={fetchOrganizationOptions}
              placeholder="Search organizations"
              error={errors.organization?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="contact"
          rules={{ validate: (v) => v !== null || "Required" }}
          render={({ field }) => (
            <Combobox
              ref={field.ref}
              label="Main contact"
              required
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              optionsKey={["contacts", organization?.id ?? 0]}
              fetchOptions={(q) => fetchContactOptions(organization?.id ?? 0, q)}
              disabled={!organization}
              placeholder={organization ? "Search this organization's contacts" : "Choose an organization first"}
              error={errors.contact?.message}
            />
          )}
        />
        <Field label="Stage" error={errors.stage?.message}>
          {(p) => (
            <select
              className="select"
              {...p}
              {...register("stage", {
                onChange: (event) => {
                  const previous = { ...getValues(), stage: previousStage.current };
                  const next = applyStageChange(previous, event.target.value as Stage, today);
                  previousStage.current = next.stage;
                  setValue("probability", next.probability, { shouldValidate: true });
                  setValue("close_date", next.close_date, { shouldValidate: true });
                },
              })}
            >
              {STAGES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Value" error={errors.value?.message} hint="Whole US dollars. Blank saves as $0.">
          {(p) => (
            <div className="input-prefixed">
              <span className="prefix" aria-hidden>
                $
              </span>
              <input
                className="input"
                inputMode="numeric"
                autoComplete="off"
                {...p}
                {...register("value", {
                  validate: (v) => {
                    if (v.trim() === "") return true;
                    if (!isWhole(v)) return "Enter a whole number of dollars.";
                    return (wholeNumber(v) ?? 0) <= 100_000_000 || "Enter 100,000,000 or less.";
                  },
                })}
              />
            </div>
          )}
        </Field>
        <Field
          label="Probability"
          error={errors.probability?.message}
          hint={locked ? `${STAGE[stage].name} deals are always ${STAGE[stage].probability}%.` : undefined}
        >
          {(p) => (
            <div className="input-prefixed has-suffix">
              <input
                className="input"
                inputMode="numeric"
                autoComplete="off"
                readOnly={locked}
                aria-readonly={locked || undefined}
                {...p}
                {...register("probability", {
                  validate: (v) =>
                    (isWhole(v) && (wholeNumber(v) ?? 0) <= 100) || "Enter a whole percent from 0 to 100.",
                })}
              />
              <span className="suffix" aria-hidden>
                %
              </span>
            </div>
          )}
        </Field>
        <Field
          label={stage === "won" || stage === "lost" ? "Close date" : "Expected close date"}
          required={locked}
          error={errors.close_date?.message}
        >
          {(p) => (
            <input
              className="input"
              type="date"
              {...p}
              {...register("close_date", {
                validate: (v, all) => !probabilityLocked(all.stage) || v !== "" || "Required",
              })}
            />
          )}
        </Field>
      </div>
      {formError && <p className="form-error" role="alert">{formError}</p>}
      <div className="dialog-actions">
        <DialogClose className="btn btn-secondary">Cancel</DialogClose>
        <button type="submit" className="btn btn-primary" disabled={formState.isSubmitting}>
          {deal ? "Save changes" : "Add deal"}
        </button>
      </div>
    </form>
  );
}
