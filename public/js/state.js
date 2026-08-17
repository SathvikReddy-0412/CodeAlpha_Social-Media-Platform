/* ==========================================================================
   PulseSocial - Global Reactive State Manager
   ========================================================================== */

class AppState {
  constructor() {
    this.currentUser = null;
    this.currentView = 'all'; // 'all' | 'following' | 'explore' | 'saved' | 'profile' | 'tag' | 'search'
    this.activeHashtag = null;
    this.searchQuery = '';
    this.viewingUserProfile = null; // Target user object when viewing a profile
    this.listeners = [];
  }

  setCurrentUser(user) {
    this.currentUser = user;
    if (user) {
      localStorage.setItem('pulse_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('pulse_user');
    }
    this.notify();
  }

  loadSavedUser() {
    const saved = localStorage.getItem('pulse_user');
    if (saved) {
      try {
        this.currentUser = JSON.parse(saved);
      } catch (e) {
        this.currentUser = null;
      }
    }
  }

  setView(view, extraData = {}) {
    this.currentView = view;
    if (view !== 'tag') this.activeHashtag = null;
    if (view !== 'search') this.searchQuery = '';

    if (extraData.tag) this.activeHashtag = extraData.tag;
    if (extraData.search) this.searchQuery = extraData.search;
    if (extraData.profile) this.viewingUserProfile = extraData.profile;

    this.notify();
  }

  subscribe(listener) {
    this.listeners.push(listener);
  }

  notify() {
    this.listeners.forEach(fn => fn(this));
  }
}

window.appState = new AppState();
