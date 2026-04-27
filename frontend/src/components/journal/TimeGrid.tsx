import { useCallback, useState } from "react"
import { useDragSelect, type DragSelection } from "./useDragSelect"
import { BlockEditModal } from "./BlockEditModal"
import { slotToTime, formatDate, getWeekDates, WEEKDAY_KR } from "@/lib/utils"
import type { WorkBlock, Project } from "@/types"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import api from "@/lib/api"

const SLOTS = Array.from({ length: 48 }, (_, i) => i)

interface TimeGridProps {
  referenceDate: Date
  blocks: WorkBlock[]
  projects: Project[]
  queryKey: unknown[]
}

export function TimeGrid({ referenceDate, blocks, projects, queryKey }: TimeGridProps) {
  const weekDates = getWeekDates(referenceDate)
  const qc = useQueryClient()

  const [modalState, setModalState] = useState<{
    open: boolean
    block?: WorkBlock | null
    date?: string
    startSlot?: number
    endSlot?: number
  }>({ open: false })

  const createMutation = useMutation({
    mutationFn: (data: object) => api.post("/api/journal/blocks", data).then((r) => r.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey }); setModalState({ open: false }) },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: object }) =>
      api.put(`/api/journal/blocks/${id}`, data).then((r) => r.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey }); setModalState({ open: false }) },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/api/journal/blocks/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey }); setModalState({ open: false }) },
  })

  const handleSelectionComplete = useCallback((sel: DragSelection) => {
    setModalState({ open: true, date: sel.date, startSlot: sel.startSlot, endSlot: sel.endSlot, block: null })
  }, [])

  const { onMouseDown, onMouseMove, onMouseUp, isSlotInSelection } = useDragSelect(handleSelectionComplete)

  const handleSave = (data: { project_id: number | null; title: string; memo: string }) => {
    if (modalState.block) {
      updateMutation.mutate({ id: modalState.block.id, data })
    } else {
      createMutation.mutate({
        ...data,
        block_date: modalState.date,
        start_slot: modalState.startSlot,
        end_slot: modalState.endSlot,
      })
    }
  }

  const blocksByDateSlot = new Map<string, WorkBlock[]>()
  for (const b of blocks) {
    const key = b.block_date
    if (!blocksByDateSlot.has(key)) blocksByDateSlot.set(key, [])
    blocksByDateSlot.get(key)!.push(b)
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header row */}
      <div className="flex border-b sticky top-0 bg-background z-20">
        <div className="w-[60px] shrink-0" />
        {weekDates.map((d, i) => {
          const ds = formatDate(d)
          const isToday = ds === formatDate(new Date())
          return (
            <div
              key={ds}
              className={`flex-1 text-center py-2 text-sm font-medium border-l ${isToday ? "text-blue-600" : ""}`}
            >
              <div>{WEEKDAY_KR[i]}</div>
              <div className={`text-lg leading-tight ${isToday ? "bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center mx-auto" : ""}`}>
                {d.getDate()}
              </div>
            </div>
          )
        })}
      </div>

      {/* Time slots */}
      <div
        className="flex-1 overflow-y-auto relative"
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        style={{ userSelect: "none" }}
      >
        {SLOTS.map((slot) => (
          <div key={slot} className="flex">
            {/* Time label */}
            <div className="w-[60px] shrink-0 text-right pr-2 text-xs text-muted-foreground relative" style={{ height: 30 }}>
              {slot % 2 === 0 && (
                <span className="absolute right-2 -top-2">{slotToTime(slot)}</span>
              )}
            </div>

            {/* Day columns */}
            {weekDates.map((d) => {
              const ds = formatDate(d)
              const dayBlocks = blocksByDateSlot.get(ds) || []
              const isFirst = slot === 0

              return (
                <div
                  key={ds}
                  className={`flex-1 border-l time-slot ${isSlotInSelection(ds, slot) ? "is-selecting" : ""} ${slot % 2 !== 0 ? "border-b-dashed" : ""}`}
                  data-date={ds}
                  data-slot={slot}
                  onMouseDown={onMouseDown}
                  style={{ height: 30, position: "relative" }}
                >
                  {/* Render blocks that start at this slot */}
                  {isFirst &&
                    dayBlocks.map((block) => (
                      <div
                        key={block.id}
                        className="work-block"
                        style={{
                          backgroundColor: block.project_color || "#6366f1",
                          color: "#fff",
                          top: block.start_slot * 30,
                          height: (block.end_slot - block.start_slot) * 30 - 2,
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation()
                          setModalState({ open: true, block })
                        }}
                      >
                        <div className="font-medium truncate">
                          {block.title || block.project_name || "업무"}
                        </div>
                        {(block.end_slot - block.start_slot) >= 3 && (
                          <div className="truncate opacity-80 text-xs">{block.project_name}</div>
                        )}
                      </div>
                    ))}
                </div>
              )
            })}
          </div>
        ))}
      </div>

      <BlockEditModal
        open={modalState.open}
        onClose={() => setModalState({ open: false })}
        onSave={handleSave}
        onDelete={modalState.block ? () => deleteMutation.mutate(modalState.block!.id) : undefined}
        block={modalState.block}
        date={modalState.date}
        startSlot={modalState.startSlot}
        endSlot={modalState.endSlot}
        projects={projects}
      />
    </div>
  )
}
