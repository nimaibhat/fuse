import { MessageSquare, Activity, CheckCircle2 } from "lucide-react"

const steps = [
  {
    number: "01",
    title: "Describe your circuit",
    description: "Tell Fuse what you're building in plain English. No schematic required.",
    icon: MessageSquare,
  },
  {
    number: "02",
    title: "Watch it simulate",
    description: "Fuse generates a circuit, runs SPICE simulation, and analyzes the results.",
    icon: Activity,
  },
  {
    number: "03",
    title: "Get a working design",
    description: "The agent iterates until specs are met. Download your schematic and BOM.",
    icon: CheckCircle2,
  },
]

export function HowItWorks() {
  return (
    <section className="px-6 py-24 md:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="mb-16 text-center">
          <h2 className="mb-4 font-[family-name:var(--font-geist)] text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
            How it works
          </h2>
          <p className="text-muted-foreground">
            Three simple steps to your working circuit
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {steps.map((step) => (
            <div
              key={step.number}
              className="group rounded-2xl border border-border bg-card p-8 transition-all hover:border-muted-foreground/50 hover:shadow-[0_0_30px_rgba(34,197,94,0.1)]"
            >
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-all group-hover:bg-primary/20">
                <step.icon className="h-6 w-6" />
              </div>
              
              <span className="text-sm font-medium text-[#525252]">{step.number}</span>
              
              <h3 className="mt-2 mb-3 font-[family-name:var(--font-geist)] text-xl font-semibold text-foreground">
                {step.title}
              </h3>
              
              <p className="leading-relaxed text-muted-foreground">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
