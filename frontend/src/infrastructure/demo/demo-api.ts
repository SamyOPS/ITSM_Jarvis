import type { AdminUserSummary } from '../../domain/auth/admin-user-summary';
import type { AuthSessionSnapshot } from '../../domain/auth/auth-session';
import type { KnowledgeArticle } from '../../domain/knowledge/knowledge-article';
import type { PlanningTask } from '../../domain/planning/planning-task';
import type { ReferentialCatalogSnapshot } from '../../domain/referentials/referential-catalog';
import type { TicketCommentSnapshot } from '../../domain/ticketing/ticket-comment';
import type { TicketDetailSnapshot } from '../../domain/ticketing/ticket-detail';
import type { GroupChatMessageSnapshot } from '../api/group-chat-api';
import type {
  NotificationPreferenceKey,
  NotificationPreferences,
} from '../api/notifications-api';
import { getFrontendRuntimeConfig } from '../config/env';
import { demoReport } from './demo-report';

export const demoAccessToken = 'local-demo-session';
const agentId = 'demo-agent';
const groupId = 'demo-support';
const now = () => new Date().toISOString();
const equipmentTypes = [
  { id: 'computer', name: 'Ordinateur' },
  { id: 'monitor', name: 'Ecran' },
  { id: 'printer', name: 'Imprimante' },
  { id: 'network-device', name: 'Reseau' },
];

type Equipment = ReferentialCatalogSnapshot['cis'][number];

function demoEquipment(
  details: Pick<Equipment, 'id' | 'name' | 'ciTypeId' | 'status'> &
    Partial<Equipment>,
): Equipment {
  return {
    assignedUserId: null,
    serialNumber: null,
    brand: null,
    model: null,
    operatingSystem: null,
    location: 'Siège',
    purchaseDate: null,
    warrantyEndDate: null,
    ipAddress: null,
    macAddress: null,
    cpuName: null,
    diskSpaceGb: null,
    ramMb: null,
    keyboardLayout: null,
    osVersion: null,
    price: null,
    comment: null,
    archivedAt: null,
    createdAt: null,
    ...details,
  };
}

const catalog: ReferentialCatalogSnapshot = {
  categories: [
    { id: 'it', name: 'Informatique', parentId: null },
    { id: 'network', name: 'Réseau et accès', parentId: 'it' },
    { id: 'hardware', name: 'Matériel', parentId: 'it' },
  ],
  channels: [{ id: 'portal', name: 'Portail' }],
  cis: [
    demoEquipment({
      id: 'demo-laptop',
      name: 'Portable Support 01',
      ciTypeId: 'computer',
      status: 'IN_SERVICE',
      assignedUserId: agentId,
      brand: 'Lenovo',
      model: 'ThinkPad T14',
      operatingSystem: 'Windows 11',
      ramMb: 16384,
      diskSpaceGb: 512,
    }),
    demoEquipment({
      id: 'demo-spare',
      name: 'Portable de réserve',
      ciTypeId: 'computer',
      status: 'IN_STOCK',
      brand: 'Dell',
      model: 'Latitude 5440',
      location: 'Stock informatique',
    }),
    demoEquipment({
      id: 'demo-monitor',
      name: 'Écran Support 01',
      ciTypeId: 'monitor',
      status: 'IN_SERVICE',
      assignedUserId: agentId,
      brand: 'Dell',
      model: 'P2422H',
    }),
    demoEquipment({
      id: 'demo-printer',
      name: 'Imprimante Accueil',
      ciTypeId: 'printer',
      status: 'MAINTENANCE',
      brand: 'Brother',
      location: 'Accueil',
    }),
    demoEquipment({
      id: 'demo-switch',
      name: 'Switch Salle réseau',
      ciTypeId: 'network-device',
      status: 'IN_SERVICE',
      brand: 'Cisco',
      location: 'Salle réseau',
    }),
  ],
  ciTypes: equipmentTypes,
  groups: [
    {
      id: groupId,
      name: 'Support informatique',
      description: null,
      level: 'N1',
    },
  ],
  priorities: [
    {
      id: 'p1',
      name: 'Critique',
      level: 1,
      responseHours: 1,
      resolutionHours: 4,
    },
    { id: 'p2', name: 'Haute', level: 2, responseHours: 2, resolutionHours: 8 },
    {
      id: 'p3',
      name: 'Normale',
      level: 3,
      responseHours: 4,
      resolutionHours: 24,
    },
    {
      id: 'p4',
      name: 'Basse',
      level: 4,
      responseHours: 8,
      resolutionHours: 48,
    },
  ],
};

