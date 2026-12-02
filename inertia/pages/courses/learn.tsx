import { Head, Link, router } from '@inertiajs/react'
import { useCallback, useState, useEffect, useRef } from 'react'
import { Button } from '~/components/ui/button'
import { Card, CardContent } from '~/components/ui/card'
import { Badge } from '~/components/ui/badge'
import { StatusBadge } from '~/components/ui/status-badge'
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  FileUp,
  Link as LinkIcon,
  List,
  BookOpen,
  Save,
  Settings,
  Undo2,
} from 'lucide-react'
import AppHeader from '~/components/layout/app-header'
import { ContentTypeIcon, OutlineNav } from '~/components/learn/outline-nav'
import { PageEditPanel } from '~/components/learn/page-edit-panel'
import type { RichEditorHandle } from '~/components/editor/rich-editor'
import { sendJson } from '~/lib/builder_save_queue'
import type { SaveError } from '~/lib/save_queue'
import { useUnsavedGuard } from '~/lib/unsaved_guard'
import { isSafeLink, videoEmbed } from '~/lib/safe_url'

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
  const [isSidebarOpen] = useState(true)
  const [expandedModules, setExpandedModules] = useState<Set<number>>(new Set())
  const [startTime] = useState<number>(Date.now())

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
              <OutlineNav
                modules={modules}
                expanded={expandedModules}
                onToggle={toggleModule}
                currentContentId={currentContent?.id}
                progressMap={progressMap}
                onContentClick={handleContentClick}
              />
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
        <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col overflow-hidden">
          {/* Content Header */}
          {currentContent && (
            <div className="border-b p-4 bg-background">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <ContentTypeIcon type={currentContent.contentType} />
                    <h1 className="text-xl font-bold">{currentContent.title}</h1>
                    {!currentContent.isPublished && (
                      <StatusBadge variant="draft">Brouillon</StatusBadge>
                    )}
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
                  <PageEditPanel
                    editorRef={editorRef}
                    courseId={course.id}
                    pageSource={pageSource ?? ''}
                    imageMaxMb={imageMaxMb}
                    removed={removed}
                    onDismissRemoved={() => setRemoved([])}
                    conflict={status.kind === 'conflict'}
                    onLoadLatest={loadLatest}
                    onDirtyChange={setDirty}
                    onSaveShortcut={onSaveShortcut}
                    discardOpen={discardOpen}
                    onDiscardOpenChange={setDiscardOpen}
                    onDiscard={discardChanges}
                  />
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
        </main>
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
