import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileWarning,
  Info,
  XCircle,
} from 'lucide-react';
import { getStatusLabel, getStatusTone } from '../lib/domain.ts';

interface StatusTextProps {
  status: string;
  className?: string;
  showIcon?: boolean;
}

export function StatusText({ status, className = '', showIcon = true }: StatusTextProps) {
  const tone = getStatusTone(status);
  const label = getStatusLabel(status);

  const colorClass =
    tone === 'positive'
      ? 'text-[#14532D]'
      : tone === 'warning'
        ? 'text-[#92400E]'
        : tone === 'danger'
          ? 'text-[#8B1A16]'
          : tone === 'info'
            ? 'text-[#0369A1]'
            : 'text-[#475569]';

  const Icon =
    tone === 'positive'
      ? CheckCircle2
      : tone === 'danger'
        ? XCircle
        : tone === 'warning'
          ? status === 'correction_required' || status === 'documents_pending'
            ? FileWarning
            : Clock
          : tone === 'info'
            ? Info
            : AlertCircle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${colorClass} ${className}`}>
      {showIcon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}
