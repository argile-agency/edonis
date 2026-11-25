import { Head, Link, router } from '@inertiajs/react'
import { lazy, Suspense, useCallback, useState, useEffect, useRef } from 'react'
import { Button } from '~/components/ui/button'
import { Card, CardContent } from '~/components/ui/card'
import { Progress } from '~/components/ui/progress'
import { Separator } from '~/components/ui/separator'
import { Badge } from '~/components/ui/badge'
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  Circle,
  Clock,
  FileText,
  Film,
  Link as LinkIcon,
  FileUp,
  List,
  ChevronDown,
  ChevronRight as ChevronRightIcon,
  BookOpen,
  Play,
  AlertCircle,
  Save,
  Settings,
  TriangleAlert,
  Undo2,
  X,
} from 'lucide-react'
import AppHeader from '~/components/layout/app-header'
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
import { sendJson } from '~/lib/builder_save_queue'
import type { SaveError } from '~/lib/save_queue'
import { useUnsavedGuard } from '~/lib/unsaved_guard'
import { isSafeLink, videoEmbed } from '~/lib/safe_url'

// Editors only: learners never download Tiptap (06-07).
const RichEditor = lazy(() => import('~/components/editor/rich-editor'))

interface Course {
  id: number
  title: string
  code: string
}

interface ContentProgress {
  id: number
  status: 'not_started' | 'in_progress' | 'completed'
  timeSpent: number
  completedAt: string | null
}

interface CourseContent {
  id: number
  title: string
  contentType: 'page' | 'file' | 'video' | 'link' | 'assignment' | 'quiz'
  content: string | null
  fileUrl: string | null
  externalUrl: string | null
  description: string | null
  estimatedTime: number | null
  isPublished: boolean
  completionRequired: boolean
  updatedAt: string | null
}

interface CourseModule {
  id: number
  title: string
  description: string | null
  isPublished: boolean
  // The learn controller preloads two levels: sub-modules arrive without `children`
  children?: CourseModule[]
  contents: CourseContent[]
}

interface Props {
  course: Course
  modules: CourseModule[]
  currentContent: CourseContent | null
  progress: ContentProgress | null
  progressMap: Record<number, ContentProgress>
  editMode: boolean
  courseEditing?: { courseId: number; canEdit: boolean }
  /** Save-profile HTML: sent only to editors in edit mode while a page is shown (06-09). */
  pageSource?: string
  imageMaxMb?: number
  auth: {
    user: any
  }
  appSettings: any
  menus: any
}

/** CSRF token from the XSRF-TOKEN cookie set by Shield, for fetch() calls */
function xsrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/)
  return match ? decodeURIComponent(match[1]) : ''
}

interface SaveResponse {
  item: { updatedAt: string | null }
  html: string
  removed: string[]
}

type EditStatus =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; at: Date }
  | { kind: 'empty' }
  | { kind: 'error'; message: string }
  | { kind: 'conflict'; html: string; updatedAt: string | null }

/** Same rule as the server's isEmptyRich: no text and no image, video, rule or table. */
function isBlankHtml(html: string): boolean {
  const body = new DOMParser().parseFromString(html, 'text/html').body
  return !body.textContent?.trim() && !body.querySelector('img, iframe, hr, table')
}

/** « 3 éléments retirés : a, b, c » (S4: at most 5 labels, then « et {k} autre(s) »). */
function removedSummary(labels: string[]): string {
  const n = labels.length
  const head = `${n} ${n > 1 ? 'éléments retirés' : 'élément retiré'} : ${labels.slice(0, 5).join(', ')}`
  return n > 5 ? `${head} et ${n - 5} autre(s)` : head
}

