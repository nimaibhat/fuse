import { RefreshCw, Plug, FileText, Lightbulb } from "lucide-react"

export function FeaturesGrid() {
  return (
    <section className="px-6 py-24 md:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="mb-16 text-center">
          <h2 className="mb-4 font-[family-name:var(--font-geist)] text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
            Built for real engineers
          </h2>
          <p className="text-muted-foreground">
            Everything you need to go from concept to production
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Large card spanning 2 columns */}
          <div className="group rounded-2xl border border-border bg-card p-8 transition-all hover:border-muted-foreground/50 hover:shadow-[0_0_30px_rgba(34,197,94,0.1)] md:col-span-2">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <RefreshCw className="h-6 w-6" />
            </div>
            <h3 className="mb-3 font-[family-name:var(--font-geist)] text-xl font-semibold text-foreground">
              Closes the loop automatically
            </h3>
            <p className="mb-8 max-w-2xl leading-relaxed text-muted-foreground">
              Fuse doesn't just generate — it validates. The agent runs simulations, checks against your specs, 
              and iterates until everything works.
            </p>
            
            {/* Iteration cycle visualization */}
            <div className="flex flex-wrap items-center justify-center gap-3 md:gap-4">
              {["Design", "Simulate", "Analyze", "Fix", "Repeat"].map((step, i) => (
                <div key={step} className="flex items-center">
                  <div className="rounded-lg border border-border bg-background px-4 py-2">
                    <span className="text-sm font-medium text-foreground">{step}</span>
                  </div>
                  {i < 4 && (
                    <svg className="mx-2 h-4 w-4 text-primary md:mx-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M5 12h14M12 5l7 7-7 7" />
                    </svg>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Works with your tools */}
          <div className="group rounded-2xl border border-border bg-card p-8 transition-all hover:border-muted-foreground/50 hover:shadow-[0_0_30px_rgba(34,197,94,0.1)]">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Plug className="h-6 w-6" />
            </div>
            <h3 className="mb-3 font-[family-name:var(--font-geist)] text-xl font-semibold text-foreground">
              Works with your tools
            </h3>
            <p className="mb-6 leading-relaxed text-muted-foreground">
              Export to the tools you already use. Native support for industry-standard formats.
            </p>
            <div className="flex flex-wrap gap-3">
              {["KiCad", "LTspice", "ngspice"].map((tool) => (
                <span
                  key={tool}
                  className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-muted-foreground"
                >
                  {tool}
                </span>
              ))}
            </div>
          </div>

          {/* Understands datasheets */}
          <div className="group rounded-2xl border border-border bg-card p-8 transition-all hover:border-muted-foreground/50 hover:shadow-[0_0_30px_rgba(34,197,94,0.1)]">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FileText className="h-6 w-6" />
            </div>
            <h3 className="mb-3 font-[family-name:var(--font-geist)] text-xl font-semibold text-foreground">
              Understands datasheets
            </h3>
            <p className="leading-relaxed text-muted-foreground">
              Upload any component datasheet. Fuse extracts specs, application circuits, and design rules automatically.
            </p>
          </div>

          {/* Explains the physics */}
          <div className="group rounded-2xl border border-border bg-card p-8 transition-all hover:border-muted-foreground/50 hover:shadow-[0_0_30px_rgba(34,197,94,0.1)] md:col-span-2">
            <div className="flex flex-col gap-6 md:flex-row md:items-start">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Lightbulb className="h-6 w-6" />
              </div>
              <div>
                <h3 className="mb-3 font-[family-name:var(--font-geist)] text-xl font-semibold text-foreground">
                  Explains the physics
                </h3>
                <p className="max-w-2xl leading-relaxed text-muted-foreground">
                  Not just what to fix, but why. Fuse provides detailed explanations of circuit behavior, 
                  helping you learn as you build. Understand the trade-offs and make informed decisions.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
