import express from 'express';
import Feedback from '../models/Feedback.js';
import User from '../models/User.js';
import { verifyToken } from '../middleware/auth.js';

const router = express.Router();

// Get current user's submitted feedback
router.get('/my', verifyToken, async (req, res) => {
  try {
    const items = await Feedback.find({ userId: req.user.uid }).sort({ createdAt: -1 });
    res.json({ feedbacks: items });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Submit new feedback / bug report
router.post('/', verifyToken, async (req, res) => {
  try {
    const { category, subject, message } = req.body;
    if (!subject?.trim() || !message?.trim()) {
      return res.status(400).json({ error: 'Subject and message are required' });
    }

    const user = await User.findOne({ uid: req.user.uid }).lean();
    const item = await Feedback.create({
      userId: req.user.uid,
      userName: user?.name || req.user.name || 'User',
      userEmail: user?.email || req.user.email || '',
      category: ['bug', 'feature', 'general'].includes(category) ? category : 'general',
      subject: subject.trim(),
      message: message.trim(),
    });

    res.status(201).json({ feedback: item });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Edit own feedback (only while status is 'open')
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const { category, subject, message } = req.body;
    const item = await Feedback.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Feedback not found' });
    if (String(item.userId) !== String(req.user.uid)) {
      return res.status(403).json({ error: 'Not authorized' });
    }
    if (item.status !== 'open') {
      return res.status(400).json({ error: 'Only open feedback can be edited' });
    }
    if (!subject?.trim() || !message?.trim()) {
      return res.status(400).json({ error: 'Subject and message are required' });
    }

    if (['bug', 'feature', 'general'].includes(category)) item.category = category;
    item.subject = subject.trim();
    item.message = message.trim();
    await item.save();

    res.json({ feedback: item });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete own feedback (only while status is 'open')
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const item = await Feedback.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Feedback not found' });
    if (String(item.userId) !== String(req.user.uid)) {
      return res.status(403).json({ error: 'Not authorized' });
    }
    if (item.status !== 'open') {
      return res.status(400).json({ error: 'Only open feedback can be deleted' });
    }

    await item.deleteOne();
    res.json({ message: 'Feedback deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
