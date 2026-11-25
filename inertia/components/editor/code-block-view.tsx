import {
  NodeViewContent,
  NodeViewWrapper,
  useEditorState,
  type ReactNodeViewProps,
} from '@tiptap/react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select'

// UI-SPEC S5 order; ids match CODE_LANGUAGES in app/helpers/rich_html.ts.
const LANGUAGES: [string, string][] = [
  ['plaintext', 'Texte brut'],
  ['html', 'HTML'],
  ['css', 'CSS'],
  ['javascript', 'JavaScript'],
  ['typescript', 'TypeScript'],
  ['json', 'JSON'],
  ['python', 'Python'],
  ['java', 'Java'],
  ['c', 'C'],
  ['cpp', 'C++'],
  ['csharp', 'C#'],
  ['php', 'PHP'],
  ['sql', 'SQL'],
  ['bash', 'Bash'],
  ['yaml', 'YAML'],
  ['markdown', 'Markdown'],
]

// The plain-text choice stores no class; a loaded language-plaintext shows as that choice too.
export default function CodeBlockView({
  node,
  editor,
  getPos,
  updateAttributes,
}: ReactNodeViewProps) {
  // Selection position only, not focus: the open Select takes focus and must not unmount.
  const caretInside = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const pos = getPos()
      if (typeof pos !== 'number' || !e) return false
      const { from, to } = e.state.selection
      return from > pos && to < pos + node.nodeSize
    },
  })
  const language = (node.attrs.language as string | null) || 'plaintext'

  return (
    <NodeViewWrapper className="relative">
      {caretInside && editor.isEditable && (
        <div contentEditable={false} className="absolute right-2 top-2 z-10">
          <Select
            value={language}
            onValueChange={(value) => {
              updateAttributes({ language: value === 'plaintext' ? null : value })
              requestAnimationFrame(() => editor.commands.focus())
            }}
          >
            <SelectTrigger
              aria-label="Langage du bloc de code"
              className="h-8 w-40 bg-card text-sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map(([id, label]) => (
                <SelectItem key={id} value={id}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <pre>
        <NodeViewContent<'code'>
          as="code"
          className={node.attrs.language ? `language-${node.attrs.language}` : undefined}
        />
      </pre>
    </NodeViewWrapper>
  )
}
