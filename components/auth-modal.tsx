"use client"

import * as React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type AuthView = "signup" | "login"

interface AuthModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AuthModal({ open, onOpenChange }: AuthModalProps) {
  const router = useRouter()
  const [view, setView] = useState<AuthView>("signup")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const resetState = () => {
    setEmail("")
    setPassword("")
    setMessage("")
    setError("")
  }

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    setMessage("")

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) {
      setError(error.message)
    } else {
      setMessage("Check your email for a confirmation link!")
    }
    setLoading(false)
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    setMessage("")

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setError(error.message)
    } else {
      onOpenChange(false)
      resetState()
      router.push("/dashboard")
    }
    setLoading(false)
  }

  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })
  }

  const switchView = (newView: AuthView) => {
    setView(newView)
    setError("")
    setMessage("")
  }

  return (
    <Dialog open={open} onOpenChange={(o) => {
      onOpenChange(o)
      if (!o) {
        resetState()
        setView("signup")
      }
    }}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader className="text-center sm:text-center">
          <DialogTitle className="font-[family-name:var(--font-geist)] text-2xl font-semibold text-foreground">
            {view === "signup" ? "Welcome!" : "Welcome back!"}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {view === "signup"
              ? "Create an account to start building circuits with AI."
              : "Log in to your account."}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleLogin}
            className="h-12 w-full rounded-xl border-border bg-background text-foreground hover:bg-border hover:text-foreground"
          >
            <svg className="mr-2 h-5 w-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Continue with Google
          </Button>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-card px-3 text-muted-foreground">or</span>
            </div>
          </div>
        </div>

        <form onSubmit={view === "signup" ? handleSignup : handleLogin} className="space-y-4">
          <div className="space-y-3">
            <Input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-12 rounded-xl border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:ring-primary"
            />
            <Input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="h-12 rounded-xl border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:ring-primary"
            />
          </div>

          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}
          {message && (
            <p className="text-sm text-primary">{message}</p>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="h-12 w-full rounded-xl bg-primary text-base font-medium text-primary-foreground shadow-[0_0_40px_rgba(34,197,94,0.3)] transition-all hover:bg-primary/90 hover:shadow-[0_0_50px_rgba(34,197,94,0.4)]"
          >
            {loading
              ? "Loading..."
              : view === "signup"
                ? "Continue with email"
                : "Log in"}
          </Button>
        </form>

        <div className="mt-2 text-center text-sm text-muted-foreground">
          {view === "signup" ? (
            <>
              Have an account?{" "}
              <button
                type="button"
                onClick={() => switchView("login")}
                className="font-medium text-primary hover:underline"
              >
                Log In
              </button>
            </>
          ) : (
            <>
              Don&apos;t have an account?{" "}
              <button
                type="button"
                onClick={() => switchView("signup")}
                className="font-medium text-primary hover:underline"
              >
                Sign Up
              </button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
