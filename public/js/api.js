/* ==========================================================================
   PulseSocial - API Service Wrapper
   ========================================================================== */

const API_BASE = '/api';

class ApiService {
  static getToken() {
    return localStorage.getItem('pulse_token') || '';
  }

  static setToken(token) {
    if (token) {
      localStorage.setItem('pulse_token', token);
    } else {
      localStorage.removeItem('pulse_token');
    }
  }

  static async request(endpoint, options = {}) {
    const token = this.getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'API Request Failed');
      }

      return data;
    } catch (err) {
      console.error(`API Error [${endpoint}]:`, err.message);
      throw err;
    }
  }

  // Auth Endpoints
  static async login(username, password) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
  }

  static async register(name, username, email, password) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, username, email, password })
    });
  }

  static async getMe() {
    return this.request('/auth/me');
  }

  static async getDemoAccounts() {
    return this.request('/auth/accounts');
  }

  // Posts Endpoints
  static async getPosts(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/posts?${query}`);
  }

  static async createPost(content, media_url) {
    return this.request('/posts', {
      method: 'POST',
      body: JSON.stringify({ content, media_url })
    });
  }

  static async deletePost(postId) {
    return this.request(`/posts/${postId}`, {
      method: 'DELETE'
    });
  }

  static async toggleLike(postId) {
    return this.request(`/posts/${postId}/like`, {
      method: 'POST'
    });
  }

  static async toggleBookmark(postId) {
    return this.request(`/posts/${postId}/bookmark`, {
      method: 'POST'
    });
  }

  // Comments Endpoints
  static async getComments(postId) {
    return this.request(`/posts/${postId}/comments`);
  }

  static async addComment(postId, content) {
    return this.request(`/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content })
    });
  }

  static async deleteComment(commentId) {
    return this.request(`/comments/${commentId}`, {
      method: 'DELETE'
    });
  }

  // User & Profile Endpoints
  static async getUserProfile(idOrUsername) {
    return this.request(`/users/${idOrUsername}`);
  }

  static async updateProfile(profileData) {
    return this.request('/users/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData)
    });
  }

  static async toggleFollow(userId) {
    return this.request(`/users/${userId}/follow`, {
      method: 'POST'
    });
  }

  static async getSuggestedUsers() {
    return this.request('/users/suggested');
  }
}
