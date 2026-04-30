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
  
  const goToAdmin = () => {
    navigate('/admin');
  };
  
  return (
    <div className="user-container">
      <div className="user-card">
        <h1>🎰 幸运轮</h1>
        <p className="subtitle">现场抽奖系统</p>
        
        <div style={{ marginTop: '40px' }}>
          <button 
            className="btn btn-primary btn-xl" 
            onClick={goToAdmin}
            style={{ width: '100%', marginBottom: '30px' }}
          >
            ⚙️ 进入主办方后台
          </button>
          
          <div style={{ borderTop: '1px solid #eee', paddingTop: '20px' }}>
            <p style={{ color: '#999', marginBottom: '15px', fontSize: '0.9rem' }}>其他入口说明：</p>
            <div style={{ display: 'flex', gap: '15px' }}>
              <div className="card" style={{ flex: 1, textAlign: 'center', padding: '15px', cursor: 'default' }}>
                <div style={{ fontSize: '1.5rem', marginBottom: '5px' }}>📱</div>
                <h4 style={{ fontSize: '0.95rem', marginBottom: '5px' }}>用户参与</h4>
                <p style={{ color: '#999', fontSize: '0.8rem' }}>活动创建后扫描二维码</p>
              </div>
              <div className="card" style={{ flex: 1, textAlign: 'center', padding: '15px', cursor: 'default' }}>
                <div style={{ fontSize: '1.5rem', marginBottom: '5px' }}>🖥️</div>
                <h4 style={{ fontSize: '0.95rem', marginBottom: '5px' }}>大屏抽奖</h4>
                <p style={{ color: '#999', fontSize: '0.8rem' }}>从后台活动列表进入</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
