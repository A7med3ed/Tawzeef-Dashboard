import {requiredText} from "@/shared/validation/filters/filterSchema";
import * as yup from "yup";
import {
  supportLinkPermissions,
  supportPriorities,
  supportStatuses,
  type SupportLinkType,
  type SupportUpdate,
} from "../services/supportApi";
import { tr } from "@/i18n";

export const workflowInitialValues = {
  status: "",
  priority: "",
  assignee_id: "__unchanged",
  linked_type: "__unchanged",
  linked_id: "",
  retention_blocked: "__unchanged",
  retention_until: "",
  reason: "",
};

export const workflowSchema = yup
  .object({
    status: yup.string().oneOf(["", ...supportStatuses]),
    priority: yup.string().oneOf(["", ...supportPriorities]),
    assignee_id: yup
      .string()
      .matches(/^(__unchanged|[1-9]\d*)?$/, () => tr("support:supportWorkflowForm.chooseAValidSupportAssignee")),
    linked_type: yup
      .string()
      .oneOf(["__unchanged", "", ...Object.keys(supportLinkPermissions)]),
    linked_id: yup.string().max(191),
    retention_blocked: yup.string().oneOf(["__unchanged", "yes", "no"]),
    retention_until: yup
      .string()
      .test(
        "valid-retention-date",
        () => tr("support:supportWorkflowForm.chooseAValidFutureDate"),
        (value) => !value || Number.isFinite(Date.parse(value)),
      ),
    reason: requiredText(() => tr("support:supportCaseContent.changeReason"), 1000),
  })
  .test(
    "link-pair",
    () => tr("support:supportWorkflowForm.chooseALinkedTypeAndId"),
    function (values) {
      if (values.linked_type === "__unchanged") return true;
      return (
        (values.linked_type
          ? Boolean(values.linked_id?.trim())
          : !values.linked_id?.trim()) ||
        this.createError({
          path: "linked_id",
          message: tr("support:supportWorkflowForm.chooseALinkedTypeAndId"),
        })
      );
    },
  );

export function supportWorkflowPayload(
  values: typeof workflowInitialValues,
  canAssign: boolean,
): SupportUpdate {
  const status = supportStatuses.find((state) => state === values.status);
  const priority = supportPriorities.find((state) => state === values.priority);
  const payload: SupportUpdate = {
    reason: values.reason.trim(),
    ...(status ? { status } : {}),
    ...(values.retention_blocked !== "__unchanged"
      ? { retention_blocked: values.retention_blocked === "yes" }
      : {}),
    ...(values.retention_until
      ? { retention_until: new Date(values.retention_until).toISOString() }
      : {}),
    ...(priority ? { priority } : {}),
    ...(canAssign && values.assignee_id !== "__unchanged"
      ? {
          assignee_id: values.assignee_id ? Number(values.assignee_id) : null,
        }
      : {}),
    ...(values.linked_type !== "__unchanged"
      ? {
          linked_type: values.linked_type
            ? (values.linked_type as SupportLinkType)
            : null,
          linked_id: values.linked_type ? values.linked_id.trim() : null,
        }
      : {}),
  };

  return payload;
}
