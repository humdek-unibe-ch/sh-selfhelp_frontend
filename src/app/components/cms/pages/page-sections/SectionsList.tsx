/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import {
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    createContext,
    memo,
    useMemo,
    Fragment
} from 'react';
import { Box, Button, Text, Paper } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import {
    draggable,
    dropTargetForElements,
    monitorForElements,
} from '@atlaskit/pragmatic-drag-and-drop/element/adapter';
import {
    attachClosestEdge,
    extractClosestEdge,
    type Edge
} from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge';
import { autoScrollForElements } from '@atlaskit/pragmatic-drag-and-drop-auto-scroll/element';
import { pointerOutsideOfPreview } from '@atlaskit/pragmatic-drag-and-drop/element/pointer-outside-of-preview';
import { setCustomNativeDragPreview } from '@atlaskit/pragmatic-drag-and-drop/element/set-custom-native-drag-preview';
import { DropIndicator } from '@atlaskit/pragmatic-drag-and-drop-react-drop-indicator/box';

import { type IPageSectionWithFields } from '../../../../../types/common/pages.type';
import { PageSection } from './PageSection';
import { LEVEL_INDENT, levelFromPointer, sectionsToClimb } from './section-drop';
import { type IMoveData } from './PageSections';
import { calculateDragDropPosition, calculateContainerDropPosition } from '../../../../../utils/position-calculator';
import { type IStyleGroup } from '../../../../../types/responses/admin/styles.types';
import { isStyleRelationshipValid, findStyleById } from '../../../../../utils/style-relationship.utils';
import { getStyleVisual } from '../../../../../utils/style-visuals';
import styles from './SectionsList.module.css';
import { usePageEditRights } from '../page-rights/PageRightsContext';

// Pure recursive lookup (no component scope) — kept at module level so it has a
// stable identity and does not need to be a hook dependency.
const findParentId = (sectionId: number, items: IPageSectionWithFields[]): number | null => {
    for (const item of items) {
        if (item.children?.some(c => c.id === sectionId)) return item.id;
        const found = findParentId(sectionId, item.children || []);
        if (found !== null) return found;
    }
    return null;
};

// Types
interface ISectionsListProps {
    sections: IPageSectionWithFields[] | undefined;
    expandedSections: Set<number>;
    onToggleExpand: (sectionId: number) => void;
    onSectionMove: (moveData: IMoveData) => void;
    onRemoveSection: (sectionId: number, parentId: number | null) => void;
    onAddChildSection?: (parentSectionId: number) => void;
    onAddSiblingAbove?: (referenceSectionId: number, parentId: number | null) => void;
    onAddSiblingBelow?: (referenceSectionId: number, parentId: number | null) => void;
    onSectionSelect?: (sectionId: number) => void;
    selectedSectionId?: number | null;
    focusedSectionId?: number | null;
    searchQuery?: string;
    pageId?: number;
    styleGroups?: IStyleGroup[];
    selectedIdsRef?: React.RefObject<Set<number>>;
    onToggleSelect?: (sectionId: number, selected: boolean) => void;
    selectionVersion: number;
    bulkMode: boolean;
    onAddSection?: () => void;
}

interface ISectionItemProps {
    section: IPageSectionWithFields;
    level: number;
    index: number;
    parentId: number | null;
    allSections: IPageSectionWithFields[];
    pageId: number;
    onRemoveSection: (sectionId: number, parentId: number | null) => void;
    onAddChildSection?: (parentSectionId: number) => void;
    onAddSiblingAbove?: (referenceSectionId: number, parentId: number | null) => void;
    onAddSiblingBelow?: (referenceSectionId: number, parentId: number | null) => void;
    onSectionSelect?: (sectionId: number) => void;
    selectedSectionId?: number | null;
    focusedSectionId?: number | null;
    searchQuery?: string;
    styleGroups?: IStyleGroup[];
    selectedIdsRef?: React.RefObject<Set<number>>;
    onToggleSelect?: (sectionId: number, selected: boolean) => void;
    selectionVersion: number;
    bulkMode: boolean;
}

interface IDragState {
    isDragActive: boolean;
    draggedSectionId: number | null;
}

interface IDropState {
    closestEdge: Edge | null;
    /** The level the line is drawn at (a drop below the last row of a block can land on an outer level). */
    lineLevel?: number;
    isDropTarget: boolean;
    isContainerTarget: boolean;
    isDropZoneHover: boolean;
    isInvalidDropTarget: boolean;
}

interface IHoverPreviewState {
    isHovering: boolean;
    targetSectionId: number | null;
    dropType: 'above' | 'below' | 'inside' | null;
    newParentId: number | null;
    newPosition: number | null;
    targetSectionName: string | null;
}

