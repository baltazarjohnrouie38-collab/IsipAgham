import React from 'react';
import { CourseDropdown, type CourseDropdownOption } from './CourseDropdown';

const BASE_FIELD_CLASS =
  'w-full rounded-[14px] bg-white/75 dark:bg-slate-950/60 backdrop-blur-md border border-white/80 dark:border-white/15 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] focus:outline-none focus:ring-4 focus:ring-[#007AFF]/20 focus:border-[#007AFF] dark:focus:border-[#3898FF] transition-all';

interface FieldWrapperProps {
  label?: string;
  hint?: string;
  error?: string;
  id?: string;
  children: React.ReactNode;
}

const FieldWrapper: React.FC<FieldWrapperProps> = ({ label, hint, error, id, children }) => (
  <div className="space-y-1.5">
    {label && (
      <label
        htmlFor={id}
        className="block text-sm font-medium text-slate-800 dark:text-slate-200"
      >
        {label}
      </label>
    )}
    {children}
    {error ? (
      <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
    ) : hint ? (
      <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>
    ) : null}
  </div>
);

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, hint, error, id, className = '', ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;
    return (
      <FieldWrapper label={label} hint={hint} error={error} id={inputId}>
        <input
          ref={ref}
          id={inputId}
          className={`min-h-[44px] ${BASE_FIELD_CLASS} ${
            error ? 'border-red-500 focus:ring-red-500/20' : ''
          } ${className}`}
          {...props}
        />
      </FieldWrapper>
    );
  }
);
Input.displayName = 'Input';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, hint, error, id, className = '', ...props }, ref) => {
    const generatedId = React.useId();
    const areaId = id || generatedId;
    return (
      <FieldWrapper label={label} hint={hint} error={error} id={areaId}>
        <textarea
          ref={ref}
          id={areaId}
          className={`${BASE_FIELD_CLASS} min-h-[110px] resize-y ${
            error ? 'border-red-500 focus:ring-red-500/20' : ''
          } ${className}`}
          {...props}
        />
      </FieldWrapper>
    );
  }
);
Textarea.displayName = 'Textarea';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  icon?: React.ReactNode;
}

function readNodeText(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(readNodeText).join('');
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return readNodeText(props.children);
  }
  return '';
}

function parseSelectChildren(
  children: React.ReactNode,
  group?: string
): CourseDropdownOption<string>[] {
  const result: CourseDropdownOption<string>[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      const fragProps = child.props as { children?: React.ReactNode };
      result.push(...parseSelectChildren(fragProps.children, group));
      return;
    }
    if (child.type === 'optgroup') {
      const grpProps = child.props as { label?: string; children?: React.ReactNode };
      result.push(...parseSelectChildren(grpProps.children, grpProps.label));
      return;
    }
    if (child.type === 'option') {
      const optProps = child.props as {
        value?: string | number;
        disabled?: boolean;
        children?: React.ReactNode;
      };
      const text = readNodeText(optProps.children).trim();
      const val = optProps.value !== undefined ? String(optProps.value) : text;
      result.push({
        value: val,
        label: text || val,
        disabled: optProps.disabled,
        group,
      });
    }
  });
  return result;
}

export const Select: React.FC<SelectProps> = ({
  label,
  hint,
  error,
  id,
  icon = null,
  className = '',
  value,
  defaultValue,
  onChange,
  disabled,
  children,
  ...props
}) => {
  const generatedId = React.useId();
  const selectId = id || generatedId;
  const options = parseSelectChildren(children);
  const currentValue =
    value !== undefined
      ? String(value)
      : defaultValue !== undefined
      ? String(defaultValue)
      : options[0]?.value ?? '';

  return (
    <CourseDropdown
      id={selectId}
      variant="field"
      icon={icon}
      label={label}
      hint={hint}
      error={error}
      disabled={disabled}
      ariaLabel={props['aria-label']}
      value={currentValue}
      options={options}
      className={className}
      onChange={(nextVal) => {
        if (!onChange) return;
        const syntheticEvent = {
          target: { value: nextVal, name: props.name },
          currentTarget: { value: nextVal, name: props.name },
        } as unknown as React.ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }}
    />
  );
};

