/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import {
  Select,
  Group,
  Stack,
  Box,
  Text,
  LoadingOverlay,
  UnstyledButton,
  HoverCard,
  Menu,
  NumberInput,
} from "@mantine/core";
import {
  Schedule,
  type ScheduleEventData,
  ScheduleHeader,
  type ScheduleViewLevel,
} from "@mantine/schedule";
import "@mantine/schedule/styles.css";
import dayjs from "dayjs";
import { useQueryClient } from "@tanstack/react-query";
import { useScheduledJobsAll } from "../../../../../hooks/useScheduledJobs";
import { REACT_QUERY_CONFIG } from "../../../../../config/react-query.config";
import { useCallback, useEffect, useMemo, useState } from "react";
import { type IScheduledJobFilters } from "../../../../../types/responses/admin/scheduled-jobs.types";
import { STATUS_LEGEND } from "../utils/job-status";
import { useUsers } from "../../../../../hooks/useUsers";
import { type IUserBasic } from "../../../../../types/responses/admin/users.types";
import { useActions } from "../../../../../hooks/useActions";
import { ScheduledJobDetailsModal } from "../scheduled-job-details-modal/ScheduledJobDetailsModal";
import { useScheduledJobManager } from "../utils/hooks/useScheduledJobManager";
import { DeleteJobModal } from "../delete-job-modal/DeleteJobModal";
import { mapJobsToEvents, type IJobEventPayload } from "./calendar-helpers";
import { EventHoverDetails } from "./EventHoverDetails";
import classes from "./ScheduledJobsCalendar.module.css";
import { ScheduledJobActionsMenuItems } from "../utils/ScheduledJobActionsMenuItems";
import { type DateStringValue, getStartOfWeek } from "@mantine/dates";
import { appliedFilterCount, FilterActions, FilterCard, FilterToggleButton, sameFilterValues } from '../../../shared/common/FilterControls';
import { EmptyState } from "../../../shared/common/EmptyState";
import { PageHeader } from "../../../shared/common/PageHeader";

/**
 * Screen coordinates and metadata for the right-click context menu.
 * Stored in state when the user right-clicks an event; cleared on close.
 */
interface IContextMenuState {
  /** Viewport X coordinate where the menu should anchor */
  x: number;
  /** Viewport Y coordinate where the menu should anchor */
  y: number;
  /** ID of the targeted scheduled job */
  jobId: number | null;
  /** Job description — passed to the delete confirmation dialog */
  description?: string;
  /** Current job status — gates which context actions are available */
  status?: string;
}

/**
 * Full-featured calendar view for browsing and managing scheduled jobs.
 *
 * Renders a Mantine `Schedule` with four view levels (month / week / day / year).
 * Month, week, and day views share a unified custom `renderEvent` that provides:
 * - **HoverCard** on mouse hover with detailed job metadata
 * - **Left-click** to open the {@link ScheduledJobDetailsModal}
 * - **Right-click** context menu with Execute / Delete actions
 *
 * Year view uses Mantine defaults (no event-level interaction).
 *
 * The component auto-fetches jobs for the currently visible date range
 * and re-fetches whenever the user navigates dates, changes view, or applies filters.
 */
