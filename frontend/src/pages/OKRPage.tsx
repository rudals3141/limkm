import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Plus, Target, ChevronDown, ChevronRight, Link2 } from "lucide-react"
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

function KRItem({ kr, onUpdate }: { kr: OKRKeyResult; onUpdate: (id: number, data: object) => void }) {
  const [editing, setEditing] = useState(false)
  const [currentVal, setCurrentVal] = useState(String(kr.current_value ?? 0))

  return (
    <div className="flex items-center gap-2 py-1.5 border-b last:border-0">
      <div className="flex-1 text-sm">{kr.title}</div>
      {kr.target_value !== null && (
        <div className="flex items-center gap-1 text-xs">
          {editing ? (
            <>
              <Input
                className="h-6 w-20 text-xs"
                value={currentVal}
                onChange={(e) => setCurrentVal(e.target.value)}
              />
              <span>/ {kr.target_value} {kr.unit}</span>
              <Button size="sm" className="h-6 text-xs px-2" onClick={() => {
                onUpdate(kr.id, { current_value: parseFloat(currentVal) })
                setEditing(false)
              }}>저장</Button>
            </>
          ) : (
            <>
              <span
                className="cursor-pointer hover:text-primary"
                onClick={() => setEditing(true)}
                title="클릭하여 수정"
              >
                {kr.current_value ?? 0}
              </span>
              <span>/ {kr.target_value} {kr.unit}</span>
              {kr.progress !== null && (
                <span className="ml-1 text-muted-foreground">({kr.progress}%)</span>
              )}
            </>
          )}
        </div>
      )}
      <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[kr.status]}`}>
        {STATUS_LABELS[kr.status]}
      </span>
    </div>
  )
}

function ObjectiveCard({
  obj, projects, onAddChild,
}: {
  obj: OKRObjective
  projects: Project[]
  onAddChild: (parentId: number) => void
}) {
  const [expanded, setExpanded] = useState(true)
  const qc = useQueryClient()
  const { isLeader } = useAuthStore()

  const updateKR = useMutation({
    mutationFn: ({ id, data }: { id: number; data: object }) =>
      api.put(`/api/okr/key-results/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["okr"] }),
  })

  const projectName = projects.find((p) => p.id === obj.project_id)?.name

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
            </div>
            {obj.description && (
              <p className="text-xs text-muted-foreground mt-0.5">{obj.description}</p>
            )}
            <div className="text-xs text-muted-foreground mt-1">
              {obj.owner_user_name || obj.owner_team_name}
            </div>
          </div>
          {isLeader() && !obj.owner_user_id && (
            <Button
              size="sm" variant="ghost"
              className="h-7 text-xs"
              onClick={() => onAddChild(obj.id)}
            >
              <Plus size={12} className="mr-1" /> 개인 목표 추가
            </Button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="px-4 py-2">
          {/* Key Results */}
          {obj.key_results.length > 0 && (
            <div className="mb-3">
              <div className="text-xs font-medium text-muted-foreground mb-1">Key Results</div>
              {obj.key_results.map((kr) => (
                <KRItem key={kr.id} kr={kr} onUpdate={(id, data) => updateKR.mutate({ id, data })} />
              ))}
            </div>
          )}

          {/* Children (individual objectives) */}
          {obj.children.length > 0 && (
            <div className="pl-4 border-l-2 border-blue-200">
              <div className="text-xs font-medium text-muted-foreground mb-2">개인별 목표</div>
              {obj.children.map((child) => (
                <div key={child.id} className="py-2 border-b last:border-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{child.title}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${STATUS_COLORS[child.status]}`}>
                      {STATUS_LABELS[child.status]}
                    </span>
                    <span className="text-xs text-muted-foreground">{child.owner_user_name}</span>
                  </div>
                  {child.key_results.map((kr) => (
                    <KRItem key={kr.id} kr={kr} onUpdate={(id, data) => updateKR.mutate({ id, data })} />
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function OKRForm({
  quarter, parentId, projects, users, onClose, onSave,
}: {
  quarter: string
  parentId?: number
  projects: Project[]
  users: any[]
  onClose: () => void
  onSave: (data: object) => void
}) {
  const user = useAuthStore((s) => s.user)
  const [title, setTitle] = useState("")
  const [desc, setDesc] = useState("")
  const [projectId, setProjectId] = useState("")
  const [ownerId, setOwnerId] = useState(parentId ? String(user?.user_id || "") : "")
  const [isTeamObj, setIsTeamObj] = useState(!parentId)
  const [krs, setKrs] = useState<{ title: string; target_value: string; unit: string }[]>([])

  const addKR = () => setKrs([...krs, { title: "", target_value: "", unit: "" }])

  const handleSave = () => {
    onSave({
      title, description: desc,
      quarter,
      project_id: projectId ? parseInt(projectId) : null,
      parent_id: parentId || null,
      owner_user_id: !isTeamObj || parentId ? (ownerId ? parseInt(ownerId) : user?.user_id) : null,
      owner_team_id: isTeamObj && !parentId ? user?.dept_id : null,
      key_results: krs.filter((k) => k.title).map((k) => ({
        title: k.title,
        target_value: k.target_value ? parseFloat(k.target_value) : null,
        unit: k.unit || null,
      })),
    })
  }

  return (
    <div className="space-y-4">
      {!parentId && (
        <div className="flex gap-3">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="radio" checked={isTeamObj} onChange={() => setIsTeamObj(true)} />
            팀 목표
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="radio" checked={!isTeamObj} onChange={() => setIsTeamObj(false)} />
            개인 목표
          </label>
        </div>
      )}
      {(!isTeamObj || parentId) && (
        <div>
          <Label>담당자</Label>
          <Select
            className="mt-1"
            value={ownerId}
            onChange={(e) => setOwnerId(e.target.value)}
            options={users.map((u) => ({ value: u.user_id, label: u.name }))}
            placeholder="담당자 선택"
          />
        </div>
      )}
      <div>
        <Label>목표 제목 *</Label>
        <Input className="mt-1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="목표를 입력하세요" />
      </div>
      <div>
        <Label>설명</Label>
        <Textarea className="mt-1" value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} placeholder="목표 상세 설명" />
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
          <Button type="button" variant="outline" size="sm" onClick={addKR}>
            <Plus size={12} className="mr-1" /> KR 추가
          </Button>
        </div>
        {krs.map((kr, i) => (
          <div key={i} className="flex gap-2 mb-2">
            <Input
              placeholder="KR 내용"
              value={kr.title}
              onChange={(e) => setKrs(krs.map((k, j) => j === i ? { ...k, title: e.target.value } : k))}
            />
            <Input
              placeholder="목표값"
              className="w-24"
              value={kr.target_value}
              onChange={(e) => setKrs(krs.map((k, j) => j === i ? { ...k, target_value: e.target.value } : k))}
            />
            <Input
              placeholder="단위"
              className="w-16"
              value={kr.unit}
              onChange={(e) => setKrs(krs.map((k, j) => j === i ? { ...k, unit: e.target.value } : k))}
            />
          </div>
        ))}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>취소</Button>
        <Button onClick={handleSave} disabled={!title}>등록</Button>
      </DialogFooter>
    </div>
  )
}

export function OKRPage() {
  const qc = useQueryClient()
  const { isLeader } = useAuthStore()
  const [quarter, setQuarter] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}Q${Math.ceil((now.getMonth() + 1) / 3)}`
  })
  const [modalOpen, setModalOpen] = useState(false)
  const [parentId, setParentId] = useState<number | undefined>()

  const { data: objectives = [] } = useQuery<OKRObjective[]>({
    queryKey: ["okr", quarter],
    queryFn: () => api.get("/api/okr/objectives", { params: { quarter } }).then((r) => r.data),
  })

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["projects"],
    queryFn: () => api.get("/api/projects/").then((r) => r.data),
  })

  const { data: users = [] } = useQuery<any[]>({
    queryKey: ["team-users"],
    queryFn: () => api.get("/api/users/team").then((r) => r.data),
  })

  const createMut = useMutation({
    mutationFn: (data: object) => api.post("/api/okr/objectives", data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["okr"] }); setModalOpen(false) },
  })

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Target size={22} className="text-blue-600" />
          <h2 className="text-xl font-semibold">OKR 목표 관리</h2>
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={quarter}
            onChange={(e) => setQuarter(e.target.value)}
            options={QUARTERS.map((q) => ({ value: q, label: q }))}
            className="w-28"
          />
          {isLeader() && (
            <Button size="sm" onClick={() => { setParentId(undefined); setModalOpen(true) }}>
              <Plus size={16} className="mr-1" /> 목표 등록
            </Button>
          )}
        </div>
      </div>

      {objectives.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Target size={40} className="mx-auto mb-3 opacity-30" />
          {quarter} 분기의 목표가 없습니다
        </div>
      ) : (
        objectives.map((obj) => (
          <ObjectiveCard
            key={obj.id}
            obj={obj}
            projects={projects}
            onAddChild={(pid) => { setParentId(pid); setModalOpen(true) }}
          />
        ))
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{parentId ? "개인 목표 등록" : "목표 등록"} ({quarter})</DialogTitle>
          </DialogHeader>
          <OKRForm
            quarter={quarter}
            parentId={parentId}
            projects={projects}
            users={users}
            onClose={() => setModalOpen(false)}
            onSave={(data) => createMut.mutate(data)}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
