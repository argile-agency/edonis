import { Head, Link, router, useForm } from '@inertiajs/react'
import { FormEvent, ReactNode, Suspense, lazy, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import AppLayout from '~/components/layout/app-layout'
import EditorSkeleton from '~/components/editor/editor-skeleton'
import type { RichEditorHandle } from '~/components/editor/rich-editor'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Switch } from '~/components/ui/switch'
import { useUnsavedGuard } from '~/lib/unsaved_guard'

// Client-only: learners never download Tiptap, SSR renders the skeleton.
const RichEditor = lazy(() => import('~/components/editor/rich-editor'))

type CompletionType = 'manual' | 'view'
type RedirectTo = 'course' | 'learn'

interface PageSettings {
  id: number
  title: string
  description: string | null
  showDescription: boolean
  isPublished: boolean
  availableFrom: string | null
  availableUntil: string | null
  completionType: CompletionType
  updatedAt: string | null
}

interface Props {
  mode: 'create' | 'settings'
  course: { id: number; title: string }
  section: { id: number; title: string }
  imageMaxMb: number
  page?: PageSettings
  auth: { user: any }
  appSettings: any
  menus: any
}

const TITLE_ERROR = 'Saisissez le nom de la page.'
const CONTENT_ERROR = 'Saisissez le contenu de la page.'
const COMPLETION_LABELS: Record<CompletionType, [string, string]> = {
  manual: ['Manuel', "Manuel : l'apprenant marque la page comme terminée"],
  view: ["À l'affichage", "À l'affichage : la page est terminée dès que l'apprenant l'ouvre"],
}

/** ISO → yyyy-MM-dd; sent back as is (the server stores the end date as end of day). */
const toDateInput = (value: string | null | undefined) => value?.slice(0, 10) ?? ''
const frDate = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('fr-FR')

/** Same rule as the server's isEmptyRich (app/helpers/rich_html.ts): media alone is content. */
const isEmptyRich = (html: string) =>
  !/<(img|iframe|hr|table)\b/i.test(html) &&
  html.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;|\s/g, '') === ''