export default function ScheduledJobsCalendar() {
  const queryClient = useQueryClient();

  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [currentActionId, setCurrentActionId] = useState<number | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<number | undefined>(
    undefined,
  );
  const [modalOpened, setModalOpened] = useState(false);
  const [contextMenu, setContextMenu] = useState<IContextMenuState | null>(
    null,
  );
  const [maxEventsPerDay, setMaxEventsPerDay] = useState<number>(10);

  const {
    handleExecuteJob,
    handleDeleteJob,
    handleConfirmDelete,
    deleteModal,
    setDeleteModal,
  } = useScheduledJobManager();

  const [view, setView] = useState<ScheduleViewLevel>("month");
  const [date, setDate] = useState(dayjs().format("YYYY-MM-DD"));
  const nav = getNavigationHandlers(date, view);

  const [params, setParams] = useState<IScheduledJobFilters>({
    pageSize: undefined,
    dateType: "date_to_be_executed",
    dateFrom: dayjs().startOf("month").format("YYYY-MM-DD"),
    dateTo: dayjs().endOf("month").format("YYYY-MM-DD"),
    includeTransactions: true,
    userId: undefined,
    actionId: undefined,
  });

  const { data: scheduledJobsData, isFetching } = useScheduledJobsAll(params);
  const { data: usersData } = useUsers();
  const { data: actionsData } = useActions({ pageSize: 100 });

  /** Transformed events array for the Schedule component. */
  const events = useMemo(
    () => mapJobsToEvents(scheduledJobsData?.scheduledJobs || []),
    [scheduledJobsData],
  );

  /** Dropdown options for the user filter, formatted as "[code] - email". */
  const userOptions = useMemo(
    () =>
      (usersData?.users || []).map((user: IUserBasic) => ({
        value: user.id,
        label: `[${user.code}] - ${user.email}`,
      })),
    [usersData],
  );

  /** Dropdown options for the action filter. */
  const actionOptions = useMemo(
    () =>
      (actionsData?.actions || []).map((action) => ({
        value: action.id,
        label: action.name,
      })),
    [actionsData],
  );

  /**
   * Recalculates the date range in `params` based on the given anchor date
   * and view level. Called whenever the user navigates or switches views.
   *
   * @param newDate  - ISO date string used as the centre of the range
   * @param currentView - Active view level to determine the range unit
   */
  const updateRange = useCallback(
    (newDate: string, currentView: ScheduleViewLevel) => {
      const unit = currentView === "year" ? "year" : currentView;
      const start = dayjs(newDate).startOf(unit);
      const end = dayjs(newDate).endOf(unit);

      setParams((prev) => ({
        ...prev,
        dateFrom: start.format("YYYY-MM-DD"),
        dateTo: end.format("YYYY-MM-DD"),
      }));
    },
    [],
  );

  /**
   * Handles date navigation from the Schedule toolbar.
   * Updates both the displayed date and the data fetch range.
   *
   * @param newDate - ISO date string selected in the calendar
   */
  const handleDateChange = useCallback(
    (newDate: string) => {
      setDate(newDate);
      updateRange(newDate, view);
    },
    [view, updateRange],
  );

  /**
   * Handles view level change (month / week / day / year).
   * Updates the view state and recalculates the fetch range.
   *
   * @param newView - The newly selected view level
   */
  const handleViewChange = useCallback(
    (newView: ScheduleViewLevel) => {
      setView(newView);
      updateRange(date, newView);
    },
    [date, updateRange],
  );

  /** Applies the currently selected user / action filters to the query params. */
  const handleApplyFilters = useCallback(() => {
    setParams((prev) => ({
      ...prev,
      userId: currentUserId ?? undefined,
      actionId: currentActionId ?? undefined,
    }));
  }, [currentUserId, currentActionId]);

  /** Clears all user / action filters and resets the query params. */
  const handleResetFilters = useCallback(() => {
    setCurrentUserId(null);
    setCurrentActionId(null);
    setParams((prev) => ({
      ...prev,
      userId: undefined,
      actionId: undefined,
    }));
  }, []);

  /**
   * Invalidates the calendar's all-pages jobs query to force a fresh fetch.
   * Used by the Refresh button as a clean alternative to mutating params.
   */
  const handleRefresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.SCHEDULED_JOBS_CALENDAR_ALL });
  }, [queryClient]);

  /**
   * Opens the right-click context menu anchored to the pointer position.
   * Extracts the job payload from the event for the menu actions.
   *
   * @param e     - The native mouse event (prevented + stopped)
   * @param event - The `ScheduleEventData` that was right-clicked
   */
  const openContextMenu = useCallback(
    (e: React.MouseEvent, event: ScheduleEventData) => {
      e.preventDefault();
      e.stopPropagation();
      const payload = event.payload as IJobEventPayload | undefined;
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        jobId: Number(event.id),
        description: payload?.description ?? "",
        status: payload?.status ?? "",
      });
    },
    [],
  );

  const openDetailsModal = useCallback((event: ScheduleEventData) => {
    setSelectedJobId(Number(event.id));
    setModalOpened(true);
  }, []);

  /**
   * Shared event renderer for month, week, and day views.
   *
   * Wraps each event in a `HoverCard` that shows {@link EventHoverDetails}
   * on hover. The underlying `UnstyledButton` handles:
   * - **onClick** → opens the {@link ScheduledJobDetailsModal}
   * - **onContextMenu** → opens the Execute / Delete context menu
   *
   * The native `title` prop from Mantine is stripped to prevent
   * a redundant browser tooltip from appearing alongside the HoverCard.
   *
   * @param event - Schedule event data containing the job payload
   * @param props - Internal Mantine props forwarded to the event DOM element
   * @returns A HoverCard-wrapped interactive event element
   */
  const renderEventWithHover = useCallback(
    (event: ScheduleEventData, props: Record<string, unknown>) => {
      const payload = event.payload as IJobEventPayload | undefined;
      const { title: _nativeTitle, ...restProps } = props;

      return (
        <HoverCard
          width={280}
          position="right"
          closeDelay={0}
          openDelay={250}
          transitionProps={{ duration: 80 }}
          withinPortal
        >
          <HoverCard.Target>
            <UnstyledButton
              {...restProps}
              onClick={(e: React.MouseEvent) => {
                e.stopPropagation();
                openDetailsModal(event);
              }}
              onContextMenu={(e: React.MouseEvent) => openContextMenu(e, event)}
            />
          </HoverCard.Target>
          <HoverCard.Dropdown>
            {payload ? (
              <EventHoverDetails payload={payload} />
            ) : (
              <Text size="xs">No details available</Text>
            )}
          </HoverCard.Dropdown>
        </HoverCard>
      );
    },
    [openContextMenu, openDetailsModal],
  );

  /** Closes the context menu on Escape key or scroll anywhere on the page. */
  useEffect(() => {
    if (!contextMenu) return undefined;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    const handleScroll = () => setContextMenu(null);

    globalThis.addEventListener("keydown", handleEscape);
    globalThis.addEventListener("scroll", handleScroll, true);

    return () => {
      globalThis.removeEventListener("keydown", handleEscape);
      globalThis.removeEventListener("scroll", handleScroll, true);
    };
  }, [contextMenu]);

  const isFiltersActive =
    currentUserId !== null ||
    currentActionId !== null ||
    !!params.userId ||
    !!params.actionId;

  // eslint-disable-next-line consistent-return -- exhaustive switch over ScheduleViewLevel; all reachable paths return, so an explicit trailing return would only widen the type to `| undefined` and break callers.
  function getNavigationHandlers(
    date: DateStringValue,
    view: ScheduleViewLevel,
  ) {
    const d = dayjs(date);
    switch (view) {
      case "day":
        return {
          previous: d.subtract(1, "day"),
          next: d.add(1, "day"),
        };
      case "week":
        return {
          previous: d.subtract(1, "week"),
          next: d.add(1, "week"),
        };
      case "month":
        return {
          previous: d.subtract(1, "month").startOf("month"),
          next: d.add(1, "month").startOf("month"),
        };
      case "year":
        return {
          previous: d.subtract(1, "year").startOf("year"),
          next: d.add(1, "year").startOf("year"),
        };
    }
  }

  // eslint-disable-next-line consistent-return -- exhaustive switch over ScheduleViewLevel; all reachable paths return, so an explicit trailing return would only widen the type to `| undefined` and break callers.
  function getHeaderLabel(date: DateStringValue, view: ScheduleViewLevel) {
    const d = dayjs(date);
    switch (view) {
      case "day":
        return d.format("dddd, MMMM D, YYYY");
      case "week": {
        const start = dayjs(getStartOfWeek(date, 1));
        const end = start.add(6, "day");
        if (start.month() === end.month()) {
          return `${start.format("MMM D")} – ${end.format("D, YYYY")}`;
        }
        return `${start.format("MMM D")} – ${end.format("MMM D, YYYY")}`;
      }
      case "month":
        return d.format("MMMM YYYY");
      case "year":
        return d.format("YYYY");
    }
  }

  return (
    <div>
      <Stack gap="xs">
          {/* Reusable PageHeader with Legend as children */}
          <PageHeader
            title="Scheduled Jobs Calendar"
            subtitle="Manage and monitor scheduled jobs via calendar"
            badge={scheduledJobsData?.totalCount}
            badgeLoading={scheduledJobsData === undefined && isFetching}
            badgeAriaLabel="jobs"
          >
            <FilterToggleButton screenId="scheduled-jobs-calendar" appliedCount={appliedFilterCount({ userId: params.userId, actionId: params.actionId }, {})} />
            {/* Legend as children */}
            <Group gap="sm" align="center">
              {STATUS_LEGEND.map((s) => (
                <Group key={s.label} gap={4} wrap="nowrap">
                  <div
                    className={classes.legendDot}
                    style={{ backgroundColor: s.color }}
                  />
                  <Text size="xs" c="dimmed">
                    {s.label}
                  </Text>
                </Group>
              ))}
            </Group>
          </PageHeader>

        <FilterCard
          screenId="scheduled-jobs-calendar"
          actions={
            <FilterActions
              onApply={handleApplyFilters}
              onReset={handleResetFilters}
              onRefresh={handleRefresh}
              isApplyDisabled={sameFilterValues(
                { userId: currentUserId, actionId: currentActionId },
                { userId: params.userId, actionId: params.actionId },
              )}
            />
          }
        >
          <Select
            label="User"
            placeholder="All users"
            data={userOptions}
            value={currentUserId}
            onChange={(value) =>
              setCurrentUserId(value ? Number(value) : null)
            }
            clearable
            searchable
            flex={1}
          />
          <Select
            label="Action"
            placeholder="All actions"
            data={actionOptions}
            value={currentActionId}
            onChange={(val) => setCurrentActionId(val ? Number(val) : null)}
            clearable
            searchable
            flex={1}
          />
        </FilterCard>

        <Box className={classes.calendarWrapper}>
          {/* First load only; a reload keeps the calendar visible (DESIGN.md Loading). A calendar skeleton is
              left for the calendar's own fixes (audit JC1-JC3). */}
          <LoadingOverlay
            visible={scheduledJobsData === undefined && isFetching}
            overlayProps={{ blur: 0, backgroundOpacity: 0.35 }}
            loaderProps={{ size: "md" }}
          />

          {scheduledJobsData !== undefined && events.length === 0 && (
            <EmptyState
              title="No scheduled jobs found"
              description={
                isFiltersActive
                  ? "No jobs match your current filters (User / Action)"
                  : "There are no scheduled jobs in the selected time period"
              }
            />
          )}

          <ScheduleHeader>
            <Group align="flex-end" gap="sm" w="100%">
              {/* --- LEFT SECTION --- */}
              <ScheduleHeader.Previous
                onClick={() =>
                  setDate(nav.previous.format("YYYY-MM-DD") as DateStringValue)
                }
              />

              <ScheduleHeader.Control miw={200}>
                {getHeaderLabel(date, view)}
              </ScheduleHeader.Control>

              <ScheduleHeader.Next
                onClick={() =>
                  setDate(nav.next.format("YYYY-MM-DD") as DateStringValue)
                }
              />

              <ScheduleHeader.Today
                onClick={() =>
                  setDate(dayjs().format("YYYY-MM-DD") as DateStringValue)
                }
              />

              {/* --- SPACER: This pushes the items below to the far right --- */}
              <div style={{ flex: 1 }} />

              {/* --- RIGHT SECTION --- */}
              <ScheduleHeader.ViewSelect value={view} onChange={setView} />

              {view === "month" && (
                <NumberInput
                  label="Events/day"
                  value={maxEventsPerDay}
                  onChange={(val) =>
                    setMaxEventsPerDay(
                      typeof val === "number" ? Math.max(1, val) : 10,
                    )
                  }
                  min={1}
                  max={50}
                  step={5}
                  w={130}
                  size="xs"
                />
              )}
            </Group>
          </ScheduleHeader>
          {/*
            `onEventClick` is intentionally NOT set on Schedule because
            the year view does not support it and throws a console error.
            All click handling is done inside `renderEventWithHover`.
          */}
          <Schedule
            date={date}
            onDateChange={handleDateChange}
            view={view}
            onViewChange={handleViewChange}
            events={events}
            defaultView="month"
            monthViewProps={{
              maxEventsPerDay,
              renderEvent: renderEventWithHover,
              highlightToday: true,
              firstDayOfWeek: 1,
              withHeader: false,
            }}
            weekViewProps={{
              renderEvent: renderEventWithHover,
              highlightToday: true,
              firstDayOfWeek: 1,
              withCurrentTimeIndicator: true,
              withCurrentTimeBubble: true,
              withHeader: false,
            }}
            dayViewProps={{
              renderEvent: renderEventWithHover,
              withCurrentTimeIndicator: true,
              withCurrentTimeBubble: true,
              withHeader: false,
            }}
            yearViewProps={{
              highlightToday: true,
              withHeader: false,
            }}
          />
        </Box>

        {contextMenu && (
          <Menu
            opened
            onClose={() => setContextMenu(null)}
            position="bottom-start"
            withinPortal
          >
            <Menu.Target>
              <div
                style={{
                  position: "fixed",
                  top: contextMenu.y,
                  left: contextMenu.x,
                  width: 1,
                  height: 1,
                }}
              />
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>Job #{contextMenu.jobId}</Menu.Label>
              {contextMenu.jobId && (
                <ScheduledJobActionsMenuItems
                  jobId={contextMenu.jobId}
                  status={contextMenu.status ?? ""}
                  description={contextMenu.description ?? ""}
                  onExecuteJob={handleExecuteJob}
                  onDeleteJob={handleDeleteJob}
                  onActionComplete={() => setContextMenu(null)}
                />
              )}
            </Menu.Dropdown>
          </Menu>
        )}

        <ScheduledJobDetailsModal
          opened={modalOpened}
          onClose={() => {
            setModalOpened(false);
            setSelectedJobId(undefined);
          }}
          jobId={selectedJobId}
          onExecuteJob={handleExecuteJob}
          onDeleteJob={handleDeleteJob}
        />

        <DeleteJobModal
          opened={deleteModal.opened}
          onClose={() =>
            setDeleteModal({
              opened: false,
              jobId: undefined,
              jobDescription: undefined,
            })
          }
          jobId={deleteModal.jobId}
          jobDescription={deleteModal.jobDescription}
          onConfirm={handleConfirmDelete}
        />
      </Stack>
    </div>
  );
}
