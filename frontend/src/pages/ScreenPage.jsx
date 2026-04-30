import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { activityApi, prizeApi, participantApi, winnerApi } from '../services/api';

const REEL_COUNT = 3;

function ScreenPage() {
  const { activityId } = useParams();
  const [activity, setActivity] = useState(null);
  const [prizes, setPrizes] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [winners, setWinners] = useState([]);
  const [selectedPrize, setSelectedPrize] = useState(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [reelValues, setReelValues] = useState(['?', '?', '?']);
  const [reelSpeeds, setReelSpeeds] = useState([0, 0, 0]);
  const [showCelebration, setShowCelebration] = useState(false);
  const [lastWinners, setLastWinners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const animationRef = useRef(null);
  const reelIndexesRef = useRef([0, 0, 0]);
  const stopTimersRef = useRef([]);

  useEffect(() => {
    loadData();
  }, [activityId]);

  const loadData = async () => {
    try {
      const [activityRes, prizesRes, participantsRes, winnersRes] = await Promise.all([
        activityApi.getAll(),
        prizeApi.getByActivity(activityId),
        participantApi.getByActivity(activityId, true),
        winnerApi.getByActivity(activityId)
      ]);
      
      const act = activityRes.data.find(a => a.id === parseInt(activityId));
      setActivity(act);
      setPrizes(prizesRes.data);
      setParticipants(participantsRes.data);
      setWinners(winnersRes.data);
      
      if (prizesRes.data.length > 0) {
        setSelectedPrize(prizesRes.data[0]);
      }
    } catch (error) {
      console.error('加载数据失败:', error);
      setMessage('加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  const startDrawing = () => {
    if (!selectedPrize) {
      setMessage('请选择奖品');
      return;
    }
    if (participants.length === 0) {
      setMessage('没有可抽奖的参与者');
      return;
    }
    if (selectedPrize.remaining <= 0) {
      setMessage('该奖品已抽完');
      return;
    }

    setIsDrawing(true);
    setIsStopping(false);
    setShowCelebration(false);
    setLastWinners([]);
    setMessage('');
    
    reelIndexesRef.current = [
      Math.floor(Math.random() * 1000),
      Math.floor(Math.random() * 1000),
      Math.floor(Math.random() * 1000)
    ];
    
    setReelSpeeds([20, 20, 20]);
    animateReels();
  };

  const animateReels = useCallback(() => {
    reelIndexesRef.current = reelIndexesRef.current.map((idx, i) => {
      const speed = reelSpeeds[i];
      if (speed > 0) {
        return idx + speed;
      }
      return idx;
    });

    const newValues = reelIndexesRef.current.map((idx, i) => {
      if (participants.length === 0) return '?';
      const actualIdx = Math.floor(idx) % participants.length;
      return participants[actualIdx].name || participants[actualIdx].number || '?';
    });

    setReelValues(newValues);

    if (reelSpeeds.some(s => s > 0)) {
      animationRef.current = requestAnimationFrame(animateReels);
    }
  }, [participants, reelSpeeds]);

  const stopDrawing = async () => {
    if (!isDrawing || isStopping) return;
    
    setIsStopping(true);
    
    const availableParticipants = participants.filter(p => !winners.some(w => w.participant_id === p.id));
    
    if (availableParticipants.length === 0) {
      setMessage('没有可抽奖的参与者');
      return;
    }

    const count = Math.min(selectedPrize.remaining, availableParticipants.length, 1);
    
    try {
      const res = await winnerApi.draw(activityId, selectedPrize.id, count);
      const newWinners = res.data.winners;
      
      stopTimersRef.current.forEach(t => clearTimeout(t));
      stopTimersRef.current = [];
      
      const finalIndexes = newWinners.map(w => {
        const idx = participants.findIndex(p => p.id === w.participant_id);
        return idx >= 0 ? idx : 0;
      });

      for (let i = 0; i < REEL_COUNT; i++) {
        stopTimersRef.current.push(
          setTimeout(() => {
            const targetIdx = finalIndexes[i] || finalIndexes[0] || 0;
            const cycles = 5 + Math.floor(Math.random() * 3);
            const finalPos = reelIndexesRef.current[i] + (cycles * participants.length) + 
              ((targetIdx - (reelIndexesRef.current[i] % participants.length)) + participants.length) % participants.length;
            
            const startIdx = reelIndexesRef.current[i];
            const totalSteps = finalPos - startIdx;
            const duration = 1500 + i * 800;
            const startTime = Date.now();
            
            const slowDown = () => {
              const elapsed = Date.now() - startTime;
              const progress = Math.min(elapsed / duration, 1);
              
              const easeOut = 1 - Math.pow(1 - progress, 3);
              const currentIdx = startIdx + totalSteps * easeOut;
              reelIndexesRef.current[i] = currentIdx;
              
              const speed = (1 - progress) * 15 + 0.5;
              setReelSpeeds(prev => {
                const newSpeeds = [...prev];
                newSpeeds[i] = speed > 0.5 ? speed : 0;
                return newSpeeds;
              });
              
              if (progress < 1) {
                requestAnimationFrame(slowDown);
              } else {
                reelIndexesRef.current[i] = finalPos;
                setReelSpeeds(prev => {
                  const newSpeeds = [...prev];
                  newSpeeds[i] = 0;
                  return newSpeeds;
                });
                
                if (i === REEL_COUNT - 1) {
                  setTimeout(() => {
                    setIsDrawing(false);
                    setIsStopping(false);
                    setLastWinners(newWinners);
                    setShowCelebration(true);
                    loadData();
                  }, 500);
                }
              }
            };
            
            slowDown();
          }, i * 600)
        );
      }
      
    } catch (error) {
      setMessage(error.response?.data?.error || '抽奖失败');
      setIsDrawing(false);
      setIsStopping(false);
      setReelSpeeds([0, 0, 0]);
    }
  };

  const handleReset = async () => {
    if (!window.confirm('确定要清空所有中奖记录吗？')) return;
    try {
      await winnerApi.reset(activityId);
      loadData();
      setShowCelebration(false);
      setLastWinners([]);
      setMessage('');
    } catch (error) {
      setMessage('重置失败');
    }
  };

  const handleExport = () => {
    window.open(winnerApi.export(activityId), '_blank');
  };

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      stopTimersRef.current.forEach(t => clearTimeout(t));
    };
  }, []);

  const availablePrizes = prizes.filter(p => p.remaining > 0);

  if (loading) {
    return (
      <div className="screen-container">
        <div className="screen-content" style={{ textAlign: 'center', paddingTop: '200px', color: 'white' }}>
          <h2 style={{ fontSize: '2rem' }}>加载中...</h2>
        </div>
      </div>
    );
  }

  return (
    <div className="screen-container">
      <ParticlesBackground />
      
      <div className="screen-content">
        <h1 className="screen-title">
          {activity ? activity.name : '幸运轮抽奖'}
        </h1>

        {message && (
          <div style={{ 
            textAlign: 'center', 
            color: '#ff6b6b', 
            fontSize: '1.3rem', 
            marginBottom: '20px',
            background: 'rgba(255, 107, 107, 0.1)',
            padding: '10px',
            borderRadius: '8px'
          }}>
            {message}
          </div>
        )}

        <div className="prize-select">
          <select 
            value={selectedPrize?.id || ''}
            onChange={(e) => {
              const prize = prizes.find(p => p.id === parseInt(e.target.value));
              setSelectedPrize(prize);
            }}
            disabled={isDrawing}
          >
            {prizes.map(p => (
              <option key={p.id} value={p.id}>
                {p.name} (剩余: {p.remaining}/{p.count})
              </option>
            ))}
          </select>
        </div>

        <div className="slot-machine">
          {[0, 1, 2].map(i => (
            <SlotReel 
              key={i} 
              value={reelValues[i]} 
              isSpinning={reelSpeeds[i] > 0}
              isActive={!isDrawing && lastWinners.length > 0}
            />
          ))}
        </div>

        <div className="slot-controls">
          {!isDrawing ? (
            <button 
              className="slot-btn start btn-xl"
              onClick={startDrawing}
              disabled={availablePrizes.length === 0 || participants.length === 0}
            >
              开始抽奖
            </button>
          ) : (
            <button 
              className="slot-btn stop btn-xl"
              onClick={stopDrawing}
              disabled={isStopping}
            >
              {isStopping ? '停止中...' : '停止'}
            </button>
          )}
        </div>

        {showCelebration && lastWinners.length > 0 && (
          <div style={{ 
            textAlign: 'center', 
            marginTop: '40px',
            animation: 'fadeIn 0.5s ease'
          }}>
            <h2 style={{ 
              color: '#ffd700', 
              fontSize: '3rem',
              textShadow: '0 0 30px rgba(255, 215, 0, 0.8)',
              marginBottom: '20px'
            }}>
              🎉 恭喜中奖！🎉
            </h2>
            {lastWinners.map((w, idx) => (
              <div key={idx} style={{
                background: 'rgba(255, 215, 0, 0.1)',
                border: '2px solid rgba(255, 215, 0, 0.5)',
                borderRadius: '16px',
                padding: '20px 40px',
                margin: '10px auto',
                maxWidth: '400px'
              }}>
                <div style={{ color: 'white', fontSize: '2rem', fontWeight: 'bold' }}>
                  {w.name}
                </div>
                <div style={{ color: '#ffd700', fontSize: '1.3rem', marginTop: '10px' }}>
                  {w.prize_name}
                </div>
              </div>
            ))}
          </div>
        )}

        {winners.length > 0 && (
          <div className="winners-panel">
            <h3>🏆 已中奖名单 ({winners.length}人)</h3>
            <div className="winners-list">
              {winners.slice().reverse().map(w => (
                <div key={w.id} className="winner-item">
                  <div className="name">{w.winner_name}</div>
                  <div className="prize">{w.prize_name}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="screen-controls">
          <button className="btn btn-primary" onClick={handleExport}>
            📤 导出中奖记录
          </button>
          <button className="btn btn-danger" onClick={handleReset}>
            🔄 清空重置
          </button>
          <button className="btn btn-success" onClick={loadData}>
            🔃 刷新数据
          </button>
        </div>

        <div style={{ 
          textAlign: 'center', 
          marginTop: '30px', 
          color: 'rgba(255,255,255,0.6)',
          fontSize: '1rem'
        }}>
          剩余可抽奖人数: {participants.length - winners.length} 人
        </div>
      </div>

      {showCelebration && <CelebrationEffects />}
    </div>
  );
}

function SlotReel({ value, isSpinning, isActive }) {
  return (
    <div className={`slot-reel ${isSpinning ? 'spinning' : ''}`}>
      <div className="slot-items">
        <div className={`slot-item ${isActive ? 'active' : ''}`}>
          {value}
        </div>
      </div>
    </div>
  );
}

function ParticlesBackground() {
  const [particles, setParticles] = useState([]);

  useEffect(() => {
    const newParticles = [];
    for (let i = 0; i < 50; i++) {
      newParticles.push({
        id: i,
        left: Math.random() * 100,
        top: Math.random() * 100,
        size: Math.random() * 6 + 2,
        delay: Math.random() * 15,
        duration: Math.random() * 10 + 10
      });
    }
    setParticles(newParticles);
  }, []);

  return (
    <div className="particles">
      {particles.map(p => (
        <div
          key={p.id}
          className="particle"
          style={{
            left: `${p.left}%`,
            top: `${p.top}%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`
          }}
        />
      ))}
      <div className="streamer" style={{ top: '20%', animationDelay: '0s' }} />
      <div className="streamer" style={{ top: '50%', animationDelay: '1s' }} />
      <div className="streamer" style={{ top: '80%', animationDelay: '2s' }} />
    </div>
  );
}

function CelebrationEffects() {
  const [confetti, setConfetti] = useState([]);

  useEffect(() => {
    const colors = ['#ffd700', '#ff6b6b', '#4ecdc4', '#45b7d1', '#f9ca24', '#ff9ff3'];
    const newConfetti = [];
    for (let i = 0; i < 100; i++) {
      newConfetti.push({
        id: i,
        left: Math.random() * 100,
        color: colors[Math.floor(Math.random() * colors.length)],
        delay: Math.random() * 2,
        duration: Math.random() * 2 + 2
      });
    }
    setConfetti(newConfetti);
  }, []);

  return (
    <div className="celebration">
      {confetti.map(c => (
        <div
          key={c.id}
          className="confetti"
          style={{
            left: `${c.left}%`,
            background: c.color,
            animationDelay: `${c.delay}s`,
            animationDuration: `${c.duration}s`
          }}
        />
      ))}
    </div>
  );
}

export default ScreenPage;
