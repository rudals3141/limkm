import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Plus, Target, ChevronDown, ChevronRight, Link2, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select } from "@/components/ui/select"
import { useAuthStore } from "@/store/authStore"
import api from "@/lib/api"
import type { OKRObjective, OKRKeyResult, Project } from "@/types"

const QUARTERS = ["2025Q1", "2025Q2", "2025Q3", "2025Q4", "2026Q1", "2026Q2"]

const STATUS_COLORS: Record<string, string> = {
  in_progress: "bg-blue-100 text-blue-700",
  achieved: "bg-green-100 text-green-700",
  cancelled: "bg-slate-100 text-slate-500",
}
const STATUS_LABELS: Record<string, string> = {
  in_progress: "진행중",
  achieved: "달성",
  cancelled: "취소",
}

function KRRow({ kr, onUpdate }: { kr: OKRKeyResult; onUpdate: (id: number, data: object) => void }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(String(kr.current_value ?? 0))

  return (
    <div className="flex items-center gap-2 py-1.5 border-b last:border-0 text-sm">
      <div className="flex-1">{kr.title}</div>
      {kr.target_value !== null && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          {editing ? (
            <>
              <Input className="h-6 w-20 text-xs" value={val} onChange={(e) => setVal(e.target.value)} />
              <span>/ {kr.target_value} {kr.unit}</span>
              <Button size="sm" className="h-6 text-xs px-2" onClick={() => {
                onUpdate(kr.id, { current_value: parseFloat(val) })
                setEditing(false)
              }}>저장</Button>
            </>
          ) : (
            <span className="cursor-pointer hover:text-primary" onClick={() => setEditing(true)} title="클릭하여 수정">
              {kr.current_value ?? 0} / {kr.target_value} {kr.unit}
              {kr.progress !== null && <span className="ml-1">({kr.progress}%)</span>}
            </span>
          )}
        </div>
      )}
      <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[kr.status]}`}>
        {STATUS_LABELS[kr.status]}
      </span>
    </div>
  )
}

function TeamObjectiveCard({ obj, projects, onUpdate }: {
  obj: OKRObjective
  projects: Project[]
  onUpdate: (id: number, data: object) => void
}) {
  const [expanded, setExpanded] = useState(true)
  const qc = useQueryClient()

  const updateKR = useMutation({
    mutationFn: ({ id, data }: { id: number; data: object }) =>
      api.put(`/api/okr/key-results/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["okr-team"] }),
  })

  const projectName = projects.find((p) => p.id === obj.project_id)?.name
  const childCount = obj.children.length

  return (
    <div className="border rounded-lg overflow-hidden mb-3">
      <div className="bg-slate-50 px-4 py-3">
        <div className="flex items-start gap-2">
          <button onClick={() => setExpanded(!expanded)} className="mt-0.5 text-muted-foreground">
            {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-sm">{obj.title}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[obj.status]}`}>
                {STATUS_LABELS[obj.status]}
              </span>
              {projectName && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Link2 size={11} /> {projectName}
                </span>
              )}
              {childCount > 0 && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Users size={11} /> 개인목표 {childCount}건
                </span>
              )}
            </div>
            {obj.description && (
              <p className="text-xs text-muted-foreground mt-0.5">{obj.description}</p>
            )}
          </div>
          <Button size="sm" variant="ghost" className="h-7 text-xs"
            onClick={() => onUpdate(obj.id, { status: obj.status === "achieved" ? "in_progress" : "achieved" })}>
            {obj.status === "achieved" ? "진행중으로" : "달성"}
          </Button>
        </div>
      </div>

      {expanded && obj.key_results.length > 0 && (
        <div className="px-4 py-2">
          <div className="text-xs font-medium text-muted-foreground mb-1">Key Results</div>
          {obj.key_results.map((kr) => (
            <KRRow key={kr.id} kr={kr} onUpdate={(id, data) => updateKR.mutate({ id, data })} />
          ))}
        </div>
      )}

      {expanded && obj.children.length > 0 && (
        <div className="px-4 pb-3">
          <div className="pl-4 border-l-2 border-blue-200">
            <div className="text-xs font-medium text-muted-foreground mb-1">연결된 개인 목표</div>
            {obj.children.map((child) => (
              <div key={child.id} className="py-1.5 border-b last:border-0">
                <div className="flex items-center gap-2 text-sm">
                  <span>{child.title}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded-full ${STATUS_COLORS[child.status]}`}>
                    {STATUS_LABELS[child.status]}
                  </span>
                  <span className="text-xs text-muted-foreground">{child.owner_user_name}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function TeamObjForm({ quarter, projects, onClose, onSave }: {
  quarter: string
  projects: Project[]
  onClose: () => void
  onSave: (data: object) => void
}) {
  const user = useAuthStore((s) => s.user)
  const [title, setTitle] = useState("")
  const [desc, setDesc] = useState("")
  const [projectId, setProjectId] = useState("")
  const [krs, setKrs] = useState<{ title: string; target_value: string; unit: string }[]>([])

  return (
    <div className="space-y-4">
      <div>
        <Label>목표 제목 *</Label>
        <Input className="mt-1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="팀 목표를 입력하세요" />
      </div>
      <div>
        <Label>설명</Label>
        <Textarea className="mt-1" value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} />
      </div>
      <div>
        <Label>연계 프로젝트</Label>
        <Select
          className="mt-1"
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          options={projects.filter((p) => p.status === "active").map((p) => ({ value: p.id, label: p.name }))}
          placeholder="-- 선택 안함 --"
        />
      </div>
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label>Key Results</Label>
          <Button type="button" variant="outline" size="sm"
            onClick={() => setKrs([...krs, { title: "", target_value: "", unit: "" }])}>
            <Plus size={12} className="mr-1" /> KR 추가
          </Button>
        </div>
        {krs.map((kr, i) => (
          <div key={i} className="flex gap-2 mb-2">
            <Input placeholder="KR 내용" value={kr.title}
              onChange={(e) => setKrs(krs.map((k, j) => j === i ? { ...k, title: e.target.value } : k))} />
            <Input placeholder="목표값" className="w-24" value={kr.target_value}
              onChange={(e) => setKrs(krs.map((k, j) => j === i ? { ...k, target_value: e.target.value } : k))} />
            <Input placeholder="단위" className="w-16" value={kr.unit}
              onChange={(e) => setKrs(krs.map((k, j) => j === i ? { ...k, unit: e.target.value } : k))} />
          </div>
        ))}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>취소</Button>
        <Button onClick={() => onSave({
          title, description: desc, quarter,
          project_id: projectId ? parseInt(projectId) : null,
          parent_id: null,
          owner_team_id: user?.dept_id,
          owner_user_id: null,
          key_results: krs.filter((k) => k.title).map((k) => ({
            title: k.title,
            target_value: k.target_value ? parseFloat(k.target_value) : null,
            unit: k.unit || null,
          })),
        })} disabled={!title}>등록</Button>
      </DialogFooter>
    </div>
  )
}

export function TeamOKRPage() {
  const qc = useQueryClient()
  const { isLeader } = useAuthStore()
  const [quarter, setQuarter] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}Q${Math.ceil((now.getMonth() + 1) / 3)}`
  })
  const [modalOpen, setModalOpen] = useState(false)

  const { data: objectives = [] } = useQuery<OKRObjective[]>({
    queryKey: ["okr-team", quarter],
    queryFn: () => api.get("/api/okr/objectives", {
      params: { quarter, owner_team_id: undefined },
    }).then((r) => r.data),
  })

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["projects"],
    queryFn: () => api.get("/api/projects/").then((r) => r.data),
  })

  const createMut = useMutation({
    mutationFn: (data: object) => api.post("/api/okr/objectives", data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["okr-team"] }); setModalOpen(false) },
  })

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: object }) =>
      api.put(`/api/okr/objectives/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["okr-team"] }),
  })

  // Filter: only team objectives (owner_team_id set)
  const teamObjs = objectives.filter((o) => o.owner_team_id !== null)

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Target size={22} className="text-blue-600" />
          <h2 className="text-xl font-semibold">팀/파트 목표</h2>
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={quarter}
            onChange={(e) => setQuarter(e.target.value)}
            options={QUARTERS.map((q) => ({ value: q, label: q }))}
            className="w-28"
          />
          {isLeader() && (
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus size={16} className="mr-1" /> 팀 목표 등록
            </Button>
          )}
        </div>
      </div>

      {teamObjs.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Target size={40} className="mx-auto mb-3 opacity-30" />
          {quarter} 분기의 팀 목표가 없습니다
          {isLeader() && <p className="text-sm mt-2">팀 목표를 등록해보세요</p>}
        </div>
      ) : (
        teamObjs.map((obj) => (
          <TeamObjectiveCard
            key={obj.id}
            obj={obj}
            projects={projects}
            onUpdate={(id, data) => updateMut.mutate({ id, data })}
          />
        ))
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>팀 목표 등록 ({quarter})</DialogTitle>
          </DialogHeader>
          <TeamObjForm
            quarter={quarter}
            projects={projects}
            onClose={() => setModalOpen(false)}
            onSave={(data) => createMut.mutate(data)}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
