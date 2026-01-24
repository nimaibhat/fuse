"use client"

import { Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/components/auth-provider"

export function HeroSection() {
  const { openAuthModal } = useAuth()

  return (
    <section className="px-6 pt-32 pb-20 md:pt-40 md:pb-28">
      <div className="mx-auto max-w-4xl text-center">
        <div className="mb-6 inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
          <span className="mr-2 h-1.5 w-1.5 rounded-full bg-primary" />
          Now in beta
        </div>

        <h1 className="mb-6 text-balance font-[family-name:var(--font-geist)] text-4xl font-semibold leading-tight tracking-tight text-foreground md:text-6xl md:leading-tight">
          From idea to working circuit in seconds
        </h1>

        <p className="mx-auto mb-10 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground md:text-xl">
          Fuse is an AI agent that designs, simulates, and debugs circuits automatically. 
          Describe what you need, and watch it build.
        </p>

        <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Button
            size="lg"
            onClick={openAuthModal}
            className="h-12 rounded-xl bg-primary px-6 text-base font-medium text-primary-foreground shadow-[0_0_40px_rgba(34,197,94,0.3)] transition-all hover:scale-[1.02] hover:bg-primary/90 hover:shadow-[0_0_50px_rgba(34,197,94,0.4)]"
          >
            Get Started - it&apos;s free
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="h-12 rounded-xl border-border bg-transparent px-6 text-base font-medium text-foreground transition-all hover:scale-[1.02] hover:border-muted-foreground hover:bg-card"
          >
            <Play className="mr-2 h-4 w-4" />
            Watch demo
          </Button>
        </div>

        <p className="mt-6 text-sm text-[#525252]">
          No credit card required · Works with KiCad & LTspice
        </p>
      </div>
    </section>
  )
}
