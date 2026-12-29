import type { ReactNode } from "react";

// Text apni jagah par static rehta hai; ye sirf layout ka dabba hai.
export function Reveal({ children, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  return <div className={className}>{children}</div>;
}