const users: AdminUserSummary[] = [
  {
    id: agentId,
    displayName: 'Camille Démo',
    email: 'camille@example.invalid',
    firstName: 'Camille',
    lastName: 'Démo',
    groupId,
    groupIds: [groupId],
    isActive: true,
    role: 'AGENT',
  },
  {
    id: 'demo-requester',
    displayName: 'Alex Martin',
    email: 'alex@example.invalid',
    firstName: 'Alex',
    lastName: 'Martin',
    groupId: null,
    isActive: true,
    role: 'DEMANDEUR',
  },
];

type Ticket = TicketDetailSnapshot['ticket'];
type TicketChanges = Partial<
  Ticket &
    NonNullable<TicketDetailSnapshot['incident']> &
    NonNullable<TicketDetailSnapshot['request']>
>;

function createTicket(
  index: number,
  type: string,
  changes: TicketChanges,
): TicketDetailSnapshot {
  const {
    impact = 'MEDIUM',
    urgency = 'MEDIUM',
    requestType = 'OTHER',
    ...fields
  } = changes;
  const id = `demo-ticket-${index}`;
  const ticket: Ticket = {
    assignedToUserId: null,
    assignmentGroupId: null,
    archivedAt: null,
    categoryId: 'network',
    channelId: 'portal',
    ciId: null,
    createdAt: now(),
    createdByUserId: agentId,
    description: '',
    priorityId: 'p3',
    requestedForUserId: null,
    resolutionDueAt: null,
    resolutionSlaStatus: null,
    responseDueAt: null,
    responseSlaStatus: null,
    status: 'OPEN',
    title: '',
    ...fields,
    id,
    number: `TICK-${String(index).padStart(6, '0')}`,
    type,
  };
  return {
    ticket,
    priorityName: priorityName(ticket.priorityId),
    incident:
      type === 'INCIDENT'
        ? { ticketId: id, impact, urgency, rootCause: null, workaround: null }
        : null,
    request:
      type === 'REQUEST'
        ? { ticketId: id, requestType, approvalStatus: null, fulfilledAt: null }
        : null,
  };
}

function priorityName(id: string) {
  return (
    catalog.priorities.find((priority) => priority.id === id)?.name ?? null
  );
}

function createDemoData() {
  const examples: [
    type: 'INCIDENT' | 'REQUEST',
    title: string,
    status: string,
    priorityId: string,
    daysAgo: number,
    ciId: string | null,
  ][] = [
    [
      'INCIDENT',
      'Connexion VPN impossible',
      'IN_PROGRESS',
      'p2',
      0,
      'demo-laptop',
    ],
    [
      'REQUEST',
      'Installer un écran supplémentaire',
      'OPEN',
      'p3',
      0,
      'demo-monitor',
    ],
    [
      'INCIDENT',
      'Impression bloquée à l’accueil',
      'IN_PROGRESS',
      'p2',
      1,
      'demo-printer',
    ],
    [
      'REQUEST',
      'Activer un accès au dossier partagé',
      'PENDING',
      'p3',
      2,
      null,
    ],
    [
      'INCIDENT',
      'Coupure réseau en salle de réunion',
      'RESOLVED',
      'p1',
      3,
      'demo-switch',
    ],
    [
      'REQUEST',
      'Préparer le poste du nouvel arrivant',
      'IN_PROGRESS',
      'p3',
      4,
      'demo-spare',
    ],
    [
      'INCIDENT',
      'Écran noir après la mise en veille',
      'CLOSED',
      'p2',
      5,
      'demo-monitor',
    ],
    ['REQUEST', 'Installer un lecteur PDF', 'RESOLVED', 'p4', 6, 'demo-laptop'],
    [
      'INCIDENT',
      'Déconnexions Wi-Fi intermittentes',
      'OPEN',
      'p2',
      7,
      'demo-switch',
    ],
    ['REQUEST', 'Renouveler un accès VPN', 'CLOSED', 'p3', 9, null],
    [
      'INCIDENT',
      'Poste lent au démarrage',
      'RESOLVED',
      'p3',
      12,
      'demo-laptop',
    ],
    [
      'REQUEST',
      'Configurer une imprimante partagée',
      'CLOSED',
      'p4',
      16,
      'demo-printer',
    ],
  ];
  const tickets = examples.map(
    ([type, title, status, priorityId, daysAgo, ciId], index) => {
      const createdAt = new Date();
      createdAt.setDate(createdAt.getDate() - daysAgo);
      return createTicket(index + 1, type, {
        title,
        status,
        priorityId,
        ciId,
        assignedToUserId: agentId,
        assignmentGroupId: groupId,
        categoryId:
          ciId && ciId !== 'demo-switch' && !title.includes('VPN')
            ? 'hardware'
            : 'network',
        createdAt: createdAt.toISOString(),
        description:
          type === 'INCIDENT'
            ? `Le service support a reçu ce signalement : ${title.toLowerCase()}.`
            : `Alex Martin demande au support de ${title.toLowerCase()}.`,
        requestedForUserId: 'demo-requester',
      });
    },
  );
  const articles: KnowledgeArticle[] = [
    {
      id: 'demo-vpn',
      slug: 'depanner-le-vpn',
      title: 'Dépanner une connexion VPN',
      category: 'Réseau',
      content:
        'Vérifiez votre connexion Internet, puis relancez le client VPN. Si le problème persiste, ouvrez un incident avec le message affiché.',
      status: 'PUBLISHED',
      likesCount: 2,
      likedByMe: false,
      createdByUserId: agentId,
      createdAt: now(),
      updatedAt: now(),
    },
  ];
  const tasks: PlanningTask[] = [
    {
      id: 'demo-task',
      technicianId: agentId,
      groupId,
      title: 'Vérifier le VPN',
      description: 'Contrôler la connexion sur un poste de test.',
      start: now(),
      durationMinutes: 45,
      status: 'TODO',
    },
  ];
  return {
    articles,
    tasks,
    messages: [] as GroupChatMessageSnapshot[],
    notificationPreferences: {} as Partial<NotificationPreferences>,
    comments: [] as TicketCommentSnapshot[],
    nextTicket: tickets.length + 1,
    tickets,
  };
}

