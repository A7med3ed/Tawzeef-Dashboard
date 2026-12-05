import { EmptyState, ErrorState } from "@/shared/components/feedback/AsyncState";
import { useMutation } from "@tanstack/react-query";
import { Download, FileUp, Paperclip } from "lucide-react";
import { useRef, useState } from "react";
import { supportApi, type SupportAttachment } from "@/modules/support/services/supportApi";
import { StatusPill } from "@/shared/components/records/StatusPill";

function AttachmentDownload({ caseId, attachment }: { caseId: string; attachment: SupportAttachment }) {
  const inFlight = useRef(false);
  const download = useMutation({ mutationFn: () => supportApi.download(caseId, attachment.public_id), onSuccess: (blob) => {
    const urlApi = URL;
    const url = urlApi.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = attachment.original_name ?? "support-attachment"; anchor.click();
    window.setTimeout(() => urlApi.revokeObjectURL(url), 1000);
  }, onSettled: () => { inFlight.current = false; } });
  return <div>{attachment.status === "clean" ? <button className="application-open-link support-download" aria-label={`Download ${attachment.original_name ?? "attachment"}`} type="button" disabled={download.isPending} onClick={() => { if (inFlight.current) return; inFlight.current = true; download.mutate(); }}><Download size={14} />{download.isPending ? "Downloading…" : "Download"}</button> : <small className="muted">{attachment.status === "pending" ? "Awaiting inspection" : "Unavailable"}</small>}{download.error ? <ErrorState variant="inline" message={<>{download.error.message}</>}  className="form-error" /> : null}</div>;
}

export function SupportAttachmentsPanel({ caseId, attachments, canUpload, closed, onUploaded }: { caseId: string; attachments: SupportAttachment[]; canUpload: boolean; closed: boolean; onUploaded: () => Promise<unknown> }) {
  const [file, setFile] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const validation = file && (file.size > 5 * 1024 * 1024 || (file.type ? !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type) : !/\.(pdf|jpe?g|png|webp)$/i.test(file.name))) ? "Choose a PDF, JPG, PNG, or WEBP file up to 5 MB." : "";
  const upload = useMutation({ mutationFn: (file: File) => supportApi.attach(caseId, file), onSuccess: async () => { setFile(null); if (input.current) input.current.value = ""; await onUploaded(); }, onSettled: () => { inFlight.current = false; } });
  return <>
    {attachments.length ? attachments.map((attachment) => <div className="support-attachment-row" key={attachment.public_id}><div><strong>{attachment.original_name ?? "Attachment"}</strong><StatusPill value={attachment.status} /></div><AttachmentDownload caseId={caseId} attachment={attachment} /></div>) : <EmptyState icon={Paperclip} size="compact" message="No attachments yet." />}
    {canUpload && !closed ? <div className="support-upload"><p className="muted">PDF, JPG, PNG, or WEBP up to 5 MB. Uploaded files are visible to the requester; do not upload internal-only evidence.</p><label className="field"><span>Attachment file</span><input ref={input} type="file" accept=".pdf,image/jpeg,image/png,image/webp" disabled={upload.isPending} onChange={(event) => { upload.reset(); setFile(event.target.files?.[0] ?? null); }} /></label><button className="button button--secondary button--small" type="button" disabled={!file || Boolean(validation) || upload.isPending} onClick={() => { if (!file || inFlight.current || validation) return; inFlight.current = true; upload.mutate(file); }}><FileUp size={14} />{upload.isPending ? "Uploading…" : "Upload attachment"}</button>{validation || upload.error ? <ErrorState variant="inline" message={<>{validation || upload.error?.message}</>}  className="form-error" /> : null}</div> : closed && canUpload ? <p className="muted">Reopen the case before uploading attachments.</p> : null}
  </>;
}
