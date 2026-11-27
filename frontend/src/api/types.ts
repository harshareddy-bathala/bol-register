// Shapes returned by the FastAPI backend (keep in sync with backend/app/routes).

export interface Health {
  status: string
  providers: { stt: 'browser' | 'sarvam'; tts: 'browser' | 'sarvam'; extractor: 'rules' | 'llm' }
  keys: { sarvam: boolean; llm: boolean }
}

export interface Profile {
  id: number
  name: string
  languages: string[]
  village: string
  phc: string
}

export type RelationType = 'wife_of' | 'daughter_of' | 'mother_of'

export interface DueItem {
  due_id: number
  due_date: string
  kind: string
  overdue: boolean
  days_overdue: number
  beneficiary_id: number
  name_native: string
  name_latin: string
  relation_type: RelationType
  relation_name: string
  village: string
  category: 'pregnant' | 'mother' | 'child'
  high_risk: boolean
  risk_reasons: string[]
}

export interface TodayResponse {
  date: string
  items: DueItem[]
}
