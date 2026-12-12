import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import * as React from "react"

import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md text-base whitespace-nowrap transition outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-60 aria-busy:opacity-60 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--amber)] font-bold text-[var(--navy)] hover:bg-[var(--amber-hover)]",
        secondary:
          "border border-[var(--line)] bg-white font-semibold text-[var(--navy)] hover:border-[var(--teal)]",
        /** Strong navy outline, the applicant pages' second action. */
        outline:
          "border-2 border-[var(--navy)] bg-white font-bold text-[var(--navy)] hover:bg-[#F3F7F5]",
        destructive:
          "bg-destructive font-semibold text-white hover:bg-destructive/90",
        ghost: "font-medium text-[var(--navy)] hover:bg-[var(--surface-soft)]",
        link: "font-semibold text-[var(--teal)] underline-offset-4 hover:underline",
        facebook: "bg-[#1877f2] font-semibold text-white hover:brightness-95",
      },
      size: {
        default: "px-5 py-3.5",
        sm: "px-3 py-2",
        /** 44px: page and card actions. */
        md: "h-11 px-5 text-[15px]!",
        /** 48px: form footers and decision buttons. */
        lg: "h-12 px-5 text-[15px]!",
        /** 56px: the applicant flow's main call to action. */
        xl: "h-14 px-8 text-[17px]!",
        icon: "size-11",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
)

/**
 * OPAP button.
 *
 * Variants: primary (amber), secondary (outlined white), outline (navy),
 * destructive, ghost, link (teal) and facebook.
 * Sizes: default, sm, md, lg, xl, icon.
 *
 * Usage:
 *   <Button type="submit" loading={processing}>Save</Button>
 *   <Button variant="secondary" asChild><Link href={...}>Back</Link></Button>
 */
function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    loading?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <>
          <Spinner />
          {children}
        </>
      ) : (
        children
      )}
    </Comp>
  )
}

export { Button, buttonVariants }