function findSectionById(id: number, items: IPageSectionWithFields[]): IPageSectionWithFields | null {
    for (const item of items) {
        if (item.id === id) return item;
        if (item.children) {
            const found = findSectionById(id, item.children);
            if (found) return found;
        }
    }
    return null;
}

function getAllDescendantIds(section: IPageSectionWithFields): number[] {
    const ids: number[] = [];
    if (section.children) {
        section.children.forEach(child => {
            ids.push(child.id);
            ids.push(...getAllDescendantIds(child));
        });
    }
    return ids;
}

// Context for drag state
const DragContext = createContext<IDragState>({
    isDragActive: false,
    draggedSectionId: null
});

// Context for hover preview
const HoverPreviewContext = createContext<{
    hoverState: IHoverPreviewState;
    setHoverState: (state: IHoverPreviewState) => void;
} | null>(null);

// Clean Section Item Component with improved drop detection - memoized for performance
const SectionItem = memo(function SectionItem({
    section,
    level,
    index,
    parentId,
    allSections,
    pageId,
    onRemoveSection,
    onAddChildSection,
    onAddSiblingAbove,
    onAddSiblingBelow,
    onSectionSelect,
    selectedSectionId,
    focusedSectionId,
    searchQuery,
    styleGroups,
    selectedIdsRef,
    onToggleSelect,
    selectionVersion,
    bulkMode
}: ISectionItemProps) {
    const dragContext = useContext(DragContext);
    const hoverPreviewContext = useContext(HoverPreviewContext);
    // Moving a section changes the page: only with the update right on it.
    const { canUpdate } = usePageEditRights();
    const elementRef = useRef<HTMLDivElement>(null);
    const dragHandleRef = useRef<HTMLDivElement>(null);
    const dropZoneRef = useRef<HTMLDivElement>(null);

    const [isDragging, setIsDragging] = useState(false);
    const [dropState, setDropState] = useState<IDropState>({
        closestEdge: null,
        isDropTarget: false,
        isContainerTarget: false,
        isDropZoneHover: false,
        isInvalidDropTarget: false
    });

    // Helper function to check if style relationship is valid for drop
    const isValidDropTarget = useCallback((draggedStyleId: number, targetParentId: number | null): boolean => {
        if (!styleGroups || styleGroups.length === 0) {
            return true; // If no style groups available, allow all drops
        }

        const draggedStyle = findStyleById(draggedStyleId, styleGroups);
        if (!draggedStyle) {
            return true; // If dragged style not found, allow drop
        }

        // If dropping to page level (no parent)
        if (targetParentId === null) {
            // Check if dragged style has parent restrictions
            if (draggedStyle.relationships && draggedStyle.relationships.allowedParents.length > 0) {
                // If dragged style has allowedParents restrictions, don't allow page-level drops
                return false;
            }
            return true; // Allow dropping to page level if no parent restrictions
        }

        // If dropping to another section
        let targetSection;
        let targetStyle;

        // First try to find in allSections (which is now flattened)
        targetSection = allSections.find(s => s.id === targetParentId);

        // If not found in allSections, it might be the current section
        if (!targetSection && targetParentId === section.id) {
            targetSection = section;
        }

        if (!targetSection) {
            return true;
        }

        targetStyle = findStyleById(targetSection.id_styles, styleGroups);
        if (!targetStyle) {
            return true; // If target style not found, allow drop
        }

        // Check if the relationship is valid
        return isStyleRelationshipValid(draggedStyle, targetStyle);
    }, [styleGroups, allSections, section]);

    // Helper function to check if current drag target is invalid (for visual feedback)
    const isCurrentDropTargetInvalid = useCallback((): boolean => {
        if (!dragContext.isDragActive || !dragContext.draggedSectionId) return false;

        const draggedSection = allSections.find(s => s.id === dragContext.draggedSectionId);
        if (!draggedSection) return false;

        const isInvalid = !isValidDropTarget(draggedSection.id_styles, section.id);
        return isInvalid;
    }, [dragContext.isDragActive, dragContext.draggedSectionId, allSections, section.id, isValidDropTarget]);

    const { expandedSections, onToggleExpand, rootSections } = useSectionsContext();
    const isExpanded = expandedSections.has(section.id);
    const hasChildren = section.children && section.children.length > 0;
    const canHaveChildren = !!section.can_have_children;
    const isBeingDragged = dragContext.draggedSectionId === section.id;

    // Helper function to calculate drag preview data
    const calculateDragPreview = useCallback((relativeY: number): IHoverPreviewState => {
        const edgeThreshold = 0.50; // 50% from top/bottom edges
        const isNearTopEdge = relativeY <= edgeThreshold;
        const isNearBottomEdge = relativeY >= (1 - edgeThreshold);

        // Get siblings for position calculation - fix the root level filtering
        const siblings = parentId
            ? (allSections.find(s => s.id === parentId)?.children || [])
            : allSections.filter(s => {
                // Find root level sections (sections that are not children of any other section)
                return !allSections.some(parent =>
                    parent.children && parent.children.some(child => child.id === s.id)
                );
            });

        const sortedSiblings = [...siblings].sort((a, b) => a.position - b.position);
        const currentIndex = sortedSiblings.findIndex(s => s.id === section.id);

        if (isNearTopEdge) {
            // Dropping above this section
            const newPosition = currentIndex === 0 ? -1 :
                (sortedSiblings[currentIndex - 1]?.position ?? 0) + 5;
            return {
                isHovering: true,
                targetSectionId: section.id,
                dropType: 'above',
                newParentId: parentId,
                newPosition,
                targetSectionName: section.section_name
            };
        } else if (isNearBottomEdge) {
            // Dropping below this section
            const newPosition = section.position + 5;
            return {
                isHovering: true,
                targetSectionId: section.id,
                dropType: 'below',
                newParentId: parentId,
                newPosition,
                targetSectionName: section.section_name
            };
        } else if (hasChildren && canHaveChildren) {
            // Dropping inside this section
            return {
                isHovering: true,
                targetSectionId: section.id,
                dropType: 'inside',
                newParentId: section.id,
                newPosition: -1, // First child
                targetSectionName: section.section_name
            };
        } else {
            // Default to below
            const newPosition = section.position + 5;
            return {
                isHovering: true,
                targetSectionId: section.id,
                dropType: 'below',
                newParentId: parentId,
                newPosition,
                targetSectionName: section.section_name
            };
        }
    }, [section, parentId, allSections, hasChildren, canHaveChildren]);

    // Helper function to check if this section is a descendant of the dragged section
    const isDescendantOfDragged = useCallback((): boolean => {
        if (!dragContext.draggedSectionId) return false;

        const findInTree = (sections: IPageSectionWithFields[], targetId: number, currentId: number): boolean => {
            for (const sec of sections) {
                if (sec.id === targetId) {
                    return checkInChildren(sec.children || [], currentId);
                }
                if (sec.children && findInTree(sec.children, targetId, currentId)) {
                    return true;
                }
            }
            return false;
        };

        const checkInChildren = (children: IPageSectionWithFields[], targetId: number): boolean => {
            for (const child of children) {
                if (child.id === targetId) return true;
                if (child.children && checkInChildren(child.children, targetId)) return true;
            }
            return false;
        };

        return findInTree(allSections, dragContext.draggedSectionId, section.id);
    }, [dragContext.draggedSectionId, section.id, allSections]);

    // Mouse event handlers for drag preview (only during drag)
    const handleMouseMove = useCallback((e: React.MouseEvent) => {
        if (!hoverPreviewContext || !dragContext.isDragActive) return;

        const element = elementRef.current;
        if (!element) return;

        const rect = element.getBoundingClientRect();
        const relativeY = (e.clientY - rect.top) / rect.height;
        const dragPreview = calculateDragPreview(relativeY);

        hoverPreviewContext.setHoverState(dragPreview);
    }, [hoverPreviewContext, dragContext.isDragActive, calculateDragPreview]);

    const handleMouseLeave = useCallback(() => {
        if (!hoverPreviewContext || !dragContext.isDragActive) return;

        hoverPreviewContext.setHoverState({
            isHovering: false,
            targetSectionId: null,
            dropType: null,
            newParentId: null,
            newPosition: null,
            targetSectionName: null
        });
    }, [hoverPreviewContext, dragContext.isDragActive]);

    // Setup draggable
    useEffect(() => {
        const element = elementRef.current;
        const dragHandle = dragHandleRef.current;

        if (!element || !dragHandle) return undefined;

        return draggable({
            element: dragHandle,
            canDrag: () => canUpdate,
            getInitialData: () => ({
                type: 'section-item',
                sectionId: section.id,
                sectionName: section.section_name,
                level,
                parentId,
                index,
                canHaveChildren,
                styleId: section.id_styles,
                styleName: section.style_name
            }),
            onGenerateDragPreview: ({ nativeSetDragImage }) => {
                setCustomNativeDragPreview({
                    nativeSetDragImage,
                    getOffset: pointerOutsideOfPreview({
                        x: '16px',
                        y: '8px',
                    }),
                    render: ({ container }) => {
                        const preview = document.createElement('div');
                        preview.className = styles.dragPreview;
                        preview.textContent = `📄 ${section.section_name}`;
                        container.appendChild(preview);
                    },
                });
            },
            onDragStart: () => {
                setIsDragging(true);
            },
            onDrop: () => {
                setIsDragging(false);
            }
        });
    }, [section, level, parentId, index, canHaveChildren, canUpdate]);

    /**
     * Where a drop on this row lands, from the pointer. The top half drops
     * above the row. The bottom half drops below it, or, on an open container
     * with children, as its first child (that is where the line shows). Below
     * the last row of a block the pointer's distance from the row's left edge
     * picks the level, so moving left climbs out of the blocks the row ends, up
     * to the page's top level.
     */
    const resolveDrop = useCallback((clientX: number, clientY: number, rect: DOMRect) => {
        if ((clientY - rect.top) / rect.height <= 0.5) {
            return { kind: 'sibling' as const, edge: 'top' as const, target: section, targetParentId: parentId, lineLevel: level };
        }
        if (isExpanded && hasChildren) {
            return { kind: 'first-child' as const, edge: 'bottom' as const, target: section, targetParentId: section.id, lineLevel: level + 1 };
        }
        const steps = sectionsToClimb(rootSections, section.id);
        const lineLevel = levelFromPointer(clientX, rect.left, level, level - Math.max(0, steps.length - 1));
        const step = steps[level - lineLevel] ?? { section, parentId };
        return { kind: 'sibling' as const, edge: 'bottom' as const, target: step.section, targetParentId: step.parentId, lineLevel };
    }, [section, parentId, level, isExpanded, hasChildren, rootSections]);

    useEffect(() => {
        const element = elementRef.current;
        if (!element) return undefined;

        const showLine = (data: Record<string | symbol, unknown>) => {
            setDropState({
                closestEdge: extractClosestEdge(data),
                lineLevel: typeof data.lineLevel === 'number' ? data.lineLevel : level,
                isDropTarget: true,
                isContainerTarget: false,
                isDropZoneHover: false,
                isInvalidDropTarget: false
            });
        };

        return dropTargetForElements({
            element,
            canDrop: ({ source, input, element }) => {
                if (source.data.type !== 'section-item') return false;
                // Not on itself, and not a section into its own subtree.
                if (source.data.sectionId === section.id || isDescendantOfDragged()) return false;
                const drop = resolveDrop(input.clientX, input.clientY, element.getBoundingClientRect());
                if (drop.target.id === source.data.sectionId) return false;
                return isValidDropTarget(source.data.styleId as number, drop.targetParentId);
            },
            getData: ({ input, element }) => {
                const drop = resolveDrop(input.clientX, input.clientY, element.getBoundingClientRect());
                const data = {
                    type: drop.kind === 'first-child' ? 'container-drop-target' : 'section-drop-target',
                    sectionId: drop.target.id,
                    sectionName: drop.target.section_name,
                    parentId: drop.targetParentId,
                    lineLevel: drop.lineLevel,
                };
                return attachClosestEdge(data, { input, element, allowedEdges: [drop.edge] });
            },
            onDragEnter: ({ self }) => showLine(self.data),
            onDrag: ({ self }) => showLine(self.data),
            onDragLeave: () => {
                setDropState({
                    closestEdge: null,
                    isDropTarget: false,
                    isContainerTarget: false,
                    isDropZoneHover: false,
                    isInvalidDropTarget: false
                });
            },
            onDrop: () => {
                setDropState({
                    closestEdge: null,
                    isDropTarget: false,
                    isContainerTarget: false,
                    isDropZoneHover: false,
                    isInvalidDropTarget: false
                });
            }
        });
    }, [section.id, level, isDescendantOfDragged, isValidDropTarget, resolveDrop]);

    // Setup separate drop target for the drop zone area
    useEffect(() => {
        const dropZoneElement = dropZoneRef.current;
        if (!dropZoneElement || !canHaveChildren || hasChildren) return undefined;

        return dropTargetForElements({
            element: dropZoneElement,
            canDrop: ({ source }) => {
                const draggedId = source.data.sectionId as number;
                const draggedStyleId = source.data.styleId as number;

                // Can't drop on itself
                if (draggedId === section.id) return false;

                // Can't drop parent on its own child
                if (isDescendantOfDragged()) return false;

                // For drop zone, this is always a container drop - target parent is the current section
                const targetParentId = section.id;
                const _dropType = 'drop-zone';

                // Check style relationship validity
                if (!isValidDropTarget(draggedStyleId, targetParentId)) {
                    return false;
                }

                return source.data.type === 'section-item';
            },
            getData: () => ({
                type: 'drop-zone-target',
                sectionId: section.id,
                sectionName: section.section_name,
                level,
                parentId,
                canHaveChildren: true
            }),
            onDragEnter: () => {
                const isInvalid = isCurrentDropTargetInvalid();
                setDropState({
                    closestEdge: null,
                    isDropTarget: false,
                    isContainerTarget: false,
                    isDropZoneHover: true,
                    isInvalidDropTarget: isInvalid
                });
            },
            onDragLeave: () => {
                setDropState({
                    closestEdge: null,
                    isDropTarget: false,
                    isContainerTarget: false,
                    isDropZoneHover: false,
                    isInvalidDropTarget: false
                });
            },
            onDrop: () => {
                setDropState({
                    closestEdge: null,
                    isDropTarget: false,
                    isContainerTarget: false,
                    isDropZoneHover: false,
                    isInvalidDropTarget: false
                });
            }
        });
    }, [section, level, parentId, isDescendantOfDragged, canHaveChildren, hasChildren, isCurrentDropTargetInvalid, isValidDropTarget]);

    // Get wrapper classes based on states
    const getWrapperClasses = () => {
        const classes = [styles.sectionItemWrapper];

        if (isDragging) classes.push(styles.isDragging);
        if (dropState.isDropTarget) classes.push(styles.isDropTarget);
        if (dropState.isContainerTarget) classes.push(styles.isContainerDropTarget);
        // Empty-container drop feedback is carried by the inline "add as first
        // child" pill (see PageSection), so no full-row ring on drop-zone hover.
        if (dropState.isInvalidDropTarget && !dropState.isDropZoneHover) classes.push(styles.isInvalidDropTarget);
        if (isBeingDragged) classes.push(styles.isBeingDragged);
        if (dragContext.isDragActive && (isBeingDragged || isDescendantOfDragged())) {
            classes.push(styles.isDraggedOrChild);
        }

        return classes.join(' ');
    };

    // Top-level enclosing card carries the section's own UNIQUE style hue so its
    // border/accent match the row inside it. The card CSS derives the accent
    // colour from `--section-hue` (fixed S/L, theme-aware) — same model as the row.
    const cardAccentStyle =
        level === 0
            ? ({
                  '--section-hue': getStyleVisual(section.style_name, canHaveChildren).hue,
              } as React.CSSProperties)
            : undefined;

    return (
        <Box
            style={cardAccentStyle}
            className={`${getWrapperClasses()} ${
                level === 0
                    ? `${styles.topLevelCard} ${selectedSectionId === section.id ? styles.topLevelCardSelected : ''}`
                    : ''
            }`}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
        >
            {/* The line above the row: a drop in its top half lands above it. */}
            {dropState.closestEdge === 'top' && !dropState.isDropZoneHover && (
                <DropIndicator edge="top" gap="2px" />
            )}

            {/* Section Component */}
            <PageSection
                ref={elementRef}
                section={section}
                level={level}
                parentId={parentId}
                pageId={pageId}
                expandedSections={expandedSections}
                onToggleExpand={onToggleExpand}
                onRemoveSection={onRemoveSection}
                onAddChildSection={onAddChildSection}
                onAddSiblingAbove={onAddSiblingAbove}
                onAddSiblingBelow={onAddSiblingBelow}
                isDragActive={dragContext.isDragActive}
                overId={dropState.isDropTarget || dropState.isContainerTarget || dropState.isDropZoneHover ? section.id : null}
                draggedSectionId={dragContext.draggedSectionId}
                isDragging={isDragging}
                dragHandleProps={{
                    ref: dragHandleRef,
                    'data-drag-handle': true,
                    className: `${styles.dragHandle} ${isDragging ? styles.isDragging : ''}`
                }}

                showInsideDropZone={dragContext.isDragActive && canHaveChildren && !hasChildren && !isBeingDragged}
                dropZoneEmphasis={
                    dropState.isDropZoneHover
                        ? (dropState.isInvalidDropTarget ? 'invalid' : 'active')
                        : null
                }
                onSectionSelect={onSectionSelect}
                selectedSectionId={selectedSectionId}
                focusedSectionId={focusedSectionId}
                searchQuery={searchQuery}
                defaultBulkSelected={selectedIdsRef?.current.has(section.id) ?? false}
                onToggleSelect={onToggleSelect}
                selectionVersion={selectionVersion}
                bulkMode={bulkMode}
            />

            {/* Invisible drop target for empty containers — the visible "add as
                first child" hint is rendered inline inside PageSection via the
                showInsideDropZone prop. */}
            {dragContext.isDragActive && canHaveChildren && !hasChildren && !isBeingDragged && (
                <Box ref={dropZoneRef} className={styles.dropZoneTarget} />
            )}

            {/* The line below the row, at the level the drop lands on (indented for a first child, outdented when climbing out). */}
            {dropState.closestEdge === 'bottom' && !dropState.isDropZoneHover && (
                <DropIndicator edge="bottom" gap="2px" indent={`${((dropState.lineLevel ?? level) - level) * LEVEL_INDENT}px`} />
            )}

            {/* Render children if expanded */}
            {isExpanded && hasChildren && (
                <Box className={styles.childrenContainer}>
                    {section.children.map((child, childIndex) => (
                        <SectionItem
                            key={`section-${child.id}-${child.position || childIndex}`}
                            section={child}
                            level={level + 1}
                            index={childIndex}
                            parentId={section.id}
                            allSections={allSections}
                            pageId={pageId}
                            onRemoveSection={onRemoveSection}
                            onAddChildSection={onAddChildSection}
                            onAddSiblingAbove={onAddSiblingAbove}
                            onAddSiblingBelow={onAddSiblingBelow}
                            onSectionSelect={onSectionSelect}
                            selectedSectionId={selectedSectionId}
                            focusedSectionId={focusedSectionId}
                            searchQuery={searchQuery}
                            styleGroups={styleGroups}
                            selectedIdsRef={selectedIdsRef}
                            onToggleSelect={onToggleSelect}
                            selectionVersion={selectionVersion}
                            bulkMode={bulkMode}
                        />
                    ))}
                </Box>
            )}
        </Box>
    );
}, (prevProps, nextProps) => {
    return (
        prevProps.section.id === nextProps.section.id &&
        prevProps.section.section_name === nextProps.section.section_name &&
        prevProps.section.position === nextProps.section.position &&
        prevProps.section.children === nextProps.section.children &&
        prevProps.selectionVersion === nextProps.selectionVersion &&
        prevProps.bulkMode === nextProps.bulkMode &&
        prevProps.level === nextProps.level &&
        prevProps.index === nextProps.index &&
        prevProps.parentId === nextProps.parentId &&
        prevProps.selectedSectionId === nextProps.selectedSectionId &&
        prevProps.focusedSectionId === nextProps.focusedSectionId &&
        prevProps.searchQuery === nextProps.searchQuery &&
        prevProps.pageId === nextProps.pageId
    );
});

