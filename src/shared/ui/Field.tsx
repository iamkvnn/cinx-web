import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/shared/lib/utils";

type FieldIds = { id: string; describedBy?: string; invalid: boolean };
const FieldContext = React.createContext<FieldIds | null>(null);

interface FieldProps {
  label: React.ReactNode;
  /** One line under the control; replaced by `error` while there is one. */
  hint?: React.ReactNode;
  error?: React.ReactNode;
  /** e.g. "120/2000", shown at the right of the label row. */
  counter?: React.ReactNode;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Label, hint, error and counter around one control. Input, Textarea and Select inside it take its id,
 * `aria-describedby` and `aria-invalid` without being told.
 */
export function Field({ label, hint, error, counter, required, className, children }: FieldProps) {
  const id = React.useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <FieldContext.Provider value={{ id, describedBy: note ? noteId : undefined, invalid: Boolean(error) }}>
      <div className={cn("grid grid-cols-1 gap-1.5", className)}>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={id} className="text-sm font-semibold text-fg">
            {label}
            {required ? <span aria-hidden className="ml-0.5 text-bad-strong">*</span> : null}
          </label>
          {counter ? <span className="text-xs tabular-nums text-fg-subtle">{counter}</span> : null}
        </div>
        {children}
        {note ? (
          <p id={noteId} role={error ? "alert" : undefined} className={cn("m-0 text-xs", error ? "font-medium text-bad-strong" : "text-fg-subtle")}>
            {note}
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  );
}

function useFieldProps<T extends { id?: string; "aria-describedby"?: string; "aria-invalid"?: React.AriaAttributes["aria-invalid"] }>(props: T): T {
  const field = React.useContext(FieldContext);
  if (!field) return props;
  return {
    ...props,
    id: props.id ?? field.id,
    "aria-describedby": props["aria-describedby"] ?? field.describedBy,
    "aria-invalid": props["aria-invalid"] ?? (field.invalid || undefined),
  };
}

const control = [
  "w-full border-0 bg-surface text-fg shadow-xs placeholder:text-fg-subtle",
  "transition-[box-shadow] duration-fast ease-standard",
  "focus:outline-none focus:ring-2 focus:ring-brand/40 focus:ring-offset-0",
  "aria-invalid:ring-2 aria-invalid:ring-bad/40",
  "disabled:cursor-not-allowed disabled:bg-soft disabled:opacity-60",
].join(" ");

type Size = "sm" | "md";
const height: Record<Size, string> = { sm: "h-8 rounded-sm px-2.5 text-sm", md: "h-10 rounded-md px-3 text-base" };

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  size?: Size;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, size = "md", ...props }, ref) => (
  <input ref={ref} className={cn(control, height[size], className)} {...useFieldProps(props)} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(control, "min-h-24 rounded-md px-3 py-2.5 text-base", className)} {...useFieldProps(props)} />
));
Textarea.displayName = "Textarea";

export interface SelectProps extends React.ComponentPropsWithoutRef<typeof SelectPrimitive.Root> {
  size?: Size;
  placeholder?: React.ReactNode;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
}

/**
 * A list to pick one value from, open list included in the app's look (Radix: arrow keys, typeahead, screen
 * readers; with `name` it also submits in a form). Options are `SelectItem`s.
 */
export function Select({ size = "md", placeholder, className, id, children, "aria-label": ariaLabel, "aria-describedby": describedBy, "aria-invalid": invalid, ...root }: SelectProps) {
  const field = useFieldProps({ id, "aria-describedby": describedBy, "aria-invalid": invalid });
  return (
    <SelectPrimitive.Root {...root}>
      <SelectPrimitive.Trigger
        aria-label={ariaLabel}
        {...field}
        className={cn(control, height[size], "inline-flex items-center justify-between gap-2 text-left data-placeholder:text-fg-subtle [&>span]:truncate", className)}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon asChild>
          <ChevronDown aria-hidden className="size-4 shrink-0 text-fg-subtle" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="z-float max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) max-w-md overflow-hidden rounded-md bg-surface font-learn text-fg shadow-lg animate-pop-in"
        >
          <SelectPrimitive.ScrollUpButton className="grid h-6 place-items-center text-fg-subtle"><ChevronUp aria-hidden className="size-4" /></SelectPrimitive.ScrollUpButton>
          <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
          <SelectPrimitive.ScrollDownButton className="grid h-6 place-items-center text-fg-subtle"><ChevronDown aria-hidden className="size-4" /></SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

export const SelectItem = React.forwardRef<React.ElementRef<typeof SelectPrimitive.Item>, React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>>(
  ({ className, children, ...props }, ref) => (
    <SelectPrimitive.Item
      ref={ref}
      className={cn(
        "relative flex min-h-9 cursor-pointer select-none items-center rounded-sm py-1.5 pl-8 pr-3 text-base outline-none",
        "data-highlighted:bg-soft data-[state=checked]:font-semibold data-disabled:pointer-events-none data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemIndicator className="absolute left-2.5 grid place-items-center">
        <Check aria-hidden className="size-4 text-brand" />
      </SelectPrimitive.ItemIndicator>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  ),
);
SelectItem.displayName = "SelectItem";

interface ChoiceProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: React.ReactNode;
  description?: React.ReactNode;
}

const box = "mt-0.5 size-4 shrink-0 border-line-strong text-brand focus:ring-2 focus:ring-brand/40 focus:ring-offset-0 disabled:opacity-50";

function Choice({ type, label, description, className, ...props }: ChoiceProps & { type: "checkbox" | "radio" }) {
  return (
    // the whole label is the target, so a 16px box still has a 24px+ hit area
    <label className={cn("flex min-h-6 cursor-pointer items-start gap-2.5 text-base text-fg has-disabled:cursor-not-allowed has-disabled:opacity-60", className)}>
      <input type={type} className={cn(box, type === "checkbox" ? "rounded-xs" : "rounded-full")} {...props} />
      <span className="grid gap-0.5">
        <span>{label}</span>
        {description ? <span className="text-sm text-fg-muted">{description}</span> : null}
      </span>
    </label>
  );
}

export const Checkbox = (props: ChoiceProps) => <Choice type="checkbox" {...props} />;
export const Radio = (props: ChoiceProps) => <Choice type="radio" {...props} />;
