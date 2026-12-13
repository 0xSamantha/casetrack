import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';
import type { Case } from './types';
import {
  installFetchMock,
  jsonResponse,
  listResponse,
  validationErrorBody,
} from './test/test-utils';

describe('CreateCaseForm', () => {
  it('creates a valid case and resets the form', async () => {
    const fetchMock = installFetchMock();
    const created = {
      id: '44444444-4444-4444-8444-444444444444',
      title: 'SYNTHETIC: Brand new demo case',
      description: 'Freshly created synthetic record.',
      status: 'open',
      priority: 'high',
      createdAt: '2026-12-01T12:00:00.000Z',
      updatedAt: '2026-12-01T12:00:00.000Z',
    };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, listResponse([])))
      .mockResolvedValueOnce(jsonResponse(201, { case: created }))
      .mockResolvedValueOnce(jsonResponse(200, listResponse([created as Case])));

    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No cases yet');

    await user.type(screen.getByLabelText(/^Title/), created.title);
    await user.type(screen.getByLabelText('Description'), created.description!);
    await user.selectOptions(screen.getByLabelText('Priority'), 'high');
    await user.click(screen.getByRole('button', { name: 'Create case' }));

    expect(await screen.findByText(`Case created: ${created.title}`)).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [, init] = fetchMock.mock.calls[1]!;
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      title: created.title,
      description: created.description,
      priority: 'high',
    });

    expect(screen.getByLabelText(/^Title/)).toHaveValue('');
    expect(await screen.findByText(created.title)).toBeInTheDocument();
  });

  it('rejects an invalid case client-side without calling the API', async () => {
    const fetchMock = installFetchMock();
    fetchMock.mockResolvedValueOnce(jsonResponse(200, listResponse([])));

    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No cases yet');

    await user.click(screen.getByRole('button', { name: 'Create case' }));

    expect(await screen.findByText('Title is required.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Title/)).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows server validation errors on the matching field', async () => {
    const fetchMock = installFetchMock();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, listResponse([])))
      .mockResolvedValueOnce(
        jsonResponse(
          400,
          validationErrorBody('description', 'Description must be 2000 characters or fewer'),
        ),
      );

    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No cases yet');

    await user.type(screen.getByLabelText(/^Title/), 'SYNTHETIC: Server will reject this');
    await user.click(screen.getByRole('button', { name: 'Create case' }));

    expect(
      await screen.findByText('Description must be 2000 characters or fewer'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Description')).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('prevents duplicate submission while a request is pending', async () => {
    const fetchMock = installFetchMock();
    const created = {
      id: '55555555-5555-4555-8555-555555555555',
      title: 'SYNTHETIC: Pending case',
      description: null,
      status: 'open',
      priority: 'medium',
      createdAt: '2026-12-01T12:05:00.000Z',
      updatedAt: '2026-12-01T12:05:00.000Z',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(200, listResponse([])));

    let resolveCreate!: (response: Response) => void;
    fetchMock
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveCreate = resolve;
          }),
      )
      .mockResolvedValue(jsonResponse(200, listResponse([created as Case])));

    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No cases yet');

    await user.type(screen.getByLabelText(/^Title/), created.title);

    const submitButton = screen.getByRole('button', { name: 'Create case' });
    await user.click(submitButton);

    expect(submitButton).toBeDisabled();
    expect(submitButton).toHaveAttribute('aria-busy', 'true');
    expect(submitButton).toHaveTextContent('Creating…');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Extra clicks while pending must not trigger another POST.
    fireEvent.click(submitButton);
    fireEvent.click(submitButton);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    resolveCreate(jsonResponse(201, { case: created }));
    expect(await screen.findByText(`Case created: ${created.title}`)).toBeInTheDocument();

    await waitFor(() => expect(submitButton).toBeEnabled());
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
