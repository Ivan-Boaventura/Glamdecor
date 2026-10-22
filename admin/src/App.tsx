import { Navigate, Route, Routes } from 'react-router-dom';
import { SessionProvider, useSession } from './session';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ContentPage from './pages/Content';
import Portfolio from './pages/Portfolio';
import ProjectEdit from './pages/ProjectEdit';
import Quotes from './pages/Quotes';
import QuoteEdit from './pages/QuoteEdit';
import Clients from './pages/Clients';
import Products from './pages/Products';
import Settings from './pages/Settings';
import { Skeleton } from './components/ui';

function Routed() {
  const { user, loading } = useSession();
  if (loading) return <div style={{ padding: 48 }}><Skeleton lines={4} /></div>;
  if (!user) return <Login />;
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/conteudo" element={<ContentPage />} />
        <Route path="/portfolio" element={<Portfolio />} />
        <Route path="/portfolio/:id" element={<ProjectEdit />} />
        <Route path="/cotacoes" element={<Quotes />} />
        <Route path="/cotacoes/:id" element={<QuoteEdit />} />
        <Route path="/produtos" element={<Products />} />
        <Route path="/clientes" element={<Clients />} />
        <Route path="/definicoes" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return <SessionProvider><Routed /></SessionProvider>;
}
