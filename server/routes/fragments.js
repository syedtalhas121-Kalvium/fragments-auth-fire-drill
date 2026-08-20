const express = require('express');
const router = express.Router();
const { fragments, users } = require('../data/store');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const csrfProtection = require('../middleware/csrf');

router.get('/', (req, res) => {
  res.json(fragments);
});

router.post('/', auth, csrfProtection, roleCheck(['contributor', 'curator', 'admin']), (req, res) => {
  const { content, parentId = null } = req.body;
  if (typeof content !== 'string' || content.trim().length === 0) {
    return res.status(400).json({ error: 'Content is required' });
  }

  const newFrag = {
    id: Date.now().toString(),
    content: content.trim(),
    parentId,
    userId: req.user.userId,
    author: users.find((user) => user.id === req.user.userId)?.email,
    status: 'pending',
    createdAt: new Date(),
  };
  fragments.push(newFrag);
  res.status(201).json(newFrag);
});

router.put('/:id', auth, csrfProtection, roleCheck(['contributor', 'curator', 'admin']), (req, res) => {
  const frag = fragments.find((fragment) => fragment.id === req.params.id);
  if (!frag) return res.status(404).json({ error: 'Fragment not found' });
  if (req.user.role === 'contributor' && frag.userId !== req.user.userId) {
    return res.status(403).json({ error: 'Contributors can edit only their own fragments' });
  }

  if (typeof req.body.content !== 'string' || req.body.content.trim().length === 0) {
    return res.status(400).json({ error: 'Content is required' });
  }
  frag.content = req.body.content.trim();
  res.json(frag);
});

router.post('/:id/approve', auth, csrfProtection, roleCheck(['curator', 'admin']), (req, res) => {
  const frag = fragments.find((fragment) => fragment.id === req.params.id);
  if (!frag) return res.status(404).json({ error: 'Fragment not found' });
  frag.status = 'published';
  res.json(frag);
});

router.delete('/:id', auth, csrfProtection, roleCheck(['admin']), (req, res) => {
  const index = fragments.findIndex((fragment) => fragment.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Fragment not found' });
  fragments.splice(index, 1);
  res.json({ message: 'Deleted' });
});

module.exports = router;
