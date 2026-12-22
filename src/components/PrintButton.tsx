"use client";

import { btn } from "./ui";

export function PrintButton({ label = "Print or save as PDF" }: { label?: string }) {
  return <button type="button" className={`${btn("primary", "md")} print:hidden`} onClick={() => window.print()}>{label}</button>;
}
