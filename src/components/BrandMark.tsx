interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'w-6 h-6' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2"
        y="2"
        width="24"
        height="24"
        rx="6"
        className="fill-stone-900 dark:fill-stone-100"
      />
      <path
        d="M9.5 8.5V17.5C9.5 18.6046 10.3954 19.5 11.5 19.5H18.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        className="text-stone-50 dark:text-stone-900"
      />
      <circle
        cx="17.5"
        cy="11.5"
        r="2.5"
        className="fill-emerald-500 dark:fill-emerald-600"
      />
    </svg>
  );
}
