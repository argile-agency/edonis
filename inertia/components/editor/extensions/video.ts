import { Node } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import VideoView, { defaultVideoTitle } from './video-view'

// Must stay equal to VIDEO_SRC in app/helpers/rich_html.ts (the browser bundle cannot import server helpers).
export const VIDEO_SRC =
  /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}$|^https:\/\/player\.vimeo\.com\/video\/\d+(\?h=[0-9a-f]+)?$/

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    edVideo: { insertEdVideo: (attrs: { src: string; title?: string | null }) => ReturnType }
  }
}

const frameOf = (el: HTMLElement) => (el.tagName === 'IFRAME' ? el : el.querySelector('iframe'))
const srcOf = (el: HTMLElement) => {
  const src = frameOf(el)?.getAttribute('src') ?? ''
  return VIDEO_SRC.test(src) ? src : null
}

export const EdVideo = Node.create({
  name: 'edVideo',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null, parseHTML: srcOf, rendered: false },
      title: {
        default: null,
        parseHTML: (el) => frameOf(el)?.getAttribute('title') || null,
        rendered: false,
      },
    }
  },

  parseHTML() {
    const getAttrs = (el: HTMLElement) => (srcOf(el) ? null : false)
    return [
      { tag: 'div.ed-video', getAttrs },
      { tag: 'iframe', getAttrs },
    ]
  },

  renderHTML({ node }) {
    const src = node.attrs.src as string
    // allowfullscreen="true": the 06-01 contract fixture stores that exact form.
    return [
      'div',
      { class: 'ed-video' },
      [
        'iframe',
        { src, title: node.attrs.title || defaultVideoTitle(src), allowfullscreen: 'true' },
      ],
    ]
  },

  addNodeView() {
    return ReactNodeViewRenderer(VideoView)
  },

  addCommands() {
    return {
      insertEdVideo:
        ({ src, title }) =>
        ({ commands }) =>
          VIDEO_SRC.test(src) &&
          commands.insertContent({ type: this.name, attrs: { src, title: title || null } }),
    }
  },
})
