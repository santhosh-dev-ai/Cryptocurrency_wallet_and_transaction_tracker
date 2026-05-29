import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const API = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Automatically inject active JWT token
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle auto token rotations and error mappings
API.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    // Check if error is 401 Unauthorized (expired JWT) and retry hasn't been triggered yet
    if (error.response && error.response.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          console.log("Access token expired. Fetching refresh token rotation...");
          const res = await axios.post(`${API_BASE_URL}/auth/refresh-token`, { refreshToken });
          
          if (res.data.success) {
            localStorage.setItem('token', res.data.token);
            localStorage.setItem('refreshToken', res.data.refreshToken);
            
            // Retry the original request with new token
            originalRequest.headers.Authorization = `Bearer ${res.data.token}`;
            return API(originalRequest);
          }
        } catch (refreshError) {
          console.error("Refresh token rotation failed. Clearing session...");
          localStorage.removeItem('token');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('user');
          window.location.href = '/login'; // Redirect to login
        }
      }
    }
    
    // Format error payload to standard JSON object message
    const formattedError = {
      message: error.response?.data?.message || 'Network exception. Protocol unreachable.',
      status: error.response?.status || 500,
    };
    
    return Promise.reject(formattedError);
  }
);

export default API;
