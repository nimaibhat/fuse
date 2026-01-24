"use client"

import { Button } from "@/components/ui/button"
import { useAuth } from "@/components/auth-provider"

export function CTASection() {
  const { openAuthModal } = useAuth()

  return (
    <section className="px-6 py-24 md:py-32">
      <div className="mx-auto max-w-4xl">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-12 md:p-16">
          {/* Gradient border effect */}
          <div className="pointer-events-none absolute inset-0 rounded-3xl border border-primary/20" />
          <div className="pointer-events-none absolute -inset-px rounded-3xl bg-gradient-to-b from-primary/5 to-transparent" />
          
          <div className="relative text-center">
            <h2 className="mb-4 font-[family-name:var(--font-geist)] text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
              Ready to build?
            </h2>
            <p className="mb-8 text-muted-foreground">
              Start designing circuits with AI today.
            </p>
            
            <Button
              size="lg"
              onClick={openAuthModal}
              className="h-12 rounded-xl bg-primary px-8 text-base font-medium text-primary-foreground shadow-[0_0_40px_rgba(34,197,94,0.3)] transition-all hover:scale-[1.02] hover:bg-primary/90 hover:shadow-[0_0_50px_rgba(34,197,94,0.4)]"
            >
              Get Started
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
