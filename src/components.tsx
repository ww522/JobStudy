import { ArrowDown, ArrowUp, Check, Circle, CircleDashed } from "lucide-react";
import type { Status } from "./model";
import { statusNames } from "./model";

export function StatusBadge({
  status,
  small = false,
}: {
  status: Status;
  small?: boolean;
}) {
  const Icon =
    status === "ready" ? Check : status === "working" ? CircleDashed : Circle;
  return (
    <span className={`status status-${status} ${small ? "status-small" : ""}`}>
      <Icon size={small ? 12 : 14} />
      {!small && statusNames[status]}
    </span>
  );
}
export function Reorder({
  index,
  length,
  onMove,
  label,
}: {
  index: number;
  length: number;
  onMove: (direction: -1 | 1) => void;
  label: string;
}) {
  return (
    <span className="reorder">
      <button
        className="icon-button"
        disabled={index === 0}
        title={`上移${label}`}
        aria-label={`上移${label}`}
        onClick={() => onMove(-1)}
      >
        <ArrowUp size={13} />
      </button>
      <button
        className="icon-button"
        disabled={index === length - 1}
        title={`下移${label}`}
        aria-label={`下移${label}`}
        onClick={() => onMove(1)}
      >
        <ArrowDown size={13} />
      </button>
    </span>
  );
}
export function Field({
  value,
  onChange,
  label,
  placeholder,
  className = "",
  multiline = false,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
  multiline?: boolean;
}) {
  return multiline ? (
    <textarea
      className={`field ${className}`}
      aria-label={label}
      placeholder={placeholder ?? label}
      value={value}
      rows={Math.max(1, Math.ceil(value.length / 42))}
      onChange={(e) => onChange(e.target.value)}
    />
  ) : (
    <input
      className={`field ${className}`}
      aria-label={label}
      placeholder={placeholder ?? label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