let data = createDemoData();
let active = false;
const demoStorageKey = 'tikia.demo.v1';

export function startDemo(): AuthSessionSnapshot {
  data = createDemoData();
  active = true;
  saveDemo();
  return createDemoSession();
}

export function restoreDemo(): AuthSessionSnapshot | null {
  try {
    const stored = sessionStorage.getItem(demoStorageKey);
    if (!stored) return null;
    data = JSON.parse(stored) as ReturnType<typeof createDemoData>;
    active = true;
    return createDemoSession();
  } catch {
    return null;
  }
}

function saveDemo(): void {
  try {
    sessionStorage.setItem(demoStorageKey, JSON.stringify(data));
  } catch {
    // The demo can still run in memory when browser storage is unavailable.
  }
}

function createDemoSession(): AuthSessionSnapshot {
  return {
    accessToken: demoAccessToken,
    refreshToken: '',
    user: {
      accessToken: demoAccessToken,
      id: agentId,
      email: 'camille@example.invalid',
      firstName: 'Camille',
      groupId,
      groupIds: [groupId],
      lastName: 'Démo',
      role: 'AGENT',
    },
  };
}

export function stopDemo(): void {
  active = false;
  try {
    sessionStorage.removeItem(demoStorageKey);
  } catch {
    // Storage may be disabled.
  }
}

export function isDemoActive(): boolean {
  return active;
}

export async function handleDemoRequest(
  url: string,
  init?: RequestInit,
): Promise<Response> {
  if (!active) {
    return new Response('Cette démo est terminée.', { status: 403 });
  }
  const response = dispatchDemoRequest(url, init);
  if (response.ok && init?.method && init.method !== 'GET') saveDemo();
  return response;
}

function dispatchDemoRequest(url: string, init?: RequestInit): Response {
  const { apiUrl } = getFrontendRuntimeConfig();
  const request = new URL(url, window.location.origin);
  const base = new URL(apiUrl || '/', window.location.origin);
  const prefix = base.pathname.replace(/\/$/, '');
  const path = request.pathname.startsWith(`${prefix}/`)
    ? request.pathname.slice(prefix.length)
    : request.pathname;
  const method = init?.method ?? 'GET';
  const segments = path.split('/').slice(1);
  const [resource, id, action, itemId] = segments;

  if (path === '/tickets/assist-draft') {
    return new Response('L’assistant IA est indisponible dans la démo.', {
      status: 403,
    });
  }
  if (resource === 'tickets') {
    return handleTickets(
      method,
      id,
      action,
      itemId,
      request.searchParams,
      readBody<TicketChanges>(init),
    );
  }
  if (resource === 'reports' && method === 'GET') {
    return json(
      demoReport(
        id,
        data.tickets.map(({ ticket }) => ticket),
        request.searchParams,
        catalog,
        users,
      ),
    );
  }
  if (path === '/referentials' && method === 'GET') return json(catalog);
  if (['/auth/users', '/auth/admin/users'].includes(path) && method === 'GET')
    return json(users);
  if (path === '/notifications/preferences' && method === 'GET') {
    return json(data.notificationPreferences);
  }
  if (
    resource === 'notifications' &&
    id === 'preferences' &&
    action &&
    method === 'PATCH'
  ) {
    const { enabled } = readBody<{ enabled: boolean }>(init);
    data.notificationPreferences[action as NotificationPreferenceKey] = enabled;
    return json(data.notificationPreferences);
  }
  if (resource === 'notifications')
    return method === 'GET' ? json([]) : noContent();
  if (resource === 'knowledge' && id === 'articles') {
    if (itemId === 'attachments' && method === 'GET') return json([]);
    if (method === 'GET') {
      return action
        ? jsonOrMissing(data.articles.find((article) => article.id === action))
        : json(data.articles);
    }
    if (method === 'POST' && itemId === 'like') {
      const article = data.articles.find((entry) => entry.id === action);
      if (!article) return missing();
      article.likedByMe = !article.likedByMe;
      article.likesCount += article.likedByMe ? 1 : -1;
      return json(article);
    }
  }
  if (resource === 'planning' && id === 'tasks') {
    if (method === 'GET') return json(data.tasks);
    if (method === 'POST') {
      const task = { ...readBody<PlanningTask>(init), id: crypto.randomUUID() };
      data.tasks.push(task);
      return json(task);
    }
    const task = data.tasks.find((entry) => entry.id === action);
    if (!task) return missing();
    if (method === 'PATCH') {
      Object.assign(task, readBody<Partial<PlanningTask>>(init));
      return json(task);
    }
    if (method === 'DELETE') {
      data.tasks = data.tasks.filter((entry) => entry !== task);
      return noContent();
    }
  }
  if (resource === 'groups' && action === 'chat' && itemId === 'messages') {
    if (method === 'GET')
      return json(data.messages.filter((entry) => entry.groupId === id));
    if (method === 'POST') {
      const { body } = readBody<{ body: string }>(init);
      const message = {
        id: crypto.randomUUID(),
        groupId: id,
        authorUserId: agentId,
        body,
        createdAt: now(),
      };
      data.messages.push(message);
      return json(message);
    }
  }
  return unavailable();
}

