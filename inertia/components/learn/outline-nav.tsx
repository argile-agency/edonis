import {
  BookOpen,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  FileText,
  FileUp,
  Film,
  Link as LinkIcon,
  Play,
} from 'lucide-react'

interface OutlineContent {
  id: number
  title: string
  contentType: string
  estimatedTime: number | null
}

export interface OutlineModule {
  id: number
  title: string
  // The learn controller preloads two levels: sub-modules arrive without `children`
  children?: OutlineModule[]
  contents: OutlineContent[]
}

/** Icon of a content type (page, video, link, file). */
export function ContentTypeIcon({ type }: { type: string }) {
  switch (type) {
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

function ProgressIcon({ status }: { status?: string }) {
  if (!status || status === 'not_started') {
    return <Circle className="h-4 w-4 text-muted-foreground" />
  } else if (status === 'completed') {
    return <CheckCircle className="h-4 w-4 text-green-500" />
  }
  return <Play className="h-4 w-4 text-blue-500" />
}

/** Learner sidebar tree: sections expand, contents open in the learner view. */
export function OutlineNav({
  modules,
  expanded,
  onToggle,
  currentContentId,
  progressMap,
  onContentClick,
  depth = 0,
}: {
  modules: OutlineModule[]
  expanded: Set<number>
  onToggle: (moduleId: number) => void
  currentContentId: number | undefined
  progressMap: Record<number, { status: string }>
  onContentClick: (contentId: number) => void
  depth?: number
}) {
  return modules.map((module) => {
    const isExpanded = expanded.has(module.id)
    const children = module.children ?? []
    const hasChildren = children.length > 0 || module.contents.length > 0

    return (
      <div key={module.id}>
        <button
          onClick={() => onToggle(module.id)}
          className="w-full flex items-center gap-2 p-2 hover:bg-accent rounded-md text-left"
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          {hasChildren && (
            <span className="flex-shrink-0">
              {isExpanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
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
                onClick={() => onContentClick(content.id)}
                className={`w-full flex items-center gap-2 p-2 hover:bg-accent rounded-md text-left ${
                  currentContentId === content.id
                    ? 'bg-accent text-foreground [.dark_&]:text-[hsl(var(--background))]'
                    : ''
                }`}
                style={{ paddingLeft: `${(depth + 1) * 12 + 8}px` }}
              >
                <ProgressIcon status={progressMap[content.id]?.status} />
                <ContentTypeIcon type={content.contentType} />
                <span className="flex-1 text-sm">{content.title}</span>
                {content.estimatedTime && (
                  // Muted grey fails contrast on the orange bg-accent of the current item (light and dark)
                  <span
                    className={`text-xs flex items-center gap-1 ${
                      currentContentId === content.id ? '' : 'text-muted-foreground'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    {content.estimatedTime}min
                  </span>
                )}
              </button>
            ))}

            <OutlineNav
              modules={children}
              expanded={expanded}
              onToggle={onToggle}
              currentContentId={currentContentId}
              progressMap={progressMap}
              onContentClick={onContentClick}
              depth={depth + 1}
            />
          </>
        )}
      </div>
    )
  })
}
