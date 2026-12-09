import { useAdminSession } from "@/modules/auth/context/sessionContext";
import {
  supportApi,
  supportStatuses,
  type SupportUpdate,
} from "@/modules/support/services/supportApi";
import {requiredText} from "@/shared/validation/filters/filterSchema";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import * as yup from "yup";
import {
  supportWorkflowPayload,
  workflowInitialValues,
  workflowSchema,
} from "../validation/supportWorkflowForm";
import { invalidateSupportCaseMutation } from "../services/queryInvalidation";
import { useSupportCaseDetail } from "./useSupportCaseDetail";
import { useSupportCaseHistory } from "./useSupportCaseHistory";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

type MutationKind = "workflow" | "message";

/** Owns this screen's requests, form state and mutation lifecycle. */
export default function useSupportCaseWorkflow({
  supportId,
}: {
  supportId: string;
}) {
  useT();
  const { can } = useAdminSession();
  const client = useQueryClient();
  const [feedback, setFeedback] = useState("");
  const [failure, setFailure] = useState("");
  const [messagePage, setMessagePage] = useState(1);
  const [eventPage, setEventPage] = useState(1);
  const [attachmentPage, setAttachmentPage] = useState(1);
  const [confirmation, setConfirmation] = useState<SupportUpdate | null>(null);
  const inFlight = useRef(false);
  const drafts = useRef({ customer: "", internal: "" });
  const execute = (kind: MutationKind, run: () => Promise<unknown>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setFailure("");
    setFeedback("");
    mutation.mutate(
      { kind, run },
      {
        onSettled: () => {
          inFlight.current = false;
        },
      },
    );
  };
  const workflow = useAdminForm({
    initialValues: workflowInitialValues,
    validationSchema: workflowSchema,
    onSubmit: (values) => {
      const status = supportStatuses.find((state) => state === values.status);
      const payload = supportWorkflowPayload(values, can("support.assign"));
      if (
        status &&
        status !== query.data?.case.status &&
        ["resolved", "closed"].includes(status)
      ) {
        setFailure("");
        setConfirmation(payload);
      } else execute("workflow", () => supportApi.update(supportId, payload));
    },
  });
  const messageForm = useAdminForm({
    initialValues: {
      message: "",
      visibility: "customer" as "customer" | "internal",
    },
    validationSchema: yup.object({
      message: requiredText(() => tr("support:useSupportCaseWorkflow.message"), 10000),
      visibility: yup.string().oneOf(["customer", "internal"]).required(),
    }),
    onSubmit: (values) =>
      execute("message", () =>
        supportApi.message(supportId, values.message.trim(), values.visibility),
      ),
  });
  const { message, visibility } = messageForm.values;
  const setMessage = (value: string) => {
    drafts.current[visibility] = value;
    void messageForm.setFieldValue("message", value);
  };
  const setVisibility = (value: "customer" | "internal") => {
    if (inFlight.current) return;
    void messageForm.setValues({
      message: drafts.current[value],
      visibility: value,
    });
    setFailure("");
  };
  const query = useSupportCaseDetail(supportId);
  const messages = useSupportCaseHistory(
    supportId,
    "messages",
    messagePage,
    setMessagePage,
  );
  const events = useSupportCaseHistory(
    supportId,
    "events",
    eventPage,
    setEventPage,
  );
  const attachments = useSupportCaseHistory(
    supportId,
    "attachments",
    attachmentPage,
    setAttachmentPage,
  );
  const historyFailures = [messages, events, attachments].filter(
    (history) => history.error,
  );
  const refreshing =
    query.isFetching || messages.busy || events.busy || attachments.busy;
  const mutation = useMutation({
    mutationFn: ({
      run,
    }: {
      kind: MutationKind;
      run: () => Promise<unknown>;
    }) => run(),
    onSuccess: async (_, { kind }) => {
      setFailure("");
      setFeedback(
        kind === "message"
          ? tr("support:useSupportCaseWorkflow.supportMessageSavedAndAudited")
          : tr("support:useSupportCaseWorkflow.supportWorkflowUpdatedAndAudited"),
      );
      if (kind === "message") {
        drafts.current[visibility] = "";
        void messageForm.setFieldValue("message", "");
        setMessagePage(1);
      } else {
        setConfirmation(null);
        workflow.resetForm();
      }
      setEventPage(1);
      await invalidateSupportCaseMutation(
        client,
        supportId,
        kind === "message" ? ["messages", "events"] : ["events"],
      );
    },
    onError: (error: Error) => {
      setFeedback("");
      setFailure(error.message);
    },
  });
  const confirmWorkflow = () => {
    if (confirmation) execute("workflow", () => supportApi.update(supportId, confirmation));
  };
  return {
    confirmWorkflow,
    query,
    workflow,
    can,
    refreshing,
    messages,
    events,
    attachments,
    historyFailures,
    feedback,
    failure,
    confirmation,
    mutation,
    messagePage,
    setMessagePage,
    messageForm,
    visibility,
    setVisibility,
    setMessage,
    message,
    eventPage,
    setEventPage,
    setAttachmentPage,
    client,
    attachmentPage,
    inFlight,
    setConfirmation,
    setFailure,
    execute,
  };
}
