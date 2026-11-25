import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react'
import { cn } from '~/lib/utils'

export const defaultVideoTitle = (src: string) =>
  src.startsWith('https://player.vimeo.com/') ? 'Vidéo Vimeo' : 'Vidéo YouTube'

// UI-SPEC S7: the overlay turns a click into a node selection instead of starting the player.
export default function VideoView({ node, selected }: ReactNodeViewProps) {
  const src = node.attrs.src as string
  return (
    <NodeViewWrapper
      className={cn('ed-video relative', selected && 'ProseMirror-selectednode')}
      data-drag-handle=""
    >
      <iframe
        src={src}
        title={node.attrs.title || defaultVideoTitle(src)}
        allowFullScreen
        tabIndex={-1}
      />
      <div className="ed-video-overlay" aria-hidden="true" />
    </NodeViewWrapper>
  )
}
