const bcrypt = require('bcryptjs');
const { dbAsync } = require('./database');

async function seed() {
  console.log('Seeding database with sample users, posts, comments, likes, and followers...');

  try {
    // Clear existing data
    await dbAsync.run('DELETE FROM notifications');
    await dbAsync.run('DELETE FROM bookmarks');
    await dbAsync.run('DELETE FROM likes');
    await dbAsync.run('DELETE FROM comments');
    await dbAsync.run('DELETE FROM follows');
    await dbAsync.run('DELETE FROM posts');
    await dbAsync.run('DELETE FROM users');

    // Reset sqlite sequence
    await dbAsync.run("DELETE FROM sqlite_sequence WHERE name IN ('users', 'posts', 'comments', 'likes', 'follows', 'bookmarks', 'notifications')");

    const defaultPasswordHash = await bcrypt.hash('password123', 10);

    // 1. Insert Users
    const users = [
      {
        username: 'alex_dev',
        email: 'alex@pulse.io',
        password: defaultPasswordHash,
        name: 'Alex Rivera',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
        cover: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
        bio: 'Senior Frontend Engineer & UI Artisan. Crafting pixel-perfect web experiences with React, Node & Vanilla JS. 🚀',
        location: 'San Francisco, CA',
        website: 'https://alexrivera.dev'
      },
      {
        username: 'sarah_designs',
        email: 'sarah@pulse.io',
        password: defaultPasswordHash,
        name: 'Sarah Chen',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80',
        cover: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=1200&q=80',
        bio: 'Product Designer @ StudioLab. Design Systems, Glassmorphism, UI/UX aesthetics & Micro-interactions freak ✨',
        location: 'Vancouver, Canada',
        website: 'https://sarahchen.design'
      },
      {
        username: 'tech_guru',
        email: 'marcus@pulse.io',
        password: defaultPasswordHash,
        name: 'Marcus Vance',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
        cover: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80',
        bio: 'Fullstack Architect & Open Source Advocate. Building high performance distributed systems and REST APIs ⚡',
        location: 'Austin, TX',
        website: 'https://marcusvance.io'
      },
      {
        username: 'elena_ai',
        email: 'elena@pulse.io',
        password: defaultPasswordHash,
        name: 'Elena Rostova',
        avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80',
        cover: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1200&q=80',
        bio: 'AI Researcher & ML Engineer. Exploring Neural Networks, LLMs, and intelligent autonomous agents 🧠✨',
        location: 'Berlin, Germany',
        website: 'https://elena-ai.research'
      },
      {
        username: 'pulse_official',
        email: 'team@pulse.io',
        password: defaultPasswordHash,
        name: 'Pulse Social',
        avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=300&q=80',
        cover: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
        bio: 'The next generation social platform for creators, developers & designers. Built with speed and beauty.',
        location: 'Global / Remote',
        website: 'https://pulse-social.app'
      }
    ];

    for (const u of users) {
      await dbAsync.run(
        `INSERT INTO users (username, email, password, name, avatar, cover, bio, location, website) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [u.username, u.email, u.password, u.name, u.avatar, u.cover, u.bio, u.location, u.website]
      );
    }
    console.log('✓ Users created.');

    // 2. Insert Posts
    const posts = [
      {
        user_id: 1, // Alex
        content: `Just launched the new UI update for our design system! 🎨 Standardized color tokens, fluid typography, and glassmorphic card containers. What do you think about dark mode aesthetic?

#webdev #design #javascript #frontend`,
        media_url: 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=800&q=80',
        hashtags: '#webdev,#design,#javascript,#frontend'
      },
      {
        user_id: 2, // Sarah
        content: `Late night wireframing session with a warm cup of coffee ☕. Working on sleek micro-interactions for heart likes and comment triggers. Smooth animations change everything! 💫

#design #uiux #creativity`,
        media_url: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80',
        hashtags: '#design,#uiux,#creativity'
      },
      {
        user_id: 3, // Marcus
        content: `Node.js 24 + Express.js backend architecture is blazingly fast when paired with SQLite for lightweight embedded persistence! Zero heavy overhead and sub-millisecond query responses ⚡🔥

#backend #nodejs #express #coding`,
        media_url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80',
        hashtags: '#backend,#nodejs,#express,#coding'
      },
      {
        user_id: 4, // Elena
        content: `AI agents are rapidly transforming how developers write code, test applications, and optimize user experiences. Exciting times to be building the future of web dev! 🤖💡

#ai #tech #future #machinelearning`,
        media_url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=800&q=80',
        hashtags: '#ai,#tech,#future,#machinelearning'
      },
      {
        user_id: 5, // Pulse Official
        content: `Welcome to Pulse Social! 🎉 Connect with creators, share code snippets, engage in discussions, like posts, and build your community today!

#CodeAlpha #webdev #socialmedia`,
        media_url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=800&q=80',
        hashtags: '#CodeAlpha,#webdev,#socialmedia'
      }
    ];

    for (const p of posts) {
      await dbAsync.run(
        `INSERT INTO posts (user_id, content, media_url, hashtags) VALUES (?, ?, ?, ?)`,
        [p.user_id, p.content, p.media_url, p.hashtags]
      );
    }
    console.log('✓ Posts created.');

    // 3. Insert Comments
    const comments = [
      { post_id: 1, user_id: 2, content: 'This looks super sleek Alex! Love the neon purple accent gradient 🔥' },
      { post_id: 1, user_id: 3, content: 'Awesome job on the design tokens! Great work.' },
      { post_id: 2, user_id: 1, content: 'Coffee + Wireframes is the ultimate productivity hack! ☕' },
      { post_id: 3, user_id: 4, content: 'SQLite embedded performance is so underrated for MVP platforms!' },
      { post_id: 5, user_id: 1, content: 'So excited to be on Pulse Social! 🚀' }
    ];

    for (const c of comments) {
      await dbAsync.run(
        `INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)`,
        [c.post_id, c.user_id, c.content]
      );
    }
    console.log('✓ Comments created.');

    // 4. Insert Likes
    const likes = [
      { post_id: 1, user_id: 2 },
      { post_id: 1, user_id: 3 },
      { post_id: 1, user_id: 4 },
      { post_id: 2, user_id: 1 },
      { post_id: 2, user_id: 3 },
      { post_id: 3, user_id: 1 },
      { post_id: 3, user_id: 2 },
      { post_id: 3, user_id: 4 },
      { post_id: 4, user_id: 1 },
      { post_id: 5, user_id: 1 },
      { post_id: 5, user_id: 2 },
      { post_id: 5, user_id: 3 }
    ];

    for (const l of likes) {
      await dbAsync.run(
        `INSERT INTO likes (post_id, user_id) VALUES (?, ?)`,
        [l.post_id, l.user_id]
      );
    }
    console.log('✓ Likes created.');

    // 5. Insert Follows
    const follows = [
      { follower_id: 1, following_id: 2 }, // Alex follows Sarah
      { follower_id: 1, following_id: 3 }, // Alex follows Marcus
      { follower_id: 1, following_id: 4 }, // Alex follows Elena
      { follower_id: 2, following_id: 1 }, // Sarah follows Alex
      { follower_id: 2, following_id: 5 }, // Sarah follows Pulse
      { follower_id: 3, following_id: 1 }, // Marcus follows Alex
      { follower_id: 4, following_id: 1 }, // Elena follows Alex
      { follower_id: 4, following_id: 3 }  // Elena follows Marcus
    ];

    for (const f of follows) {
      await dbAsync.run(
        `INSERT INTO follows (follower_id, following_id) VALUES (?, ?)`,
        [f.follower_id, f.following_id]
      );
    }
    console.log('✓ Follows created.');

    console.log('Database seeding finished successfully!');
  } catch (err) {
    console.error('Error seeding database:', err);
  }
}

if (require.main === module) {
  seed();
}

module.exports = seed;
