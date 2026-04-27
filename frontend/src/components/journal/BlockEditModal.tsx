import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select } from "@/components/ui/select"
import { slotToTime, slotDuration } from "@/lib/utils"
import type { Project, WorkBlock } from "@/types"

interface BlockEditModalProps {
  open: boolean
  onClose: () => void
  onSave: (data: { project_id: number | null; title: string; memo: string }) => void
  onDelete?: () => void
  block?: WorkBlock | null  // for editing existing
  date?: string
  startSlot?: number
  endSlot?: number
  projects: Project[]
}

export function BlockEditModal({
  open, onClose, onSave, onDelete,
  block, date, startSlot, endSlot, projects,
}: BlockEditModalProps) {
  const isEdit = !!block
  const displayDate = block?.block_date || date || ""
  const displayStart = block?.start_slot ?? startSlot ?? 0
  const displayEnd = block?.end_slot ?? endSlot ?? 1

  const [projectId, setProjectId] = useState<string>(
    block?.project_id?.toString() || ""
  )
  const [title, setTitle] = useState(block?.title || "")
  const [memo, setMemo] = useState(block?.memo || "")

  const handleSave = () => {
    onSave({
      project_id: projectId ? parseInt(projectId) : null,
      title,
      memo,
    })
  }

  const projectOptions = projects
    .filter((p) => p.status === "active")
    .map((p) => ({ value: p.id, label: `[${p.code}] ${p.name}` }))

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="w-[480px]">
        <DialogHeader>
          <DialogTitle>{isEdit ? "업무 수정" : "업무 등록"}</DialogTitle>
          <div className="text-sm text-muted-foreground mt-1">
            {displayDate} &nbsp;
            <span className="font-medium text-foreground">
              {slotToTime(displayStart)} ~ {slotToTime(displayEnd)}
            </span>
            &nbsp;({slotDuration(displayStart, displayEnd)})
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="project">업무 구분 (프로젝트)</Label>
            <Select
              id="project"
              className="mt-1"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              options={projectOptions}
              placeholder="-- 미분류 --"
            />
          </div>

          <div>
            <Label htmlFor="title">업무 제목</Label>
            <Input
              id="title"
              className="mt-1"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="업무 제목을 입력하세요"
            />
          </div>

          <div>
            <Label htmlFor="memo">상세 내용</Label>
            <Textarea
              id="memo"
              className="mt-1"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="업무 상세 내용을 입력하세요"
              rows={4}
            />
          </div>
        </div>

        <DialogFooter>
          {isEdit && onDelete && (
            <Button variant="destructive" size="sm" onClick={onDelete}>
              삭제
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>취소</Button>
          <Button onClick={handleSave}>저장</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
