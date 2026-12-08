import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingFullscreenControl } from './components/FullscreenToggle';
import { GabDeviceOverlay } from './components/GabDeviceOverlay';
import { PaoloDeviceOverlay } from './components/PaoloDeviceOverlay';
import { TargetSpywareAgent } from './components/TargetSpywareAgent';
import AnalystPage from './pages/AnalystPage';
import DirectorPage from './pages/DirectorPage';
import FaceboolPage from './pages/FaceboolPage';
import GabPage from './pages/GabPage';
import GooblePage from './pages/GooblePage';
import HomeHub from './pages/HomeHub';
import IlyLinkPage from './pages/IlyLinkPage';
import InstagroundPage from './pages/InstagroundPage';
import NewsPage from './pages/NewsPage';
import PhishPage from './pages/PhishPage';
import PrionPage from './pages/PrionPage';
import RoleHubPage from './pages/RoleHubPage';
import TikTalkPage from './pages/TikTalkPage';
import XNetPage from './pages/XNetPage';

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <TargetSpywareAgent />
        <PaoloDeviceOverlay />
        <GabDeviceOverlay />
        <FloatingFullscreenControl />
        <Routes>
          <Route path="/" element={<HomeHub />} />
          <Route path="/hub/cybersecurity" element={<RoleHubPage role="cybersecurity" />} />
          <Route path="/hub/paolo" element={<RoleHubPage role="paolo" />} />
          <Route path="/hub/gab" element={<RoleHubPage role="gab" />} />
          <Route path="/hub/gab/spyware" element={<RoleHubPage role="gab-spyware" />} />
          <Route path="/director" element={<DirectorPage />} />
          <Route path="/prion" element={<PrionPage />} />
          <Route path="/phish" element={<PhishPage />} />
          <Route path="/ily-link" element={<IlyLinkPage />} />
          <Route path="/facebool" element={<FaceboolPage />} />
          <Route path="/xnet" element={<XNetPage />} />
          <Route path="/instaground" element={<InstagroundPage />} />
          <Route path="/tiktalk" element={<TikTalkPage />} />
          <Route path="/gooble" element={<GooblePage />} />
          <Route path="/gab" element={<GabPage />} />
          <Route path="/gab/:section" element={<GabPage />} />
          <Route path="/analyst" element={<AnalystPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
