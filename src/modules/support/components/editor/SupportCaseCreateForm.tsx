import { ErrorState } from "@/shared/components/feedback/AsyncState";
import * as yup from "yup";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateSupportCreation } from "@/modules/support/services/queryInvalidation";
import { useEffect, useRef } from "react";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { supportApi, supportTopics, supportLinkPermissions, type SupportLinkType, type SupportCreateInput } from "@/modules/support/services/supportApi";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import {AdminFormErrors, RequiredMark} from "@/shared/components/forms/AdminFormFields";
import {positiveId, requiredText} from "@/shared/validation/filters/filterSchema";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import {humanize} from "@/shared/utils/text/humanize";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";


export function SupportCaseCreateForm({ requesterId, organizationId, topic, linkedType, linkedId, onCreated, onBusy }: { requesterId: string; organizationId: string; topic?: string; linkedType?: string; linkedId?: string; onCreated: (id: string) => void; onBusy: (busy: boolean) => void }) {
  useT();
  const { can } = useAdminSession();
  const client = useQueryClient();
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const allowedLinks = (Object.keys(supportLinkPermissions) as SupportLinkType[]).filter((type) => can(supportLinkPermissions[type]));
  const initialLink = allowedLinks.find((type) => type === linkedType) ?? "";
  const mutation = useMutation({ mutationFn: (payload: SupportCreateInput) => supportApi.create(payload), onSuccess: async ({ case: item }) => { await invalidateSupportCreation(client); if (mounted.current) onCreated(item.public_id); }, onSettled: () => { inFlight.current = false; if (mounted.current) onBusy(false); } });
  const form = useAdminForm({ initialValues: { requester_id: requesterId, organization_id: organizationId, type: supportTopics.find((type) => type === topic) ?? "account", subject: "", body: "", reason: "", linked_type: initialLink, linked_id: initialLink ? linkedId ?? "" : "" }, validationSchema: yup.object({ requester_id: positiveId(() => tr("support:supportCaseCreateForm.requesterId")).required(() => tr("support:supportCaseCreateForm.requesterIdIsRequired")), organization_id: positiveId(() => tr("support:supportCaseCreateForm.organizationId")), type: yup.string().oneOf(supportTopics).required(), subject: requiredText(() => tr("support:supportCaseCreateForm.subject"), 180), body: requiredText(() => tr("support:supportCaseCreateForm.initialMessage"), 10000), reason: requiredText(() => tr("support:supportCaseCreateForm.creationReason"), 1000), linked_type: yup.string().oneOf(["", ...allowedLinks]), linked_id: yup.string().max(191).when("linked_type", { is: (value: string) => Boolean(value), then: (schema) => schema.required(() => tr("support:supportCaseCreateForm.linkedRecordIdIsRequired")) }) }), onSubmit: (values) => { if (inFlight.current) return; inFlight.current = true; onBusy(true); mutation.mutate({ requester_id: Number(values.requester_id), ...(values.organization_id ? { organization_id: Number(values.organization_id) } : {}), type: values.type, subject: values.subject.trim(), body: values.body.trim(), reason: values.reason.trim(), ...(values.linked_type ? { linked_type: values.linked_type as SupportLinkType, linked_id: values.linked_id.trim() } : {}) }); } });
  const values = form.values;
  const field = (name: keyof typeof values, value: string) => void form.setFieldValue(name, value);
  return <section className="panel"><h2>{tr("support:supportCaseCreateForm.openASupportCase")}</h2><p className="muted">{tr("support:supportCaseCreateForm.theInitialMessageIsVisibleTo")}</p><form noValidate onSubmit={form.handleSubmit}><div className="form-grid">
    <label className="field"><span>{tr("support:supportCaseCreateForm.requesterId")}{" "}<RequiredMark /></span><input min={1} type="number" disabled={mutation.isPending} value={values.requester_id} onChange={(event) => field("requester_id", event.target.value)} /></label>
    <label className="field"><span>{tr("support:supportCaseCreateForm.organizationId")}</span><input min={1} type="number" disabled={mutation.isPending} value={values.organization_id} onChange={(event) => field("organization_id", event.target.value)} /></label>
    <label className="field"><span>{tr("support:supportCaseCreateForm.topic")}{" "}<RequiredMark /></span><ResponsiveSelect disabled={mutation.isPending} mobileTitle={tr("support:supportCaseCreateForm.selectCaseTopic")} value={values.type} onChange={(event) => field("type", event.target.value)}>{supportTopics.map((type) => <option key={type} value={type}>{humanize(type)}</option>)}</ResponsiveSelect></label>
    <label className="field"><span>{tr("support:supportCaseCreateForm.subject")}{" "}<RequiredMark /></span><input maxLength={180} disabled={mutation.isPending} value={values.subject} onChange={(event) => field("subject", event.target.value)} /></label>
    <label className="field"><span>{tr("support:supportCaseCreateForm.linkedType")}</span><ResponsiveSelect disabled={mutation.isPending} mobileTitle={tr("support:supportCaseCreateForm.selectLinkedType")} value={values.linked_type} onChange={(event) => { field("linked_type", event.target.value); field("linked_id", ""); }}><option value="">{tr("support:supportCaseCreateForm.noLinkedRecord")}</option>{allowedLinks.map((type) => <option key={type} value={type}>{humanize(type)}</option>)}</ResponsiveSelect></label>
    <label className="field"><span>{tr("support:supportCaseCreateForm.linkedRecordId")}</span><input maxLength={191} disabled={mutation.isPending || !values.linked_type} value={values.linked_id} onChange={(event) => field("linked_id", event.target.value)} /></label>
    <label className="field form-grid__wide"><span>{tr("support:supportCaseCreateForm.initialPublicMessage")}{" "}<RequiredMark /></span><textarea rows={4} maxLength={10000} disabled={mutation.isPending} value={values.body} onChange={(event) => field("body", event.target.value)} /></label>
    <label className="field form-grid__wide"><span>{tr("support:supportCaseCreateForm.creationReason")}{" "}<RequiredMark /></span><textarea rows={2} maxLength={1000} disabled={mutation.isPending} value={values.reason} onChange={(event) => field("reason", event.target.value)} /></label>
  </div><button className="button button--primary" disabled={mutation.isPending} type="submit">{mutation.isPending ? tr("support:supportCaseCreateForm.creating") : tr("support:supportCaseCreateForm.createCaseAndNotify")}</button><AdminFormErrors form={form} />{mutation.error ? <ErrorState variant="inline" message={<>{mutation.error.message}</>}  className="form-error" /> : null}</form></section>;
}
