export interface WorkBlock {
  id: number
  user_id: number
  user_name?: string
  project_id: number | null
  project_name: string | null
  project_color: string | null
  block_date: string
  start_slot: number
  end_slot: number
  title: string | null
  memo: string | null
}

export interface Project {
  id: number
  name: string
  code: string
  description: string | null
  team_id: number | null
  color: string
  status: "active" | "archived"
  created_by: number
  created_by_name: string | null
  created_at: string
}

export interface OKRKeyResult {
  id: number
  objective_id: number
  title: string
  target_value: number | null
  current_value: number | null
  unit: string | null
  due_date: string | null
  status: string
  progress: number | null
}

export interface OKRObjective {
  id: number
  title: string
  description: string | null
  quarter: string
  owner_user_id: number | null
  owner_user_name: string | null
  owner_team_id: number | null
  owner_team_name: string | null
  parent_id: number | null
  project_id: number | null
  project_name: string | null
  status: string
  created_by: number
  created_at: string
  key_results: OKRKeyResult[]
  children: OKRObjective[]
}
