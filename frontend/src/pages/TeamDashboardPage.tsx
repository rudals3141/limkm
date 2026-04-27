import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns"
import { Users, ChevronDown, ChevronRight } from "lucide-react"
import { PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import api from "@/lib/api"

type Period = "this_month" | "last_month"

function getPeriod(p: Period) {
  const now = new Date()
  if (p === "this_month") {
    return { from: format(startOfMonth(now), "yyyy-MM-dd"), to: format(endOfMonth(now), "yyyy-MM-dd"), label: format(now, "yyyy년 M월") }
  }
  const prev = subMonths(now, 1)
  return { from: format(startOfMonth(prev), "yyyy-MM-dd"), to: format(endOfMonth(prev), "yyyy-MM-dd"), label: format(prev, "yyyy년 M월") }
}

function MemberRow({ member }: { member: any }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <div className="border rounded-lg mb-2 overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/50 text-left"
      >
        {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        <div className="font-medium text-sm">{member.user.name}</div>
        <div className="text-xs text-muted-foreground">{member.user.position_name}</div>
        <div className="ml-auto text-sm font-medium">{member.total_hours.toFixed(1)}h</div>
      </button>
      {expanded && (
        <div className="px-10 pb-4">
          <div className="space-y-2 mt-2">
            {member.by_project.map((p: any, i: number) => (
              <div key={i}>
                <div className="flex justify-between text-xs mb-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: p.color }} />
                    {p.project_name}
                  </div>
                  <span>{p.hours.toFixed(1)}h ({p.percentage}%)</span>
                </div>
                <div className="h-1.5 bg-muted rounded-full">
                  <div className="h-full rounded-full" style={{ width: `${p.percentage}%`, backgroundColor: p.color }} />
                </div>
              </div>
            ))}
            {member.by_project.length === 0 && (
              <div className="text-xs text-muted-foreground">업무 데이터 없음</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function TeamDashboardPage() {
  const [period, setPeriod] = useState<Period>("this_month")
  const { from, to, label } = getPeriod(period)

  const { data } = useQuery({
    queryKey: ["dashboard-team", from, to],
    queryFn: () => api.get("/api/dashboard/team", { params: { date_from: from, date_to: to } }).then((r) => r.data),
  })

  const byProject = data?.by_project || []
  const members = data?.members || []

  const memberBarData = members.map((m: any) => ({
    name: m.user.name,
    hours: m.total_hours,
  }))

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Users size={22} className="text-blue-600" />
          <h2 className="text-xl font-semibold">팀 대시보드</h2>
          {data?.team_name && <span className="text-muted-foreground text-sm">— {data.team_name}</span>}
        </div>
        <div className="flex gap-1 border rounded-md overflow-hidden text-sm">
          {([["this_month", "이번 달"], ["last_month", "지난 달"]] as [Period, string][]).map(([v, l]) => (
            <button
              key={v}
              onClick={() => setPeriod(v)}
              className={`px-3 py-1.5 ${period === v ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-5">
            <div className="text-sm text-muted-foreground mb-1">팀 총 업무 시간</div>
            <div className="text-3xl font-bold">{data?.total_hours?.toFixed(1) || 0}<span className="text-lg font-normal ml-1">h</span></div>
            <div className="text-xs text-muted-foreground">{label}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-sm text-muted-foreground mb-1">팀원 수</div>
            <div className="text-3xl font-bold">{data?.member_count || 0}<span className="text-lg font-normal ml-1">명</span></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-sm text-muted-foreground mb-1">인당 평균</div>
            <div className="text-3xl font-bold">
              {data?.member_count ? ((data?.total_hours || 0) / data.member_count).toFixed(1) : 0}
              <span className="text-lg font-normal ml-1">h</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-6 mb-6">
        {/* Team Pie */}
        <Card>
          <CardHeader><CardTitle className="text-base">팀 프로젝트별 리소스</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={byProject}
                  dataKey="hours"
                  nameKey="project_name"
                  cx="50%" cy="45%"
                  outerRadius={85}
                  label={({ name, percentage }: any) => `${name} ${percentage}%`}
                  labelLine={false}
                >
                  {byProject.map((p: any, i: number) => <Cell key={i} fill={p.color} />)}
                </Pie>
                <Tooltip formatter={(v: any) => `${v.toFixed(1)}h`} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Member Bar */}
        <Card>
          <CardHeader><CardTitle className="text-base">팀원별 업무 시간</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={memberBarData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} unit="h" />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={60} />
                <Tooltip formatter={(v: any) => `${v.toFixed(1)}h`} />
                <Bar dataKey="hours" fill="#6366f1" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Member detail list */}
      <div>
        <h3 className="text-base font-semibold mb-3">팀원별 상세</h3>
        {members.map((m: any) => <MemberRow key={m.user.user_id} member={m} />)}
      </div>
    </div>
  )
}
