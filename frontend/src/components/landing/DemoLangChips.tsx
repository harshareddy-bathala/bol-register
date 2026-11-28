// The hero demo's language picker, in each language's own script. On a phone it
// sits under the hero buttons (the visitor sees her script before scrolling);
// from 640 px it sits under the phone.
import { useAfterLoad } from '../../lib/useAfterLoad'
import { DEMO_LANGS, LANG_LABEL, type DemoLang } from './demoScript'

interface Props {
  lang: DemoLang
  onChoose: (l: DemoLang) => void
  className?: string
}

export default function DemoLangChips({ lang, onChoose, className = '' }: Props) {
  const late = useAfterLoad()
  return (
    <div className={`flex flex-wrap items-center gap-1 ${className}`} role="group" aria-label="Play the demo in another language">
      <span className="mr-1.5 text-caption text-mute lg:mr-1" aria-hidden>Watch it in</span>
      {DEMO_LANGS.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={l === lang}
          onClick={() => onChoose(l)}
          style={late ? undefined : { fontFamily: 'system-ui, sans-serif' }}
          className={`press min-h-11 rounded-full px-3 text-[13.5px] font-medium lg:px-2 lg:text-[13px] ${
            l === lang ? 'border border-ink bg-ink text-paper' : 'border border-line bg-surface text-ink-2 hover:border-ink'
          }`}
        >
          {LANG_LABEL[l]}
        </button>
      ))}
    </div>
  )
}
