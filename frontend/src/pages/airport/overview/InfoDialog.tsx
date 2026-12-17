import { useEffect, useRef, type ReactNode } from 'react'

export interface DialogContent {
  title: string
  body: ReactNode
}

/** 자료 기준 · AI 요약 · 탑승동 등 짧은 안내 상자 */
export default function InfoDialog({ content, onClose }: { content: DialogContent | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (content && !d.open) d.showModal()
    if (!content && d.open) d.close()
  }, [content])
  return (
    <dialog ref={ref} onClose={onClose}>
      <div className="row">
        <h1>{content?.title}</h1>
        <button type="button" onClick={() => ref.current?.close()}>
          닫기
        </button>
      </div>
      <div>{content?.body}</div>
    </dialog>
  )
}
