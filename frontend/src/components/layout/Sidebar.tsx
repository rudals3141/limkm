import { Link, useLocation } from "react-router-dom"
import { cn } from "@/lib/utils"
import { useAuthStore } from "@/store/authStore"
import {
  CalendarDays, FolderKanban, Target, BarChart2,
  Users, LogOut, User, ChevronRight, UserCircle,
} from "lucide-react"
import api from "@/lib/api"
import { useNavigate } from "react-router-dom"

const navItems = [
  { href: "/journal",        label: "업무일지",      icon: CalendarDays,  exact: true },
  { href: "/projects",       label: "프로젝트 관리",  icon: FolderKanban,  leaderOnly: true },
  { href: "/okr/team",       label: "팀/파트 목표",   icon: Target },
  { href: "/okr/my",         label: "개인 목표",      icon: UserCircle },
  { href: "/dashboard",      label: "내 대시보드",    icon: BarChart2 },
  { href: "/team-dashboard", label: "팀 대시보드",    icon: Users,         teamLeaderOnly: true },
]

export function Sidebar() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, setUser, isLeader, isTeamLeader } = useAuthStore()

  const handleLogout = async () => {
    try { await api.post("/api/auth/logout") } catch {}
    setUser(null)
    navigate("/login")
  }

  const roleLabel: Record<string, string> = {
    user: "일반",
    part_leader: "파트장",
    team_leader: "팀장",
    admin: "관리자",
  }

  return (
    <aside className="w-60 shrink-0 bg-slate-900 text-slate-100 flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-slate-700">
        <h1 className="text-lg font-bold text-white">업무일지</h1>
        <p className="text-xs text-slate-400 mt-0.5">Work Journal System</p>
      </div>

      {/* User info */}
      <div className="px-5 py-4 border-b border-slate-700">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-sm font-bold">
            {user?.name?.[0] || "?"}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-white truncate">{user?.name}</div>
            <div className="text-xs text-slate-400 truncate">
              {user?.dept_name} · {roleLabel[user?.role || "user"]}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-3 overflow-y-auto">
        {navItems.map(({ href, label, icon: Icon, leaderOnly, teamLeaderOnly, exact }) => {
          if (leaderOnly && !isLeader()) return null
          if (teamLeaderOnly && !isTeamLeader()) return null
          const isActive = exact
            ? location.pathname === href
            : location.pathname === href || location.pathname.startsWith(href + "/")
          return (
            <Link
              key={href}
              to={href}
              className={cn(
                "flex items-center gap-3 px-5 py-2.5 text-sm transition-colors",
                isActive
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              )}
            >
              <Icon size={18} />
              <span>{label}</span>
              {isActive && <ChevronRight size={14} className="ml-auto" />}
            </Link>
          )
        })}
      </nav>

      {/* Bottom actions */}
      <div className="border-t border-slate-700 py-2">
        <Link
          to="/profile"
          className="flex items-center gap-3 px-5 py-2.5 text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <User size={18} />
          <span>프로필 / 비밀번호</span>
        </Link>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-5 py-2.5 text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <LogOut size={18} />
          <span>로그아웃</span>
        </button>
      </div>
    </aside>
  )
}