export default function LearnCourse({
  course,
  modules,
  currentContent,
  progress,
  progressMap,
  editMode,
  courseEditing,
  pageSource,
  imageMaxMb,
  auth,
  appSettings,
  menus,
}: Props) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const [expandedModules, setExpandedModules] = useState<Set<number>>(new Set())
  const [startTime, setStartTime] = useState<number>(Date.now())

  // S4: the shown page is edited in place; pageSource is the server's go-ahead.
  const editing =
    editMode &&
    courseEditing?.canEdit === true &&
    currentContent?.contentType === 'page' &&
    pageSource !== undefined
  const editorRef = useRef<RichEditorHandle>(null)
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState<EditStatus>({ kind: 'idle' })
  const [removed, setRemoved] = useState<string[]>([])
  const [discardOpen, setDiscardOpen] = useState(false)
  const discarded = useRef(false)
  const tokenRef = useRef<string | null>(null)
  const savedHtmlRef = useRef('')
  useUnsavedGuard(editing && dirty)

  // preserveState keeps this state across edit-mode toggles: re-seed it from fresh props.
  useEffect(() => {
    tokenRef.current = currentContent?.updatedAt ?? null
    savedHtmlRef.current = pageSource ?? ''
    setDirty(false)
    setStatus({ kind: 'idle' })
    setRemoved([])
  }, [editing, currentContent?.id, currentContent?.updatedAt, pageSource])

  const save = async () => {
    const handle = editorRef.current
    if (!handle || !currentContent || !dirty) return
    if (status.kind === 'saving' || status.kind === 'conflict') return
    const html = handle.getHTML()
    if (isBlankHtml(html)) {
      setStatus({ kind: 'empty' })
      return
    }
    setStatus({ kind: 'saving' })
    try {
      const res = await sendJson<SaveResponse>('PUT', `/contents/${currentContent.id}`, {
        content: html,
        updatedAt: tokenRef.current,
      })
      tokenRef.current = res.item.updatedAt
      savedHtmlRef.current = res.html
      setRemoved(res.removed)
      // Typed during the request: keep it, and the editor stays dirty for the next save.
      if (handle.getHTML() === html) {
        if (res.removed.length > 0) handle.setHTML(res.html)
        handle.markSaved()
      }
      setStatus({ kind: 'saved', at: new Date() })
    } catch (e) {
      const error = e as SaveError
      const body = error.body as {
        code?: string
        html?: string
        item?: { updatedAt?: string | null }
      } | null
      if (error.kind === 'conflict') {
        setStatus({
          kind: 'conflict',
          html: body?.html ?? '',
          updatedAt: body?.item?.updatedAt ?? null,
        })
      } else if (body?.code === 'empty') {
        setStatus({ kind: 'empty' })
      } else {
        setStatus({ kind: 'error', message: error.message })
      }
    }
  }
  // The editor binds Ctrl/Cmd+S per callback identity: give it a stable one.
  const saveRef = useRef(save)
  saveRef.current = save
  const onSaveShortcut = useCallback(() => {
    saveRef.current()
  }, [])

  const loadLatest = () => {
    if (status.kind !== 'conflict') return
    tokenRef.current = status.updatedAt
    savedHtmlRef.current = status.html
    editorRef.current?.setHTML(status.html, { clearHistory: true })
    editorRef.current?.markSaved()
    setRemoved([])
    setStatus({ kind: 'idle' })
  }

  const discardChanges = () => {
    discarded.current = true
    editorRef.current?.setHTML(savedHtmlRef.current, { clearHistory: true })
    editorRef.current?.markSaved()
    // The conflict Alert is not dismissible (S4): only « Charger la dernière version » clears it.
    setStatus((s) => (s.kind === 'conflict' ? s : { kind: 'idle' }))
  }

  useEffect(() => {
    // Expand module containing current content
    if (currentContent) {
      modules.forEach((module) => {
        if (module.contents.some((c) => c.id === currentContent.id)) {
          setExpandedModules((prev) => new Set(prev).add(module.id))
        }
        ;(module.children ?? []).forEach((child) => {
          if (child.contents.some((c) => c.id === currentContent.id)) {
            setExpandedModules((prev) => new Set(prev).add(module.id).add(child.id))
          }
        })
      })
    }
  }, [currentContent, modules])

  useEffect(() => {
    // Track time spent on content
    const interval = setInterval(() => {
      if (currentContent && progress?.status !== 'completed') {
        const timeSpent = Math.floor((Date.now() - startTime) / 1000)
        if (timeSpent > 0 && timeSpent % 30 === 0) {
          // Send progress update every 30 seconds. The endpoint answers JSON,
          // so use fetch: an Inertia visit would reject a non-Inertia response.
          fetch(`/contents/${currentContent.id}/progress`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
              'X-XSRF-TOKEN': xsrfToken(),
            },
            body: JSON.stringify({ timeSpent: 30 }),
          }).catch(() => {
            // Background heartbeat: a missed beat only under-counts time spent
          })
        }
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [currentContent, progress, startTime])

  const toggleModule = (moduleId: number) => {
    const newExpanded = new Set(expandedModules)
    if (newExpanded.has(moduleId)) {
      newExpanded.delete(moduleId)
    } else {
      newExpanded.add(moduleId)
    }
    setExpandedModules(newExpanded)
  }

  const handleContentClick = (contentId: number) => {
    router.visit(`/courses/${course.id}/learn?content=${contentId}`, {
      preserveState: false,
    })
  }

  const handleMarkComplete = () => {
    if (currentContent) {
      router.post(`/contents/${currentContent.id}/complete`, {}, { preserveState: false })
    }
  }

  const getContentIcon = (type: string) => {
    switch (type) {
      case 'page':
        return <FileText className="h-4 w-4" />
      case 'video':
        return <Film className="h-4 w-4" />
      case 'link':
        return <LinkIcon className="h-4 w-4" />
      case 'file':
        return <FileUp className="h-4 w-4" />
      default:
        return <FileText className="h-4 w-4" />
    }
  }

  const getProgressIcon = (contentId: number) => {
    const contentProgress = progressMap[contentId]
    if (!contentProgress || contentProgress.status === 'not_started') {
      return <Circle className="h-4 w-4 text-muted-foreground" />
    } else if (contentProgress.status === 'completed') {
      return <CheckCircle className="h-4 w-4 text-green-500" />
    } else {
      return <Play className="h-4 w-4 text-blue-500" />
    }
  }

  const getAllContents = (): CourseContent[] => {
    const allContents: CourseContent[] = []
    modules.forEach((module) => {
      module.contents.forEach((content) => allContents.push(content))
      ;(module.children ?? []).forEach((child) => {
        child.contents.forEach((content) => allContents.push(content))
      })
    })
    return allContents
  }

  // A draft shown to an editor is not in the published sidebar: no previous/next (Pitfall 1).
  const allContents = getAllContents()
  const currentIndex = currentContent
    ? allContents.findIndex((c) => c.id === currentContent.id)
    : -1
  const inOutline = currentIndex !== -1

  const getNextContent = (): CourseContent | null =>
    inOutline && currentIndex < allContents.length - 1 ? allContents[currentIndex + 1] : null

  const getPreviousContent = (): CourseContent | null =>
    inOutline && currentIndex > 0 ? allContents[currentIndex - 1] : null

  const renderModule = (module: CourseModule, depth: number = 0) => {
    const isExpanded = expandedModules.has(module.id)
    const children = module.children ?? []
    const hasChildren = children.length > 0 || module.contents.length > 0

    return (
      <div key={module.id}>
        <button
          onClick={() => toggleModule(module.id)}
          className="w-full flex items-center gap-2 p-2 hover:bg-accent rounded-md text-left"
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          {hasChildren && (
            <span className="flex-shrink-0">
              {isExpanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRightIcon className="h-4 w-4" />
              )}
            </span>
          )}
          <BookOpen className="h-4 w-4 flex-shrink-0" />
          <span className="flex-1 font-medium text-sm">{module.title}</span>
        </button>

        {isExpanded && (
          <>
            {module.contents.map((content) => (
              <button
                key={content.id}
                onClick={() => handleContentClick(content.id)}
                className={`w-full flex items-center gap-2 p-2 hover:bg-accent rounded-md text-left ${
                  currentContent?.id === content.id
                    ? 'bg-accent text-foreground [.dark_&]:text-[hsl(var(--background))]'
                    : ''
                }`}
                style={{ paddingLeft: `${(depth + 1) * 12 + 8}px` }}
              >
                {getProgressIcon(content.id)}
                {getContentIcon(content.contentType)}
                <span className="flex-1 text-sm">{content.title}</span>
                {content.estimatedTime && (
                  // Muted grey fails contrast on the orange bg-accent of the current item (light and dark)
                  <span
                    className={`text-xs flex items-center gap-1 ${
                      currentContent?.id === content.id ? '' : 'text-muted-foreground'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    {content.estimatedTime}min
                  </span>
                )}
              </button>
            ))}

            {children.map((child) => renderModule(child, depth + 1))}
          </>
        )}
      </div>
    )
  }

  const nextContent = getNextContent()
  const previousContent = getPreviousContent()

  return (
    <>
      <Head title={currentContent ? currentContent.title : course.title} />

      <AppHeader user={auth.user} appSettings={appSettings} menus={menus} />

      <div className="flex h-[calc(100vh-64px)]">
        {/* Sidebar */}
        {isSidebarOpen && (
          <div className="w-80 border-r flex flex-col bg-background">
            <div className="p-4 border-b">
              <Link href={`/courses/${course.id}`}>
                <Button variant="ghost" size="sm" className="w-full justify-start">
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Retour au cours
                </Button>
              </Link>
              <h2 className="font-bold mt-3 mb-1">{course.title}</h2>
              <p className="text-sm text-muted-foreground">{course.code}</p>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {modules.map((module) => renderModule(module))}
            </div>

            <div className="p-4 border-t">
              <Link href={`/courses/${course.id}/outline`}>
                <Button variant="outline" size="sm" className="w-full">
                  <List className="mr-2 h-4 w-4" />
                  Plan du cours
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Content Header */}
          {currentContent && (
            <div className="border-b p-4 bg-background">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {getContentIcon(currentContent.contentType)}
                    <h1 className="text-xl font-bold">{currentContent.title}</h1>
                    {!currentContent.isPublished && <Badge variant="secondary">Brouillon</Badge>}
                  </div>
                  {currentContent.description &&
                    (currentContent.contentType === 'page' ? (
                      <div
                        className="ed-content ed-content-compact text-sm text-muted-foreground"
                        // Server-sanitized with the description render profile (learn())
                        dangerouslySetInnerHTML={{ __html: currentContent.description }}
                      />
                    ) : (
                      <p className="text-sm text-muted-foreground">{currentContent.description}</p>
                    ))}
                </div>

                {editing ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      id="page-save-status"
                      role="status"
                      className={
                        ['empty', 'error', 'conflict'].includes(status.kind)
                          ? 'text-sm text-destructive'
                          : 'text-sm text-muted-foreground'
                      }
                    >
                      {statusText(status, dirty)}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="font-normal"
                      disabled={!dirty || status.kind === 'saving'}
                      onClick={() => setDiscardOpen(true)}
                    >
                      <Undo2 className="mr-2 h-4 w-4" aria-hidden="true" />
                      Annuler les modifications
                    </Button>
                    <Button variant="outline" size="sm" className="font-normal" asChild>
                      <Link href={`/courses/${course.id}/contents/${currentContent.id}/settings`}>
                        <Settings className="mr-2 h-4 w-4" aria-hidden="true" />
                        Paramètres
                      </Link>
                    </Button>
                    <Button
                      size="sm"
                      className="font-bold"
                      disabled={!dirty || status.kind === 'saving' || status.kind === 'conflict'}
                      aria-busy={status.kind === 'saving' || undefined}
                      onClick={() => save()}
                    >
                      <Save className="mr-2 h-4 w-4" aria-hidden="true" />
                      Enregistrer
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    {progress?.status !== 'completed' && (
                      <Button onClick={handleMarkComplete} variant="outline" size="sm">
                        <CheckCircle className="mr-2 h-4 w-4" />
                        Marquer comme terminé
                      </Button>
                    )}
                    {progress?.status === 'completed' && (
                      <Badge variant="success">
                        <CheckCircle className="mr-1 h-3 w-3" />
                        Terminé
                      </Badge>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Content Body */}
          <div className="flex-1 overflow-y-auto">
            {!currentContent ? (
              <div className="flex items-center justify-center h-full">
                <Card className="max-w-md">
                  <CardContent className="pt-6 text-center">
                    <BookOpen className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-semibold mb-2">Commencez votre apprentissage</h3>
                    <p className="text-muted-foreground mb-4">
                      Sélectionnez un contenu dans le menu à gauche pour commencer
                    </p>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="p-8 max-w-4xl mx-auto">
                {editing && (
                  <>
                    {removed.length > 0 && (
                      <Alert showIcon={false} className="mb-4 pr-10">
                        <TriangleAlert className="h-4 w-4" aria-hidden="true" />
                        <AlertTitle>Contenu nettoyé à l'enregistrement</AlertTitle>
                        <AlertDescription>
                          {removedSummary(removed)}. La version enregistrée est affichée.
                        </AlertDescription>
                        <button
                          type="button"
                          onClick={() => setRemoved([])}
                          className="absolute right-2 top-2 rounded-md p-1 opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label="Fermer le message"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </Alert>
                    )}
                    {status.kind === 'conflict' && (
                      <Alert showIcon={false} className="mb-4 border-[hsl(var(--destructive))]">
                        <AlertCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
                        <AlertTitle>Cette page a été modifiée ailleurs</AlertTitle>
                        <AlertDescription>
                          <p>
                            Quelqu'un a enregistré une autre version depuis que vous l'avez ouverte.
                            Vos modifications ne sont pas enregistrées : copiez-les si besoin, puis
                            chargez la dernière version.
                          </p>
                          <Button
                            variant="outline"
                            size="sm"
                            className="mt-3 font-normal"
                            onClick={loadLatest}
                          >
                            Charger la dernière version
                          </Button>
                        </AlertDescription>
                      </Alert>
                    )}
                    <Suspense fallback={<EditorSkeleton variant="full" />}>
                      <RichEditor
                        ref={editorRef}
                        id="page-body"
                        initialHtml={pageSource ?? ''}
                        variant="full"
                        ariaLabel="Contenu de la page"
                        placeholder="Commencez à rédiger la page…"
                        courseId={course.id}
                        imageMaxMb={imageMaxMb}
                        onDirtyChange={setDirty}
                        onSaveShortcut={onSaveShortcut}
                      />
                    </Suspense>
                    <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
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
                            Les modifications faites depuis le dernier enregistrement seront
                            perdues.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Continuer la modification</AlertDialogCancel>
                          <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={discardChanges}
                          >
                            Annuler les modifications
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </>
                )}

                {!editing &&
                  currentContent.contentType === 'page' &&
                  (currentContent.content?.trim() ? (
                    <div
                      className="ed-content"
                      dangerouslySetInnerHTML={{ __html: currentContent.content }}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Cette page est vide pour le moment.
                    </p>
                  ))}

                {currentContent.contentType === 'video' && currentContent.externalUrl && (
                  <VideoContent url={currentContent.externalUrl} title={currentContent.title} />
                )}

                {currentContent.contentType === 'file' && currentContent.fileUrl && (
                  <Card>
                    <CardContent className="p-6 text-center">
                      <FileUp className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                      <p className="mb-4">Fichier à télécharger</p>
                      <a href={currentContent.fileUrl} target="_blank" rel="noopener noreferrer">
                        <Button>Télécharger le fichier</Button>
                      </a>
                    </CardContent>
                  </Card>
                )}

                {currentContent.contentType === 'link' && currentContent.externalUrl && (
                  <Card>
                    <CardContent className="p-6 text-center">
                      <LinkIcon className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                      <p className="mb-4">Lien externe</p>
                      <a
                        href={currentContent.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button>Ouvrir le lien</Button>
                      </a>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </div>

          {/* Navigation Footer */}
          {currentContent && (
            <div className="border-t p-4 bg-background">
              <div className="flex items-center justify-between max-w-4xl mx-auto">
                {previousContent ? (
                  <Button variant="outline" onClick={() => handleContentClick(previousContent.id)}>
                    <ChevronLeft className="mr-2 h-4 w-4" />
                    Précédent
                  </Button>
                ) : (
                  <div />
                )}

                {nextContent ? (
                  <Button onClick={() => handleContentClick(nextContent.id)}>
                    Suivant
                    <ChevronRight className="ml-2 h-4 w-4" />
                  </Button>
                ) : !inOutline ? (
                  <div />
                ) : (
                  <Button variant="default" asChild>
                    <Link href={`/courses/${course.id}`}>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Terminer le cours
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

function statusText(status: EditStatus, dirty: boolean): string {
  switch (status.kind) {
    case 'saving':
      return 'Enregistrement…'
    case 'empty':
      return 'Saisissez le contenu de la page.'
    case 'error':
      return `Échec de l'enregistrement : ${status.message}`
    case 'conflict':
      return 'Conflit de version'
  }
  if (dirty) return 'Modifications non enregistrées'
  if (status.kind === 'saved') {
    return `Enregistré à ${status.at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
  }
  return ''
}

// « Vidéo » content: only the two player hosts are framed (CSP frame-src); any other URL
// opens in a new tab, never in a raw <video> tag.
function VideoContent({ url, title }: { url: string; title: string }) {
  const embed = videoEmbed(url)
  if (embed) {
    const src =
      embed.provider === 'vimeo'
        ? `${embed.src}${embed.src.includes('?') ? '&' : '?'}dnt=1`
        : embed.src
    return (
      <div className="ed-video">
        <iframe
          src={src}
          title={title}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="fullscreen; picture-in-picture"
          allowFullScreen
        />
      </div>
    )
  }
  return (
    <Card>
      <CardContent className="p-6 text-center">
        <LinkIcon className="mx-auto h-12 w-12 text-muted-foreground mb-4" aria-hidden="true" />
        <p className="mb-4">Cette vidéo s'ouvre sur un autre site.</p>
        {isSafeLink(url) && (
          <Button asChild>
            <a href={url} target="_blank" rel="noopener noreferrer">
              Ouvrir la vidéo
            </a>
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
