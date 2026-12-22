import type { ReactElement } from "react";

declare module "../SalarySlipModal" {
  export interface SalarySlipModalProps {
    slip: Record<string, unknown> | null;
    onClose: () => void;
    onDownloadPdf?: (slip: any) => void;
  }

  export default function SalarySlipModal(
    props: SalarySlipModalProps
  ): ReactElement | null;
}