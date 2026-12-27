/** Jalur API studio. Jalur akun dan admin dasar ada di base/api.ts. */
import type {
  Credits, LedgerEntry, Project, Share, SharedWork, StudioReport, UserCredits, Work, WorkPage,
} from '../../shared/api.ts'
import type { Kind, Recipe } from '../../shared/recipe.ts'
import { request } from './base/api.ts'

export interface GallerySearch {
  text: string
  kind: Kind | ''
  project: string
  starred: boolean
}

function query(values: Record<string, string | number | boolean | undefined>): string {
  const filled = Object.entries(values).filter(([, value]) => value)
  return new URLSearchParams(filled.map(([key, value]) => [key, String(value)])).toString()
}

export const api = {
  queue: () => request<Work[]>('/queue'),
  clearHistory: () => request('/queue/history', 'DELETE'),

  works: (search: GallerySearch, before?: number) => request<WorkPage>(`/works?${query({ ...search, before })}`),
  work: (id: number) => request<Work>(`/works/${id}`),
  make: (recipe: Recipe, projectId: number | null) => request<Work>('/works', 'POST', { ...recipe, project_id: projectId }),
  variations: (id: number, count: number) => request<Work[]>(`/works/${id}/variations`, 'POST', { count }),
  cancel: (id: number) => request(`/works/${id}/cancel`, 'POST'),
  update: ({ id, title, starred, project_id }: Pick<Work, 'id' | 'title' | 'starred' | 'project_id'>) =>
    request<Work>(`/works/${id}`, 'PUT', { title, starred, project_id }),
  remove: (id: number) => request(`/works/${id}`, 'DELETE'),

  projects: () => request<Project[]>('/projects'),
  createProject: (name: string) => request<Project>('/projects', 'POST', { name }),
  renameProject: (id: number, name: string) => request(`/projects/${id}`, 'PUT', { name }),
  removeProject: (id: number) => request(`/projects/${id}`, 'DELETE'),

  shares: () => request<Share[]>('/shares'),
  share: (id: number) => request<{ token: string }>(`/works/${id}/share`, 'POST'),
  unshare: (id: number) => request(`/works/${id}/share`, 'DELETE'),
  shared: (token: string) => request<SharedWork>(`/shared?${query({ token })}`),

  credits: () => request<Credits>('/credits'),
  ledger: () => request<LedgerEntry[]>('/credits/ledger'),
  report: () => request<StudioReport>('/manage/report'),
  allowances: () => request<{ daily: number; users: UserCredits[] }>('/manage/credits'),
  setDefaultAllowance: (daily: number) => request('/manage/credits', 'PUT', { daily }),
  setAllowance: (id: number, daily: number | null) => request(`/manage/credits/${id}`, 'PUT', { daily }),
}

export const fileUrl = (id: number) => `/api/works/${id}/file`
export const thumbUrl = (id: number) => `/api/works/${id}/thumb`
