import React from 'react';
import { 
  Pencil, 
  Trash2, 
  ChevronLeft, 
  ChevronRight,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import GDSelect, { type GDSelectOption } from './GDSelect';

/* 1. Main Card Container */
export function WizardTableCard({ 
  children, 
  className = '', 
  dataName 
}: { 
  children: React.ReactNode; 
  className?: string; 
  dataName?: string;
}) {
  return (
    <div 
      className={`vc-academic-content-card flex flex-col w-full bg-white dark:bg-slate-900 rounded-[12px] border border-[#e2e8f0] dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden ${className}`}
      data-name={dataName}
    >
      {children}
    </div>
  );
}

/* 2. Card Header: Title & Top Action Bar */
export function WizardCardHeader({
  icon,
  title,
  subtitle,
  actions,
  className = '',
  dataName = 'Header: Title & Top Action Bar',
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  dataName?: string;
}) {
  return (
    <div 
      className={`border-[#f1f5f9] dark:border-slate-800 border-b relative shrink-0 w-full ${className}`} 
      data-name={dataName}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-[25px] pt-[24px] px-[24px]">
        {/* Left: Title & Subtitle */}
        <div className="flex gap-[14px] items-center min-w-0">
          <div className="flex flex-col items-start min-w-0">
            <h2 className="text-[#0f172a] dark:text-white text-[18px] font-bold leading-[24.75px] m-0">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[#64748b] dark:text-slate-400 text-[12px] leading-[16px] m-0">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Right: Actions */}
        {actions && (
          <div className="flex flex-wrap gap-[10px] items-center shrink-0">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}

/* 3. Action Buttons */
export function WizardActionButton({
  children,
  onClick,
  disabled = false,
  active = false,
  badge,
  className = '',
  title,
  type = 'button',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  active?: boolean;
  badge?: React.ReactNode;
  className?: string;
  title?: string;
  type?: 'button' | 'submit' | 'reset';
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={`bg-white dark:bg-slate-800 border ${
        active 
          ? 'border-[#2563eb] text-[#2563eb] dark:border-blue-500 dark:text-blue-400' 
          : 'border-[#e2e8f0] dark:border-slate-700 text-[#475569] dark:text-slate-300'
      } flex gap-[8px] items-center px-[13px] py-[9px] rounded-[8px] text-[12px] hover:bg-slate-50 dark:hover:bg-slate-700/50 transition cursor-pointer disabled:opacity-40 select-none ${className}`}
    >
      {children}
      {badge !== undefined && badge !== null && (
        <span className="bg-[#2563eb] text-white rounded-full px-1.5 py-0.2 text-[10px] font-semibold">
          {badge}
        </span>
      )}
    </button>
  );
}

export function WizardPrimaryButton({
  children,
  onClick,
  disabled = false,
  className = '',
  title,
  type = 'button',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  title?: string;
  type?: 'button' | 'submit' | 'reset';
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={`bg-[#16a34a] hover:bg-[#15803d] text-white shadow-[0px_1px_1px_rgba(22,163,74,0.3)] flex gap-[6px] items-center px-[16px] py-[8px] rounded-[8px] text-[12px] font-bold transition cursor-pointer disabled:opacity-50 select-none ${className}`}
    >
      {children}
    </button>
  );
}

export function WizardIconButton({
  children,
  onClick,
  disabled = false,
  ariaLabel,
  title,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  ariaLabel?: string;
  title?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title={title || ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className={`bg-white dark:bg-slate-800 border border-[#e2e8f0] dark:border-slate-700 p-[9px] rounded-[8px] text-[#475569] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition cursor-pointer disabled:opacity-40 select-none flex items-center justify-center ${className}`}
    >
      {children}
    </button>
  );
}

export function WizardFiltersButton({
  active = false,
  badge,
  onClick,
  disabled = false,
  className = '',
}: {
  active?: boolean;
  badge?: number;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <WizardActionButton
      active={active}
      disabled={disabled}
      onClick={onClick}
      badge={badge && badge > 0 ? badge : undefined}
      className={className}
    >
      <SlidersHorizontal size={14} className="text-[#475569] dark:text-slate-300" />
      <span>Filters</span>
    </WizardActionButton>
  );
}

export function WizardRefreshButton({
  ariaLabel = 'Refresh',
  loading = false,
  disabled = false,
  onClick,
  className = '',
}: {
  ariaLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <WizardIconButton
      ariaLabel={ariaLabel}
      disabled={disabled || loading}
      onClick={onClick}
      className={className}
    >
      <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
    </WizardIconButton>
  );
}

/* 4. Filter & Search Controls Bar */
export function WizardFilterBar({
  children,
  className = '',
  columns = 3,
  clearAction,
}: {
  children: React.ReactNode;
  className?: string;
  columns?: 1 | 2 | 3 | 4 | 5;
  clearAction?: React.ReactNode;
}) {
  const colClass = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 md:grid-cols-2',
    3: 'grid-cols-1 md:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
    5: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5',
  }[columns];

  return (
    <div 
      className={`bg-[rgba(248,250,252,0.5)] dark:bg-slate-800/30 border-[#f1f5f9] dark:border-slate-800 border-b w-full ${className}`} 
      data-name="Filter & Search Controls Bar"
    >
      <div className={`grid ${colClass} gap-[16px] items-start pb-[17px] pt-[16px] px-[24px]`}>
        {children}
      </div>
      {clearAction && (
        <div className="px-[24px] pb-[16px] pt-0">
          {clearAction}
        </div>
      )}
    </div>
  );
}

export function WizardFilterField({
  label,
  children,
  className = '',
  htmlFor,
}: {
  label?: string;
  children: React.ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={`flex flex-col gap-[6px] items-start w-full min-w-0 ${className}`}>
      {label && (
        <label htmlFor={htmlFor} className="text-[#475569] dark:text-slate-400 text-[12px] font-normal leading-[16px]">
          {label}
        </label>
      )}
      {children}
    </div>
  );
}

export function WizardFilterInput({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`bg-white dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-700 rounded-[8px] px-[13px] py-[9px] w-full min-h-[38px] text-[12px] text-[#0f172a] dark:text-white placeholder-[#94a3b8] outline-none ring-0 focus:outline-none focus:ring-1 focus:ring-[#2563eb]/20 focus:border-[#2563eb] dark:focus:border-blue-500 shadow-[0px_1px_2px_0px_rgba(0,0,0,0.02)] transition leading-[16px] appearance-none [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none ${className}`}
    />
  );
}

function extractSelectOptions(children: React.ReactNode): GDSelectOption[] {
  const options: GDSelectOption[] = [];
  React.Children.forEach(children, child => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      options.push(...extractSelectOptions((child.props as { children?: React.ReactNode }).children));
      return;
    }
    if (child.type === 'option') {
      const props = child.props as React.OptionHTMLAttributes<HTMLOptionElement>;
      const label = Array.isArray(props.children)
        ? props.children.join('')
        : String(props.children ?? '');
      const value = props.value !== undefined ? String(props.value) : label;
      options.push({ value, label });
    }
  });
  return options;
}

export function WizardFilterSelect({
  className = '',
  wrapperClassName = 'w-full',
  children,
  value,
  defaultValue,
  onChange,
  disabled,
  id,
  name,
  'aria-label': ariaLabel,
}: React.SelectHTMLAttributes<HTMLSelectElement> & { wrapperClassName?: string }) {
  const options = extractSelectOptions(children);
  const placeholder = options[0]?.label || 'Select';
  return (
    <div className={wrapperClassName}>
      <GDSelect
        id={id}
        name={name}
        value={value !== undefined ? String(value) : undefined}
        defaultValue={defaultValue !== undefined ? String(defaultValue) : undefined}
        placeholder={placeholder}
        options={options}
        disabled={disabled}
        ariaLabel={ariaLabel}
        className={className}
        onChange={next =>
          onChange?.({
            target: { value: next },
            currentTarget: { value: next },
          } as React.ChangeEvent<HTMLSelectElement>)
        }
      />
    </div>
  );
}

/* 5. Data Table */
export function WizardTable({
  children,
  minWidth = 760,
  className = '',
  dataName,
  ariaLabel,
}: {
  children: React.ReactNode;
  minWidth?: number | string;
  className?: string;
  dataName?: string;
  ariaLabel?: string;
}) {
  return (
    <div className="w-full overflow-x-auto" data-name={dataName}>
      <table 
        aria-label={ariaLabel}
        className={`vc-wizard-table w-full text-left border-collapse text-[13px] text-[#0f172a] dark:text-slate-100 ${className}`} 
        style={{ minWidth: typeof minWidth === 'number' ? `${minWidth}px` : minWidth }}
      >
        {children}
      </table>
    </div>
  );
}

export function WizardTableHeader({
  headers,
  className = '',
}: {
  headers: (React.ReactNode | { label: React.ReactNode; className?: string })[];
  className?: string;
}) {
  return (
    <thead>
      <tr className={`bg-[#eff6ff] dark:bg-blue-950/35 border-b border-[#e2e8f0] dark:border-slate-800 ${className}`}>
        {headers.map((h, i) => {
          const isObj = typeof h === 'object' && h !== null && 'label' in (h as any);
          const label = isObj ? (h as any).label : h;
          const itemClass = isObj ? (h as any).className || '' : '';
          return (
            <th
              key={i}
              scope="col"
              className={`px-[14px] py-[12px] text-[#0f172a] dark:text-slate-50 text-[14px] font-bold whitespace-nowrap ${itemClass}`}
            >
              {label}
            </th>
          );
        })}
      </tr>
    </thead>
  );
}

export function WizardTableRow({
  children,
  className = '',
  onClick,
  selected = false,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  selected?: boolean;
}) {
  return (
    <tr
      onClick={onClick}
      className={`border-b border-[#f1f5f9] dark:border-slate-800 last:border-b-0 transition ${
        selected 
          ? 'bg-blue-50/60 dark:bg-blue-950/30' 
          : 'hover:bg-[rgba(248,250,252,0.6)] dark:hover:bg-slate-800/45'
      } ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {children}
    </tr>
  );
}

export function WizardTableCell({
  children,
  className = '',
  colSpan,
}: {
  children?: React.ReactNode;
  className?: string;
  colSpan?: number;
}) {
  return (
    <td colSpan={colSpan} className={`px-[14px] py-[14px] text-[13px] align-middle ${className}`}>
      {children}
    </td>
  );
}

/* 6. Status Pill Badge */
export function WizardStatusBadge({
  active,
  activeLabel = 'Active',
  inactiveLabel = 'Inactive',
  tone,
  className = '',
}: {
  active: boolean;
  activeLabel?: string;
  inactiveLabel?: string;
  tone?: 'success' | 'warning' | 'neutral';
  className?: string;
}) {
  const resolvedTone = tone ?? (active ? 'success' : 'neutral');
  const label = active ? activeLabel : inactiveLabel;
  const toneClass =
    resolvedTone === 'success'
      ? 'bg-[#ecfdf5] dark:bg-emerald-950/40 border-[rgba(167,243,208,0.5)] dark:border-emerald-800/60 text-[#047857] dark:text-emerald-400'
      : resolvedTone === 'warning'
      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-400'
      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400';

  return (
    <span className={`inline-flex items-center px-[11px] py-[3px] rounded-full text-[11px] font-normal leading-[16px] border whitespace-nowrap ${toneClass} ${className}`}>
      {label}
    </span>
  );
}

/* 7. Action Icons (Edit / Delete / Custom) */
export function WizardActionIcon({
  type,
  icon,
  onClick,
  title,
  disabled = false,
  className = '',
}: {
  type: 'edit' | 'delete' | 'custom';
  icon?: React.ReactNode;
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
  disabled?: boolean;
  className?: string;
}) {
  if (type === 'edit') {
    return (
      <button
        type="button"
        aria-label={title || 'Edit'}
        title={title || 'Edit'}
        disabled={disabled}
        onClick={onClick}
        className={`p-1.5 text-slate-500 hover:text-[#2563eb] hover:bg-blue-50 dark:hover:bg-slate-700 rounded transition cursor-pointer disabled:opacity-40 ${className}`}
      >
        <Pencil size={15} />
      </button>
    );
  }
  if (type === 'delete') {
    return (
      <button
        type="button"
        aria-label={title || 'Delete'}
        title={title || 'Delete'}
        disabled={disabled}
        onClick={onClick}
        className={`p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition cursor-pointer disabled:opacity-40 ${className}`}
      >
        <Trash2 size={15} />
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-label={title}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`p-1.5 text-slate-500 hover:text-[#2563eb] hover:bg-blue-50 dark:hover:bg-slate-700 rounded transition cursor-pointer disabled:opacity-40 ${className}`}
    >
      {icon}
    </button>
  );
}

/* 8. Table Empty & Loading States */
export function WizardTableEmpty({
  message,
  colSpan = 6,
  className = '',
}: {
  message: string;
  colSpan?: number;
  className?: string;
}) {
  return (
    <tr>
      <td
        colSpan={colSpan}
        className={`px-[24px] py-[48px] text-center text-slate-400 dark:text-slate-500 text-[12px] ${className}`}
      >
        {message}
      </td>
    </tr>
  );
}

export function WizardTableLoading({
  message = 'Loading records…',
  colSpan = 6,
}: {
  message?: string;
  colSpan?: number;
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-[24px] py-[48px] text-center text-slate-500 dark:text-slate-400 text-[12px]">
        <div className="flex items-center justify-center gap-2">
          <RefreshCw size={15} className="animate-spin text-[#2563eb]" />
          <span>{message}</span>
        </div>
      </td>
    </tr>
  );
}

/* 9. Table Footer with Count and Pagination */
export function WizardTableFooter({
  totalCount,
  page = 0,
  pageSize = 10,
  entityName = 'entries',
  onPrevPage,
  onNextPage,
  className = '',
}: {
  totalCount: number;
  page?: number;
  pageSize?: number;
  entityName?: string;
  onPrevPage?: () => void;
  onNextPage?: () => void;
  className?: string;
}) {
  const start = totalCount === 0 ? 0 : page * pageSize + 1;
  const end = Math.min((page + 1) * pageSize, totalCount);
  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <div
      className={`border-[#f1f5f9] dark:border-slate-800 border-t w-full px-[24px] py-[16px] flex flex-col sm:flex-row items-center justify-between gap-3 ${className}`}
      data-name="Table Count Footer"
    >
      <p className="text-[#2563eb] dark:text-blue-400 text-[12px] font-normal leading-[16px] m-0">
        Showing {start} to {end} of {totalCount} {entityName}
      </p>

      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 0}
            onClick={onPrevPage}
            className="p-1.5 rounded border border-[#e2e8f0] dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer text-[12px]"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="text-[12px] text-slate-500 px-2">
            Page {page + 1} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={onNextPage}
            className="p-1.5 rounded border border-[#e2e8f0] dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer text-[12px]"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

/* 10. High-level Declarative Table */
export interface WizardTableColumn<T> {
  header: React.ReactNode;
  key?: string;
  className?: string;
  headerClassName?: string;
  render?: (row: T, index: number) => React.ReactNode;
}

export function WizardDataTable<T extends { id?: string | number }>({
  columns,
  data,
  minWidth = 760,
  emptyMessage = 'No records found.',
  loading = false,
  loadingMessage = 'Loading records…',
  onRowClick,
  selectedId,
  dataName,
}: {
  columns: WizardTableColumn<T>[];
  data: T[];
  minWidth?: number | string;
  emptyMessage?: string;
  loading?: boolean;
  loadingMessage?: string;
  onRowClick?: (row: T) => void;
  selectedId?: string | number;
  dataName?: string;
}) {
  return (
    <WizardTable minWidth={minWidth} dataName={dataName}>
      <WizardTableHeader
        headers={columns.map(c => ({ label: c.header, className: c.headerClassName }))}
      />
      <tbody>
        {loading ? (
          <WizardTableLoading message={loadingMessage} colSpan={columns.length} />
        ) : data.length === 0 ? (
          <WizardTableEmpty message={emptyMessage} colSpan={columns.length} />
        ) : (
          data.map((row, i) => (
            <WizardTableRow
              key={row.id ?? i}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              selected={selectedId !== undefined && row.id === selectedId}
            >
              {columns.map((col, j) => (
                <WizardTableCell key={j} className={col.className}>
                  {col.render
                    ? col.render(row, i)
                    : col.key
                    ? (row as any)[col.key]
                    : null}
                </WizardTableCell>
              ))}
            </WizardTableRow>
          ))
        )}
      </tbody>
    </WizardTable>
  );
}

