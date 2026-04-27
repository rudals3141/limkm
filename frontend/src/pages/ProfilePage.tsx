import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { useAuthStore } from "@/store/authStore"
import api from "@/lib/api"
import { User } from "lucide-react"

const ROLE_LABELS: Record<string, string> = {
  user: "일반 사용자",
  part_leader: "파트장",
  team_leader: "팀장",
  admin: "관리자",
}

export function ProfilePage() {
  const user = useAuthStore((s) => s.user)
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null)
  const [loading, setLoading] = useState(false)

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg(null)
    if (next !== confirm) { setMsg({ type: "err", text: "새 비밀번호가 일치하지 않습니다" }); return }
    if (next.length < 8) { setMsg({ type: "err", text: "비밀번호는 8자 이상이어야 합니다" }); return }
    setLoading(true)
    try {
      await api.patch("/api/users/me/password", { current_password: current, new_password: next })
      setMsg({ type: "ok", text: "비밀번호가 변경되었습니다" })
      setCurrent(""); setNext(""); setConfirm("")
    } catch (err: any) {
      setMsg({ type: "err", text: err.response?.data?.detail || "비밀번호 변경에 실패했습니다" })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-6 max-w-xl mx-auto">
      <div className="flex items-center gap-2 mb-6">
        <User size={22} className="text-blue-600" />
        <h2 className="text-xl font-semibold">프로필</h2>
      </div>

      {/* User info */}
      <Card className="mb-6">
        <CardHeader><CardTitle className="text-base">내 정보</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">이름</span>
              <div className="font-medium mt-0.5">{user?.name}</div>
            </div>
            <div>
              <span className="text-muted-foreground">사번</span>
              <div className="font-medium mt-0.5">{user?.emp_no}</div>
            </div>
            <div>
              <span className="text-muted-foreground">부서</span>
              <div className="font-medium mt-0.5">{user?.dept_name || "-"}</div>
            </div>
            <div>
              <span className="text-muted-foreground">직급</span>
              <div className="font-medium mt-0.5">{user?.position_name || "-"}</div>
            </div>
            <div>
              <span className="text-muted-foreground">권한</span>
              <div className="font-medium mt-0.5">{ROLE_LABELS[user?.role || "user"]}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Password change */}
      <Card>
        <CardHeader><CardTitle className="text-base">비밀번호 변경</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <Label htmlFor="current">현재 비밀번호</Label>
              <Input
                id="current" type="password" className="mt-1"
                value={current} onChange={(e) => setCurrent(e.target.value)} required
              />
            </div>
            <div>
              <Label htmlFor="new">새 비밀번호 (8자 이상)</Label>
              <Input
                id="new" type="password" className="mt-1"
                value={next} onChange={(e) => setNext(e.target.value)} required
              />
            </div>
            <div>
              <Label htmlFor="confirm">새 비밀번호 확인</Label>
              <Input
                id="confirm" type="password" className="mt-1"
                value={confirm} onChange={(e) => setConfirm(e.target.value)} required
              />
            </div>
            {msg && (
              <div className={`text-sm px-3 py-2 rounded-md ${msg.type === "ok" ? "bg-green-50 text-green-700" : "bg-destructive/10 text-destructive"}`}>
                {msg.text}
              </div>
            )}
            <Button type="submit" disabled={loading}>
              {loading ? "변경 중..." : "비밀번호 변경"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
