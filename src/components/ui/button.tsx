import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-base font-bold whitespace-nowrap no-underline transition-transform disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        // peça de papel: contorno preto e sombra dura, que some ao apertar
        default:
          "border-2 border-ink bg-primary text-primary-foreground shadow-papel hover:bg-primary/90 active:translate-0.5 active:shadow-none",
        secondary:
          "border-2 border-ink bg-secondary text-secondary-foreground shadow-papel hover:bg-secondary/85 active:translate-0.5 active:shadow-none",
        outline: "border-2 border-ink bg-white text-ink hover:bg-secondary",
        ghost: "text-current hover:bg-secondary hover:text-secondary-foreground",
      },
      // 44 px de altura mínima: confortável para o dedo
      size: {
        default: "h-11 px-5",
        lg: "h-13 px-6 text-lg",
        icon: "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
