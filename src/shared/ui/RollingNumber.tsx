import { cn } from "@/shared/lib/utils";

interface RollingNumberProps {
  value: number;
  /** Turns the number into its text (thousands separators, a unit); digits in it roll, the rest stands still. */
  format?: (value: number) => string;
  className?: string;
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const LINE = { height: "1lh" } as const;

/**
 * A number whose changed digits roll vertically to the new value. Columns are keyed from the right, so
 * 99 → 100 keeps the units in place. Screen readers get the final text, politely; reduced motion swaps without rolling.
 */
export function RollingNumber({ value, format = (n) => n.toLocaleString(), className }: RollingNumberProps) {
  const text = format(value);
  const chars = [...text];
  return (
    <span aria-live="polite" className={cn("inline-flex tabular-nums", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="inline-flex">
        {chars.map((char, index) => {
          const key = chars.length - index;
          if (!/\d/.test(char)) return <span key={key} className="whitespace-pre">{char}</span>;
          return (
            <span key={key} className="inline-block overflow-hidden align-bottom" style={LINE}>
              <span
                className="block transition-transform duration-slow ease-standard motion-reduce:transition-none"
                style={{ transform: `translateY(${-Number(char)}lh)` }}
              >
                {DIGITS.map((digit) => (
                  <span key={digit} className="block" style={LINE}>
                    {digit}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
