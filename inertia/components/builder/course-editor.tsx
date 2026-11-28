import { Link } from '@inertiajs/react'
import { useState, type Dispatch, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import { closestCenter, DndContext, DragOverlay, MeasuringStrategy } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { FileText, Plus, Trash2 } from 'lucide-react'
import { Button } from '~/components/ui/button'
import { Card, CardContent } from '~/components/ui/card'
import { BuilderRow, type BuilderRowProps } from '~/components/builder/builder-row'
import { NewSectionDialog } from '~/components/builder/new-section-dialog'
import { NewContentDialogs } from '~/components/builder/new-content-dialogs'
import { DRAG_INSTRUCTIONS, useBuilderDnd } from '~/components/builder/use_builder_dnd'
import { refOf, useBuilderState } from '~/components/builder/use_builder_state'
import { SaveStatus } from '~/components/builder/save-status'
import { BulkActionBar, SelectionControls } from '~/components/builder/bulk-action-bar'
import {
  buildRows,
  bulkDeletedIds,
  bulkMoveTargets,
  moveTargets,
  quickSelect,
  selectedItems,
  siblingPlacement,
  type BuilderContent,
  type BuilderRow as Row,
  type BuilderSection,
} from '~/lib/builder_tree'

export interface CourseEditorProps {
  course: { id: number; title: string; code: string }
  sections: BuilderSection[]
  contents: BuilderContent[]
  /** count: trash-list roots of the course; retentionDays: AppSetting.trashRetentionDays. */
  trash: { count: number; retentionDays: number }
  /** Lifted to the course page so expansion survives the edit-mode toggle. */
  expanded: Set<number>
  setExpanded: Dispatch<SetStateAction<Set<number>>>
}

export function CourseEditor(props: CourseEditorProps) {
  const { course } = props
  const { retentionDays } = props.trash
  const { expanded, setExpanded } = props
  const {
    sections,
    contents,
    selected,
    setSelected,
    editing,
    setEditing,
    panelErrors,
    trashCount,
    queue,
    trackVisit,
    expand,
    reload,
    takeFocusTarget,
    rename,
    saveDetails,
    move,
    moveTo,
    remove,
    bulk,
    learnerImpact,
  } = useBuilderState(props)
  const [openPanels, setOpenPanels] = useState<Set<string>>(() => new Set())

  // --- creation (Inertia forms, unchanged endpoints) ---

  const [isModuleDialogOpen, setIsModuleDialogOpen] = useState(false)
  const [moduleParentId, setModuleParentId] = useState<number | null>(null)
  const [isChooserOpen, setIsChooserOpen] = useState(false)
  const [selectedModuleId, setSelectedModuleId] = useState<number | null>(null)

  const handleCreateModule = (parentId: number | null = null) => {
    setModuleParentId(parentId)
    setIsModuleDialogOpen(true)
  }

  const handleCreateContent = (moduleId: number) => {
    setSelectedModuleId(moduleId)
    expand(moduleId)
    setIsChooserOpen(true)
  }

  const selectedSectionTitle = sections.find((s) => s.id === selectedModuleId)?.title ?? ''

  // --- rows and drag ---

  const rows = buildRows(sections, contents, expanded)

  const {
    mounted,
    activeKey,
    projectedDepth,
    activeRow,
    dragRows,
    sensors,
    announcements,
    handlers,
  } = useBuilderDnd({ rows, sections, expand, move })

  function rowProps(row: Row): BuilderRowProps {
    const ref = refOf(row)
    const up = siblingPlacement(sections, contents, ref, 'up')
    const down = siblingPlacement(sections, contents, ref, 'down')
    const isEditing = editing?.key === row.key
    const parentTitle = sections.find((s) => s.id === row.parentId)?.title ?? ''
    const hasDescendants =
      row.kind === 'section' &&
      (sections.some((s) => s.parentId === row.id) || contents.some((c) => c.moduleId === row.id))
    // Learner impact over every content of the sub-tree (D-19).
    const impactIds =
      row.kind === 'content'
        ? [row.id]
        : hasDescendants
          ? bulkDeletedIds(sections, contents, [ref]).contentIds
          : []
    return {
      row,
      courseId: course.id,
      location:
        row.kind === 'content'
          ? `dans la section « ${parentTitle} »`
          : row.parentId === null
            ? 'section de niveau 1'
            : `sous-section de « ${parentTitle} », niveau ${row.depth + 1}`,
      expanded: row.kind === 'section' ? expanded.has(row.id) : undefined,
      onToggleExpanded: () =>
        setExpanded((prev) => {
          const next = new Set(prev)
          if (next.has(row.id)) next.delete(row.id)
          else next.add(row.id)
          return next
        }),
      editing: isEditing,
      initialDraft: isEditing ? editing?.draft : undefined,
      titleError: isEditing ? (editing?.error ?? null) : null,
      onStartEdit: () => setEditing({ key: row.key }),
      onCancelEdit: () => setEditing(null),
      onSubmitTitle: (value) => rename(row, value),
      panelOpen: openPanels.has(row.key),
      onTogglePanel: () =>
        setOpenPanels((prev) => {
          const next = new Set(prev)
          if (next.has(row.key)) next.delete(row.key)
          else next.add(row.key)
          return next
        }),
      panelError: panelErrors[row.key] ?? null,
      onSavePanel: (patch) => saveDetails(row, patch),
      canMoveUp: up !== null,
      canMoveDown: down !== null,
      onMoveUp: () => up && move(row, up),
      onMoveDown: () => down && move(row, down),
      moveTargets: moveTargets(sections, contents, ref),
      onMoveTo: (parentId) => moveTo(row, parentId),
      hasDescendants,
      retentionDays,
      onDelete: () => remove(row, rows),
      loadLearnerImpact: impactIds.length > 0 ? () => learnerImpact(impactIds) : undefined,
      onCloseFocusTarget: () => takeFocusTarget(),
      onAddContent: row.kind === 'section' ? () => handleCreateContent(row.id) : undefined,
      onAddSubSection: row.kind === 'section' ? () => handleCreateModule(row.id) : undefined,
      projectedDepth: row.key === activeKey ? projectedDepth : undefined,
      selected: selected.has(row.key),
      onToggleSelect: () =>
        setSelected((prev) => {
          const next = new Set(prev)
          if (next.has(row.key)) next.delete(row.key)
          else next.add(row.key)
          return next
        }),
    }
  }

  const selection = selected.size > 0 ? selectedItems(sections, contents, selected) : []

  return (
    <>
      <div className="mb-4 flex min-h-10 flex-wrap items-center justify-between gap-4">
        {sections.length + contents.length > 0 && (
          <SelectionControls
            total={sections.length + contents.length}
            selectedCount={selected.size}
            onSelectAll={() => setSelected(quickSelect(sections, contents, 'all'))}
            onClear={() => setSelected(new Set())}
            onQuickSelect={(q) => setSelected(quickSelect(sections, contents, q))}
          />
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div id="save-status">
            <SaveStatus state={queue} onRetry={queue.retry} onReload={reload} />
          </div>
          <Link href={`/courses/${course.id}/trash`}>
            <Button variant="outline" size="sm" className="font-normal">
              <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
              {trashCount > 0 ? `Corbeille (${trashCount})` : 'Corbeille'}
            </Button>
          </Link>
        </div>
      </div>

      {selected.size > 0 && (
        <BulkActionBar
          count={selected.size}
          retentionDays={retentionDays}
          moveTargets={bulkMoveTargets(sections, contents, selection)}
          onPublish={() => bulk.publish(true)}
          onUnpublish={() => bulk.publish(false)}
          onAvailability={bulk.availability}
          onShift={bulk.shift}
          onMove={bulk.move}
          onDuplicate={bulk.duplicate}
          onDelete={bulk.remove}
          loadLearnerImpact={() =>
            learnerImpact(bulkDeletedIds(sections, contents, selection).contentIds)
          }
          onClear={() => setSelected(new Set())}
        />
      )}
      {sections.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" aria-hidden="true" />
            <h2 className="mb-2 text-base font-bold">Aucun contenu</h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Ajoutez une première section pour organiser le contenu du cours.
            </p>
            <Button className="gap-2 font-bold" onClick={() => handleCreateModule()}>
              <Plus aria-hidden="true" />
              Ajouter une section
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <DndContext
            id="course-builder"
            sensors={sensors}
            collisionDetection={closestCenter}
            measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
            accessibility={{
              announcements,
              screenReaderInstructions: { draggable: DRAG_INSTRUCTIONS },
            }}
            {...handlers}
          >
            <SortableContext
              items={dragRows.map((r) => r.key)}
              strategy={verticalListSortingStrategy}
            >
              <ul aria-label="Plan du cours">
                {dragRows.map((row) => (
                  <BuilderRow key={row.key} {...rowProps(row)} />
                ))}
              </ul>
            </SortableContext>
            {mounted &&
              createPortal(
                <DragOverlay>
                  {activeRow && (
                    <div className="rounded-lg border bg-card p-3 font-bold shadow-lg">
                      {activeRow.kind === 'section'
                        ? activeRow.section.title
                        : activeRow.content.title}
                    </div>
                  )}
                </DragOverlay>,
                document.body
              )}
          </DndContext>
          <Button
            variant="outline"
            className="mt-2 w-full gap-2 font-normal"
            onClick={() => handleCreateModule()}
          >
            <Plus aria-hidden="true" />
            Ajouter une section
          </Button>
        </>
      )}

      <NewSectionDialog
        courseId={course.id}
        open={isModuleDialogOpen}
        parentId={moduleParentId}
        onOpenChange={setIsModuleDialogOpen}
        trackVisit={trackVisit}
      />

      <NewContentDialogs
        courseId={course.id}
        sectionId={selectedModuleId}
        sectionTitle={selectedSectionTitle}
        chooserOpen={isChooserOpen}
        onChooserOpenChange={setIsChooserOpen}
        trackVisit={trackVisit}
      />
    </>
  )
}
