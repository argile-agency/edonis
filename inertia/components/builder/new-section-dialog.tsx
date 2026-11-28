import { useForm } from '@inertiajs/react'
import { useEffect } from 'react'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Textarea } from '~/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Label } from '~/components/ui/label'
import { Switch } from '~/components/ui/switch'

// Rendered unconditionally by the course editor: the form lives outside DialogContent,
// so a cancelled draft survives a reopen.
export function NewSectionDialog({
  courseId,
  open,
  parentId,
  onOpenChange,
  trackVisit,
}: {
  courseId: number
  open: boolean
  parentId: number | null
  onOpenChange: (open: boolean) => void
  trackVisit: () => () => void
}) {
  const moduleForm = useForm({
    courseId,
    parentId: null as number | null,
    title: '',
    description: '',
    isPublished: true,
  })

  // Same setData handleCreateModule did before opening; keeps the cancelled draft.
  useEffect(() => {
    if (open) moduleForm.setData((data) => ({ ...data, courseId, parentId }))
  }, [open, parentId])

  // preserveState keeps the editor mounted, so expansion and the save queue survive.
  const submitModule = (e: React.FormEvent) => {
    e.preventDefault()
    const track = trackVisit()
    moduleForm.post(`/courses/${courseId}/modules`, {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => {
        track()
        onOpenChange(false)
        moduleForm.reset()
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nouvelle section</DialogTitle>
          <DialogDescription>
            Créez une section pour organiser le contenu du cours.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submitModule}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Titre *</Label>
              <Input
                id="title"
                value={moduleForm.data.title}
                onChange={(e) => moduleForm.setData('title', e.target.value)}
                required
              />
              {moduleForm.errors.title && (
                <p className="text-sm text-destructive">{moduleForm.errors.title}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={moduleForm.data.description}
                onChange={(e) => moduleForm.setData('description', e.target.value)}
                rows={3}
              />
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="isPublished"
                checked={moduleForm.data.isPublished}
                onCheckedChange={(checked) => moduleForm.setData('isPublished', checked)}
              />
              <Label htmlFor="isPublished">Publier immédiatement</Label>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={moduleForm.processing}>
              Créer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
