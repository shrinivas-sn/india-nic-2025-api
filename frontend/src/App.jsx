import Credit from './components/Credit';
import RelatedApis from './components/RelatedApis';
import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import PlaygroundPage from './pages/PlaygroundPage';
import DocsPage from './pages/DocsPage';
import NicFinderPage from './pages/NicFinderPage';
import GuidesPage from './pages/GuidesPage';
import StatusPage from './pages/StatusPage';
import AboutPage from './pages/AboutPage';
import NotFoundPage from './pages/NotFoundPage';

export function AppContent() {
  const [apiStatus, setApiStatus] = useState('operational');

  useEffect(() => {
    const controller = new AbortController();
    setApiStatus('checking');
    fetch('/health', { signal: controller.signal })
      .then((res) => setApiStatus(res.ok ? 'operational' : 'offline'))
      .catch((err) => {
        if (err.name !== 'AbortError') setApiStatus('offline');
      });
    return () => controller.abort();
  }, []);

  return (
    <ErrorBoundary>
      <Navbar apiStatus={apiStatus} />
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/playground" element={<PlaygroundPage />} />
          <Route path="/docs" element={<DocsPage />} />
          <Route path="/nic-code-finder" element={<NicFinderPage />} />
          <Route path="/guides" element={<GuidesPage />} />
          <Route path="/guides/:id" element={<GuidesPage />} />
          <Route path="/status" element={<StatusPage apiStatus={apiStatus} />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Credit />
      <RelatedApis />
      <Footer />
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