function handleTickets(
  method: string,
  id: string | undefined,
  action: string | undefined,
  itemId: string | undefined,
  filters: URLSearchParams,
  changes: TicketChanges,
): Response {
  if (!id && method === 'GET') {
    const query = filters.get('q')?.toLowerCase();
    const fields = ['type', 'status', 'categoryId', 'priorityId'] as const;
    return json(
      data.tickets
        .filter(
          ({ ticket }) =>
            (filters.get('includeClosed') === 'true' ||
              ticket.status !== 'CLOSED') &&
            (!query ||
              `${ticket.number} ${ticket.title} ${ticket.description}`
                .toLowerCase()
                .includes(query)) &&
            fields.every(
              (key) => !filters.has(key) || filters.get(key) === ticket[key],
            ),
        )
        .map(({ ticket, priorityName }) => ({ ...ticket, priorityName })),
    );
  }
  if (method === 'POST' && (id === 'incidents' || id === 'requests')) {
    const detail = createTicket(
      data.nextTicket++,
      id === 'incidents' ? 'INCIDENT' : 'REQUEST',
      changes,
    );
    data.tickets.push(detail);
    return json(detail);
  }
  const detail = data.tickets.find(({ ticket }) => ticket.id === id);
  if (!detail) return missing();
  if (action === 'comments') {
    if (method === 'GET')
      return json(data.comments.filter((entry) => entry.ticketId === id));
    if (method === 'POST') {
      const payload = changes as { body?: string };
      const comment = {
        id: crypto.randomUUID(),
        ticketId: detail.ticket.id,
        authorUserId: agentId,
        body: payload.body ?? '',
        createdAt: now(),
      };
      data.comments.push(comment);
      return json(comment);
    }
    if (method === 'DELETE') {
      data.comments = data.comments.filter(
        (entry) => entry.id !== itemId || entry.ticketId !== id,
      );
      return noContent();
    }
  }
  if (method === 'GET')
    return json(action === 'attachments' || action === 'history' ? [] : detail);
  if (
    method === 'PATCH' &&
    (!action || ['status', 'assign', 'priority'].includes(action))
  ) {
    const { impact, urgency, rootCause, workaround, ...fields } = changes;
    Object.assign(detail.ticket, fields);
    if (detail.incident) {
      if (impact) detail.incident.impact = impact;
      if (urgency) detail.incident.urgency = urgency;
      if (rootCause !== undefined) detail.incident.rootCause = rootCause;
      if (workaround !== undefined) detail.incident.workaround = workaround;
    }
    detail.priorityName = priorityName(detail.ticket.priorityId);
    return json(detail);
  }
  return unavailable();
}

function readBody<T>(init?: RequestInit): T {
  return (typeof init?.body === 'string' ? JSON.parse(init.body) : {}) as T;
}

function json(value: unknown): Response {
  return Response.json(value);
}

function jsonOrMissing(value: unknown): Response {
  return value == null ? missing() : json(value);
}

function noContent(): Response {
  return new Response(null, { status: 204 });
}

function missing(): Response {
  return new Response('Élément introuvable dans la démo.', { status: 404 });
}

function unavailable(): Response {
  return new Response('Cette action est indisponible dans la démo.', {
    status: 403,
  });
}
