/* ==========================================================================
   PulseSocial - Main Frontend Application Logic
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  // DOM Elements
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeIcon = document.getElementById('themeIcon');
  const brandLogo = document.getElementById('brandLogo');

  // Header Auth Container
  const authHeaderContainer = document.getElementById('authHeaderContainer');

  // Top Header Nav Elements
  const navItems = document.querySelectorAll('.nav-link');
  const sidebarCreatePostBtn = document.getElementById('sidebarCreatePostBtn');

  // Content Area Elements
  const viewTitle = document.getElementById('viewTitle');
  const feedTabs = document.getElementById('feedTabs');
  const profileContainer = document.getElementById('profileContainer');
  const postComposerBox = document.getElementById('postComposerBox');
  const postsFeedContainer = document.getElementById('postsFeedContainer');

  // Composer Controls
  const composerUserAvatar = document.getElementById('composerUserAvatar');
  const postContentInput = document.getElementById('postContentInput');
  const toggleImageUrlBtn = document.getElementById('toggleImageUrlBtn');
  const imageUrlContainer = document.getElementById('imageUrlContainer');
  const postImageUrlInput = document.getElementById('postImageUrlInput');
  const removeImageBtn = document.getElementById('removeImageBtn');
  const postImagePreview = document.getElementById('postImagePreview');
  const previewImg = document.getElementById('previewImg');
  const submitPostBtn = document.getElementById('submitPostBtn');

  // Sidebar Widgets
  const suggestedUsersList = document.getElementById('suggestedUsersList');

  // Modals & Overlay
  const authModal = document.getElementById('authModal');
  const closeAuthModalBtn = document.getElementById('closeAuthModalBtn');
  const loginTabBtn = document.getElementById('loginTabBtn');
  const registerTabBtn = document.getElementById('registerTabBtn');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');

  const editProfileModal = document.getElementById('editProfileModal');
  const closeEditProfileModalBtn = document.getElementById('closeEditProfileModalBtn');
  const cancelEditProfileBtn = document.getElementById('cancelEditProfileBtn');
  const editProfileForm = document.getElementById('editProfileForm');

  const lightboxModal = document.getElementById('lightboxModal');
  const lightboxImg = document.getElementById('lightboxImg');
  const closeLightboxBtn = document.getElementById('closeLightboxBtn');

  // Toast Container
  const toastContainer = document.getElementById('toastContainer');

  /* ==========================================================================
     1. Toast & Notification Helper
     ========================================================================== */
  function showToast(message, type = 'success') {
    if (!toastContainer) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <i class="ri-${type === 'success' ? 'checkbox-circle-fill' : 'error-warning-fill'}"></i>
      <span>${message}</span>
    `;
    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  /* ==========================================================================
     2. Relative Time Formatter
     ========================================================================== */
  function timeAgo(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);

    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return date.toLocaleDateString();
  }

  /* ==========================================================================
     3. Initial Setup & Auth Initialization
     ========================================================================== */
  async function initApp() {
    // Check saved user token
    const token = ApiService.getToken();
    if (token) {
      try {
        const data = await ApiService.getMe();
        appState.setCurrentUser(data.user);
      } catch (err) {
        console.warn('Session expired or invalid token.');
        ApiService.setToken('');
      }
    }

    // Default to first demo account if no user is logged in
    if (!appState.currentUser) {
      try {
        const accountsData = await ApiService.getDemoAccounts();
        if (accountsData.users && accountsData.users.length > 0) {
          const loginRes = await ApiService.login('alex_dev', 'password123');
          ApiService.setToken(loginRes.token);
          appState.setCurrentUser(loginRes.user);
        }
      } catch (e) {
        console.error('Demo auto-login failed:', e);
      }
    }

    renderHeaderAuth();
    renderComposerAvatar();
    loadSuggestedUsers();
    loadFeed();
  }

  /* ==========================================================================
     4. Render Clean Header User Badge (No Hovering Cards)
     ========================================================================== */
  function renderHeaderAuth() {
    if (!authHeaderContainer) return;
    if (appState.currentUser) {
      const user = appState.currentUser;
      authHeaderContainer.innerHTML = `
        <div style="display: flex; align-items: center; gap: 10px;">
          <div class="user-profile-pill" id="headerProfilePill" title="View Profile">
            <img src="${user.avatar}" alt="${user.name}" class="avatar">
            <div class="user-info">
              <span class="name">${user.name}</span>
              <span class="handle">@${user.username}</span>
            </div>
          </div>
          <button class="icon-btn" id="headerLogoutBtn" title="Log Out">
            <i class="ri-logout-box-r-line"></i>
          </button>
        </div>
      `;

      document.getElementById('headerProfilePill')?.addEventListener('click', () => {
        openUserProfile(user.username);
      });

      document.getElementById('headerLogoutBtn')?.addEventListener('click', () => {
        ApiService.setToken('');
        appState.setCurrentUser(null);
        showToast('Logged out successfully');
        initApp();
      });
    } else {
      authHeaderContainer.innerHTML = `
        <button class="btn btn-primary" id="openAuthModalBtn">Log In</button>
      `;
      document.getElementById('openAuthModalBtn')?.addEventListener('click', () => {
        authModal.classList.remove('hidden');
      });
    }
  }

  function renderComposerAvatar() {
    if (composerUserAvatar && appState.currentUser) {
      composerUserAvatar.src = appState.currentUser.avatar;
    }
  }

  /* ==========================================================================
     5. Posts Feed Renderer & API Integrations
     ========================================================================== */
  async function loadFeed() {
    if (!postsFeedContainer) return;
    postsFeedContainer.innerHTML = `
      <div class="loading-state">
        <div class="spinner"></div>
        <p>Loading posts...</p>
      </div>
    `;

    profileContainer.classList.add('hidden');
    postComposerBox.classList.remove('hidden');

    const params = {};

    if (appState.currentView === 'all') {
      viewTitle.textContent = 'Home Feed';
      feedTabs.classList.remove('hidden');
      params.feed = 'all';
    } else if (appState.currentView === 'following') {
      viewTitle.textContent = 'Following Feed';
      feedTabs.classList.remove('hidden');
      params.feed = 'following';
    }

    try {
      const data = await ApiService.getPosts(params);
      renderPostsFeed(data.posts);
    } catch (err) {
      postsFeedContainer.innerHTML = `
        <div class="card" style="padding: 40px; text-align: center; color: var(--text-muted);">
          <i class="ri-error-warning-line" style="font-size: 2.5rem; color: var(--accent-like); margin-bottom: 10px;"></i>
          <p>Failed to load posts feed. Please try again.</p>
        </div>
      `;
    }
  }

  function renderPostsFeed(posts) {
    if (!posts || posts.length === 0) {
      postsFeedContainer.innerHTML = `
        <div class="card" style="padding: 40px; text-align: center; color: var(--text-muted);">
          <i class="ri-inbox-line" style="font-size: 2.5rem; margin-bottom: 10px;"></i>
          <h3>No posts found</h3>
          <p>Be the first to share something with the community!</p>
        </div>
      `;
      return;
    }

    postsFeedContainer.innerHTML = '';
    posts.forEach(post => {
      const postCard = createPostCardElement(post);
      postsFeedContainer.appendChild(postCard);
    });
  }

  function createPostCardElement(post) {
    const card = document.createElement('div');
    card.className = 'card post-card';
    card.dataset.postId = post.id;

    const isAuthor = appState.currentUser && appState.currentUser.id === post.author_id;

    card.innerHTML = `
      <div class="post-header">
        <div class="author-info">
          <img src="${post.author_avatar}" alt="${post.author_name}" class="author-avatar" data-username="${post.author_username}">
          <div class="author-details">
            <div class="author-name-row">
              <span class="author-name" data-username="${post.author_username}">${post.author_name}</span>
              <span class="author-handle">@${post.author_username}</span>
            </div>
            <span class="post-timestamp">${timeAgo(post.created_at)}</span>
          </div>
        </div>
        <div class="post-actions-right">
          ${isAuthor ? `<button class="icon-btn-sm delete-post-btn" title="Delete Post"><i class="ri-delete-bin-line"></i></button>` : ''}
        </div>
      </div>

      <div class="post-body">${post.content}</div>

      ${post.media_url ? `
        <div class="post-media">
          <img src="${post.media_url}" alt="Post media preview" loading="lazy">
        </div>
      ` : ''}

      <div class="post-action-bar">
        <button class="action-btn like-btn ${post.is_liked ? 'liked' : ''}">
          <i class="${post.is_liked ? 'ri-heart-fill' : 'ri-heart-line'}"></i>
          <span class="likes-count">${post.likes_count}</span>
        </button>

        <button class="action-btn comment-btn">
          <i class="ri-chat-3-line"></i>
          <span class="comments-count">${post.comments_count}</span>
        </button>
      </div>

      <!-- Comments Accordion Section -->
      <div class="comments-section hidden">
        <div class="comment-input-row">
          <img src="${appState.currentUser ? appState.currentUser.avatar : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'}" alt="Avatar" class="avatar">
          <input type="text" class="comment-input" placeholder="Write a comment...">
          <button class="btn btn-primary submit-comment-btn" style="padding: 6px 14px; font-size: 0.8rem;">Comment</button>
        </div>
        <div class="comments-list">
          <div class="loading-state" style="padding: 10px;"><div class="spinner"></div></div>
        </div>
      </div>
    `;

    // 1. Author Avatar / Name Click -> Profile View
    card.querySelectorAll('.author-avatar, .author-name').forEach(el => {
      el.addEventListener('click', () => openUserProfile(post.author_username));
    });

    // 2. Image Lightbox
    const mediaImg = card.querySelector('.post-media img');
    if (mediaImg) {
      mediaImg.addEventListener('click', () => {
        lightboxImg.src = post.media_url;
        lightboxModal.classList.remove('hidden');
      });
    }

    // 3. Like Toggle Action
    const likeBtn = card.querySelector('.like-btn');
    const likesCountSpan = card.querySelector('.likes-count');
    likeBtn.addEventListener('click', async () => {
      if (!appState.currentUser) return authModal.classList.remove('hidden');

      try {
        const res = await ApiService.toggleLike(post.id);
        likeBtn.classList.toggle('liked', res.is_liked);
        const icon = likeBtn.querySelector('i');
        icon.className = res.is_liked ? 'ri-heart-fill' : 'ri-heart-line';
        likesCountSpan.textContent = res.likes_count;

        if (res.is_liked) {
          showToast('Liked post ❤️');
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // 4. Delete Post (Author only)
    const deleteBtn = card.querySelector('.delete-post-btn');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', async () => {
        if (confirm('Are you sure you want to delete this post?')) {
          try {
            await ApiService.deletePost(post.id);
            card.remove();
            showToast('Post deleted successfully');
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
      });
    }

    // 5. Comments Accordion Toggle & Management
    const commentBtn = card.querySelector('.comment-btn');
    const commentsSection = card.querySelector('.comments-section');
    const commentsList = card.querySelector('.comments-list');
    const commentInput = card.querySelector('.comment-input');
    const submitCommentBtn = card.querySelector('.submit-comment-btn');
    const commentsCountSpan = card.querySelector('.comments-count');

    let commentsLoaded = false;

    commentBtn.addEventListener('click', async () => {
      commentsSection.classList.toggle('hidden');

      if (!commentsSection.classList.contains('hidden') && !commentsLoaded) {
        loadPostComments(post.id, commentsList, commentsCountSpan);
        commentsLoaded = true;
      }
    });

    submitCommentBtn.addEventListener('click', async () => {
      const text = commentInput.value.trim();
      if (!text) return;
      if (!appState.currentUser) return authModal.classList.remove('hidden');

      try {
        const res = await ApiService.addComment(post.id, text);
        commentInput.value = '';
        commentsCountSpan.textContent = res.comments_count;
        showToast('Comment posted!');
        loadPostComments(post.id, commentsList, commentsCountSpan);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    return card;
  }

  /* ==========================================================================
     6. Load & Render Comments
     ========================================================================== */
  async function loadPostComments(postId, commentsListEl, commentsCountSpan) {
    try {
      const data = await ApiService.getComments(postId);
      commentsCountSpan.textContent = data.comments.length;

      if (data.comments.length === 0) {
        commentsListEl.innerHTML = `<p style="font-size: 0.85rem; color: var(--text-muted); padding: 6px;">No comments yet. Be the first to reply!</p>`;
        return;
      }

      commentsListEl.innerHTML = '';
      data.comments.forEach(comment => {
        const commentItem = document.createElement('div');
        commentItem.className = 'comment-item';
        const isCommentAuthor = appState.currentUser && appState.currentUser.id === comment.user_id;

        commentItem.innerHTML = `
          <img src="${comment.avatar}" alt="${comment.name}" class="comment-avatar">
          <div class="comment-bubble">
            <div class="comment-meta">
              <span class="comment-author">${comment.name}</span>
              <span class="comment-time">${timeAgo(comment.created_at)}</span>
            </div>
            <p class="comment-text">${comment.content}</p>
            ${isCommentAuthor ? `<button class="delete-comment-btn" title="Delete comment"><i class="ri-delete-bin-line"></i></button>` : ''}
          </div>
        `;

        const deleteCommBtn = commentItem.querySelector('.delete-comment-btn');
        if (deleteCommBtn) {
          deleteCommBtn.addEventListener('click', async () => {
            try {
              const res = await ApiService.deleteComment(comment.id);
              commentItem.remove();
              commentsCountSpan.textContent = res.comments_count;
              showToast('Comment deleted');
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }

        commentsListEl.appendChild(commentItem);
      });
    } catch (err) {
      commentsListEl.innerHTML = `<p style="color: var(--accent-like); font-size: 0.85rem;">Failed to load comments</p>`;
    }
  }

  /* ==========================================================================
     7. User Profile View Renderer
     ========================================================================== */
  async function openUserProfile(idOrUsername) {
    appState.setView('profile');
    postComposerBox.classList.add('hidden');
    feedTabs.classList.add('hidden');
    profileContainer.classList.remove('hidden');

    profileContainer.innerHTML = `
      <div class="card loading-state">
        <div class="spinner"></div>
        <p>Loading user profile...</p>
      </div>
    `;

    try {
      const data = await ApiService.getUserProfile(idOrUsername);
      const user = data.user;
      appState.viewingUserProfile = user;
      viewTitle.textContent = `@${user.username}'s Profile`;

      renderProfileHeader(user);
      loadUserPosts(user.id);
    } catch (err) {
      profileContainer.innerHTML = `
        <div class="card" style="padding: 40px; text-align: center; color: var(--text-muted);">
          <h3>User Profile Not Found</h3>
        </div>
      `;
    }
  }

  function renderProfileHeader(user) {
    profileContainer.innerHTML = `
      <div class="profile-header-clean">
        <div class="profile-avatar-row">
          <img src="${user.avatar}" alt="${user.name}" class="profile-avatar">
          
          <div class="profile-actions">
            ${user.is_self ? `
              <button class="btn btn-outline" id="openEditProfileBtn">
                <i class="ri-edit-line"></i>
                <span>Edit Profile</span>
              </button>
            ` : `
              <button class="btn ${user.is_following ? 'btn-secondary' : 'btn-primary'}" id="profileFollowBtn">
                <i class="${user.is_following ? 'ri-user-unfollow-line' : 'ri-user-follow-line'}"></i>
                <span>${user.is_following ? 'Following' : 'Follow'}</span>
              </button>
            `}
          </div>
        </div>

        <h2 class="profile-name">${user.name}</h2>
        <div class="profile-handle">@${user.username}</div>
        <p class="profile-bio">${user.bio || 'No bio provided yet.'}</p>

        <div class="profile-stats-row">
          <div class="stat-item">
            <span class="stat-value" id="profilePostsCount">${user.posts_count}</span>
            <span class="stat-label">Posts</span>
          </div>
          <div class="stat-item">
            <span class="stat-value" id="profileFollowersCount">${user.followers_count}</span>
            <span class="stat-label">Followers</span>
          </div>
          <div class="stat-item">
            <span class="stat-value">${user.following_count}</span>
            <span class="stat-label">Following</span>
          </div>
        </div>
      </div>

      <h3 style="font-family: var(--font-heading); margin-top: 10px;">Posts by @${user.username}</h3>
      <div id="userPostsContainer" class="posts-feed-container"></div>
    `;

    // Edit Profile Modal Open
    const openEditProfileBtn = document.getElementById('openEditProfileBtn');
    if (openEditProfileBtn) {
      openEditProfileBtn.addEventListener('click', () => {
        document.getElementById('editName').value = user.name;
        document.getElementById('editBio').value = user.bio || '';
        document.getElementById('editAvatar').value = user.avatar || '';
        editProfileModal.classList.remove('hidden');
      });
    }

    // Follow Toggle Button
    const followBtn = document.getElementById('profileFollowBtn');
    if (followBtn) {
      followBtn.addEventListener('click', async () => {
        if (!appState.currentUser) return authModal.classList.remove('hidden');

        try {
          const res = await ApiService.toggleFollow(user.id);
          user.is_following = res.is_following;
          user.followers_count = res.followers_count;

          document.getElementById('profileFollowersCount').textContent = res.followers_count;
          followBtn.className = `btn ${res.is_following ? 'btn-secondary' : 'btn-primary'}`;
          followBtn.querySelector('span').textContent = res.is_following ? 'Following' : 'Follow';
          followBtn.querySelector('i').className = res.is_following ? 'ri-user-unfollow-line' : 'ri-user-follow-line';

          showToast(res.message);
          loadSuggestedUsers();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  async function loadUserPosts(userId) {
    const userPostsContainer = document.getElementById('userPostsContainer');
    if (!userPostsContainer) return;
    userPostsContainer.innerHTML = `
      <div class="loading-state">
        <div class="spinner"></div>
      </div>
    `;

    try {
      const data = await ApiService.getPosts({ user_id: userId });
      if (!data.posts || data.posts.length === 0) {
        userPostsContainer.innerHTML = `<div class="card" style="padding: 30px; text-align: center; color: var(--text-muted);">No posts published yet.</div>`;
        return;
      }
      userPostsContainer.innerHTML = '';
      data.posts.forEach(post => {
        userPostsContainer.appendChild(createPostCardElement(post));
      });
    } catch (e) {
      userPostsContainer.innerHTML = `<p style="color: var(--accent-like);">Failed to load user posts</p>`;
    }
  }

  /* ==========================================================================
     8. Suggested Users Widget
     ========================================================================== */
  async function loadSuggestedUsers() {
    if (!suggestedUsersList) return;
    try {
      const data = await ApiService.getSuggestedUsers();
      suggestedUsersList.innerHTML = '';

      if (!data.users || data.users.length === 0) {
        suggestedUsersList.innerHTML = `<p style="font-size: 0.85rem; color: var(--text-muted);">No suggestions right now.</p>`;
        return;
      }

      data.users.forEach(user => {
        const item = document.createElement('div');
        item.className = 'suggested-user-item';
        item.innerHTML = `
          <div class="user-left" data-username="${user.username}">
            <img src="${user.avatar}" alt="${user.name}" class="avatar">
            <div style="display: flex; flex-direction: column;">
              <span style="font-weight: 700; font-size: 0.88rem;">${user.name}</span>
              <span style="font-size: 0.75rem; color: var(--text-muted);">@${user.username}</span>
            </div>
          </div>
          <button class="btn ${user.is_following ? 'btn-secondary' : 'btn-outline'} follow-chip-btn" style="padding: 4px 10px; font-size: 0.78rem;">
            ${user.is_following ? 'Following' : 'Follow'}
          </button>
        `;

        item.querySelector('.user-left').addEventListener('click', () => openUserProfile(user.username));

        const followChipBtn = item.querySelector('.follow-chip-btn');
        followChipBtn.addEventListener('click', async () => {
          if (!appState.currentUser) return authModal.classList.remove('hidden');

          try {
            const res = await ApiService.toggleFollow(user.id);
            user.is_following = res.is_following;
            followChipBtn.className = `btn ${res.is_following ? 'btn-secondary' : 'btn-outline'} follow-chip-btn`;
            followChipBtn.textContent = res.is_following ? 'Following' : 'Follow';
            showToast(res.message);
          } catch (err) {
            showToast(err.message, 'error');
          }
        });

        suggestedUsersList.appendChild(item);
      });
    } catch (err) {
      console.error('Error loading suggestions:', err);
    }
  }

  /* ==========================================================================
     9. Event Listeners & Interactive Controls
     ========================================================================== */

  // Theme Toggle
  themeToggleBtn?.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    themeIcon.className = newTheme === 'dark' ? 'ri-moon-line' : 'ri-sun-line';
  });

  // Sidebar Nav Routing
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      navItems.forEach(i => i.classList.remove('active'));
      item.classList.add('active');

      const view = item.dataset.view;
      if (view === 'profile') {
        if (appState.currentUser) {
          openUserProfile(appState.currentUser.username);
        } else {
          authModal.classList.remove('hidden');
        }
      } else {
        appState.setView(view);
        loadFeed();
      }
    });
  });

  // Sidebar Create Post CTA
  sidebarCreatePostBtn?.addEventListener('click', () => {
    appState.setView('all');
    loadFeed();
    postContentInput.focus();
  });

  // Feed Tabs (All / Following)
  feedTabs?.querySelectorAll('.feed-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      feedTabs.querySelectorAll('.feed-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const feedMode = tab.dataset.feed;
      appState.setView(feedMode);
      loadFeed();
    });
  });

  brandLogo?.addEventListener('click', () => {
    appState.setView('all');
    loadFeed();
  });

  // Post Composer Tools & Toggle
  toggleImageUrlBtn?.addEventListener('click', () => {
    imageUrlContainer.classList.toggle('hidden');
  });

  postImageUrlInput?.addEventListener('input', () => {
    const url = postImageUrlInput.value.trim();
    if (url) {
      previewImg.src = url;
      postImagePreview.classList.remove('hidden');
    } else {
      postImagePreview.classList.add('hidden');
    }
  });

  removeImageBtn?.addEventListener('click', () => {
    postImageUrlInput.value = '';
    postImagePreview.classList.add('hidden');
    imageUrlContainer.classList.add('hidden');
  });

  // Submit New Post
  submitPostBtn?.addEventListener('click', async () => {
    const content = postContentInput.value.trim();
    const media_url = postImageUrlInput.value.trim();

    if (!content) {
      return showToast('Please enter text content for your post', 'error');
    }

    if (!appState.currentUser) {
      return authModal.classList.remove('hidden');
    }

    try {
      submitPostBtn.disabled = true;
      await ApiService.createPost(content, media_url);

      postContentInput.value = '';
      postImageUrlInput.value = '';
      postImagePreview.classList.add('hidden');
      imageUrlContainer.classList.add('hidden');

      showToast('Post published successfully!');
      loadFeed();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      submitPostBtn.disabled = false;
    }
  });

  // Edit Profile Form Submit
  editProfileForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('editName').value.trim();
    const bio = document.getElementById('editBio').value.trim();
    const avatar = document.getElementById('editAvatar').value.trim();

    try {
      const res = await ApiService.updateProfile({ name, bio, avatar });
      appState.setCurrentUser(res.user);
      editProfileModal.classList.add('hidden');
      showToast('Profile updated!');
      openUserProfile(res.user.username);
      renderHeaderAuth();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Close Modals
  if (closeAuthModalBtn) closeAuthModalBtn.onclick = () => authModal.classList.add('hidden');
  if (closeEditProfileModalBtn) closeEditProfileModalBtn.onclick = () => editProfileModal.classList.add('hidden');
  if (cancelEditProfileBtn) cancelEditProfileBtn.onclick = () => editProfileModal.classList.add('hidden');
  if (closeLightboxBtn) closeLightboxBtn.onclick = () => lightboxModal.classList.add('hidden');

  // Auth Modal Tabs (Login / Register)
  loginTabBtn?.addEventListener('click', () => {
    loginTabBtn.classList.add('active');
    registerTabBtn.classList.remove('active');
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
  });

  registerTabBtn?.addEventListener('click', () => {
    registerTabBtn.classList.add('active');
    loginTabBtn.classList.remove('active');
    registerForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
  });

  // Login Form Submission
  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;

    try {
      const res = await ApiService.login(username, password);
      ApiService.setToken(res.token);
      appState.setCurrentUser(res.user);
      authModal.classList.add('hidden');
      showToast(`Welcome back, ${res.user.name}!`);
      initApp();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Register Form Submission
  registerForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('regName').value;
    const username = document.getElementById('regUsername').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;

    try {
      const res = await ApiService.register(name, username, email, password);
      ApiService.setToken(res.token);
      appState.setCurrentUser(res.user);
      authModal.classList.add('hidden');
      showToast('Account created successfully!');
      initApp();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Initialize Application
  initApp();
});
