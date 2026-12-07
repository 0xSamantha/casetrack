import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';
import type { Case, CaseStatus } from './types';
import { CaseDetail } from './components/CaseDetail';
import { CaseList } from './components/CaseList';
import { CreateCaseForm } from './components/CreateCaseForm';
import { StatusFilter, type StatusFilterValue } from './components/StatusFilter';
import { EmptyState, ErrorState, LoadingState, NoMatchState } from './components/States';

export default function App() {
  const [cases, setCases] = useState<Case[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilterValue>('all');
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let stale = false;
    setCases(null);
    setLoadError(null);

    api
      .listCases(filter === 'all' ? undefined : (filter as CaseStatus))
      .then((data) => {
        if (!stale) {
          setCases(data.cases);
        }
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
  }, [filter, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const handleCreated = useCallback(
    (created: Case) => {
      setCases((current) => {
        if (!current) {
          return [created];
        }
        if (filter !== 'all' && created.status !== filter) {
          return current;
        }
        return [created, ...current];
      });
    },
    [filter],
  );

  const handleUpdated = useCallback(
    (updated: Case) => {
      setCases((current) => {
        if (!current) {
          return current;
        }
        const next = current.map((record) => (record.id === updated.id ? updated : record));
        if (filter !== 'all') {
          return next.filter((record) => record.status === filter);
        }
        return next;
      });
    },
    [filter],
  );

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
                <StatusFilter value={filter} onChange={setFilter} />
              </div>

              {loading ? <LoadingState label="Loading cases…" /> : null}
              {loadError ? <ErrorState message={loadError} onRetry={reload} /> : null}
              {showEmpty ? <EmptyState onCreate={focusCreateForm} /> : null}
              {showNoMatch ? <NoMatchState onClear={() => setFilter('all')} /> : null}
              {showList && cases ? <CaseList cases={cases} onSelect={setSelectedId} /> : null}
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
