import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';
import { installFetchMock, jsonResponse, sampleCases, serverErrorBody } from './test/test-utils';

describe('App - list states', () => {
  it('shows a loading state while cases are being fetched', () => {
    const fetchMock = installFetchMock();
    fetchMock.mockReturnValue(new Promise(() => {}));

    render(<App />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading cases…');
    expect(fetchMock).toHaveBeenCalledWith('/api/cases');
  });

  it('renders cases from the server', async () => {
    const fetchMock = installFetchMock();
    fetchMock.mockResolvedValue(jsonResponse(200, { cases: sampleCases }));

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
    fetchMock.mockResolvedValue(jsonResponse(200, { cases: [] }));

    render(<App />);

    expect(await screen.findByText('No cases yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create a case' })).toBeInTheDocument();
    expect(screen.queryByText('No matching cases')).not.toBeInTheDocument();
  });

  it('shows a server error state and recovers on retry', async () => {
    const fetchMock = installFetchMock();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(500, serverErrorBody))
      .mockResolvedValueOnce(jsonResponse(200, { cases: sampleCases }));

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
      .mockResolvedValueOnce(jsonResponse(200, { cases: sampleCases }))
      .mockResolvedValueOnce(jsonResponse(200, { cases: openCases }));

    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(sampleCases[0]!.title);

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'open');

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/cases?status=open'));
    expect(await screen.findByText(openCases[0]!.title)).toBeInTheDocument();
    expect(screen.queryByText(sampleCases[2]!.title)).not.toBeInTheDocument();
  });

  it('shows a no-match state when the filter returns nothing', async () => {
    const fetchMock = installFetchMock();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { cases: sampleCases }))
      .mockResolvedValueOnce(jsonResponse(200, { cases: [] }))
      .mockResolvedValueOnce(jsonResponse(200, { cases: sampleCases }));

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
    fetchMock.mockResolvedValue(jsonResponse(200, { cases: sampleCases }));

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
