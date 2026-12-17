import { useRef, useState } from 'react'
import { DESIGN_DEFAULTS, PREF_GROUPS, PREF_KEY, copyPrefs, validPrefs, type DesignPrefs } from './scene/design'

interface Props {
  open: boolean
  prefs: DesignPrefs
  onChange: (p: DesignPrefs) => void
  onClose: () => void
}

/** 3D 지도 선·면 색을 바꾸는 패널. 바꾸면 바로 지도에 반영되고, 저장하면 이 브라우저에 남는다. */
export default function DesignPanel({ open, prefs, onChange, onClose }: Props) {
  const [saved, setSaved] = useState(() => copyPrefs(prefs))
  const [msg, setMsg] = useState('변경한 값은 지도에 바로 반영됩니다.')
  const fileRef = useRef<HTMLInputElement>(null)

  const update = (next: DesignPrefs, text: string) => {
    onChange(next)
    setMsg(text)
  }
  const set = (k: keyof DesignPrefs, part: 'width' | 'color', raw: string) => {
    const next = copyPrefs(prefs)
    const cur = next[k]
    if (part === 'width') {
      if (k === 'dim') next.dim = +raw
      else if (Array.isArray(cur)) cur[0] = +raw
    } else {
      if (!/^#[a-f0-9]{6}$/i.test(raw)) return
      if (Array.isArray(cur)) cur[1] = raw
      else (next as unknown as Record<string, string>)[k] = raw
    }
    update(next, '미리보기 중 · 저장하면 다음에도 적용됩니다.')
  }
  const save = () => {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(prefs))
      setSaved(copyPrefs(prefs))
      setMsg('이 브라우저에 저장했어요.')
    } catch {
      setMsg('브라우저 저장소를 쓸 수 없어요. 파일로 저장해 주세요.')
    }
  }
  const exportFile = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(prefs, null, 2)], { type: 'application/json' }))
    a.download = 'SKYPRINT-3D.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const importFile = async (file: File | undefined) => {
    if (!file) return
    try {
      if (file.size > 50000) throw Error()
      const x = JSON.parse(await file.text())
      if (!validPrefs(x)) throw Error()
      update(copyPrefs(x), '파일을 불러왔어요 · 저장 전')
    } catch {
      setMsg('불러올 수 없는 파일이에요.')
    }
  }

  return (
    <div id="sp-appearance" className="appearance" role="region" aria-label="3D 디자인 설정" hidden={!open}>
      <div className="pref-top">
        <b>3D 디자인 설정</b>
        <button type="button" className="pref-close" aria-label="닫기" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="pref-fields">
        {PREF_GROUPS.map((group, gi) => (
          <details key={group.title} open={gi === 0}>
            <summary>{group.title}</summary>
            {group.items.map(([k, name]) => {
              const v = prefs[k]
              const line = Array.isArray(v)
              const dim = k === 'dim'
              const width = line ? v[0] : dim ? (v as number) : 0
              const color = line ? v[1] : (v as string)
              return (
                <div key={k} className={dim ? 'pref-row dim' : 'pref-row'}>
                  <label htmlFor={`${line || dim ? 'width' : 'color'}-${k}`}>{name}</label>
                  {line || dim ? (
                    <>
                      <input
                        id={`width-${k}`}
                        aria-label={`${name}${dim ? '' : ' 두께'}`}
                        type="range"
                        min="0"
                        max={dim ? 100 : 5}
                        step={dim ? 1 : 0.05}
                        value={width}
                        onChange={(e) => set(k, 'width', e.target.value)}
                      />
                      <span>{dim ? `${width}%` : `${width.toFixed(2)} px`}</span>
                    </>
                  ) : (
                    <input type="text" aria-label={`${name} HEX`} maxLength={7} defaultValue={color.toUpperCase()} key={color} onChange={(e) => set(k, 'color', e.target.value)} />
                  )}
                  {!dim && <input id={`color-${k}`} type="color" aria-label={`${name} 색상`} value={color} onChange={(e) => set(k, 'color', e.target.value)} />}
                </div>
              )
            })}
          </details>
        ))}
      </div>
      <div className="pref-bottom">
        <div>
          <button type="button" onClick={() => update(copyPrefs(saved), '마지막 저장 상태로 돌아왔어요.')}>
            되돌리기
          </button>
          <button type="button" onClick={() => update(copyPrefs(DESIGN_DEFAULTS), '무채색 기본값 적용 · 저장 전')}>
            초기화
          </button>
          <button type="button" className="pref-save" onClick={save}>
            설정 저장
          </button>
        </div>
        <div className="pref-msg" role="status">
          {msg}
        </div>
        <div>
          <button type="button" onClick={exportFile}>
            파일로 저장
          </button>
          <button type="button" onClick={() => fileRef.current?.click()}>
            파일 불러오기
          </button>
          <input ref={fileRef} hidden type="file" accept=".json" onChange={(e) => void importFile(e.target.files?.[0])} />
        </div>
      </div>
    </div>
  )
}
