import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns"
import { BarChart2, Clock } from "lucide-react"
import { PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuthStore } from "@/store/authStore"
import api from "@/lib/api"

type Period = "this_month" | "last_month" | "this_week"

function getPeriod(period: Period): { from: string; to: string; label: string } {
  const now = new Date()
  if (period === "this_month") {
    return {
      from: format(startOfMonth(now), "yyyy-MM-dd"),
      to: format(endOfMonth(now), "yyyy-MM-dd"),
      label: format(now, "yyyy년 M월"),
    }
  }
  if (period === "last_month") {
    const prev = subMonths(now, 1)
    return {
      from: format(startOfMonth(prev), "yyyy-MM-dd"),
      to: format(endOfMonth(prev), "yyyy-MM-dd"),
      label: format(prev, "yyyy년 M월"),
    }
  }
  // this_week
  const day = now.getDay()
  const mon = new Date(now)
  mon.setDate(now.getDate() - (day === 0 ? 6 : day - 1))
  const sun = new Date(mon)
  sun.setDate(mon.getDate() + 6)
  return {
    from: format(mon, "yyyy-MM-dd"),
    to: format(sun, "yyyy-MM-dd"),
    label: `${format(mon, "M/d")} ~ ${format(sun, "M/d")}`,
  }
}

export function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const [period, setPeriod] = useState<Period>("this_month")
  const { from, to, label } = getPeriod(period)

  const { data } = useQuery({
    queryKey: ["dashboard-me", from, to],
    queryFn: () => api.get("/api/dashboard/me", { params: { date_from: from, date_to: to } }).then((r) => r.data),
  })

  const byProject = data?.by_project || []

  // Daily bar chart data
  const dailyData = Object.entries(data?.daily || {}).map(([date, items]: [string, any]) => ({
    date: date.slice(5),
    ...Object.fromEntries((items as any[]).map((i: any) => [i.project, i.hours])),
  }))
  const projectNames = [...new Set(byProject.map((p: any) => p.project_name))]

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <BarChart2 size={22} className="text-blue-600" />
          <h2 className="text-xl font-semibold">내 대시보드</h2>
          <span className="text-muted-foreground text-sm">— {user?.name}</span>
        </div>
        <div className="flex gap-1 border rounded-md overflow-hidden text-sm">
          {([
            ["this_week", "이번 주"],
            ["this_month", "이번 달"],
            ["last_month", "지난 달"],
          ] as [Period, string][]).map(([v, l]) => (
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

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
              <Clock size={14} /> 총 업무 시간
            </div>
            <div className="text-3xl font-bold">{data?.total_hours?.toFixed(1) || 0}<span className="text-lg font-normal ml-1">h</span></div>
            <div className="text-xs text-muted-foreground">{label}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-sm text-muted-foreground mb-1">등록 업무 수</div>
            <div className="text-3xl font-bold">{byProject.length}<span className="text-lg font-normal ml-1">개 프로젝트</span></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-sm text-muted-foreground mb-1">주요 업무</div>
            <div className="text-base font-semibold truncate">
              {byProject[0]?.project_name || "-"}
            </div>
            {byProject[0] && (
              <div className="text-xs text-muted-foreground">{byProject[0].percentage}% 비중</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Pie Chart */}
        <Card>
          <CardHeader><CardTitle className="text-base">프로젝트별 리소스 배분</CardTitle></CardHeader>
          <CardContent>
            {byProject.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={byProject}
                    dataKey="hours"
                    nameKey="project_name"
                    cx="50%" cy="45%"
                    outerRadius={90}
                    label={({ name, percentage }: any) => `${name} ${percentage}%`}
                    labelLine={false}
                  >
                    {byProject.map((p: any, i: number) => (
                      <Cell key={i} fill={p.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: any) => `${v.toFixed(1)}h`} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[280px] flex items-center justify-center text-muted-foreground text-sm">데이터 없음</div>
            )}
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardHeader><CardTitle className="text-base">상세 내역</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {byProject.map((p: any) => (
                <div key={p.project_id || "none"}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="text-sm font-medium">{p.project_name}</span>
                    </div>
                    <span className="text-sm text-muted-foreground">{p.hours.toFixed(1)}h ({p.percentage}%)</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${p.percentage}%`, backgroundColor: p.color }}
                    />
                  </div>
                </div>
              ))}
              {byProject.length === 0 && (
                <div className="text-sm text-muted-foreground text-center py-8">업무 데이터가 없습니다</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Daily Bar Chart */}
      {dailyData.length > 0 && (
        <Card className="mt-6">
          <CardHeader><CardTitle className="text-base">일별 업무 현황</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={dailyData} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit="h" />
                <Tooltip />
                {projectNames.slice(0, 8).map((name) => (
                  <Bar key={String(name)} dataKey={String(name)} stackId="a"
                    fill={byProject.find((p: any) => p.project_name === name)?.color || "#6366f1"}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
