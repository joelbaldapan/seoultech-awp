import type { LucideIcon } from 'lucide-react';

export interface Segment<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  disabled?: boolean;
  /** Shown on hover when the option is disabled, to say why. */
  title?: string;
}

interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  options: readonly Segment<T>[];
  onChange(value: T): void;
}

/** A small set of mutually exclusive buttons, for switching how a list is shown. */
export function SegmentedControl<T extends string>({ label, value, options, onChange }: SegmentedControlProps<T>) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(({ value: option, label: text, icon: Icon, disabled, title }) => (
        <button
          key={option}
          type="button"
          className="segmented__option"
          aria-pressed={option === value}
          disabled={disabled}
          title={title}
          onClick={() => onChange(option)}
        >
          {Icon && <Icon size={14} aria-hidden="true" />}
          {text}
        </button>
      ))}
    </div>
  );
}
