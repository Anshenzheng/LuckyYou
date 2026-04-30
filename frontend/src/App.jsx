import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate } from 'react-router-dom';
import AdminPage from './pages/AdminPage';
import UserPage from './pages/UserPage';
import ScreenPage from './pages/ScreenPage';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/user/:code" element={<UserPage />} />
        <Route path="/screen/:activityId" element={<ScreenPage />} />
      </Routes>
    </Router>
  );
}

function HomePage() {
  const navigate = useNavigate();
  
  return (
    <div className="user-container">
      <div className="user-card">
        <h1>🎰 幸运轮</h1>
        <p className="subtitle">现场抽奖系统</p>
        <div className="grid grid-2" style={{ marginTop: '30px' }}>
          <Link to="/admin" style={{ textDecoration: 'none' }}>
            <div className="card" style={{ textAlign: 'center', cursor: 'pointer', padding: '30px' }}>
              <div style={{ fontSize: '3rem', marginBottom: '10px' }}>⚙️</div>
              <h3>主办方后台</h3>
              <p style={{ color: '#666', fontSize: '0.9rem' }}>创建活动、管理奖品</p>
            </div>
          </Link>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div className="card" style={{ textAlign: 'center', padding: '20px' }}>
              <div style={{ fontSize: '2rem', marginBottom: '10px' }}>📱</div>
              <h4>用户参与</h4>
              <p style={{ color: '#666', fontSize: '0.85rem' }}>扫描活动二维码参与</p>
            </div>
            <div className="card" style={{ textAlign: 'center', padding: '20px' }}>
              <div style={{ fontSize: '2rem', marginBottom: '10px' }}>🖥️</div>
              <h4>大屏抽奖</h4>
              <p style={{ color: '#666', fontSize: '0.85rem' }}>活动创建后从后台进入</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
