import { useEffect, useRef, useState } from 'react'
import { router, usePage } from '@inertiajs/react'
import { Label } from '~/components/ui/label'
import { Switch } from '~/components/ui/switch'

// The server enum on POST /edit-mode accepts only these two origins.
const FROM_BY_COMPONENT = {
  'courses/show': 'show',
  'courses/learn': 'learn',
} as const

export function EditModeSwitch({ id }: { id: string }) {
  const { props, component } = usePage<{
    editMode: boolean
    courseEditing?: { courseId: number; canEdit: boolean }
    currentContent?: { id: number } | null
  }>()
  const [processing, setProcessing] = useState(false)
  const switchRef = useRef<HTMLButtonElement>(null)
  const refocus = useRef(false)

  // The disabled switch loses focus during the request; give it back once React has re-enabled it.
  useEffect(() => {
    if (processing || !refocus.current) return
    refocus.current = false
    switchRef.current?.focus()
  }, [processing])

  if (props.courseEditing?.canEdit !== true) return null
  if (!Object.hasOwn(FROM_BY_COMPONENT, component)) return null
  const from = FROM_BY_COMPONENT[component as keyof typeof FROM_BY_COMPONENT]
  const courseId = props.courseEditing.courseId
  // On /learn the server keeps the user on the shown page when it is a page of this course.
  const contentId = from === 'learn' ? props.currentContent?.id : undefined

  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={id} className="text-sm font-normal whitespace-nowrap cursor-pointer">
        Mode d'édition
      </Label>
      <Switch
        ref={switchRef}
        id={id}
        checked={props.editMode}
        disabled={processing}
        aria-busy={processing || undefined}
        onCheckedChange={(next) =>
          router.post(
            '/edit-mode',
            { enabled: next, courseId, from, ...(contentId ? { contentId } : {}) },
            {
              preserveScroll: true,
              // Inertia defaults preserveState to false, which remounts the page: tab, expansion and focus would be lost.
              preserveState: true,
              onStart: () => setProcessing(true),
              onFinish: () => {
                refocus.current = true
                setProcessing(false)
              },
            }
          )
        }
      />
    </div>
  )
}
