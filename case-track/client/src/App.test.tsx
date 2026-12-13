import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';
import type { Case } from './types';
import {
  installFetchMock,
  jsonResponse,
  listResponse,
  sampleCases,
  serverErrorBody,
} from './test/test-utils';

function makePagedCases(count: number): Case[] {
  return Array.from({ length: count }, (_, index) => {
    const number = count - index;
    return {
      id: `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`,
      title: `SYNTHETIC: Paged case ${String(number).padStart(2, '0')}`,
      description: null,
      status: number <= 12 ? 'open' : number <= 20 ? 'in progress' : 'closed',
      priority: 'medium',
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, number)).toISOString(),
      updatedAt: new Date(Date.UTC(2026, 0, 1, 0, number)).toISOString(),
    } satisfies Case;
  });
}

describe('App - list states', () => {
  it('shows a loading state while cases are being fetched', () => {
    const fetchMock = installFetchMock();
    fetchMock.mockReturnValue(new Promise(() => {}));

    render(<App />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading cases…');
    expect(fetchMock).toHaveBeenCalledWith('/api/cases?limit=10&offset=0');
  });

  it('renders cases from the server', async () => {
    const fetchMock = installFetchMock();
    fetchMock.mockResolvedValue(jsonResponse(200, listResponse(sampleCases)));

    render(<App />);

    expect(await screen.findByText(sampleCases[0]!.title)).toBeInTheDocument();
    expect(screen.getByText(sampleCases[1]!.title)).toBeInTheDocument();
    expect(screen.getByText(sampleCases[2]!.title)).toBeInTheDocument();
    expect(screen.getByLabelText(`Open case: ${sampleCases[0]!.title}`)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Open case: ' + sampleCases[1]!.title }),
    ).toBeInTheDocument();
  });

  it('shows an empty state when there are no cases', async () => {
    const fetchMock = installFetchMock();
    fetchMock.mockResolvedValue(jsonResponse(200, listResponse([])));

    render(<App />);

    expect(await screen.findByText('No cases yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create a case' })).toBeInTheDocument();
    expect(screen.queryByText('No matching cases')).not.toBeInTheDocument();
  });

  it('shows a server error state and recovers on retry', async () => {
    const fetchMock = installFetchMock();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(500, serverErrorBody))
      .mockResolvedValueOnce(jsonResponse(200, listResponse(sampleCases)));

    render(<App />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('An unexpected error occurred');
    expect(screen.queryByText(sampleCases[0]!.title)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(sampleCases[0]!.title)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows a server error state when the network is unreachable', async () => {
    const fetchMock = installFetchMock();
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    render(<App />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not reach the server');
  });
});

describe('App - filtering', () => {
  it('requests cases with the selected status filter', async () => {
    const fetchMock = installFetchMock();
    const openCases = sampleCases.filter((record) => record.status === 'open');
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, listResponse(sampleCases)))
      .mockResolvedValueOnce(jsonResponse(200, listResponse(openCases)));

    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(sampleCases[0]!.title);

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'open');

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('/api/cases?status=open&limit=10&offset=0'),
    );
    expect(await screen.findByText(openCases[0]!.title)).toBeInTheDocument();
    expect(screen.queryByText(sampleCases[2]!.title)).not.toBeInTheDocument();
  });

  it('shows a no-match state when the filter returns nothing', async () => {
    const fetchMock = installFetchMock();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, listResponse(sampleCases)))
      .mockResolvedValueOnce(jsonResponse(200, listResponse([])))
      .mockResolvedValueOnce(jsonResponse(200, listResponse(sampleCases)));

    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(sampleCases[0]!.title);

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'closed');

    expect(await screen.findByText('No matching cases')).toBeInTheDocument();
    expect(screen.queryByText('No cases yet')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear filter' }));

    expect(await screen.findByText(sampleCases[0]!.title)).toBeInTheDocument();
  });
});

describe('App - accessibility', () => {
  it('exposes accessible labels and landmarks for key controls', async () => {
    const fetchMock = installFetchMock();
    fetchMock.mockResolvedValue(jsonResponse(200, listResponse(sampleCases)));

    render(<App />);

    await screen.findByText(sampleCases[0]!.title);

    expect(screen.getByRole('heading', { level: 1, name: 'CaseTrack' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByLabelText('Filter by status')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Title/)).toBeInTheDocument();
    expect(screen.getByLabelText('Description')).toBeInTheDocument();
    expect(screen.getByLabelText('Priority')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create case' })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });
});

describe('App - pagination', () => {
  it('renders the range and navigates between pages', async () => {
    const all = makePagedCases(25);
    const fetchMock = installFetchMock();
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, listResponse(all.slice(0, 10), { offset: 0, total: 25, hasMore: true })),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          200,
          listResponse(all.slice(10, 20), { offset: 10, total: 25, hasMore: true }),
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          200,
          listResponse(all.slice(20, 25), { offset: 20, total: 25, hasMore: false }),
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          200,
          listResponse(all.slice(10, 20), { offset: 10, total: 25, hasMore: true }),
        ),
      );

    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText(all[0]!.title)).toBeInTheDocument();
    expect(screen.getByText('Showing 1–10 of 25')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText(all[10]!.title)).toBeInTheDocument();
    expect(screen.getByText('Showing 11–20 of 25')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText(all[20]!.title)).toBeInTheDocument();
    expect(screen.getByText('Showing 21–25 of 25')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(await screen.findByText(all[10]!.title)).toBeInTheDocument();
    expect(screen.getByText('Showing 11–20 of 25')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/cases?limit=10&offset=10');
  });

  it('resets to the first page when the status filter changes', async () => {
    const all = makePagedCases(25);
    const openCases = all.filter((record) => record.status === 'open');
    const fetchMock = installFetchMock();
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, listResponse(all.slice(0, 10), { offset: 0, total: 25, hasMore: true })),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          200,
          listResponse(all.slice(10, 20), { offset: 10, total: 25, hasMore: true }),
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          200,
          listResponse(openCases.slice(0, 10), {
            offset: 0,
            total: openCases.length,
            hasMore: true,
          }),
        ),
      );

    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(all[0]!.title);

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('Showing 11–20 of 25')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'open');

    expect(await screen.findByText(openCases[0]!.title)).toBeInTheDocument();
    expect(screen.getByText(`Showing 1–10 of ${openCases.length}`)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/cases?status=open&limit=10&offset=0');
  });

  it('recovers to the last valid page when an offset becomes invalid', async () => {
    const all = makePagedCases(25);
    const fetchMock = installFetchMock();
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, listResponse(all.slice(0, 10), { offset: 0, total: 25, hasMore: true })),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          200,
          listResponse(all.slice(10, 20), { offset: 10, total: 25, hasMore: true }),
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, listResponse([], { offset: 20, total: 12, hasMore: false })),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          200,
          listResponse(all.slice(10, 12), { offset: 10, total: 12, hasMore: false }),
        ),
      );

    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(all[0]!.title);

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('Showing 11–20 of 25')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next page' }));

    expect(await screen.findByText('Showing 11–12 of 12')).toBeInTheDocument();
    expect(screen.getByText(all[10]!.title)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/cases?limit=10&offset=10');
  });
});
