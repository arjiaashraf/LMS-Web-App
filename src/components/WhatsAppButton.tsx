import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { apiFetch } from "../services/api";

export type ShareKind = "invoice" | "reminder" | "salary" | "payroll";

type Props = {
  kind: ShareKind;
  id: number;
  label?: string;
};

async function downloadPdf(url: string, name: string) {
  const response = await fetch(url);
  if (!response.ok) return;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await response.blob());
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

// Student / teacher ki WhatsApp chat kholta hai, PDF link message mein likha hota hai
// aur PDF file bhi download ho jati hai taake chat mein attach ki ja sake.
export default function WhatsAppButton({ kind, id, label = "WhatsApp" }: Props) {
  const [busy, setBusy] = useState(false);

  const open = async () => {
    // Window click ke waqt hi kholni parti hai, warna popup block hota hai.
    const chat = window.open("", "_blank");
    if (chat) chat.opener = null;
    setBusy(true);
    try {
      const response = await apiFetch(`/api/admin/whatsapp-share/${kind}/${id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "WhatsApp link nahi ban saka.");
      if (!data.waUrl) {
        throw new Error(
          `${data.name} ka sahi WhatsApp number save nahi hai. Country code ke sath save karein, jaise +923001234567.`
        );
      }
      if (chat) chat.location.href = data.waUrl;
      else window.location.href = data.waUrl;
      await downloadPdf(data.pdfUrl, `${kind}-${id}.pdf`).catch(() => undefined);
    } catch (error) {
      chat?.close();
      alert(error instanceof Error ? error.message : "Server error.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void open()}
      disabled={busy}
      title="WhatsApp chat kholein (PDF ke sath)"
      className="inline-flex items-center gap-1 rounded bg-[#128c4a] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#0f7a40] disabled:opacity-50"
    >
      <MessageCircle size={13} />
      {busy ? "Opening..." : label}
    </button>
  );
}
