import React from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import { TransitProvider } from './context/TransitContext';
import { WorkspaceLayout } from './layouts/WorkspaceLayout';
import { AboutPage } from './pages/AboutPage';
import { ChatPage } from './pages/ChatPage';
import { DashboardPage } from './pages/DashboardPage';
import { PlanPage } from './pages/PlanPage';
import { ResultsPage } from './pages/ResultsPage';

export default function App() {
  return (
    <Router>
      <TransitProvider>
        <Routes>
          <Route element={<WorkspaceLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/plan" element={<PlanPage />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/about" element={<AboutPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </TransitProvider>
    </Router>
  );
}
