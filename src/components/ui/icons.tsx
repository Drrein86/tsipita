import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const defaults: IconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

export const BagIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M6 7h12l-1 13H7L6 7Z" />
    <path d="M9 7V5.5a3 3 0 0 1 6 0V7" />
  </svg>
);

export const MenuIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M4 7h16M4 12h16M4 17h10" />
  </svg>
);

export const CloseIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const PlusIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const MinusIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M5 12h14" />
  </svg>
);

export const TrashIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M4 7h16M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7" />
    <path d="M6.5 7l.9 12.2a.9.9 0 0 0 .9.8h7.4a.9.9 0 0 0 .9-.8L17.5 7" />
  </svg>
);

export const EditIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
    <path d="m13.5 6.5 4 4" />
  </svg>
);

export const CheckIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M5 12.5 9.5 17 19 7" />
  </svg>
);

export const PhoneIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M5 4h3.4l1.6 4-2 1.4a11 11 0 0 0 5.6 5.6L15 13l4 1.6V18a2 2 0 0 1-2.2 2A14.5 14.5 0 0 1 4 6.2A2 2 0 0 1 5 4Z" />
  </svg>
);

export const ChatIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M5 6.5A3.5 3.5 0 0 1 8.5 3h7A3.5 3.5 0 0 1 19 6.5v6a3.5 3.5 0 0 1-3.5 3.5H11l-4 3.2V16H8.5A3.5 3.5 0 0 1 5 12.5v-6Z" />
  </svg>
);

export const PinIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" />
    <circle cx="12" cy="10" r="2.6" />
  </svg>
);

export const ClockIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

export const ArrowIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M14 6l-6 6 6 6" />
  </svg>
);

export const ChevronDownIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M6 9.5 12 15l6-5.5" />
  </svg>
);

export const InstagramIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17" cy="7" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const TiktokIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M14 3.5c.4 2.6 2 4.2 4.6 4.5v3c-1.8.1-3.4-.4-4.6-1.4v6.1a5.6 5.6 0 1 1-5.6-5.6c.3 0 .6 0 .9.1v3.1a2.5 2.5 0 1 0 1.7 2.4V3.5H14Z" />
  </svg>
);

export const WazeIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M12 4c4.4 0 7.5 2.9 7.5 6.6 0 4.6-4.1 7.2-8.2 7.2-.7 0-1.4-.1-2-.2-.7.8-1.8 1.4-3.1 1.4.5-.8.7-1.6.6-2.3A6.7 6.7 0 0 1 4.5 11C4.5 7 7.8 4 12 4Z" />
    <path d="M9.5 10h.01M14.5 10h.01" strokeWidth="2.2" />
  </svg>
);

export const SearchIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </svg>
);

export const CardIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
    <path d="M3 10h18M6.5 15h4" />
  </svg>
);

export const CashIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <rect x="3" y="6" width="18" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.8" />
    <path d="M6.2 9.2h.01M17.8 14.8h.01" strokeWidth="2.2" />
  </svg>
);

export const DeliveryIcon = (props: IconProps) => (
  <svg {...defaults} {...props}>
    <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
    <circle cx="7" cy="18" r="1.8" />
    <circle cx="17" cy="18" r="1.8" />
  </svg>
);
