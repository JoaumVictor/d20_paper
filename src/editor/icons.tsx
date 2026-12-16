import type { SVGProps } from "react";

const I = (d: React.ReactNode) => (p: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...p}>
    {d}
  </svg>
);

export const Icons = {
  select: I(<path d="M5 3l14 8-6 2-3 6z" />),
  edittext: I(<><path d="M4 7V5h10v2M9 5v12M7 17h4" /><path d="M14 19l6-6-2-2-6 6v2z" /></>),
  text: I(<><path d="M5 6V4h14v2M12 4v16M9 20h6" /></>),
  draw: I(<path d="M3 17c3-6 5 3 8-2s4-8 7-5-2 8 3 8" />),
  highlight: I(<><path d="M9 15l-3 3h5l1-1" /><path d="M14 4l6 6-8 8-6-6z" /><path d="M3 21h18" /></>),
  whiteout: I(<><rect x="3" y="7" width="18" height="10" rx="1.5" /><path d="M7 12h10" strokeDasharray="2 2" /></>),
  rect: I(<rect x="4" y="5" width="16" height="14" rx="1.5" />),
  ellipse: I(<ellipse cx="12" cy="12" rx="8.5" ry="6.5" />),
  line: I(<path d="M5 19L19 5" />),
  arrow: I(<><path d="M5 19L19 5" /><path d="M10 5h9v9" /></>),
  image: I(<><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 17l-5-5-9 8" /></>),
  signature: I(<><path d="M3 17c2.5 0 3.5-7 6-7s.5 7 3 7 3-5 5-5 1.5 3 4 3" /><path d="M3 21h18" /></>),
  undo: I(<><path d="M9 14L4 9l5-5" /><path d="M4 9h11a5 5 0 010 10h-3" /></>),
  redo: I(<><path d="M15 14l5-5-5-5" /><path d="M20 9H9a5 5 0 000 10h3" /></>),
  trash: I(<><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>),
  copy: I(<><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3" /></>),
  front: I(<><rect x="8" y="8" width="12" height="12" rx="1.5" fill="currentColor" fillOpacity={0.15} /><path d="M16 4H5a1 1 0 00-1 1v11" /></>),
  back: I(<><rect x="4" y="4" width="12" height="12" rx="1.5" /><path d="M20 8v11a1 1 0 01-1 1H8" /></>),
  download: I(<><path d="M12 4v11M7 10l5 5 5-5" /><path d="M4 20h16" /></>),
  zoomIn: I(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4M11 8v6M8 11h6" /></>),
  zoomOut: I(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4M8 11h6" /></>),
  close: I(<path d="M6 6l12 12M18 6L6 18" />),
  bold: I(<path d="M7 5h6a3.5 3.5 0 010 7H7zM7 12h7a3.5 3.5 0 010 7H7z" />),
  italic: I(<path d="M14 5h-4M14 19h-4M14 5l-4 14" />),
};
