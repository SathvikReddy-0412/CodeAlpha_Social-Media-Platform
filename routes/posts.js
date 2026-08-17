const express = require('express');
const { dbAsync } = require('../db/database');
const { authenticateToken, optionalAuthenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

// Helper to format hashtags
function extractHashtags(text) {
  if (!text) return '';
  const matches = text.match(/#[a-zA-Z0-9_]+/g);
  return matches ? matches.join(',') : '';
}

// Get feed posts (All, Following, Profile posts, Hashtags, Search)
router.get('/', optionalAuthenticateToken, async (req, res) => {
  const currentUserId = req.user ? req.user.id : 0;
  const { feed = 'all', user_id, tag, search } = req.query;

  try {
    let sql = `
      SELECT p.id, p.content, p.media_url, p.hashtags, p.created_at,
             u.id as author_id, u.username as author_username, u.name as author_name, u.avatar as author_avatar,
             (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likes_count,
             (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count,
             EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked,
             EXISTS(SELECT 1 FROM bookmarks WHERE post_id = p.id AND user_id = ?) as is_bookmarked,
             EXISTS(SELECT 1 FROM follows WHERE follower_id = ? AND following_id = u.id) as is_following
      FROM posts p
      JOIN users u ON p.user_id = u.id
    `;

    const params = [currentUserId, currentUserId, currentUserId];
    const conditions = [];

    if (feed === 'following' && currentUserId) {
      conditions.push(`p.user_id IN (SELECT following_id FROM follows WHERE follower_id = ?)`);
      params.push(currentUserId);
    } else if (feed === 'saved' && currentUserId) {
      conditions.push(`p.id IN (SELECT post_id FROM bookmarks WHERE user_id = ?)`);
      params.push(currentUserId);
    }

    if (user_id) {
      conditions.push(`p.user_id = ?`);
      params.push(user_id);
    }

    if (tag) {
      const cleanTag = tag.startsWith('#') ? tag : '#' + tag;
      conditions.push(`p.hashtags LIKE ?`);
      params.push(`%${cleanTag}%`);
    }

    if (search) {
      conditions.push(`(p.content LIKE ? OR u.name LIKE ? OR u.username LIKE ?)`);
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY p.created_at DESC';

    const posts = await dbAsync.all(sql, params);

    res.json({ posts });
  } catch (err) {
    console.error('Error fetching posts:', err);
    res.status(500).json({ error: 'Server error fetching posts feed' });
  }
});

// Get single post by ID with comments
router.get('/:id', optionalAuthenticateToken, async (req, res) => {
  const currentUserId = req.user ? req.user.id : 0;
  const postId = req.params.id;

  try {
    const post = await dbAsync.get(
      `SELECT p.id, p.content, p.media_url, p.hashtags, p.created_at,
              u.id as author_id, u.username as author_username, u.name as author_name, u.avatar as author_avatar,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likes_count,
              (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count,
              EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked,
              EXISTS(SELECT 1 FROM bookmarks WHERE post_id = p.id AND user_id = ?) as is_bookmarked
       FROM posts p
       JOIN users u ON p.user_id = u.id
       WHERE p.id = ?`,
      [currentUserId, currentUserId, postId]
    );

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    res.json({ post });
  } catch (err) {
    console.error('Error fetching post:', err);
    res.status(500).json({ error: 'Server error fetching post' });
  }
});

// Create new post
router.post('/', authenticateToken, async (req, res) => {
  const { content, media_url } = req.body;
  const userId = req.user.id;

  if (!content || !content.trim()) {
    return res.status(400).json({ error: 'Post content cannot be empty' });
  }

  const hashtags = extractHashtags(content);

  try {
    const result = await dbAsync.run(
      `INSERT INTO posts (user_id, content, media_url, hashtags) VALUES (?, ?, ?, ?)`,
      [userId, content.trim(), media_url || null, hashtags]
    );

    const newPost = await dbAsync.get(
      `SELECT p.id, p.content, p.media_url, p.hashtags, p.created_at,
              u.id as author_id, u.username as author_username, u.name as author_name, u.avatar as author_avatar,
              0 as likes_count,
              0 as comments_count,
              0 as is_liked,
              0 as is_bookmarked
       FROM posts p
       JOIN users u ON p.user_id = u.id
       WHERE p.id = ?`,
      [result.id]
    );

    res.status(201).json({
      message: 'Post created successfully!',
      post: newPost
    });
  } catch (err) {
    console.error('Error creating post:', err);
    res.status(500).json({ error: 'Server error creating post' });
  }
});

// Delete post (Author only)
router.delete('/:id', authenticateToken, async (req, res) => {
  const postId = req.params.id;
  const userId = req.user.id;

  try {
    const post = await dbAsync.get('SELECT user_id FROM posts WHERE id = ?', [postId]);

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    if (post.user_id !== userId) {
      return res.status(403).json({ error: 'Unauthorized to delete this post' });
    }

    await dbAsync.run('DELETE FROM posts WHERE id = ?', [postId]);

    res.json({ message: 'Post deleted successfully', postId: parseInt(postId, 10) });
  } catch (err) {
    console.error('Error deleting post:', err);
    res.status(500).json({ error: 'Server error deleting post' });
  }
});

// Like / Unlike toggle for post
router.post('/:id/like', authenticateToken, async (req, res) => {
  const postId = req.params.id;
  const userId = req.user.id;

  try {
    const post = await dbAsync.get('SELECT user_id FROM posts WHERE id = ?', [postId]);
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const existingLike = await dbAsync.get(
      'SELECT id FROM likes WHERE post_id = ? AND user_id = ?',
      [postId, userId]
    );

    let isLiked = false;

    if (existingLike) {
      // Unlike
      await dbAsync.run('DELETE FROM likes WHERE post_id = ? AND user_id = ?', [postId, userId]);
      isLiked = false;
    } else {
      // Like
      await dbAsync.run('INSERT INTO likes (post_id, user_id) VALUES (?, ?)', [postId, userId]);
      isLiked = true;

      // Create notification if not liking own post
      if (post.user_id !== userId) {
        await dbAsync.run(
          'INSERT INTO notifications (user_id, actor_id, type, post_id) VALUES (?, ?, ?, ?)',
          [post.user_id, userId, 'like', postId]
        );
      }
    }

    const likesCountRow = await dbAsync.get('SELECT COUNT(*) as count FROM likes WHERE post_id = ?', [postId]);

    res.json({
      message: isLiked ? 'Post liked' : 'Post unliked',
      is_liked: isLiked,
      likes_count: likesCountRow.count
    });
  } catch (err) {
    console.error('Error toggling like:', err);
    res.status(500).json({ error: 'Server error toggling post like' });
  }
});

// Bookmark / Unbookmark toggle
router.post('/:id/bookmark', authenticateToken, async (req, res) => {
  const postId = req.params.id;
  const userId = req.user.id;

  try {
    const existingBookmark = await dbAsync.get(
      'SELECT id FROM bookmarks WHERE post_id = ? AND user_id = ?',
      [postId, userId]
    );

    let isBookmarked = false;

    if (existingBookmark) {
      await dbAsync.run('DELETE FROM bookmarks WHERE post_id = ? AND user_id = ?', [postId, userId]);
      isBookmarked = false;
    } else {
      await dbAsync.run('INSERT INTO bookmarks (post_id, user_id) VALUES (?, ?)', [postId, userId]);
      isBookmarked = true;
    }

    res.json({
      message: isBookmarked ? 'Post saved to bookmarks' : 'Post removed from bookmarks',
      is_bookmarked: isBookmarked
    });
  } catch (err) {
    console.error('Error toggling bookmark:', err);
    res.status(500).json({ error: 'Server error saving post bookmark' });
  }
});

module.exports = router;
