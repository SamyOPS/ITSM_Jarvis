import { ServiceUnavailableException } from '@nestjs/common';
import { TicketHistoryEventType } from '../../domain/ticketing/ticket-history-event-type';
import { TicketStatus } from '../../domain/ticketing/ticket-status';
import { TicketType } from '../../domain/ticketing/ticket-type';
import { SupabaseTicketWriteRepository } from './supabase-ticket-write.repository';

describe('SupabaseTicketWriteRepository', () => {
  const originalEnv = { ...process.env };
  const fetchMock = jest.fn<Promise<unknown>, []>();

  beforeAll(() => {
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  beforeEach(() => {
    fetchMock.mockReset();
    process.env = {
      ...originalEnv,
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
      SUPABASE_ANON_KEY: 'anon-key',
    };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('manual ticket deletion', () => {
    const attachment = {
      id: 'attachment-1',
      bucket_id: 'ticket-attachments',
      storage_path: 'user-1/ticket-1/capture.png',
      ticket_id: 'ticket-1',
      uploaded_by_user_id: 'user-1',
    };

    it('deletes the stored objects before removing the ticket rows', async () => {
      fetchMock
        .mockResolvedValue({ ok: true })
        .mockResolvedValueOnce({ ok: true, json: async () => [attachment] })
        .mockResolvedValueOnce({ ok: true, json: async () => [] });

      await new SupabaseTicketWriteRepository().deleteTicket('ticket-1');

      expect(fetchMock).toHaveBeenNthCalledWith(
        3,
        'https://example.supabase.co/storage/v1/object/ticket-attachments',
        expect.objectContaining({
          method: 'DELETE',
          body: JSON.stringify({ prefixes: [attachment.storage_path] }),
          headers: expect.objectContaining({
            Authorization: 'Bearer service-role-key',
          }),
        }),
      );
      expect(fetchMock).toHaveBeenLastCalledWith(
        'https://example.supabase.co/rest/v1/tickets?id=eq.ticket-1',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });

    it('keeps the ticket and its attachment references when Storage fails', async () => {
      fetchMock
        .mockResolvedValueOnce({ ok: true, json: async () => [attachment] })
        .mockResolvedValueOnce({ ok: true, json: async () => [] })
        .mockResolvedValueOnce({ ok: false, status: 503 });

      await expect(
        new SupabaseTicketWriteRepository().deleteTicket('ticket-1'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);

      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it('refuses to delete an object belonging to another ticket', async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { ...attachment, storage_path: 'user-1/ticket-2/capture.png' },
        ],
      });

      await expect(
        new SupabaseTicketWriteRepository().deleteTicket('ticket-1'),
      ).rejects.toThrow('chemin de stockage incompatible');

      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  it('maps embedded incident rows returned as an object', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue([
          {
            assigned_to_user_id: null,
            assignment_group_id: null,
            category_id: 'category-1',
            channel_id: null,
            ci_id: null,
            created_at: '2026-04-02T08:00:00.000Z',
            created_by_user_id: 'creator-1',
            description: 'VPN inaccessible',
            id: 'ticket-1',
            incidents: {
              impact: 'HIGH',
              root_cause: null,
              ticket_id: 'ticket-1',
              urgency: 'MEDIUM',
              workaround: null,
            },
            number: 'TICK-000001',
            priority_id: 'priority-1',
            resolution_due_at: '2026-04-02T16:00:00.000Z',
            response_due_at: '2026-04-02T10:00:00.000Z',
            requests: null,
            requested_for_user_id: null,
            status: TicketStatus.OPEN,
            title: 'VPN KO',
            type: TicketType.INCIDENT,
          },
        ]),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue([{ id: 'priority-1', name: 'HIGH' }]),
      });

    const repository = new SupabaseTicketWriteRepository();

    await expect(repository.getTicketById('ticket-1')).resolves.toMatchObject({
      incident: {
        impact: 'HIGH',
        ticketId: 'ticket-1',
        urgency: 'MEDIUM',
      },
      priorityName: 'HIGH',
      ticket: {
        id: 'ticket-1',
        number: 'TICK-000001',
        resolutionSlaStatus: 'OVERDUE',
        responseSlaStatus: 'OVERDUE',
      },
    });
  });

  it('lists ticket comments without internal visibility filters', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue([
        {
          author_user_id: 'user-1',
          body: 'Commentaire public',
          created_at: '2026-04-02T08:10:00.000Z',
          id: 'comment-1',
          is_internal: false,
          ticket_id: 'ticket-1',
        },
      ]),
    });

    const repository = new SupabaseTicketWriteRepository();
    const comments = await repository.listTicketComments({
      ticketId: 'ticket-1',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/rest/v1/ticket_comments?order=created_at.asc&select=id%2Cticket_id%2Cauthor_user_id%2Cbody%2Cis_internal%2Ccreated_at&ticket_id=eq.ticket-1',
      ),
      expect.any(Object),
    );
    expect(comments).toEqual([
      expect.objectContaining({
        body: 'Commentaire public',
        id: 'comment-1',
        isInternal: false,
        ticketId: 'ticket-1',
      }),
    ]);
  });

  it('creates a ticket comment through Supabase', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue([
        {
          author_user_id: 'user-1',
          body: 'Commentaire',
          created_at: '2026-04-02T08:12:00.000Z',
          id: 'comment-1',
          is_internal: false,
          ticket_id: 'ticket-1',
        },
      ]),
    });

    const repository = new SupabaseTicketWriteRepository();

    await expect(
      repository.addTicketComment({
        authorUserId: 'user-1',
        body: 'Commentaire',
        ticketId: 'ticket-1',
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        authorUserId: 'user-1',
        body: 'Commentaire',
        id: 'comment-1',
        isInternal: false,
        ticketId: 'ticket-1',
      }),
    );
  });

  it('lists ticket attachments through Supabase', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue([
        {
          bucket_id: 'ticket-attachments',
          created_at: '2026-04-02T08:20:00.000Z',
          file_name: 'test-upload.txt',
          id: 'attachment-1',
          mime_type: 'text/plain',
          size_bytes: 21,
          storage_path: 'user-1/test-upload.txt',
          ticket_id: 'ticket-1',
          uploaded_by_user_id: 'user-1',
        },
      ]),
    });

    const repository = new SupabaseTicketWriteRepository();
    const attachments = await repository.listTicketAttachments({
      ticketId: 'ticket-1',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/rest/v1/ticket_attachments?order=created_at.asc&select=id%2Cticket_id%2Cuploaded_by_user_id%2Cbucket_id%2Cstorage_path%2Cfile_name%2Cmime_type%2Csize_bytes%2Ccreated_at&ticket_id=eq.ticket-1',
      ),
      expect.any(Object),
    );
    expect(attachments).toEqual([
      expect.objectContaining({
        bucketId: 'ticket-attachments',
        fileName: 'test-upload.txt',
        id: 'attachment-1',
        sizeBytes: 21,
        storagePath: 'user-1/test-upload.txt',
        ticketId: 'ticket-1',
        uploadedByUserId: 'user-1',
      }),
    ]);
  });

  it('creates a ticket attachment through Supabase', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue([
        {
          bucket_id: 'ticket-attachments',
          created_at: '2026-04-02T08:21:00.000Z',
          file_name: 'test-upload.txt',
          id: 'attachment-1',
          mime_type: 'text/plain',
          size_bytes: 21,
          storage_path: 'user-1/test-upload.txt',
          ticket_id: 'ticket-1',
          uploaded_by_user_id: 'user-1',
        },
      ]),
    });

    const repository = new SupabaseTicketWriteRepository();

    await expect(
      repository.addTicketAttachment({
        bucketId: 'ticket-attachments',
        fileName: 'test-upload.txt',
        mimeType: 'text/plain',
        sizeBytes: 21,
        storagePath: 'user-1/test-upload.txt',
        ticketId: 'ticket-1',
        uploadedByUserId: 'user-1',
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        bucketId: 'ticket-attachments',
        fileName: 'test-upload.txt',
        id: 'attachment-1',
        sizeBytes: 21,
        storagePath: 'user-1/test-upload.txt',
        ticketId: 'ticket-1',
        uploadedByUserId: 'user-1',
      }),
    );
  });

  it('creates a ticket history entry through Supabase', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      text: jest.fn().mockResolvedValue(''),
    });

    const repository = new SupabaseTicketWriteRepository();

    await expect(
      repository.addTicketHistoryEntry({
        actorUserId: 'agent-1',
        eventType: TicketHistoryEventType.STATUS_CHANGED,
        payload: {
          fromStatus: 'OPEN',
          toStatus: 'IN_PROGRESS',
        },
        ticketId: 'ticket-1',
      }),
    ).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/rest/v1/ticket_history'),
      expect.objectContaining({
        body: JSON.stringify({
          actor_user_id: 'agent-1',
          event_type: TicketHistoryEventType.STATUS_CHANGED,
          payload: {
            fromStatus: 'OPEN',
            toStatus: 'IN_PROGRESS',
          },
          ticket_id: 'ticket-1',
        }),
        method: 'POST',
      }),
    );
  });

  it('fails when Supabase config is missing', async () => {
    process.env.SUPABASE_URL = '';

    const repository = new SupabaseTicketWriteRepository();

    await expect(
      repository.listTicketComments({
        ticketId: 'ticket-1',
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
