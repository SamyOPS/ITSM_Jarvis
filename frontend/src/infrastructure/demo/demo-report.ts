import type { AdminUserSummary } from '../../domain/auth/admin-user-summary';
import type { ReferentialCatalogSnapshot } from '../../domain/referentials/referential-catalog';
import type { TicketDetailSnapshot } from '../../domain/ticketing/ticket-detail';
import type {
  ReportingBreakdown,
  ReportingOverview,
} from '../api/reporting-api';

type Ticket = TicketDetailSnapshot['ticket'];

export function demoReport(
  endpoint: string,
  tickets: Ticket[],
  params: URLSearchParams,
  catalog: ReferentialCatalogSnapshot,
  users: AdminUserSummary[],
) {
  const filters: ReportingOverview['filters'] = {
    assignedToUserId: params.get('assignedToUserId'),
    assignmentGroupId: params.get('assignmentGroupId'),
    categoryId: params.get('categoryId'),
    from: params.get('from'),
    priorityId: params.get('priorityId'),
    status: params.get('status'),
    to: params.get('to'),
    type: params.get('type'),
  };
  const { from, to, ...fields } = filters;
  const entries = tickets.filter((ticket) => {
    const date = ticket.createdAt.slice(0, 10);
    return (
      (!from || date >= from.slice(0, 10)) &&
      (!to || date <= to.slice(0, 10)) &&
      Object.entries(fields).every(
        ([key, value]) =>
          !value || ticket[key as keyof typeof fields] === value,
      )
    );
  });
  const byStatus = (status: string, rows = entries) =>
    rows.filter((entry) => entry.status === status).length;
  const statusCounts = (rows = entries) => ({
    closed: byStatus('CLOSED', rows),
    inProgress: byStatus('IN_PROGRESS', rows),
    open: byStatus('OPEN', rows),
    pending: byStatus('PENDING', rows),
    resolved: byStatus('RESOLVED', rows),
  });

  if (endpoint === 'overview') {
    const assigned = entries.filter(
      (entry) => entry.assignedToUserId || entry.assignmentGroupId,
    ).length;
    return {
      filters,
      kpis: {
        averageResolutionTimeMinutes: null,
        averageResponseTimeMinutes: null,
      },
      totals: {
        ...statusCounts(),
        total: entries.length,
        assigned,
        unassigned: entries.length - assigned,
        incidents: entries.filter((entry) => entry.type === 'INCIDENT').length,
        requests: entries.filter((entry) => entry.type === 'REQUEST').length,
        overdue: 0,
        responseOverdue: 0,
        resolutionOverdue: 0,
        slaTtrOnTime: 0,
        slaTtrOverdue: 0,
      },
    } satisfies ReportingOverview;
  }
  if (endpoint === 'agent-performance') {
    return {
      filters,
      agents: users
        .filter((user) => user.role === 'AGENT')
        .map((user) => {
          const assigned = entries.filter(
            (entry) => entry.assignedToUserId === user.id,
          );
          return {
            agentId: user.id,
            agentName: user.displayName,
            averageResolutionTimeMinutes: null,
            ticketsAssigned: assigned.length,
            ticketsOverdue: 0,
            ticketsResolved:
              byStatus('RESOLVED', assigned) + byStatus('CLOSED', assigned),
          };
        }),
    };
  }
  const byField = (
    key: keyof Ticket,
    choices: { id: string; name: string | null }[],
  ) =>
    choices
      .map(({ id, name }) => ({
        id,
        name: name ?? id,
        count: entries.filter((entry) => entry[key] === id).length,
      }))
      .filter(({ count }) => count > 0);
  const days = [
    ...new Set(entries.map((entry) => entry.createdAt.slice(0, 10))),
  ].sort();
  const periods = days.map((period) => ({
    period,
    ...statusCounts(
      entries.filter((entry) => entry.createdAt.startsWith(period)),
    ),
  }));
  return {
    filters,
    ticketActivityTimeline: periods.map(
      ({ period, closed, open, resolved }) => ({
        period,
        closed,
        open,
        resolved,
        overdue: 0,
      }),
    ),
    ticketsByAgent: byField(
      'assignedToUserId',
      users.map(({ id, displayName }) => ({ id, name: displayName })),
    ),
    ticketsByCategory: byField('categoryId', catalog.categories),
    ticketsByChannel: byField('channelId', catalog.channels),
    ticketsByDay: days.map((date) => ({
      date,
      count: entries.filter((entry) => entry.createdAt.startsWith(date)).length,
    })),
    ticketsByPriority: byField('priorityId', catalog.priorities),
    ticketsByStatus: byField(
      'status',
      ['OPEN', 'IN_PROGRESS', 'PENDING', 'RESOLVED', 'CLOSED'].map((id) => ({
        id,
        name: id,
      })),
    ),
    ticketsByStatusPeriod: periods,
    ticketsResolutionTimeByPriority: [],
  } satisfies ReportingBreakdown;
}
