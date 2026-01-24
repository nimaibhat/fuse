"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/components/auth-provider"

export function Navbar() {
  const { openAuthModal } = useAuth()

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="text-xl font-semibold tracking-tight text-foreground">
          Fuse
        </Link>

        <div className="flex items-center gap-8">
          <Button
            variant="outline"
            onClick={openAuthModal}
            className="rounded-xl border-primary text-primary hover:bg-primary hover:text-primary-foreground bg-transparent"
          >
            Get Started
          </Button>
        </div>
      </div>
    </nav>
  )
}
