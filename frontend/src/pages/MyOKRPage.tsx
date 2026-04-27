import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Plus, UserCircle, ChevronDown, ChevronRight, Link2 } from "lucide-react"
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
      <div className="flex-1 text-muted-foreground">{kr.title}</div>
      {kr.target_value !== null && (
        <div className="flex items-center gap-1 text-xs">
          {editing ? (
            <>
              <Input className="h-6 w-20 text-xs" value={val} onChange={(e) => setVal(e.target.value)} />
              <span className="text-muted-foreground">/ {kr.target_value} {kr.unit}</span>
              <Button size="sm" className="h-6 text-xs px-2" onClick={() => {
                onUpdate(kr.id, { current_value: parseFloat(val) })
                setEditing(false)
              }}>저장</Button>
            </>
          ) : (
            <span className="cursor-pointer hover:text-primary text-muted-foreground" onClick={() => setEditing(true)} title="클릭하여 수정">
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

// 개인 목표 카드 (팀 목표 하위)
function MyObjectiveCard({ obj, onUpdateKR, onUpdateStatus }: {
  obj: OKRObjective
  onUpdateKR: (id: number, data: object) => void
  onUpdateStatus: (id: number, status: string) => void
}) {
  const [expanded, setExpanded] = useState(true)

  return (
    <div className="border rounded-md mb-2 overflow-hidden">
      <div className="flex items-start gap-2 px-3 py-2.5 bg-white">
        <button onClick={() => setExpanded(!expanded)} className="mt-0.5 text-muted-foreground">
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium">{obj.title}</span>
            <span className={`text-xs px-1.5 py-0.5 rounded-full ${STATUS_COLORS[obj.status]}`}>
              {STATUS_LABELS[obj.status]}
            </span>
          </div>
          {obj.description && <p className="text-xs text-muted-foreground mt-0.5">{obj.description}</p>}
        </div>
        <Button size="sm" variant="ghost" className="h-6 text-xs shrink-0"
          onClick={() => onUpdateStatus(obj.id, obj.status === "achieved" ? "in_progress" : "achieved")}>
          {obj.status === "achieved" ? "진행중으로" : "달성 처리"}
        </Button>
      </div>
      {expanded && obj.key_results.length > 0 && (
        <div className="px-3 py-2 bg-slate-50/50">
          {obj.key_results.map((kr) => (
            <KRRow key={kr.id} kr={kr} onUpdate={onUpdateKR} />
          ))}
        </div>
      )}
    </div>
  )
}

// 팀 목표 섹션 (헤더 + 내 개인 목표들)
function TeamSection({ teamObj, projects, onAddMyObj, onUpdateKR, onUpdateStatus }: {
  teamObj: OKRObjective
  projects: Project[]
  onAddMyObj: (parentId: number, quarter: string) => void
  onUpdateKR: (id: number, data: object) => void
  onUpdateStatus: (id: number, status: string) => void
}) {
  const [expanded, setExpanded] = useState(true)
  const projectName = projects.find((p) => p.id === teamObj.project_id)?.name

  return (
    <div className="mb-5">
      {/* 팀 목표 헤더 (읽기 전용) */}
      <div className="flex items-center gap-2 px-4 py-3 bg-slate-100 rounded-lg border border-slate-200 mb-2 cursor-pointer"
        onClick={() => setExpanded(!expanded)}>
        {expanded ? <ChevronDown size={16} className="text-slate-500" /> : <ChevronRight size={16} className="text-slate-500" />}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-slate-700">[팀 목표]</span>
            <span className="text-sm font-medium">{teamObj.title}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[teamObj.status]}`}>
              {STATUS_LABELS[teamObj.status]}
            </span>
            {projectName && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Link2 size={10} /> {projectName}
              </span>
            )}
          </div>
          {teamObj.description && <p className="text-xs text-muted-foreground mt-0.5 ml-0">{teamObj.description}</p>}
        </div>
        <span className="text-xs text-muted-foreground shrink-0">
          내 목표 {teamObj.children.length}건
        </span>
      </div>

      {expanded && (
        <div className="pl-5 border-l-2 border-blue-200 ml-2">
          {/* 팀 목표 KR (읽기 전용) */}
          {teamObj.key_results.length > 0 && (
            <div className="mb-3 px-3 py-2 bg-blue-50/50 rounded-md">
              <div className="text-xs font-medium text-blue-600 mb-1">팀 Key Results</div>
              {teamObj.key_results.map((kr) => (
                <div key={kr.id} className="flex items-center gap-2 py-1 text-xs text-slate-600 border-b last:border-0">
                  <span className="flex-1">{kr.title}</span>
                  {kr.target_value !== null && (
                    <span>{kr.current_value ?? 0} / {kr.target_value} {kr.unit}
                      {kr.progress !== null && <span className="ml-1 text-muted-foreground">({kr.progress}%)</span>}
                    </span>
                  )}
                  <span className={`px-1.5 py-0.5 rounded-full ${STATUS_COLORS[kr.status]}`}>
                    {STATUS_LABELS[kr.status]}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* 내 개인 목표들 */}
          {teamObj.children.length > 0 ? (
            teamObj.children.map((child) => (
              <MyObjectiveCard
                key={child.id}
                obj={child}
                onUpdateKR={onUpdateKR}
                onUpdateStatus={onUpdateStatus}
              />
            ))
          ) : (
            <p className="text-xs text-muted-foreground py-2">이 팀 목표에 연결된 내 개인 목표가 없습니다.</p>
          )}

          <Button
            variant="outline" size="sm"
            className="mt-1 h-7 text-xs border-dashed"
            onClick={() => onAddMyObj(teamObj.id, teamObj.quarter)}>
            <Plus size={12} className="mr-1" /> 이 목표에 내 개인 목표 추가
          </Button>
        </div>
      )}
    </div>
  )
}

// 개인 목표 등록 폼
function MyObjForm({ parentId, quarter, projects, onClose, onSave }: {
  parentId: number | null
  quarter: string
  projects: Project[]
  onClose: () => void
  onSave: (data: object) => void
}) {
  const [title, setTitle] = useState("")
  const [desc, setDesc] = useState("")
  const [projectId, setProjectId] = useState("")
  const [krs, setKrs] = useState<{ title: string; target_value: string; unit: string }[]>([])

  return (
    <div className="space-y-4">
      <div>
        <Label>목표 제목 *</Label>
        <Input className="mt-1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="개인 목표를 입력하세요" />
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
          parent_id: parentId,
          owner_user_id: null, // 백엔드에서 current_user.user_id로 설정됨
          owner_team_id: null,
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

export function MyOKRPage() {
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const [quarter, setQuarter] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}Q${Math.ceil((now.getMonth() + 1) / 3)}`
  })
  const [modal, setModal] = useState<{ open: boolean; parentId: number | null; quarter: string } | null>(null)

  const { data: teamObjs = [] } = useQuery<OKRObjective[]>({
    queryKey: ["okr-my", quarter],
    queryFn: () => api.get("/api/okr/my-objectives", { params: { quarter } }).then((r) => r.data),
  })

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["projects"],
    queryFn: () => api.get("/api/projects/").then((r) => r.data),
  })

  const createMut = useMutation({
    mutationFn: (data: object) => api.post("/api/okr/objectives", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["okr-my"] })
      setModal(null)
    },
  })

  const updateKR = useMutation({
    mutationFn: ({ id, data }: { id: number; data: object }) =>
      api.put(`/api/okr/key-results/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["okr-my"] }),
  })

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      api.put(`/api/okr/objectives/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["okr-my"] }),
  })

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <UserCircle size={22} className="text-indigo-600" />
          <div>
            <h2 className="text-xl font-semibold">개인 목표</h2>
            <p className="text-xs text-muted-foreground">{user?.name} · {user?.dept_name}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={quarter}
            onChange={(e) => setQuarter(e.target.value)}
            options={QUARTERS.map((q) => ({ value: q, label: q }))}
            className="w-28"
          />
        </div>
      </div>

      {teamObjs.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <UserCircle size={40} className="mx-auto mb-3 opacity-30" />
          <p>{quarter} 분기 팀 목표가 없거나 아직 등록되지 않았습니다.</p>
          <p className="text-sm mt-1">팀장/파트장이 팀 목표를 먼저 등록해야 합니다.</p>
        </div>
      ) : (
        teamObjs.map((teamObj) => (
          <TeamSection
            key={teamObj.id}
            teamObj={teamObj}
            projects={projects}
            onAddMyObj={(parentId, q) => setModal({ open: true, parentId, quarter: q })}
            onUpdateKR={(id, data) => updateKR.mutate({ id, data })}
            onUpdateStatus={(id, status) => updateStatus.mutate({ id, status })}
          />
        ))
      )}

      <Dialog open={!!modal?.open} onOpenChange={(open) => !open && setModal(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>개인 목표 등록 ({modal?.quarter})</DialogTitle>
          </DialogHeader>
          {modal && (
            <MyObjForm
              parentId={modal.parentId}
              quarter={modal.quarter}
              projects={projects}
              onClose={() => setModal(null)}
              onSave={(data) => createMut.mutate(data)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
