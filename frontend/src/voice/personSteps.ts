// Who was visited? The person steps of the voice flow (CLAUDE.md sections 9.8 and 10):
//  - ambiguous name  -> "రమేష్ భార్య లక్ష్మి ఆ?"  (step 'pick', tap cards too)
//  - unknown name    -> "సుజాత కొత్త వాళ్ళా?"      (step 'is_new')
//  - yes, new        -> "సుజాత, రాజు భార్య. సరేనా?" (step 'confirm_new') -> yes creates her
//  - no / no name    -> "పేరు మళ్ళీ చెప్పండి"        (asking_field, expect 'person')
import { api } from '../api/client'
import type { Candidate, ParseResult } from '../api/types'
import { cue } from './cues'
import { withNewPerson, withPerson, withPersonAnswer, type FlowState, type Phase } from './flowState'

export interface FlowKit {
  s: { current: FlowState }
  run: { current: number }
  go: (phase: Phase, patch?: Partial<FlowState>) => void
  say: (text: string) => Promise<boolean>
  autoListen: () => Promise<void>
  advance: (draft: ParseResult) => Promise<void>
  t: (key: string, vars?: Record<string, string | number>) => string
  onSaved: () => void
  reset: () => void
}

export function personSteps(k: FlowKit) {
  const draft = () => k.s.current.draft!
  const ask = async (text: string) => {
    if (await k.say(text)) await k.autoListen()
  }

  /** "సుజాత కొత్త వాళ్ళా?" */
  const askIsNew = async (d: ParseResult) => {
    // Remember how the name was heard: if she then names someone she already
    // has, the server learns it (her personal dictionary).
    const heard = d.fields.person?.source_text || d.fields.person?.value?.name_native || null
    k.go('choosing_person', { draft: d, personId: null, expect: 'person', personStep: 'is_new', heardName: heard })
    await ask(d.prompt)
  }

  /** "Yes, she is new" -> read back the new person. */
  const confirmNew = async () => {
    k.go('choosing_person', { personStep: 'confirm_new', expect: 'new_person', heardName: null }) // she is new: nothing to learn
    await ask(draft().person_readback)
  }

  /** "No" / no name heard -> ask only for the name; the other fields stay. */
  const askName = async (prompt?: string) => {
    k.go('asking_field', { expect: 'person', personStep: null, personId: null })
    await ask(prompt || k.t('reask.person'))
  }

  /** A name was said: re-resolve the person and carry on with the card. */
  const applyName = async (res: ParseResult) => {
    k.s.current = { ...k.s.current, personId: null }
    await k.advance(withPersonAnswer(draft(), res))
  }

  const choose = async (c: Candidate) => {
    const d = k.s.current.draft
    if (!d) return
    k.s.current = { ...k.s.current, personId: c.id, personStep: null }
    await k.advance(withPerson(d, c))
  }

  /** Create the new beneficiary, then continue with the visit (or finish, if standalone). */
  const create = async () => {
    const st = k.s.current
    const v = st.draft?.fields.person?.value
    if (!st.draft || !v?.new || !v.name_native) return
    const id = k.run.current
    k.go('processing')
    try {
      const b = await api.createPerson({
        name_native: v.name_native, name_latin: v.name_latin, relation_type: v.relation_type || undefined,
        relation_name: v.relation_name, relation_name_native: v.relation_name_native,
        category: st.draft.visit_type === 'newborn' ? 'child' : undefined,
        pregnancy_month: st.draft.fields.pregnancy_month?.value ?? null,
      })
      if (id !== k.run.current) return
      k.onSaved()
      const c: Candidate = {
        id: b.id, name_native: b.name_native, name_latin: b.name_latin, relation_type: b.relation_type,
        relation_name: b.relation_name, relation_name_native: b.relation_name_native, village: b.village,
        category: b.category, score: 100,
      }
      if (st.standalone) {
        k.go('saved', { draft: withPerson(st.draft, c), personStep: null })
        void cue('saved')
        await k.say(k.t('person_added'))
        window.setTimeout(() => id === k.run.current && k.s.current.phase === 'saved' && k.reset(), 3000)
        return
      }
      await choose(c)
    } catch {
      if (id === k.run.current) k.go('choosing_person', { message: k.t('network_error') })
    }
  }

  /** Spoken (or typed) answer while a person step is open. */
  const answer = async (res: ParseResult) => {
    const st = k.s.current
    const d = draft()
    if (st.phase === 'asking_field') {
      if (res.intent === 'person') return applyName(res)
      return askName()
    }
    if (st.personStep === 'pick') {
      const cands = d.beneficiary_candidates
      if (res.intent === 'confirm_yes') return choose(cands[0])
      if (res.intent === 'confirm_no' && cands.length === 2) return choose(cands[1])
      if (res.intent === 'confirm_no' && res.beneficiary_candidates.length) {
        // Three or more namesakes: each "no" moves on to the next one.
        const rest = res.beneficiary_candidates
        if (rest.length === 1) return choose(rest[0])
        k.s.current = { ...k.s.current, draft: { ...d, beneficiary_candidates: rest, prompt: res.prompt } }
        k.go('choosing_person')
        return ask(res.prompt)
      }
      // She named the village ("Rapthadu"): the server picked that namesake.
      const picked = res.intent === 'person' && cands.find((c) => c.id === res.fields.person?.value?.beneficiary_id)
      if (picked) return choose(picked)
      k.go('choosing_person')
      return ask(d.prompt)
    }
    if (st.personStep === 'is_new') {
      if (res.intent === 'confirm_yes') return confirmNew()
      if (res.intent === 'confirm_no') return askName()
      if (res.intent === 'person') return applyName(res)
      k.go('choosing_person')
      return ask(d.prompt)
    }
    // confirm_new: yes creates her; a name or relation changes the read-back.
    if (res.intent === 'confirm_yes') return create()
    if (res.intent === 'new_person' && !res.issues.length) {
      k.go('choosing_person', { draft: withNewPerson(d, res) })
      return ask(res.person_readback)
    }
    k.go('choosing_person')
    return ask(res.intent === 'confirm_no' ? k.t('reask.person') : d.person_readback)
  }

  /** Big ✔ button. */
  const yes = () => {
    const step = k.s.current.personStep
    if (step === 'is_new') return void confirmNew()
    if (step === 'confirm_new') return void create()
  }

  /** "✖ No, someone else" button. */
  const no = () => {
    k.run.current++
    return void askName()
  }

  return { askIsNew, askName, choose, answer, yes, no }
}
