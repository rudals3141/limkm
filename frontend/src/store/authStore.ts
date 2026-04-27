import { create } from "zustand"
import { persist } from "zustand/middleware"

export interface User {
  user_id: number
  emp_no: string
  name: string
  dept_id: number | null
  dept_name: string | null
  position_name: string | null
  role: "user" | "part_leader" | "team_leader" | "admin"
}

interface AuthState {
  user: User | null
  setUser: (user: User | null) => void
  isLeader: () => boolean
  isTeamLeader: () => boolean
  isAdmin: () => boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      setUser: (user) => set({ user }),
      isLeader: () => {
        const role = get().user?.role
        return ["part_leader", "team_leader", "admin"].includes(role || "")
      },
      isTeamLeader: () => {
        const role = get().user?.role
        return ["team_leader", "admin"].includes(role || "")
      },
      isAdmin: () => get().user?.role === "admin",
    }),
    { name: "auth-store" }
  )
)
