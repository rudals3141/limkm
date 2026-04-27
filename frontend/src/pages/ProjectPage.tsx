import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Plus, FolderKanban, Archive, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAuthStore } from "@/store/authStore"
import api from "@/lib/api"
import type { Project } from "@/types"

const COLORS = [
  "#6366f1", "#0ea5e9", "#10b981", "#f59e0b",
  "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6",
]

function ProjectForm({
  project, onClose, onSave,
}: {
  project?: Project
  onClose: () => void
  onSave: (data: object) => void
}) {
  const [name, setName] = useState(project?.name || "")
  const [code, setCode] = useState(project?.code || "")
  const [description, setDescription] = useState(project?.description || "")
  const [color, setColor] = useState(project?.color || COLORS[0])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>프로젝트명 *</Label>
          <Input className="mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="프로젝트명" />
        </div>
        <div>
          <Label>프로젝트 코드 *</Label>
          <Input className="mt-1" value={code} onChange={(e) => setCode(e.target.value)} placeholder="예: PROJ-001" />
        </div>
      </div>
      <div>
        <Label>설명</Label>
        <Textarea className="mt-1" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="프로젝트 설명" rows={3} />
      </div>
      <div>
        <Label>색상</Label>
        <div className="flex gap-2 mt-1">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`w-7 h-7 rounded-full border-2 transition-transform ${color === c ? "border-slate-900 scale-110" : "border-transparent"}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>취소</Button>
        <Button onClick={() => onSave({ name, code, description, color })} disabled={!name || !code}>
          {project ? "수정" : "등록"}
        </Button>
      </DialogFooter>
    </div>
  )
}

export function ProjectPage() {
  const { isLeader, isTeamLeader } = useAuthStore()
  const qc = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<Project | null>(null)
  const [statusFilter, setStatusFilter] = useState<"active" | "archived">("active")

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["projects", statusFilter],
    queryFn: () => api.get("/api/projects/", { params: { status: statusFilter } }).then((r) => r.data),
  })

  const createMut = useMutation({
    mutationFn: (data: object) => api.post("/api/projects/", data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["projects"] }); setModalOpen(false) },
  })

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: object }) => api.put(`/api/projects/${id}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["projects"] }); setModalOpen(false); setEditTarget(null) },
  })

  const archiveMut = useMutation({
    mutationFn: (id: number) => api.delete(`/api/projects/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  })

  const handleSave = (data: object) => {
    if (editTarget) {
      updateMut.mutate({ id: editTarget.id, data })
    } else {
      createMut.mutate(data)
    }
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <FolderKanban size={22} className="text-blue-600" />
          <h2 className="text-xl font-semibold">프로젝트 관리</h2>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex rounded-md border overflow-hidden text-sm">
            {(["active", "archived"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 ${statusFilter === s ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
              >
                {s === "active" ? "진행중" : "보관됨"}
              </button>
            ))}
          </div>
          {isLeader() && (
            <Button size="sm" onClick={() => { setEditTarget(null); setModalOpen(true) }}>
              <Plus size={16} className="mr-1" /> 프로젝트 등록
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map((p) => (
          <Card key={p.id} className="relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: p.color }} />
            <CardHeader className="pl-5 pb-2">
              <div className="flex items-start justify-between">
                <div>
                  <Badge variant="outline" className="text-xs mb-1">{p.code}</Badge>
                  <CardTitle className="text-base">{p.name}</CardTitle>
                </div>
                {isLeader() && (
                  <div className="flex gap-1">
                    <Button
                      variant="ghost" size="icon"
                      className="h-7 w-7"
                      onClick={() => { setEditTarget(p); setModalOpen(true) }}
                    >
                      <Pencil size={13} />
                    </Button>
                    {isTeamLeader() && p.status === "active" && (
                      <Button
                        variant="ghost" size="icon"
                        className="h-7 w-7 text-muted-foreground"
                        onClick={() => archiveMut.mutate(p.id)}
                      >
                        <Archive size={13} />
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="pl-5">
              {p.description && (
                <p className="text-sm text-muted-foreground line-clamp-2">{p.description}</p>
              )}
              <p className="text-xs text-muted-foreground mt-2">등록: {p.created_by_name}</p>
            </CardContent>
          </Card>
        ))}
        {projects.length === 0 && (
          <div className="col-span-3 text-center py-16 text-muted-foreground">
            {statusFilter === "active" ? "등록된 프로젝트가 없습니다" : "보관된 프로젝트가 없습니다"}
          </div>
        )}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editTarget ? "프로젝트 수정" : "프로젝트 등록"}</DialogTitle>
          </DialogHeader>
          <ProjectForm
            project={editTarget || undefined}
            onClose={() => setModalOpen(false)}
            onSave={handleSave}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