/**
 * The space before, between and after the page's top-level blocks. While a
 * section is dragged it opens into a drop target for the page's top level, so
 * a nested section can be taken out to the top without finding the edge of a
 * row: drop it in the gap, above `section` (`edge` top) or below it (bottom).
 */
function TopLevelGap({ section, edge, isDragActive, styleGroups }: {
    section: IPageSectionWithFields;
    edge: 'top' | 'bottom';
    isDragActive: boolean;
    styleGroups?: IStyleGroup[];
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [isOver, setIsOver] = useState(false);

    useEffect(() => {
        const element = ref.current;
        if (!element) return undefined;
        return dropTargetForElements({
            element,
            canDrop: ({ source }) => {
                if (source.data.type !== 'section-item') return false;
                // Styles that may only sit inside certain parents cannot go to the top level.
                const style = styleGroups ? findStyleById(source.data.styleId as number, styleGroups) : null;
                return !(style?.relationships && style.relationships.allowedParents.length > 0);
            },
            getData: ({ input, element }) => attachClosestEdge(
                { type: 'section-drop-target', sectionId: section.id, sectionName: section.section_name, parentId: null },
                { input, element, allowedEdges: [edge] },
            ),
            onDragEnter: () => setIsOver(true),
            onDragLeave: () => setIsOver(false),
            onDrop: () => setIsOver(false),
        });
    }, [section.id, section.section_name, edge, styleGroups]);

    const classes = [styles.topLevelGap];
    if (isDragActive) classes.push(styles.topLevelGapActive);
    if (isOver) classes.push(styles.topLevelGapOver);
    return (
        <div ref={ref} className={classes.join(' ')} aria-hidden>
            {isOver && <span className={styles.topLevelGapLabel}>Page top level</span>}
        </div>
    );
}

// Context for sections functionality
const SectionsContext = createContext<{
    expandedSections: Set<number>;
    onToggleExpand: (sectionId: number) => void;
    /** The page's top-level sections, with their children: the tree a drop resolves against. */
    rootSections: IPageSectionWithFields[];
} | null>(null);

function useSectionsContext() {
    const context = useContext(SectionsContext);
    if (!context) {
        throw new Error('useSectionsContext must be used within SectionsContext');
    }
    return context;
}

// Main sections list component - memoized for performance
const SectionsListComponent = function SectionsList({
    sections,
    expandedSections,
    onToggleExpand,
    onSectionMove,
    onRemoveSection,
    onAddChildSection,
    onAddSiblingAbove,
    onAddSiblingBelow,
    onSectionSelect,
    selectedSectionId,
    focusedSectionId,
    searchQuery,
    pageId,
    styleGroups,
    selectedIdsRef,
    onToggleSelect,
    selectionVersion,
    bulkMode,
    onAddSection
}: ISectionsListProps) {

    // Helper function to flatten all sections including nested children
    const flattenSections = useCallback((sections: IPageSectionWithFields[]): IPageSectionWithFields[] => {
        const result: IPageSectionWithFields[] = [];

        const flatten = (items: IPageSectionWithFields[]) => {
            items.forEach(section => {
                result.push(section);
                if (section.children && section.children.length > 0) {
                    flatten(section.children);
                }
            });
        };

        if (sections) {
            flatten(sections);
        }

        return result;
    }, []);

    // Memoize sections to prevent unnecessary re-renders
    const memoizedSections = useMemo(() => {
        return sections;
    }, [sections]);

    // Create flattened version of all sections for validation
    const allFlattenedSections = useMemo(() => {
        return flattenSections(sections || []);
    }, [sections, flattenSections]);
    const containerRef = useRef<HTMLDivElement>(null);
    const [dragState, setDragState] = useState<IDragState>({
        isDragActive: false,
        draggedSectionId: null
    });

    const [hoverPreviewState, setHoverPreviewState] = useState<IHoverPreviewState>({
        isHovering: false,
        targetSectionId: null,
        dropType: null,
        newParentId: null,
        newPosition: null,
        targetSectionName: null
    });

    /**
     * Calculates the new position for a dropped section using centralized positioning logic
     */
    const calculateNewPosition = useCallback((
        targetSection: IPageSectionWithFields,
        edge: Edge | null,
        targetParentId: number | null,
        isContainerDrop: boolean = false
    ): { newParentId: number | null; newPosition: number } => {
        if (isContainerDrop) {
            // Dropping into a container - becomes first child
            const result = calculateContainerDropPosition(targetSection.id);
            return {
                newParentId: result.newParentId as number | null,
                newPosition: result.newPosition
            };
        }

        // Get siblings in the target container
        const siblings = targetParentId
            ? (findSectionById(targetParentId, sections || [])?.children || [])
            : (sections || []);

        const result = calculateDragDropPosition(targetSection, edge, siblings, targetParentId);
        return {
            newParentId: result.newParentId as number | null,
            newPosition: result.newPosition
        };
    }, [sections]);

    // Set up auto-scroll with proper reinitialization
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return undefined;

        return autoScrollForElements({
            element: container,
        });
    }, [sections, expandedSections]); // Re-run when sections or expanded state changes

    // Monitor for drag and drop
    useEffect(() => {
        return monitorForElements({
            canMonitor: ({ source }) => source.data.type === 'section-item',
            onDragStart: ({ source }) => {
                const sectionId = source.data.sectionId as number;

                setDragState({
                    isDragActive: true,
                    draggedSectionId: sectionId
                });
            },
            onDrop: ({ location, source }) => {
                setDragState({
                    isDragActive: false,
                    draggedSectionId: null
                });

                // Clear the preview state when drag ends
                setHoverPreviewState({
                    isHovering: false,
                    targetSectionId: null,
                    dropType: null,
                    newParentId: null,
                    newPosition: null,
                    targetSectionName: null
                });

                if (!location.current.dropTargets.length) {
                    return;
                }

                const draggedSectionId = source.data.sectionId as number;
                const target = location.current.dropTargets[0];
                const targetSectionId = target.data.sectionId as number;

                if (!sections) return;

                const draggedSection = findSectionById(draggedSectionId, sections);
                const targetSection = findSectionById(targetSectionId, sections);

                if (!draggedSection || !targetSection) {
                    return;
                }

                const isContainerDrop = target.data.type === 'container-drop-target';
                const isDropZoneDrop = target.data.type === 'drop-zone-target';
                const isAnyContainerDrop = isContainerDrop || isDropZoneDrop;
                const edge = isAnyContainerDrop ? null : extractClosestEdge(target.data);
                const targetParentId = isAnyContainerDrop ? null : (target.data.parentId as number | null);

                const { newParentId, newPosition } = calculateNewPosition(
                    targetSection,
                    edge,
                    targetParentId,
                    isAnyContainerDrop
                );

                // Find the old parent information
                const oldParentId = findParentId(draggedSectionId, sections);

                // Determine old parent information based on current location
                let oldParentPageId: number | null = null;
                let oldParentSectionId: number | null = null;

                if (oldParentId === null) {
                    // Section was at page level, send the page ID
                    oldParentPageId = pageId || null;
                } else {
                    // Section was inside another section, send the section ID
                    oldParentSectionId = oldParentId;
                }

                // Execute the section move with API call
                onSectionMove({
                    draggedSectionId,
                    newParentId,
                    newPosition,
                    pageId,
                    draggedSection,
                    newParent: newParentId ? findSectionById(newParentId, sections) : null,
                    descendantIds: getAllDescendantIds(draggedSection),
                    totalMovingItems: 1 + getAllDescendantIds(draggedSection).length,
                    oldParentPageId,
                    oldParentSectionId
                });
            },
        });
    }, [sections, calculateNewPosition, pageId, onSectionMove]);


    return (
        <DragContext.Provider value={dragState}>
            <HoverPreviewContext.Provider value={{ hoverState: hoverPreviewState, setHoverState: setHoverPreviewState }}>
                <SectionsContext.Provider value={{ expandedSections, onToggleExpand, rootSections: memoizedSections ?? [] }}>


                    <Box
                        ref={containerRef}
                        data-scroll-container
                        className={styles.sectionsContainer}
                    >
                        {sections === undefined || sections === null ? (
                            // Loading state - show nothing until data is loaded
                            null
                        ) : sections.length === 0 ? (
                            <Paper className={styles.emptyState}>
                                <Text className={styles.emptyStateIcon}>📄</Text>
                                <Text className={styles.emptyStateTitle}>No sections yet</Text>
                                <Text className={styles.emptyStateSubtitle}>
                                    Add your first section to get started
                                </Text>
                                {onAddSection && (
                                    <Button
                                        className={styles.emptyStateAction}
                                        leftSection={<IconPlus size={16} />}
                                        size="md"
                                        variant="filled"
                                        onClick={onAddSection}
                                    >
                                        Add Section
                                    </Button>
                                )}
                            </Paper>
                        ) : (
                            <div className={styles.sectionsList}>
                                {memoizedSections?.map((section, index) => (
                                    <Fragment key={`section-${section.id}-${section.position || index}`}>
                                    <TopLevelGap section={section} edge="top" isDragActive={dragState.isDragActive} styleGroups={styleGroups} />
                                    <SectionItem
                                        section={section}
                                        level={0}
                                        index={index}
                                        parentId={null}
                                        allSections={allFlattenedSections}
                                        pageId={pageId || 0}
                                        onRemoveSection={onRemoveSection}
                                        onAddChildSection={onAddChildSection}
                                        onAddSiblingAbove={onAddSiblingAbove}
                                        onAddSiblingBelow={onAddSiblingBelow}
                                        onSectionSelect={onSectionSelect}
                                        selectedSectionId={selectedSectionId}
                                        focusedSectionId={focusedSectionId}
                                        searchQuery={searchQuery}
                                        styleGroups={styleGroups}
                                        selectedIdsRef={selectedIdsRef}
                                        onToggleSelect={onToggleSelect}
                                        selectionVersion={selectionVersion}
                                        bulkMode={bulkMode}
                                    />
                                    </Fragment>
                                ))}
                                {memoizedSections && memoizedSections.length > 0 && (
                                    <TopLevelGap section={memoizedSections[memoizedSections.length - 1]} edge="bottom" isDragActive={dragState.isDragActive} styleGroups={styleGroups} />
                                )}
                            </div>
                        )}
                    </Box>
                </SectionsContext.Provider>
            </HoverPreviewContext.Provider>
        </DragContext.Provider>
    );
};

export const SectionsList = memo(SectionsListComponent, (prevProps, nextProps) => {
    return (
        prevProps.sections === nextProps.sections &&
        prevProps.expandedSections === nextProps.expandedSections &&
        prevProps.selectedSectionId === nextProps.selectedSectionId &&
        prevProps.focusedSectionId === nextProps.focusedSectionId &&
        prevProps.searchQuery === nextProps.searchQuery &&
        prevProps.pageId === nextProps.pageId &&
        prevProps.styleGroups === nextProps.styleGroups &&
        prevProps.selectionVersion === nextProps.selectionVersion &&
        prevProps.bulkMode === nextProps.bulkMode
    );
});
