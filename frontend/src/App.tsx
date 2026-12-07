import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { useAlerts } from './api/hooks';
import { EmptyState } from './components/States';
import { AlertsPage } from './pages/AlertsPage';
import { MeterDetailPage } from './pages/MeterDetailPage';
import { MetersPage } from './pages/MetersPage';

export default function App() {
  const alerts = useAlerts();
  const alertCount = alerts.data?.total ?? 0;

  return (
    <>
      <header className="app-header">
        <Link to="/" className="brand">
          Water Meter Portal
        </Link>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Meters
          </NavLink>
          <NavLink to="/alerts">
            Alerts{alertCount > 0 && <span className="count">{alertCount}</span>}
          </NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<MetersPage />} />
          <Route path="/meters/:id" element={<MeterDetailPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route
            path="*"
            element={
              <EmptyState title="Page not found.">
                <Link to="/">Go to meters</Link>
              </EmptyState>
            }
          />
        </Routes>
      </main>
    </>
  );
}