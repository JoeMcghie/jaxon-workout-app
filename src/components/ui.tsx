import { useEffect, useState, type ReactNode } from 'react';
import { IconChevronLeft, IconChevronRight } from './icons';

export function NavBar({
  title,
  back,
  backLabel = 'Back',
  left,
  right,
}: {
  title?: string;
  back?: () => void;
  backLabel?: string;
  left?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="navbar">
      <div className="navbar-row">
        <div className="navbar-left">
          {back ? (
            <button className="navbtn" onClick={back}>
              <IconChevronLeft /> {backLabel}
            </button>
          ) : (
            left
          )}
        </div>
        <div className="navbar-title">{title}</div>
        <div className="navbar-right">{right}</div>
      </div>
    </div>
  );
}

export function Section({ title, action, footer, children }: { title?: ReactNode; action?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <div className="section">
      {(title || action) && (
        <div className="section-title">
          <span>{title}</span>
          {action}
        </div>
      )}
      <div className="group">{children}</div>
      {footer && <div className="section-footer">{footer}</div>}
    </div>
  );
}

export function Row({
  title,
  subtitle,
  value,
  left,
  right,
  onClick,
  chevron,
  danger,
  accent,
  wrap,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  value?: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  onClick?: () => void;
  chevron?: boolean;
  danger?: boolean;
  accent?: boolean;
  wrap?: boolean;
}) {
  const cls = `row${danger ? ' danger' : ''}${accent ? ' accent' : ''}`;
  const inner = (
    <>
      {left}
      <div className="row-main">
        <div className={`row-title${wrap ? ' wrap' : ''}`}>{title}</div>
        {subtitle && <div className="row-sub">{subtitle}</div>}
      </div>
      {value !== undefined && <div className="row-value">{value}</div>}
      {right}
      {chevron && <IconChevronRight className="chev" />}
    </>
  );
  return onClick ? (
    <button className={cls} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <label className="switch" aria-label={label}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span />
    </label>
  );
}

export function ToggleRow({ title, subtitle, checked, onChange }: { title: string; subtitle?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <Row title={title} subtitle={subtitle} wrap right={<Toggle checked={checked} onChange={onChange} label={title} />} />;
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="segmented">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({
  options,
  value,
  onToggle,
  wrap,
}: {
  options: { value: T; label: string }[];
  value: T[];
  onToggle: (v: T) => void;
  wrap?: boolean;
}) {
  return (
    <div className={`chips${wrap ? ' wrap' : ''}`}>
      {options.map((o) => (
        <button key={o.value} className={`chip${value.includes(o.value) ? ' on' : ''}`} onClick={() => onToggle(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 9999,
  format = (v) => String(v),
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format?: (v: number) => string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  return (
    <div className="stepper">
      <button onClick={() => onChange(clamp(value - step))} aria-label="Less">
        −
      </button>
      <span className="val">{format(value)}</span>
      <button onClick={() => onChange(clamp(value + step))} aria-label="More">
        +
      </button>
    </div>
  );
}

export function StepperRow(props: { title: string; subtitle?: string } & Parameters<typeof Stepper>[0]) {
  const { title, subtitle, ...rest } = props;
  return <Row title={title} subtitle={subtitle} right={<Stepper {...rest} />} />;
}

/** 1–5 tap scale for check-ins. */
export function Scale({ value, onChange, low, high, count = 5 }: { value: number; onChange: (v: number) => void; low: string; high: string; count?: number }) {
  return (
    <div>
      <div className="scale">
        {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
          <button key={n} className={n === value ? 'on' : ''} onClick={() => onChange(n)}>
            {n}
          </button>
        ))}
      </div>
      <div className="scale-labels">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </div>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  left,
  right,
  tall,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  left?: ReactNode;
  right?: ReactNode;
  tall?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className={`sheet${tall ? ' tall' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          <div className="navbar-left">
            {left ?? (
              <button className="navbtn" onClick={onClose}>
                Cancel
              </button>
            )}
          </div>
          <div className="navbar-title">{title}</div>
          <div className="navbar-right">{right}</div>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Warnings({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="pad mt-s">
      {items.map((w) => (
        <div className="warning" key={w}>
          <span>⚠︎</span>
          <span>{w}</span>
        </div>
      ))}
    </div>
  );
}

/** A number input that allows decimals and empty values. */
export function NumInput({
  value,
  onChange,
  placeholder,
  className,
  decimal,
  ariaLabel,
}: {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  placeholder?: string;
  className?: string;
  decimal?: boolean;
  ariaLabel?: string;
}) {
  const [text, setText] = useState(value == null ? '' : String(value));
  useEffect(() => {
    // Follow outside changes (e.g. a pre-filled weight) without fighting the user's typing.
    const parsed = text === '' ? undefined : Number(text);
    if (parsed !== value) setText(value == null ? '' : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      className={className}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        let raw = e.target.value.replace(',', '.').replace(decimal ? /[^0-9.]/g : /[^0-9]/g, '');
        const firstDot = raw.indexOf('.');
        if (firstDot >= 0) raw = raw.slice(0, firstDot + 1) + raw.slice(firstDot + 1).replace(/\./g, '');
        setText(raw);
        if (raw === '' || raw === '.') return onChange(undefined);
        const n = Number(raw);
        if (!Number.isNaN(n)) onChange(n);
      }}
    />
  );
}
