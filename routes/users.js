const express = require('express');
const { dbAsync } = require('../db/database');
const { authenticateToken, optionalAuthenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

// Get suggested users to follow
router.get('/suggested', optionalAuthenticateToken, async (req, res) => {
  try {
    const currentUserId = req.user ? req.user.id : 0;
    
    // Get users not followed by current user and not current user
    const suggested = await dbAsync.all(
      `SELECT u.id, u.username, u.name, u.avatar, u.bio,
         (SELECT COUNT(*) FROM follows WHERE following_id = u.id) as followers_count,
         EXISTS(SELECT 1 FROM follows WHERE follower_id = ? AND following_id = u.id) as is_following
       FROM users u
       WHERE u.id != ?
       ORDER BY followers_count DESC, u.id ASC
       LIMIT 5`,
      [currentUserId, currentUserId]
    );

    res.json({ users: suggested });
  } catch (err) {
    console.error('Error fetching suggested users:', err);
    res.status(500).json({ error: 'Failed to fetch suggested users' });
  }
});

// Get profile details by user ID or username
router.get('/:idOrUsername', optionalAuthenticateToken, async (req, res) => {
  const { idOrUsername } = req.params;
  const currentUserId = req.user ? req.user.id : 0;

  try {
    const isNumeric = /^\d+$/.test(idOrUsername);
    let user;

    if (isNumeric) {
      user = await dbAsync.get(
        'SELECT id, username, email, name, avatar, cover, bio, location, website, created_at FROM users WHERE id = ?',
        [idOrUsername]
      );
    } else {
      user = await dbAsync.get(
        'SELECT id, username, email, name, avatar, cover, bio, location, website, created_at FROM users WHERE LOWER(username) = ?',
        [idOrUsername.toLowerCase()]
      );
    }

    if (!user) {
      return res.status(404).json({ error: 'User profile not found' });
    }

    // Get stats
    const postsCount = await dbAsync.get('SELECT COUNT(*) as count FROM posts WHERE user_id = ?', [user.id]);
    const followersCount = await dbAsync.get('SELECT COUNT(*) as count FROM follows WHERE following_id = ?', [user.id]);
    const followingCount = await dbAsync.get('SELECT COUNT(*) as count FROM follows WHERE follower_id = ?', [user.id]);

    let isFollowing = false;
    if (currentUserId && currentUserId !== user.id) {
      const followRecord = await dbAsync.get(
        'SELECT id FROM follows WHERE follower_id = ? AND following_id = ?',
        [currentUserId, user.id]
      );
      isFollowing = !!followRecord;
    }

    res.json({
      user: {
        ...user,
        posts_count: postsCount.count,
        followers_count: followersCount.count,
        following_count: followingCount.count,
        is_following: isFollowing,
        is_self: currentUserId === user.id
      }
    });
  } catch (err) {
    console.error('Error fetching user profile:', err);
    res.status(500).json({ error: 'Server error fetching user profile' });
  }
});

// Update user profile
router.put('/profile', authenticateToken, async (req, res) => {
  const { name, bio, avatar, cover, location, website } = req.body;
  const userId = req.user.id;

  try {
    await dbAsync.run(
      `UPDATE users 
       SET name = COALESCE(?, name),
           bio = COALESCE(?, bio),
           avatar = COALESCE(?, avatar),
           cover = COALESCE(?, cover),
           location = COALESCE(?, location),
           website = COALESCE(?, website)
       WHERE id = ?`,
      [name, bio, avatar, cover, location, website, userId]
    );

    const updatedUser = await dbAsync.get(
      'SELECT id, username, email, name, avatar, cover, bio, location, website, created_at FROM users WHERE id = ?',
      [userId]
    );

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser
    });
  } catch (err) {
    console.error('Error updating profile:', err);
    res.status(500).json({ error: 'Server error updating profile' });
  }
});

// Follow / Unfollow user toggle
router.post('/:id/follow', authenticateToken, async (req, res) => {
  const targetUserId = parseInt(req.params.id, 10);
  const followerId = req.user.id;

  if (followerId === targetUserId) {
    return res.status(400).json({ error: 'You cannot follow yourself' });
  }

  try {
    const targetUser = await dbAsync.get('SELECT id FROM users WHERE id = ?', [targetUserId]);
    if (!targetUser) {
      return res.status(404).json({ error: 'User to follow does not exist' });
    }

    const existingFollow = await dbAsync.get(
      'SELECT id FROM follows WHERE follower_id = ? AND following_id = ?',
      [followerId, targetUserId]
    );

    let isFollowing = false;

    if (existingFollow) {
      // Unfollow
      await dbAsync.run(
        'DELETE FROM follows WHERE follower_id = ? AND following_id = ?',
        [followerId, targetUserId]
      );
      isFollowing = false;
    } else {
      // Follow
      await dbAsync.run(
        'INSERT INTO follows (follower_id, following_id) VALUES (?, ?)',
        [followerId, targetUserId]
      );
      isFollowing = true;

      // Add notification
      await dbAsync.run(
        'INSERT INTO notifications (user_id, actor_id, type) VALUES (?, ?, ?)',
        [targetUserId, followerId, 'follow']
      );
    }

    // Get updated follower count
    const followersCount = await dbAsync.get(
      'SELECT COUNT(*) as count FROM follows WHERE following_id = ?',
      [targetUserId]
    );

    res.json({
      message: isFollowing ? 'Followed user successfully' : 'Unfollowed user successfully',
      is_following: isFollowing,
      followers_count: followersCount.count
    });
  } catch (err) {
    console.error('Error toggling follow:', err);
    res.status(500).json({ error: 'Server error toggling follow status' });
  }
});

// Get user followers
router.get('/:id/followers', optionalAuthenticateToken, async (req, res) => {
  const userId = req.params.id;
  const currentUserId = req.user ? req.user.id : 0;

  try {
    const followers = await dbAsync.all(
      `SELECT u.id, u.username, u.name, u.avatar, u.bio,
         EXISTS(SELECT 1 FROM follows WHERE follower_id = ? AND following_id = u.id) as is_following
       FROM follows f
       JOIN users u ON f.follower_id = u.id
       WHERE f.following_id = ?
       ORDER BY f.created_at DESC`,
      [currentUserId, userId]
    );

    res.json({ followers });
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching followers' });
  }
});

// Get user following list
router.get('/:id/following', optionalAuthenticateToken, async (req, res) => {
  const userId = req.params.id;
  const currentUserId = req.user ? req.user.id : 0;

  try {
    const following = await dbAsync.all(
      `SELECT u.id, u.username, u.name, u.avatar, u.bio,
         EXISTS(SELECT 1 FROM follows WHERE follower_id = ? AND following_id = u.id) as is_following
       FROM follows f
       JOIN users u ON f.following_id = u.id
       WHERE f.follower_id = ?
       ORDER BY f.created_at DESC`,
      [currentUserId, userId]
    );

    res.json({ following });
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching following users' });
  }
});

module.exports = router;
