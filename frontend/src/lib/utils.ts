import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function slotToTime(slot: number): string {
  const h = Math.floor(slot / 2).toString().padStart(2, "0")
  const m = slot % 2 === 0 ? "00" : "30"
  return `${h}:${m}`
}

export function timeToSlot(time: string): number {
  const [h, m] = time.split(":").map(Number)
  return h * 2 + (m >= 30 ? 1 : 0)
}

export function slotDuration(startSlot: number, endSlot: number): string {
  const totalMin = (endSlot - startSlot) * 30
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h === 0) return `${m}분`
  if (m === 0) return `${h}시간`
  return `${h}시간 ${m}분`
}

export function formatDate(d: Date): string {
  return d.toISOString().split("T")[0]
}

export function getWeekDates(referenceDate: Date): Date[] {
  const day = referenceDate.getDay()
  const monday = new Date(referenceDate)
  monday.setDate(referenceDate.getDate() - (day === 0 ? 6 : day - 1))
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
}

export const WEEKDAY_KR = ["월", "화", "수", "목", "금", "토", "일"]
