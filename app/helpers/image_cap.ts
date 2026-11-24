import AppSetting from '#models/app_setting'
import type Course from '#models/course'

// D-23 range; the multipart limit in config/bodyparser.ts is 20mb, never below the max.
export const IMAGE_CAP_RANGE = { min: 1, max: 20 } as const

/**
 * Effective cap (Mo) for one image added to a page of `course`.
 */
// The course argument lets 06-15 (per-course cap) return min(course, platform) without touching callers.
export async function imageMaxMb(_course: Course): Promise<number> {
  const settings = await AppSetting.getOrCreateActive()
  return Number(settings.pageImageMaxMb)
}
