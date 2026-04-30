import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { activityApi, participantApi } from '../services/api';

function UserPage() {
  const { code } = useParams();
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    loadActivity();
  }, [code]);

  const loadActivity = async () => {
    try {
      const res = await activityApi.getByCode(code);
      setActivity(res.data.activity);
    } catch (error) {
      console.error('加载活动失败:', error);
      setMessage({ type: 'error', text: '活动不存在或已结束' });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const name = formData.get('name');
    const phone = formData.get('phone');

    if (!name) {
      setMessage({ type: 'error', text: '请输入姓名' });
      return;
    }

    try {
      await participantApi.create(activity.id, { name, phone });
      setSubmitted(true);
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || '提交失败，请重试' });
    }
  };

  if (loading) {
    return (
      <div className="user-container">
        <div className="user-card">
          <div className="loading">加载中...</div>
        </div>
      </div>
    );
  }

  if (!activity) {
    return (
      <div className="user-container">
        <div className="user-card">
          <div className="error-message">
            {message.text || '活动不存在'}
          </div>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="user-container">
        <div className="user-card">
          <div className="success-message">
            <div className="success-icon">🎉</div>
            <h2>报名成功！</h2>
            <p>您已成功参与 "{activity.name}" 抽奖活动</p>
            <p style={{ marginTop: '20px', color: '#999', fontSize: '0.9rem' }}>
              请留意现场抽奖环节，祝您中奖！
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="user-container">
      <div className="user-card">
        <h1>🎰 幸运轮</h1>
        <h2 style={{ marginBottom: '10px', color: '#333' }}>{activity.name}</h2>
        <p className="subtitle">填写信息参与抽奖</p>

        {message.text && (
          <div className={message.type === 'error' ? 'error-message' : 'success-message'}>
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>姓名 *</label>
            <input 
              type="text" 
              name="name" 
              required 
              placeholder="请输入您的姓名"
              style={{ fontSize: '18px', padding: '16px' }}
            />
          </div>

          <div className="form-group">
            <label>手机号</label>
            <input 
              type="tel" 
              name="phone" 
              placeholder="请输入手机号（选填）"
              style={{ fontSize: '18px', padding: '16px' }}
            />
          </div>

          <button 
            type="submit" 
            className="btn btn-primary btn-xl"
            style={{ width: '100%', marginTop: '20px' }}
          >
            立即参与抽奖
          </button>
        </form>
      </div>
    </div>
  );
}

export default UserPage;
