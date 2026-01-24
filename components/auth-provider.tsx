"use client"

import * as React from "react"
import { createContext, useContext, useState } from "react"
import { AuthModal } from "@/components/auth-modal"

interface AuthContextType {
  openAuthModal: () => void
}

const AuthContext = createContext<AuthContextType>({ openAuthModal: () => {} })

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)

  return (
    <AuthContext.Provider value={{ openAuthModal: () => setOpen(true) }}>
      {children}
      <AuthModal open={open} onOpenChange={setOpen} />
    </AuthContext.Provider>
  )
}
