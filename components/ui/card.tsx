import * as React from "react"

import { cn } from "@/lib/utils"

function Card({ className, style, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "text-card-foreground flex flex-col gap-6 rounded-xl py-6 transition-all duration-300 hover:scale-[1.02] hover:shadow-2xl",
        className
      )}
      style={{
        background: 'rgba(255, 255, 255, 0.75)',
        backdropFilter: 'blur(60px)',
        WebkitBackdropFilter: 'blur(60px)',
        border: '1px solid rgba(255, 255, 255, 0.8)',
        boxShadow: '0 12px 40px rgba(0, 0, 0, 0.12), 0 2px 0 rgba(255, 255, 255, 0.95) inset, 0 -2px 0 rgba(0, 0, 0, 0.08) inset',
        borderRadius: '1.5rem',
        transition: 'all 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
        ...style
      }}
      onMouseEnter={(e) => {
        const target = e.currentTarget;
        target.style.transform = 'translateY(-8px) scale(1.02)';
        target.style.boxShadow = '0 20px 60px rgba(33, 150, 243, 0.15)';
        target.style.background = 'rgba(255, 255, 255, 0.95)';
      }}
      onMouseLeave={(e) => {
        const target = e.currentTarget;
        target.style.transform = 'translateY(0) scale(1)';
        target.style.boxShadow = '0 12px 40px rgba(0, 0, 0, 0.12), 0 2px 0 rgba(255, 255, 255, 0.95) inset, 0 -2px 0 rgba(0, 0, 0, 0.08) inset';
        target.style.background = 'rgba(255, 255, 255, 0.75)';
      }}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, gradient = false, ...props }: React.ComponentProps<"div"> & { gradient?: boolean }) {
  return (
    <div
      data-slot="card-title"
      className={cn("leading-none font-semibold", className)}
      style={gradient ? {
        background: 'linear-gradient(135deg, #2196F3, #673AB7)',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        backgroundClip: 'text',
        textShadow: '0 2px 10px rgba(33, 150, 243, 0.1)'
      } : undefined}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-6", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-6 [.border-t]:pt-6", className)}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
}
