import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { activityApi, prizeApi, participantApi, winnerApi } from '../services/api';

function AdminPage() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('activities');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [allWinners, setAllWinners] = useState([]);
  const [showAddWinnerModal, setShowAddWinnerModal] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [activityDetail, setActivityDetail] = useState(null);
  const [prizes, setPrizes] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [winners, setWinners] = useState([]);

  const navigate = useNavigate();

  useEffect(() => {
    loadActivities();
  }, []);

  useEffect(() => {
    if (activeTab === 'winners') {
      loadAllWinners();
    }
  }, [activeTab]);

  const loadActivities = async () => {
    try {
      const res = await activityApi.getAll();
      setActivities(res.data);
    } catch (error) {
      console.error('加载活动失败:', error);
      showMessage('error', '无法连接到服务器，请确认后端服务已启动');
    } finally {
      setLoading(false);
    }
  };

  const loadAllWinners = async () => {
    try {
      const res = await winnerApi.getAll();
      setAllWinners(res.data);
    } catch (error) {
      console.error('加载中奖记录失败:', error);
    }
  };

  const loadActivityDetail = async (activity) => {
    setSelectedActivity(activity);
    try {
      const [prizesRes, participantsRes, winnersRes] = await Promise.all([
        prizeApi.getByActivity(activity.id),
        participantApi.getByActivity(activity.id),
        winnerApi.getByActivity(activity.id)
      ]);
      setPrizes(prizesRes.data);
      setParticipants(participantsRes.data);
      setWinners(winnersRes.data);
      setActivityDetail(activity);
    } catch (error) {
      console.error('加载活动详情失败:', error);
      showMessage('error', '加载活动详情失败');
    }
  };

  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 3000);
  };

  const handleCreateActivity = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const name = formData.get('name');
    
    const prizeElements = e.target.querySelectorAll('.prize-form-item');
    const prizes = [];
    prizeElements.forEach((el, index) => {
      const prizeName = el.querySelector('[name="prizeName"]')?.value;
      const prizeCount = el.querySelector('[name="prizeCount"]')?.value;
      if (prizeName) {
        prizes.push({
          name: prizeName,
          count: parseInt(prizeCount) || 1,
          level: index
        });
      }
    });

    if (!name) {
      showMessage('error', '请输入活动名称');
      return;
    }
    if (prizes.length === 0) {
      showMessage('error', '至少需要设置一个奖品');
      return;
    }

    try {
      await activityApi.create({ name, prizes });
      showMessage('success', '活动创建成功');
      setShowCreateModal(false);
      loadActivities();
    } catch (error) {
      showMessage('error', error.response?.data?.error || '创建活动失败');
    }
  };

  const handleImportParticipants = async (e) => {
    const file = e.target.files[0];
    if (!file || !selectedActivity) return;

    try {
      const res = await participantApi.import(selectedActivity.id, file);
      showMessage('success', `成功导入 ${res.data.imported} 位参与者`);
      loadActivityDetail(selectedActivity);
    } catch (error) {
      showMessage('error', error.response?.data?.error || '导入失败');
    }
    e.target.value = '';
  };

  const handleAddWinner = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const name = formData.get('name');
    const phone = formData.get('phone');
    const prizeName = formData.get('prizeName');

    if (!name || !prizeName) {
      showMessage('error', '请填写姓名和奖品');
      return;
    }

    try {
      await winnerApi.addManually({
        activity_id: selectedActivity?.id || activities[0]?.id,
        name,
        phone,
        prize_name: prizeName
      });
      showMessage('success', '补录成功');
      setShowAddWinnerModal(false);
      if (activeTab === 'winners') {
        loadAllWinners();
      }
      if (selectedActivity) {
        loadActivityDetail(selectedActivity);
      }
    } catch (error) {
      showMessage('error', error.response?.data?.error || '补录失败');
    }
  };

  const handleResetActivity = async () => {
    if (!selectedActivity) return;
    if (!window.confirm('确定要清空所有中奖记录吗？参与者将重新进入奖池。')) return;

    try {
      await winnerApi.reset(selectedActivity.id);
      showMessage('success', '重置成功');
      loadActivityDetail(selectedActivity);
    } catch (error) {
      showMessage('error', '重置失败');
    }
  };

  const handleExportWinners = () => {
    if (!selectedActivity) return;
    window.open(winnerApi.export(selectedActivity.id), '_blank');
  };

  const handleExportTemplate = () => {
    window.open(participantApi.getTemplate(), '_blank');
  };

  const renderActivitiesTab = () => (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2>活动列表</h2>
        <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
          + 新建活动
        </button>
      </div>

      {loading ? (
        <div className="loading">加载中...</div>
      ) : activities.length === 0 ? (
        <div className="empty-state">
          <div className="icon">🎉</div>
          <p>还没有抽奖活动</p>
          <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            创建第一个活动
          </button>
        </div>
      ) : (
        <div>
          {activities.map(activity => (
            <div key={activity.id} className="activity-card">
              <div className="activity-info">
                <h3>{activity.name}</h3>
                <p>活动代码: {activity.code} | 创建时间: {activity.created_at}</p>
              </div>
              <div className="activity-actions">
                <button className="btn btn-success" onClick={() => loadActivityDetail(activity)}>
                  管理
                </button>
                <button 
                  className="btn btn-primary" 
                  onClick={() => {
                    setSelectedActivity(activity);
                    setShowQRModal(true);
                  }}
                >
                  二维码
                </button>
                <button 
                  className="btn btn-warning" 
                  onClick={() => navigate(`/screen/${activity.id}`)}
                >
                  大屏抽奖
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderActivityDetail = () => (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2>{activityDetail.name} - 活动管理</h2>
        <button className="btn" onClick={() => setActivityDetail(null)}>
          ← 返回列表
        </button>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3>🎁 奖品列表</h3>
          {prizes.length === 0 ? (
            <p style={{ color: '#666' }}>暂无奖品</p>
          ) : (
            <div className="prize-list">
              {prizes.map(prize => (
                <div key={prize.id} className="prize-item">
                  <span className="name">{prize.name}</span>
                  <span className="count">剩余: {prize.remaining}/{prize.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3>👥 参与者 ({participants.length})</h3>
          <div className="import-export-buttons">
            <label className="file-label">
              📥 导入名单
              <input 
                type="file" 
                className="file-input" 
                accept=".xlsx,.xls"
                onChange={handleImportParticipants}
              />
            </label>
            <button className="btn btn-primary" onClick={handleExportTemplate}>
              📋 下载模板
            </button>
          </div>
          <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
            {participants.length === 0 ? (
              <p style={{ color: '#666' }}>暂无参与者</p>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>姓名</th>
                    <th>手机号</th>
                    <th>状态</th>
                  </tr>
                </thead>
                <tbody>
                  {participants.slice(0, 20).map(p => (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td>{p.phone || '-'}</td>
                      <td>
                        <span className={`status-tag ${p.is_winner ? 'winner' : 'available'}`}>
                          {p.is_winner ? '已中奖' : '待抽奖'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3>🏆 中奖名单 ({winners.length})</h3>
          <div className="import-export-buttons" style={{ margin: 0 }}>
            <button className="btn btn-primary" onClick={handleExportWinners}>
              📤 导出记录
            </button>
            <button className="btn btn-danger" onClick={handleResetActivity}>
              🔄 清空重置
            </button>
          </div>
        </div>
        {winners.length === 0 ? (
          <p style={{ color: '#666', textAlign: 'center', padding: '20px' }}>暂无中奖记录</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>姓名</th>
                <th>手机号</th>
                <th>奖品</th>
                <th>抽奖时间</th>
              </tr>
            </thead>
            <tbody>
              {winners.map(w => (
                <tr key={w.id}>
                  <td>{w.winner_name}</td>
                  <td>{w.winner_phone || '-'}</td>
                  <td>{w.prize_name}</td>
                  <td>{w.draw_time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );

  const renderWinnersTab = () => {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h2>所有中奖记录</h2>
          <button className="btn btn-primary" onClick={() => setShowAddWinnerModal(true)}>
            + 手动补录
          </button>
        </div>
        
        {allWinners.length === 0 ? (
          <div className="empty-state">
            <div className="icon">🏆</div>
            <p>暂无中奖记录</p>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>姓名</th>
                <th>手机号</th>
                <th>奖品</th>
                <th>抽奖时间</th>
              </tr>
            </thead>
            <tbody>
              {allWinners.map(w => (
                <tr key={w.id}>
                  <td>{w.winner_name}</td>
                  <td>{w.winner_phone || '-'}</td>
                  <td>{w.prize_name}</td>
                  <td>{w.draw_time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );
  };

  return (
    <div>
      <div className="admin-header">
        <h1>🎰 幸运轮 - 后台管理</h1>
        <nav className="admin-nav">
          <button 
            className={`nav-btn ${activeTab === 'activities' && !activityDetail ? 'active' : ''}`}
            onClick={() => { setActiveTab('activities'); setActivityDetail(null); }}
          >
            活动列表
          </button>
          <button 
            className={`nav-btn ${activeTab === 'winners' ? 'active' : ''}`}
            onClick={() => { setActiveTab('winners'); setActivityDetail(null); }}
          >
            中奖记录
          </button>
          <Link to="/" style={{ padding: '8px 16px', borderRadius: '8px', color: 'rgba(255,255,255,0.8)', textDecoration: 'none' }}>返回首页</Link>
        </nav>
      </div>

      <div className="admin-content">
        {message.text && (
          <div className={message.type === 'error' ? 'error-message' : 'success-message'}>
            {message.text}
          </div>
        )}
        
        {activityDetail ? renderActivityDetail() : (
          activeTab === 'activities' ? renderActivitiesTab() : renderWinnersTab()
        )}
      </div>

      {showCreateModal && (
        <CreateActivityModal 
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreateActivity}
        />
      )}

      {showQRModal && selectedActivity && (
        <QRCodeModal 
          activity={selectedActivity}
          onClose={() => setShowQRModal(false)}
        />
      )}

      {showAddWinnerModal && (
        <AddWinnerModal 
          activities={activities}
          onClose={() => setShowAddWinnerModal(false)}
          onSubmit={handleAddWinner}
        />
      )}
    </div>
  );
}

function CreateActivityModal({ onClose, onSubmit }) {
  const [prizeForms, setPrizeForms] = useState([{ id: 1 }]);

  const addPrizeForm = () => {
    setPrizeForms([...prizeForms, { id: Date.now() }]);
  };

  const removePrizeForm = (id) => {
    if (prizeForms.length > 1) {
      setPrizeForms(prizeForms.filter(f => f.id !== id));
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>创建抽奖活动</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        
        <form onSubmit={onSubmit}>
          <div className="form-group">
            <label>活动名称 *</label>
            <input type="text" name="name" required placeholder="如：2024年会抽奖" />
          </div>

          <div className="form-group">
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              奖品设置 *
              <button type="button" className="add-prize-btn" onClick={addPrizeForm}>+</button>
            </label>
            
            {prizeForms.map((form, index) => (
              <div key={form.id} className="prize-form-item">
                <div className="form-group">
                  <label style={{ fontSize: '0.85rem' }}>奖品名称</label>
                  <input 
                    type="text" 
                    name="prizeName" 
                    placeholder={`如：一等奖`}
                    required={index === 0}
                  />
                </div>
                <div className="form-group" style={{ maxWidth: '120px' }}>
                  <label style={{ fontSize: '0.85rem' }}>数量</label>
                  <input 
                    type="number" 
                    name="prizeCount" 
                    min="1" 
                    defaultValue="1"
                  />
                </div>
                {prizeForms.length > 1 && (
                  <button 
                    type="button" 
                    className="remove-prize-btn"
                    onClick={() => removePrizeForm(form.id)}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>取消</button>
            <button type="submit" className="btn btn-primary">创建活动</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function QRCodeModal({ activity, onClose }) {
  const userUrl = `${window.location.origin}/user/${activity.code}`;
  
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{activity.name} - 活动二维码</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        
        <div className="qr-code-container">
          <QRCodeSVG 
            value={userUrl} 
            size={256}
            level="H"
          />
          <p>扫码参与抽奖</p>
          <p style={{ fontSize: '0.85rem', color: '#666', wordBreak: 'break-all' }}>
            链接: {userUrl}
          </p>
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={onClose}>关闭</button>
        </div>
      </div>
    </div>
  );
}

function AddWinnerModal({ activities, onClose, onSubmit }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>手动补录中奖</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        
        <form onSubmit={onSubmit}>
          {activities.length > 1 && (
            <div className="form-group">
              <label>选择活动</label>
              <select name="activityId">
                {activities.map(a => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
          )}
          
          <div className="form-group">
            <label>姓名 *</label>
            <input type="text" name="name" required placeholder="请输入姓名" />
          </div>
          
          <div className="form-group">
            <label>手机号</label>
            <input type="text" name="phone" placeholder="请输入手机号（选填）" />
          </div>
          
          <div className="form-group">
            <label>奖品名称 *</label>
            <input type="text" name="prizeName" required placeholder="如：一等奖" />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>取消</button>
            <button type="submit" className="btn btn-primary">确认补录</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AdminPage;
