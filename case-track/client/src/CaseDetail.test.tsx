import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';
import {
  installFetchMock,
  jsonResponse,
  listResponse,
  sampleCases,
  validationErrorBody,
} from './test/test-utils';

const target = sampleCases[0]!;

function mockDetailFlow(
  fetchMock: ReturnType<typeof import('./test/test-utils').installFetchMock>,
  patchResponse: Response,
): void {
  fetchMock
    .mockResolvedValueOnce(jsonResponse(200, listResponse(sampleCases)))
    .mockResolvedValueOnce(jsonResponse(200, { case: target }))
    .mockResolvedValueOnce(patchResponse)
    .mockResolvedValue(jsonResponse(200, listResponse(sampleCases)));
}

async function openDetail(): Promise<void> {
  await userEvent.click(await screen.findByLabelText(`Open case: ${target.title}`));
  await screen.findByLabelText(/^Title/);
}

describe('CaseDetail', () => {
  it('loads and shows case details', async () => {
    const fetchMock = installFetchMock();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, listResponse(sampleCases)))
      .mockResolvedValueOnce(jsonResponse(200, { case: target }));

    render(<App />);
    await openDetail();

    expect(screen.getByDisplayValue(target.title)).toBeInTheDocument();
    expect(screen.getByDisplayValue(target.description!)).toBeInTheDocument();
    expect(screen.getByLabelText('Priority')).toHaveValue('high');
    expect(screen.getByLabelText('Status')).toHaveValue('open');
    expect(fetchMock).toHaveBeenCalledWith(`/api/cases/${target.id}`);
  });

  it('updates status via PATCH', async () => {
    const fetchMock = installFetchMock();
    const updated = { ...target, status: 'closed' as const, updatedAt: '2026-12-01T10:00:00.000Z' };
    mockDetailFlow(fetchMock, jsonResponse(200, { case: updated }));

    const user = userEvent.setup();
    render(<App />);
    await openDetail();

    await user.selectOptions(screen.getByLabelText('Status'), 'closed');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Case updated.')).toBeInTheDocument();

    const patchCall = fetchMock.mock.calls[2]!;
    expect(patchCall[0]).toBe(`/api/cases/${target.id}`);
    const init = patchCall[1]!;
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({ status: 'closed' });
    expect(screen.getByLabelText('Status')).toHaveValue('closed');
  });

  it('updates editable fields (title, description, priority)', async () => {
    const fetchMock = installFetchMock();
    const updated = {
      ...target,
      title: 'SYNTHETIC: Updated title',
      description: 'Updated synthetic description.',
      priority: 'low' as const,
      updatedAt: '2026-12-01T11:00:00.000Z',
    };
    mockDetailFlow(fetchMock, jsonResponse(200, { case: updated }));

    const user = userEvent.setup();
    render(<App />);
    await openDetail();

    await user.clear(screen.getByLabelText(/^Title/));
    await user.type(screen.getByLabelText(/^Title/), updated.title);
    await user.clear(screen.getByLabelText('Description'));
    await user.type(screen.getByLabelText('Description'), updated.description!);
    await user.selectOptions(screen.getByLabelText('Priority'), 'low');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Case updated.')).toBeInTheDocument();

    const init = fetchMock.mock.calls[2]![1]!;
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({
      title: updated.title,
      description: updated.description,
      priority: 'low',
    });
  });

  it('rejects an invalid edit client-side without calling the API', async () => {
    const fetchMock = installFetchMock();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, listResponse(sampleCases)))
      .mockResolvedValueOnce(jsonResponse(200, { case: target }));

    const user = userEvent.setup();
    render(<App />);
    await openDetail();

    await user.clear(screen.getByLabelText(/^Title/));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Title is required.')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows server validation errors on patch', async () => {
    const fetchMock = installFetchMock();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, listResponse(sampleCases)))
      .mockResolvedValueOnce(jsonResponse(200, { case: target }))
      .mockResolvedValueOnce(
        jsonResponse(400, validationErrorBody('title', 'Title must be 120 characters or fewer')),
      );

    const user = userEvent.setup();
    render(<App />);
    await openDetail();

    await user.clear(screen.getByLabelText(/^Title/));
    await user.type(screen.getByLabelText(/^Title/), 'Changed');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Title must be 120 characters or fewer')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Title/)).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('returns to the list with the back button', async () => {
    const fetchMock = installFetchMock();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, listResponse(sampleCases)))
      .mockResolvedValueOnce(jsonResponse(200, { case: target }));

    const user = userEvent.setup();
    render(<App />);
    await openDetail();

    await user.click(screen.getByRole('button', { name: '← Back to cases' }));

    expect(await screen.findByText(target.title)).toBeInTheDocument();
    expect(screen.queryByLabelText('Filter by status')).toBeInTheDocument();
  });
});
