import { router, useForm } from '@inertiajs/react'
import { useState } from 'react'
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
import { CONTENT_TYPE_NAMES, TypeChooser } from '~/components/builder/type-chooser'
import type { ContentType } from '~/lib/builder_tree'

// Rendered unconditionally by the course editor: the form lives outside DialogContent,
// so a cancelled draft survives a reopen.
export function NewContentDialogs({
  courseId,
  sectionId,
  sectionTitle,
  chooserOpen,
  onChooserOpenChange,
  trackVisit,
}: {
  courseId: number
  sectionId: number | null
  sectionTitle: string
  chooserOpen: boolean
  onChooserOpenChange: (open: boolean) => void
  trackVisit: () => () => void
}) {
  const [isContentDialogOpen, setIsContentDialogOpen] = useState(false)

  const contentForm = useForm({
    moduleId: 0,
    contentType: 'page' as ContentType,
    title: '',
    description: '',
    externalUrl: '',
    isPublished: true,
  })

  // D-01: a page gets its own form; the other types keep the trimmed dialog (D-03).
  const chooseContentType = (contentType: ContentType) => {
    onChooserOpenChange(false)
    if (contentType === 'page') {
      router.visit(`/courses/${courseId}/pages/create?section=${sectionId}`)
      return
    }
    contentForm.setData({ ...contentForm.data, moduleId: sectionId ?? 0, contentType })
    setIsContentDialogOpen(true)
  }

  // preserveState keeps the editor mounted, so expansion and the save queue survive.
  const submitContent = (e: React.FormEvent) => {
    e.preventDefault()
    const track = trackVisit()
    contentForm.post(`/modules/${sectionId}/contents`, {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => {
        track()
        setIsContentDialogOpen(false)
        contentForm.reset()
      },
    })
  }

  return (
    <>
      <TypeChooser
        open={chooserOpen}
        sectionTitle={sectionTitle}
        onOpenChange={onChooserOpenChange}
        onChoose={chooseContentType}
      />

      <Dialog open={isContentDialogOpen} onOpenChange={setIsContentDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Nouveau contenu : {CONTENT_TYPE_NAMES[contentForm.data.contentType]}
            </DialogTitle>
            <DialogDescription>Dans la section « {sectionTitle} »</DialogDescription>
          </DialogHeader>

          <form onSubmit={submitContent}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="contentTitle">Titre *</Label>
                <Input
                  id="contentTitle"
                  value={contentForm.data.title}
                  onChange={(e) => contentForm.setData('title', e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="contentDescription">Description</Label>
                <Textarea
                  id="contentDescription"
                  value={contentForm.data.description}
                  onChange={(e) => contentForm.setData('description', e.target.value)}
                  rows={2}
                />
              </div>

              {(contentForm.data.contentType === 'video' ||
                contentForm.data.contentType === 'link') && (
                <div className="space-y-2">
                  <Label htmlFor="externalUrl">URL *</Label>
                  <Input
                    id="externalUrl"
                    type="url"
                    value={contentForm.data.externalUrl}
                    onChange={(e) => contentForm.setData('externalUrl', e.target.value)}
                    placeholder="https://..."
                  />
                </div>
              )}

              <div className="flex items-center space-x-2">
                <Switch
                  id="contentIsPublished"
                  checked={contentForm.data.isPublished}
                  onCheckedChange={(checked) => contentForm.setData('isPublished', checked)}
                />
                <Label htmlFor="contentIsPublished">Publier immédiatement</Label>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsContentDialogOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={contentForm.processing}>
                Créer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
