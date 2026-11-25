import AppSetting from '#models/app_setting'
import type Course from '#models/course'

// D-23 range; the multipart limit in config/bodyparser.ts is 20mb, never below the max.
export const IMAGE_CAP_RANGE = { min: 1, max: 20 } as const

/**
 * Effective cap (Mo) for one image added to a page of `course`: the lower of the
 * course cap and the platform cap, so lowering the platform cap never needs a rewrite.
 */
export async function imageMaxMb(course: Course): Promise<number> {
  const settings = await AppSetting.getOrCreateActive()
  const platform = Number(settings.pageImageMaxMb)
  return Math.min(course.imageMaxMb ?? platform, platform)
}
