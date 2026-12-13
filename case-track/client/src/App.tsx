import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';
import type { Case, CaseStatus, Pagination } from './types';
import { CaseDetail } from './components/CaseDetail';
import { CaseList } from './components/CaseList';
import { CreateCaseForm } from './components/CreateCaseForm';
import { PaginationControls } from './components/PaginationControls';
import { StatusFilter, type StatusFilterValue } from './components/StatusFilter';
import { EmptyState, ErrorState, LoadingState, NoMatchState } from './components/States';

const PAGE_SIZE = 10;

function lastPageOffset(total: number, limit: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.floor((total - 1) / limit) * limit;
}

export default function App() {
  const [cases, setCases] = useState<Case[] | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilterValue>('all');
  const [offset, setOffset] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let stale = false;
    setCases(null);
    setLoadError(null);

    api
      .listCases({
        ...(filter === 'all' ? {} : { status: filter as CaseStatus }),
        limit: PAGE_SIZE,
        offset,
      })
      .then((data) => {
        if (stale) {
          return;
        }
        // A delete or status change can make the requested offset invalid.
        // Recover to the last valid page (or the first page when empty).
        if (offset > 0 && (data.pagination.total === 0 || data.cases.length === 0)) {
          setOffset(lastPageOffset(data.pagination.total, data.pagination.limit));
          return;
        }
        setCases(data.cases);
        setPagination(data.pagination);
      })
      .catch((error: unknown) => {
        if (!stale) {
          setCases(null);
          setLoadError(errorMessage(error));
        }
      });

    return () => {
      stale = true;
    };
  }, [filter, offset, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const handleFilterChange = useCallback((value: StatusFilterValue) => {
    setFilter(value);
    setOffset(0);
  }, []);

  // Re-fetch the current server page and metadata after a mutation instead of
  // mutating a partial page in local state.
  const handleCreated = useCallback(() => {
    setOffset(0);
    reload();
  }, [reload]);

  const handleUpdated = useCallback(() => {
    reload();
  }, [reload]);

  const focusCreateForm = useCallback(() => {
    titleInputRef.current?.focus();
  }, []);

  const loading = cases === null && loadError === null;
  const showEmpty = cases !== null && cases.length === 0 && filter === 'all';
  const showNoMatch = cases !== null && cases.length === 0 && filter !== 'all';
  const showList = cases !== null && cases.length > 0;

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="app-header">
        <div className="header-inner">
          <h1>CaseTrack</h1>
          <p className="tagline">v0.1 · single-resource case dashboard · synthetic demo data</p>
        </div>
      </header>

      <main id="main-content" className="app-main">
        {selectedId ? (
          <CaseDetail
            caseId={selectedId}
            onBack={() => setSelectedId(null)}
            onUpdated={handleUpdated}
          />
        ) : (
          <div className="layout">
            <section className="panel list-panel" aria-labelledby="cases-heading">
              <div className="panel-header">
                <h2 id="cases-heading">Cases</h2>
                <StatusFilter value={filter} onChange={handleFilterChange} />
              </div>

              {loading ? <LoadingState label="Loading cases…" /> : null}
              {loadError ? <ErrorState message={loadError} onRetry={reload} /> : null}
              {showEmpty ? <EmptyState onCreate={focusCreateForm} /> : null}
              {showNoMatch ? <NoMatchState onClear={() => handleFilterChange('all')} /> : null}
              {showList && cases && pagination ? (
                <>
                  <CaseList cases={cases} onSelect={setSelectedId} />
                  <PaginationControls
                    pagination={pagination}
                    pageCount={cases.length}
                    onPrevious={() => setOffset(Math.max(0, pagination.offset - pagination.limit))}
                    onNext={() => setOffset(pagination.offset + pagination.limit)}
                  />
                </>
              ) : null}
            </section>

            <CreateCaseForm onCreated={handleCreated} titleInputRef={titleInputRef} />
          </div>
        )}
      </main>

      <footer className="app-footer">
        <p>Demo application. Synthetic data only — not for real work, customer, or health data.</p>
      </footer>
    </div>
  );
}
