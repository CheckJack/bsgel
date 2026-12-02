import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-champagne focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 dark:focus-visible:ring-brand-sweet-bianca/80 dark:ring-offset-[#171614]",
  {
    variants: {
      variant: {
        default:
          "bg-brand-black text-white hover:bg-pink-900 dark:bg-pink-900 dark:text-white dark:hover:bg-brand-sweet-bianca dark:hover:text-brand-black",
        destructive:
          "bg-red-500 text-white hover:bg-red-600 dark:bg-red-600 dark:hover:bg-red-500",
        outline:
          "border border-brand-champagne/30 bg-white text-[#211f1c] hover:bg-brand-sweet-bianca/30 hover:border-brand-champagne/50 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10 dark:hover:border-white/25",
        secondary:
          "bg-brand-sweet-bianca text-brand-black hover:bg-brand-sweet-bianca/80 dark:bg-brand-sweet-bianca/20 dark:text-brand-sweet-bianca dark:hover:bg-brand-sweet-bianca/30",
        ghost:
          "text-[#211f1c] hover:bg-brand-sweet-bianca/30 dark:text-white dark:hover:bg-white/10",
        link:
          "text-brand-black underline-offset-4 hover:underline dark:text-brand-sweet-bianca",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
