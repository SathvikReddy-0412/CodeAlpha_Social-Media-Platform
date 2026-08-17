const express = require('express');
const { dbAsync } = require('../db/database');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

// Get comments for a post
router.get('/posts/:postId/comments', async (req, res) => {
  const { postId } = req.params;

  try {
    const comments = await dbAsync.all(
      `SELECT c.id, c.content, c.created_at,
              u.id as user_id, u.username, u.name, u.avatar
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC`,
      [postId]
    );

    res.json({ comments });
  } catch (err) {
    console.error('Error fetching comments:', err);
    res.status(500).json({ error: 'Server error fetching post comments' });
  }
});

// Add comment to post
router.post('/posts/:postId/comments', authenticateToken, async (req, res) => {
  const { postId } = req.params;
  const { content } = req.body;
  const userId = req.user.id;

  if (!content || !content.trim()) {
    return res.status(400).json({ error: 'Comment text cannot be empty' });
  }

  try {
    const post = await dbAsync.get('SELECT user_id FROM posts WHERE id = ?', [postId]);
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const result = await dbAsync.run(
      `INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)`,
      [postId, userId, content.trim()]
    );

    const newComment = await dbAsync.get(
      `SELECT c.id, c.content, c.created_at,
              u.id as user_id, u.username, u.name, u.avatar
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.id = ?`,
      [result.id]
    );

    // Create notification if not commenting on own post
    if (post.user_id !== userId) {
      await dbAsync.run(
        'INSERT INTO notifications (user_id, actor_id, type, post_id) VALUES (?, ?, ?, ?)',
        [post.user_id, userId, 'comment', postId]
      );
    }

    const commentCountRow = await dbAsync.get('SELECT COUNT(*) as count FROM comments WHERE post_id = ?', [postId]);

    res.status(201).json({
      message: 'Comment added successfully!',
      comment: newComment,
      comments_count: commentCountRow.count
    });
  } catch (err) {
    console.error('Error adding comment:', err);
    res.status(500).json({ error: 'Server error adding comment' });
  }
});

// Delete comment (Author or Post Owner)
router.delete('/comments/:id', authenticateToken, async (req, res) => {
  const commentId = req.params.id;
  const userId = req.user.id;

  try {
    const comment = await dbAsync.get(
      `SELECT c.id, c.user_id as comment_author_id, c.post_id, p.user_id as post_author_id
       FROM comments c
       JOIN posts p ON c.post_id = p.id
       WHERE c.id = ?`,
      [commentId]
    );

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    if (comment.comment_author_id !== userId && comment.post_author_id !== userId) {
      return res.status(403).json({ error: 'Unauthorized to delete this comment' });
    }

    await dbAsync.run('DELETE FROM comments WHERE id = ?', [commentId]);

    const commentCountRow = await dbAsync.get('SELECT COUNT(*) as count FROM comments WHERE post_id = ?', [comment.post_id]);

    res.json({
      message: 'Comment deleted successfully',
      commentId: parseInt(commentId, 10),
      postId: comment.post_id,
      comments_count: commentCountRow.count
    });
  } catch (err) {
    console.error('Error deleting comment:', err);
    res.status(500).json({ error: 'Server error deleting comment' });
  }
});

module.exports = router;
