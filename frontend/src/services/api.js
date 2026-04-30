import axios from 'axios';

const API_BASE = '/api';

export const activityApi = {
  getAll: () => axios.get(`${API_BASE}/activities`),
  create: (data) => axios.post(`${API_BASE}/activities`, data),
  getByCode: (code) => axios.get(`${API_BASE}/activities/${code}`),
};

export const prizeApi = {
  getByActivity: (activityId) => axios.get(`${API_BASE}/activities/${activityId}/prizes`),
};

export const participantApi = {
  getByActivity: (activityId, onlyAvailable = false) => 
    axios.get(`${API_BASE}/activities/${activityId}/participants?available=${onlyAvailable}`),
  create: (activityId, data) => 
    axios.post(`${API_BASE}/activities/${activityId}/participants`, data),
  import: (activityId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return axios.post(`${API_BASE}/activities/${activityId}/import`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  getTemplate: () => `${API_BASE}/participants/export/template`,
};

export const winnerApi = {
  draw: (activityId, prizeId, count = 1) => 
    axios.post(`${API_BASE}/activities/${activityId}/draw`, { prize_id: prizeId, count }),
  getByActivity: (activityId) => 
    axios.get(`${API_BASE}/activities/${activityId}/winners`),
  getAll: () => axios.get(`${API_BASE}/winners`),
  addManually: (data) => axios.post(`${API_BASE}/winners`, data),
  reset: (activityId) => axios.post(`${API_BASE}/activities/${activityId}/reset`),
  export: (activityId) => `${API_BASE}/activities/${activityId}/export`,
};
