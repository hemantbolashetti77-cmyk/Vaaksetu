import { Loader2Icon } from "lucide-react"

import { cn } from "@/lib/utils"

export interface SpinnerProps extends React.ComponentProps<"svg"> {
  size?: "sm" | "md" | "lg"
  color?: string
}

const sizeClasses = {
  sm: "size-3.5",
  md: "size-5",
  lg: "size-7",
}

function Spinner({ className, size = "sm", color, style, ...props }: SpinnerProps) {
  return (
    <Loader2Icon
      role="status"
      aria-label="Loading"
      className={cn(sizeClasses[size], "animate-spin", className)}
      style={{ ...(color ? { color } : {}), ...style }}
      {...props}
    />
  )
}

export { Spinner }
