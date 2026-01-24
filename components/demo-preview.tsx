"use client"

export function DemoPreview() {
  return (
    <section className="px-6 pb-24 md:pb-32">
      <div className="mx-auto max-w-5xl">
        <div className="animate-float animate-pulse-glow overflow-hidden rounded-3xl border border-border bg-card p-1">
          <div className="overflow-hidden rounded-2xl bg-[#0f0f0f]">
            {/* Window Header */}
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full bg-[#ff5f57]" />
                <div className="h-3 w-3 rounded-full bg-[#febc2e]" />
                <div className="h-3 w-3 rounded-full bg-[#28c840]" />
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                <span className="text-xs text-primary">Agent running...</span>
              </div>
            </div>

            {/* Content Area */}
            <div className="grid md:grid-cols-2">
              {/* Left Panel - Chat */}
              <div className="border-r border-border p-6">
                <div className="space-y-4">
                  {/* User Message */}
                  <div className="flex justify-end">
                    <div className="max-w-[280px] rounded-2xl rounded-br-md bg-primary/20 px-4 py-3">
                      <p className="text-sm text-foreground">
                        Design a 5V to 3.3V regulator for an ESP32
                      </p>
                    </div>
                  </div>

                  {/* Agent Response */}
                  <div className="flex justify-start">
                    <div className="max-w-[300px] rounded-2xl rounded-bl-md border border-border bg-card px-4 py-3">
                      <p className="text-sm text-muted-foreground">
                        I'll design a linear regulator circuit using the AMS1117-3.3. 
                        This will provide stable 3.3V output for your ESP32...
                      </p>
                      <div className="mt-3 flex items-center gap-2">
                        <div className="h-1 w-1 rounded-full bg-primary animate-pulse" />
                        <div className="h-1 w-1 rounded-full bg-primary animate-pulse [animation-delay:150ms]" />
                        <div className="h-1 w-1 rounded-full bg-primary animate-pulse [animation-delay:300ms]" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Panel - Circuit & Graph */}
              <div className="flex flex-col">
                {/* Circuit Schematic Area */}
                <div className="flex-1 border-b border-border p-6">
                  <div className="flex h-full items-center justify-center">
                    <svg
                      className="h-32 w-full max-w-[280px] text-muted-foreground"
                      viewBox="0 0 280 100"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    >
                      {/* Input line */}
                      <line x1="20" y1="30" x2="60" y2="30" />
                      <text x="20" y="20" className="fill-primary text-[10px]" stroke="none">5V</text>
                      
                      {/* Input capacitor */}
                      <line x1="60" y1="20" x2="60" y2="40" />
                      <line x1="55" y1="20" x2="65" y2="20" />
                      <line x1="55" y1="40" x2="65" y2="40" />
                      <line x1="60" y1="40" x2="60" y2="70" />
                      
                      {/* Regulator box */}
                      <rect x="90" y="15" width="80" height="30" rx="4" className="fill-card" />
                      <text x="105" y="35" className="fill-foreground text-[9px]" stroke="none">AMS1117</text>
                      <line x1="60" y1="30" x2="90" y2="30" />
                      <line x1="170" y1="30" x2="200" y2="30" />
                      <line x1="130" y1="45" x2="130" y2="70" />
                      
                      {/* Output capacitor */}
                      <line x1="200" y1="20" x2="200" y2="40" />
                      <line x1="195" y1="20" x2="205" y2="20" />
                      <line x1="195" y1="40" x2="205" y2="40" />
                      <line x1="200" y1="40" x2="200" y2="70" />
                      
                      {/* Output line */}
                      <line x1="200" y1="30" x2="260" y2="30" />
                      <text x="240" y="20" className="fill-primary text-[10px]" stroke="none">3.3V</text>
                      
                      {/* Ground line */}
                      <line x1="60" y1="70" x2="200" y2="70" />
                      <line x1="120" y1="75" x2="140" y2="75" />
                      <line x1="125" y1="80" x2="135" y2="80" />
                      <line x1="128" y1="85" x2="132" y2="85" />
                    </svg>
                  </div>
                </div>

                {/* Waveform Graph Area */}
                <div className="p-6">
                  <div className="flex h-24 items-end gap-0.5">
                    {Array.from({ length: 40 }).map((_, i) => {
                      const height = Math.sin(i * 0.3) * 20 + 50 + Math.cos(i * 1.7) * 5
                      return (
                        <div
                          key={i}
                          className="flex-1 rounded-t bg-primary/60"
                          style={{ height: `${height}%` }}
                        />
                      )
                    })}
                  </div>
                  <div className="mt-2 flex justify-between text-xs text-[#525252]">
                    <span>0ms</span>
                    <span>Vout: 3.31V (stable)</span>
                    <span>100ms</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
