import { useCallback, useRef, useState } from "react"

export interface SlotRef {
  date: string
  slot: number
}

export interface DragSelection {
  date: string
  startSlot: number
  endSlot: number
}

export function useDragSelect(onSelectionComplete: (sel: DragSelection) => void) {
  const [selection, setSelection] = useState<DragSelection | null>(null)
  const isDragging = useRef(false)
  const anchor = useRef<SlotRef | null>(null)

  const getSlotFromEvent = (e: React.MouseEvent): SlotRef | null => {
    const el = (e.target as HTMLElement).closest("[data-slot]") as HTMLElement | null
    if (!el) return null
    const slot = parseInt(el.dataset.slot || "", 10)
    const date = el.dataset.date || ""
    if (isNaN(slot) || !date) return null
    return { slot, date }
  }

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return
    const ref = getSlotFromEvent(e)
    if (!ref) return
    e.preventDefault()
    isDragging.current = true
    anchor.current = ref
    setSelection({ date: ref.date, startSlot: ref.slot, endSlot: ref.slot + 1 })
  }, [])

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging.current || !anchor.current) return
    const ref = getSlotFromEvent(e)
    if (!ref || ref.date !== anchor.current.date) return

    const start = Math.min(anchor.current.slot, ref.slot)
    const end = Math.max(anchor.current.slot, ref.slot) + 1
    setSelection({ date: anchor.current.date, startSlot: start, endSlot: end })
  }, [])

  const onMouseUp = useCallback(
    (_e: React.MouseEvent) => {
      if (!isDragging.current || !anchor.current || !selection) {
        isDragging.current = false
        anchor.current = null
        return
      }
      isDragging.current = false
      const finalSel = { ...selection }
      anchor.current = null
      setSelection(null)
      onSelectionComplete(finalSel)
    },
    [selection, onSelectionComplete]
  )

  const isSlotInSelection = (date: string, slot: number): boolean => {
    if (!selection || selection.date !== date) return false
    return slot >= selection.startSlot && slot < selection.endSlot
  }

  return { onMouseDown, onMouseMove, onMouseUp, isSlotInSelection, currentSelection: selection }
}
