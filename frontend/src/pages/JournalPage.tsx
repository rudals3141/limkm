import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { format, addWeeks, subWeeks, startOfWeek, endOfWeek } from "date-fns"
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TimeGrid } from "@/components/journal/TimeGrid"
import api from "@/lib/api"
import type { WorkBlock, Project } from "@/types"

export function JournalPage() {
  const [currentDate, setCurrentDate] = useState(new Date())

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 })
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 })
  const dateFrom = format(weekStart, "yyyy-MM-dd")
  const dateTo = format(weekEnd, "yyyy-MM-dd")

  const blocksKey = ["journal-blocks", dateFrom, dateTo]

  const { data: blocks = [] } = useQuery<WorkBlock[]>({
    queryKey: blocksKey,
    queryFn: () =>
      api.get("/api/journal/blocks", { params: { date_from: dateFrom, date_to: dateTo } })
        .then((r) => r.data),
  })

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["projects"],
    queryFn: () => api.get("/api/projects/").then((r) => r.data),
  })

  const goToday = () => setCurrentDate(new Date())
  const goPrev = () => setCurrentDate((d) => subWeeks(d, 1))
  const goNext = () => setCurrentDate((d) => addWeeks(d, 1))

  const weekLabel = `${format(weekStart, "yyyy년 M월 d일")} ~ ${format(weekEnd, "M월 d일")}`

  return (
    <div className="h-screen flex flex-col">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-6 py-3 border-b bg-white shrink-0">
        <CalendarDays size={20} className="text-blue-600" />
        <h2 className="font-semibold text-lg">업무일지</h2>
        <div className="flex items-center gap-1 ml-4">
          <Button variant="ghost" size="icon" onClick={goPrev}>
            <ChevronLeft size={16} />
          </Button>
          <span className="text-sm font-medium w-56 text-center">{weekLabel}</span>
          <Button variant="ghost" size="icon" onClick={goNext}>
            <ChevronRight size={16} />
          </Button>
        </div>
        <Button variant="outline" size="sm" onClick={goToday}>오늘</Button>
        <div className="ml-auto text-xs text-muted-foreground">
          드래그하여 시간대를 선택하고 업무를 등록하세요
        </div>
      </div>

      {/* Calendar grid */}
      <div className="flex-1 overflow-hidden">
        <TimeGrid
          referenceDate={currentDate}
          blocks={blocks}
          projects={projects}
          queryKey={blocksKey}
        />
      </div>
    </div>
  )
}
