import * as React from "react"
import { cn } from "@/lib/utils"

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-md border border-brand-champagne/30 bg-white px-3 py-2 text-base font-light text-[#211f1c] ring-offset-background file:border-0 file:bg-transparent file:text-base file:font-medium placeholder:text-brand-champagne/60 transition-colors hover:border-brand-champagne/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-champagne focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          "dark:border-white/10 dark:bg-white/5 dark:text-white dark:placeholder:text-white/35 dark:hover:border-white/20 dark:focus-visible:ring-brand-sweet-bianca/80 dark:ring-offset-[#171614]",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