function describedBy(id: string, error?: string) {
  return { 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-error` : undefined }
}

function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null
  return (
    <p id={`${id}-error`} className="mt-1 text-sm text-destructive">
      {error}
    </p>
  )
}

function Required() {
  return <span className="font-normal text-muted-foreground"> (obligatoire)</span>
}

function Disclosure({
  title,
  hint,
  children,
}: {
  title: string
  hint: string
  children: ReactNode
}) {
  return (
    <details className="group rounded-lg border bg-card">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-3 text-base font-bold [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90"
          aria-hidden="true"
        />
        {title}
        <span className="text-sm font-normal text-muted-foreground">· {hint}</span>
      </summary>
      <div className="space-y-4 border-t p-4">{children}</div>
    </details>
  )
}

/** UI-SPEC S3: page form, create mode and settings mode (D-02, D-04, D-06). */
export default function PageForm({ mode, course, section, imageMaxMb, page, ...shared }: Props) {
  const create = mode === 'create'
  const form = useForm({
    title: page?.title ?? '',
    // Filled from the description editor at submit time, like content.
    description: '',
    showDescription: page?.showDescription ?? false,
    isPublished: page?.isPublished ?? false,
    availableFrom: toDateInput(page?.availableFrom),
    availableUntil: toDateInput(page?.availableUntil),
    completionType: (page?.completionType ?? 'manual') as CompletionType,
    // Filled from the editor at submit time; listed so its error is typed.
    content: '',
  })
  const { data, setData, errors } = form

  const editorRef = useRef<RichEditorHandle>(null)
  const descriptionRef = useRef<RichEditorHandle>(null)
  const [editorDirty, setEditorDirty] = useState(false)
  const [descriptionDirty, setDescriptionDirty] = useState(false)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const guard = useUnsavedGuard(form.isDirty || editorDirty || descriptionDirty)

  // shortcut: ProseMirror owns the surface attributes and may reset them on its next update;
  // a describedBy prop on RichEditor is the upgrade if this proves flaky.
  useEffect(() => {
    for (const field of ['content', 'description'] as const) {
      const surface = document.getElementById(`page-${field}`)
      if (!surface) continue
      const error = errors[field]
      surface.setAttribute(
        'aria-describedby',
        error ? `page-${field}-help page-${field}-error` : `page-${field}-help`
      )
      if (error) surface.setAttribute('aria-invalid', 'true')
      else surface.removeAttribute('aria-invalid')
    }
  }, [errors.content, errors.description, mounted])

  const focusField = (field: string) => {
    if (field === 'content') editorRef.current?.focus()
    else if (field === 'description') descriptionRef.current?.focus()
    else document.getElementById(`page-${field}`)?.focus()
  }

  const firstInvalid = (errs: Record<string, string | undefined>) =>
    ['title', 'content'].find((key) => errs[key]) ?? Object.keys(errs).find((key) => errs[key])

  const submit = (redirectTo: RedirectTo) => {
    form.clearErrors()
    const content = create ? (editorRef.current?.getHTML() ?? '') : ''
    // Not mounted yet (lazy chunk): keep the stored description rather than wiping it.
    const description = descriptionRef.current?.getHTML() ?? page?.description ?? ''
    const clientErrors: Partial<Record<'title' | 'content', string>> = {}
    if (data.title.trim() === '') clientErrors.title = TITLE_ERROR
    if (create && isEmptyRich(content)) clientErrors.content = CONTENT_ERROR
    if (Object.keys(clientErrors).length > 0) {
      form.setError(clientErrors)
      focusField(firstInvalid(clientErrors)!)
      return
    }

    const options = {
      // Keep the editor (not in form data) when the server refuses or flashes an error back.
      preserveState: true,
      preserveScroll: true,
      onSuccess: () => guard.disarm(),
      onError: (errs: Record<string, string>) => {
        const first = firstInvalid(errs)
        if (first) focusField(first)
      },
    }
    if (create) {
      form.transform((values) => ({
        ...values,
        moduleId: section.id,
        content,
        description,
        redirectTo,
      }))
      form.post(`/courses/${course.id}/pages`, options)
    } else {
      // The conflict token comes from the latest props (fresh after a redirect back).
      form.transform(({ content: _content, ...values }) => ({
        ...values,
        description,
        updatedAt: page?.updatedAt ?? null,
        redirectTo,
      }))
      form.put(`/courses/${course.id}/contents/${page!.id}/settings`, options)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submit('course')
  }

  const cancelHref = create
    ? `/courses/${course.id}`
    : `/courses/${course.id}/learn?content=${page!.id}`
  const heading = create ? 'Nouvelle page' : 'Paramètres de la page'

  const availabilityHint = [
    data.isPublished ? 'Publié' : 'Brouillon',
    data.availableFrom && `du ${frDate(data.availableFrom)}`,
    data.availableUntil && `jusqu'au ${frDate(data.availableUntil)}`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <>
      <Head title={heading} />
      <AppLayout
        user={shared.auth?.user}
        appSettings={shared.appSettings}
        menus={shared.menus}
        width="narrow"
      >
        <Button variant="ghost" size="sm" className="font-normal" asChild>
          <Link href={`/courses/${course.id}`}>
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Retour au cours
          </Link>
        </Button>
        <h1 className="mt-4 mb-2 text-2xl font-bold">{heading}</h1>
        <p className="mb-8 text-sm text-muted-foreground">
          {course.title} · {section.title}
        </p>

        <form id="page-form" noValidate onSubmit={onSubmit} className="space-y-8">
          <section aria-labelledby="g-general" className="space-y-4">
            <h2 id="g-general" className="mb-4 text-xl font-bold">
              Généraux
            </h2>
            <div className="space-y-2">
              <Label htmlFor="page-title" className="font-bold">
                Nom
                <Required />
              </Label>
              <Input
                id="page-title"
                value={data.title}
                maxLength={255}
                required
                aria-required="true"
                {...describedBy('page-title', errors.title)}
                onChange={(e) => setData('title', e.target.value)}
              />
              <FieldError id="page-title" error={errors.title} />
            </div>
            <div className="space-y-2">
              {/* The editor surface is labelled by its own aria-label (no labelable element). */}
              <p className="text-sm font-bold">Description</p>
              {mounted ? (
                <Suspense fallback={<EditorSkeleton variant="description" />}>
                  <RichEditor
                    ref={descriptionRef}
                    id="page-description"
                    initialHtml={page?.description ?? ''}
                    variant="description"
                    minHeightClass="min-h-[120px]"
                    ariaLabel="Description"
                    placeholder="Décrivez la page en une ou deux phrases…"
                    onDirtyChange={setDescriptionDirty}
                  />
                </Suspense>
              ) : (
                <EditorSkeleton variant="description" />
              )}
              <FieldError id="page-description" error={errors.description} />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="page-show-description"
                checked={data.showDescription}
                onCheckedChange={(checked) => setData('showDescription', checked === true)}
              />
              <Label htmlFor="page-show-description" className="font-normal">
                Afficher la description sur la page de cours
              </Label>
            </div>
          </section>

          {create && (
            <section aria-labelledby="g-content" className="space-y-2">
              <h2 id="g-content" className="mb-4 text-xl font-bold">
                Contenu
              </h2>
              {/* The editor surface is labelled by its own aria-label (no labelable element). */}
              <p className="text-sm font-bold">
                Contenu de la page
                <Required />
              </p>
              {mounted ? (
                <Suspense fallback={<EditorSkeleton variant="full" />}>
                  <RichEditor
                    ref={editorRef}
                    id="page-content"
                    initialHtml=""
                    variant="full"
                    minHeightClass="min-h-[320px]"
                    ariaLabel="Contenu de la page"
                    placeholder="Commencez à rédiger la page…"
                    courseId={course.id}
                    imageMaxMb={imageMaxMb}
                    onDirtyChange={setEditorDirty}
                  />
                </Suspense>
              ) : (
                <EditorSkeleton variant="full" />
              )}
              <FieldError id="page-content" error={errors.content} />
            </section>
          )}

          <Disclosure title="Disponibilité" hint={availabilityHint}>
            <div className="flex items-center gap-2">
              <Switch
                id="page-published"
                checked={data.isPublished}
                onCheckedChange={(checked) => setData('isPublished', checked)}
              />
              <Label htmlFor="page-published" className="font-bold">
                Publié
              </Label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="page-availableFrom" className="font-bold">
                  Disponible à partir du
                </Label>
                <Input
                  id="page-availableFrom"
                  type="date"
                  value={data.availableFrom}
                  {...describedBy('page-availableFrom', errors.availableFrom)}
                  onChange={(e) => setData('availableFrom', e.target.value)}
                />
                <FieldError id="page-availableFrom" error={errors.availableFrom} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="page-availableUntil" className="font-bold">
                  Disponible jusqu'au
                </Label>
                <Input
                  id="page-availableUntil"
                  type="date"
                  value={data.availableUntil}
                  {...describedBy('page-availableUntil', errors.availableUntil)}
                  onChange={(e) => setData('availableUntil', e.target.value)}
                />
                <FieldError id="page-availableUntil" error={errors.availableUntil} />
              </div>
            </div>
          </Disclosure>

          <Disclosure title="Achèvement" hint={COMPLETION_LABELS[data.completionType][0]}>
            <fieldset className="space-y-2">
              <legend className="sr-only">Condition d'achèvement</legend>
              {(Object.keys(COMPLETION_LABELS) as CompletionType[]).map((value) => (
                <div key={value} className="flex items-center gap-2">
                  <input
                    type="radio"
                    id={`page-completion-${value}`}
                    name="completionType"
                    value={value}
                    checked={data.completionType === value}
                    onChange={() => setData('completionType', value)}
                    className="h-4 w-4"
                  />
                  <Label htmlFor={`page-completion-${value}`} className="font-normal">
                    {COMPLETION_LABELS[value][1]}
                  </Label>
                </div>
              ))}
            </fieldset>
          </Disclosure>
        </form>

        <div className="sticky bottom-0 z-10 -mx-4 mt-8 flex flex-wrap gap-2 border-t bg-background px-4 py-4">
          <Button type="submit" form="page-form" className="font-bold" disabled={form.processing}>
            Enregistrer et revenir au cours
          </Button>
          <Button
            type="button"
            variant="outline"
            className="font-normal"
            disabled={form.processing}
            onClick={() => submit('learn')}
          >
            Enregistrer et afficher
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="font-normal"
            onClick={() => router.visit(cancelHref)}
          >
            Annuler
          </Button>
        </div>
      </AppLayout>
    </>
  )
}
