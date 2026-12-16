"use client";

import { useState } from "react";

/**
 * A table row that can unfold a second row below it. The cells and the
 * unfolded content are rendered by the server and passed in.
 */
export function ExpandableRow({ children, details, detailsLabel, colSpan }: {
  children: React.ReactNode;
  /** Content of the unfolded row; without it the row cannot unfold. */
  details?: React.ReactNode;
  detailsLabel?: string;
  colSpan: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <tr className="group relative hover:bg-slate-50">
        {children}
        <td className="px-2 py-2 text-right">
          {details && (
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
              className="relative z-10 rounded px-1.5 py-0.5 text-xs whitespace-nowrap text-slate-500 hover:bg-slate-200">
              {detailsLabel} {open ? "▴" : "▾"}
            </button>
          )}
        </td>
      </tr>
      {details && open && (
        <tr className="bg-slate-50">
          <td colSpan={colSpan} className="px-4 pb-3">{details}</td>
        </tr>
      )}
    </>
  );
}
