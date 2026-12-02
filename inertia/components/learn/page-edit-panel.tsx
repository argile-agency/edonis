import { lazy, Suspense, useRef, type RefObject } from 'react'
import { Button, buttonVariants } from '~/components/ui/button'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog'
import EditorSkeleton from '~/components/editor/editor-skeleton'
import type { RichEditorHandle } from '~/components/editor/rich-editor'

// Editors only: learners never download Tiptap (06-07).
const RichEditor = lazy(() => import('~/components/editor/rich-editor'))

/** « 3 éléments retirés : a, b, c » (S4: at most 5 labels, then « et {k} autre(s) »). */
function removedSummary(labels: string[]): string {
  const n = labels.length
  const head = `${n} ${n > 1 ? 'éléments retirés' : 'élément retiré'} : ${labels.slice(0, 5).join(', ')}`
  return n > 5 ? `${head} et ${n - 5} autre(s)` : head
}

/** In-place page editor of the learner view (S4): notices, editor and discard dialog. */
export function PageEditPanel({
  editorRef,
  courseId,
  pageSource,
  imageMaxMb,
  removed,
  onDismissRemoved,
  conflict,
  onLoadLatest,
  onDirtyChange,
  onSaveShortcut,
  discardOpen,
  onDiscardOpenChange,
  onDiscard,
}: {
  editorRef: RefObject<RichEditorHandle | null>
  courseId: number
  pageSource: string
  imageMaxMb?: number
  removed: string[]
  onDismissRemoved: () => void
  conflict: boolean
  onLoadLatest: () => void
  onDirtyChange: (dirty: boolean) => void
  onSaveShortcut: () => void
  discardOpen: boolean
  onDiscardOpenChange: (open: boolean) => void
  onDiscard: () => void
}) {
  const discarded = useRef(false)

  return (
    <>
      {removed.length > 0 && (
        <Alert variant="warning" dismissible onDismiss={onDismissRemoved} className="mb-4 pr-10">
          <AlertTitle>Contenu nettoyé à l'enregistrement</AlertTitle>
          <AlertDescription>
            {removedSummary(removed)}. La version enregistrée est affichée.
          </AlertDescription>
        </Alert>
      )}
      {conflict && (
        <Alert variant="destructive" className="mb-4">
          <AlertTitle>Cette page a été modifiée ailleurs</AlertTitle>
          <AlertDescription>
            <p>
              Quelqu'un a enregistré une autre version depuis que vous l'avez ouverte. Vos
              modifications ne sont pas enregistrées : copiez-les si besoin, puis chargez la
              dernière version.
            </p>
            <Button variant="outline" size="sm" className="mt-3 font-normal" onClick={onLoadLatest}>
              Charger la dernière version
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <Suspense fallback={<EditorSkeleton variant="full" />}>
        <RichEditor
          ref={editorRef}
          id="page-body"
          initialHtml={pageSource}
          variant="full"
          ariaLabel="Contenu de la page"
          placeholder="Commencez à rédiger la page…"
          courseId={courseId}
          imageMaxMb={imageMaxMb}
          onDirtyChange={onDirtyChange}
          onSaveShortcut={onSaveShortcut}
        />
      </Suspense>
      <AlertDialog open={discardOpen} onOpenChange={onDiscardOpenChange}>
        <AlertDialogContent
          onCloseAutoFocus={(e) => {
            // The trigger is disabled once clean: focus the editor instead.
            if (!discarded.current) return
            discarded.current = false
            e.preventDefault()
            editorRef.current?.focus()
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Annuler les modifications ?</AlertDialogTitle>
            <AlertDialogDescription>
              Les modifications faites depuis le dernier enregistrement seront perdues.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continuer la modification</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: 'destructive' })}
              onClick={() => {
                discarded.current = true
                onDiscard()
              }}
            >
              Annuler les modifications
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
