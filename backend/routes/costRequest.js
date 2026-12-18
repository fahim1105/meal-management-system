import express from 'express';
import CostRequest from '../models/CostRequest.js';
import Finance from '../models/Finance.js';
import Group from '../models/Group.js';
import User from '../models/User.js';
import MealConfig from '../models/MealConfig.js';
import { verifyToken, requireFeatureFlag } from '../middleware/auth.js';

const router = express.Router();
router.use(requireFeatureFlag('costRequestEnabled'));

const getCurrentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

// Get current user's requests for a given month (defaults to running month) + mealConfig status
router.get('/my', verifyToken, async (req, res) => {
  try {
    const user = await User.findOne({ uid: req.user.uid });
    if (!user || !user.groupId) return res.status(404).json({ error: 'No group found' });

    const currentMonth = getCurrentMonth();
    const targetMonth = /^\d{4}-\d{2}$/.test(req.query.month) ? req.query.month : currentMonth;
    const [requests, mealConfig] = await Promise.all([
      CostRequest.find({
        groupId: user.groupId,
        userId: req.user.uid,
        month: targetMonth,
      }).sort({ createdAt: -1 }),
      MealConfig.findOne({ groupId: user.groupId, month: currentMonth }),
    ]);

    const hasMealConfig = Boolean(mealConfig && mealConfig.configs && mealConfig.configs.length > 0);
    res.json({ requests, hasMealConfig, currentMonth, month: targetMonth });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new cost request (running month only)
router.post('/', verifyToken, async (req, res) => {
  try {
    const { type, amount, description } = req.body;
    const user = await User.findOne({ uid: req.user.uid });
    if (!user || !user.groupId) return res.status(404).json({ error: 'No group found' });

    const group = await Group.findById(user.groupId);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    const member = group.members.find((m) => String(m.userId) === String(req.user.uid));
    if (!member || member.hasLeft || member.status === 'inactive') {
      return res.status(403).json({ error: 'Only active group members can submit cost requests' });
    }

    if (!['deposit', 'bazar'].includes(type)) {
      return res.status(400).json({ error: 'Invalid request type' });
    }

    const parsedAmount = Number(amount);
    if (!parsedAmount || parsedAmount <= 0) {
      return res.status(400).json({ error: 'Amount must be greater than 0' });
    }

    const currentMonth = getCurrentMonth();

    if (type === 'bazar') {
      const mealConfig = await MealConfig.findOne({ groupId: group._id, month: currentMonth });
      const hasMealConfig = Boolean(mealConfig && mealConfig.configs && mealConfig.configs.length > 0);
      if (!hasMealConfig) {
        return res.status(400).json({
          error: 'Meal configuration for this month is not set yet. You can only request deposits for now.',
        });
      }
      if (!description || !description.trim()) {
        return res.status(400).json({ error: 'Please describe what you bought for bazar' });
      }
    }

    const costRequest = new CostRequest({
      groupId: group._id,
      month: currentMonth,
      userId: req.user.uid,
      userName: member.name || user.name || 'Member',
      type,
      amount: parsedAmount,
      description: (description || '').trim(),
      status: 'pending',
    });

    await costRequest.save();
    res.status(201).json({ request: costRequest });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Edit own pending request
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const { amount, description } = req.body;
    const costRequest = await CostRequest.findById(req.params.id);
    if (!costRequest) return res.status(404).json({ error: 'Request not found' });

    if (String(costRequest.userId) !== String(req.user.uid)) {
      return res.status(403).json({ error: 'Not authorized to edit this request' });
    }
    if (costRequest.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be edited' });
    }

    const parsedAmount = Number(amount);
    if (!parsedAmount || parsedAmount <= 0) {
      return res.status(400).json({ error: 'Amount must be greater than 0' });
    }

    if (costRequest.type === 'bazar' && (!description || !description.trim())) {
      return res.status(400).json({ error: 'Please describe what you bought for bazar' });
    }

    costRequest.amount = parsedAmount;
    costRequest.description = (description || '').trim();
    await costRequest.save();

    res.json({ request: costRequest });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Cancel/delete own pending request
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const costRequest = await CostRequest.findById(req.params.id);
    if (!costRequest) return res.status(404).json({ error: 'Request not found' });

    if (String(costRequest.userId) !== String(req.user.uid)) {
      return res.status(403).json({ error: 'Not authorized to cancel this request' });
    }
    if (costRequest.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be cancelled' });
    }

    await costRequest.deleteOne();
    res.json({ message: 'Request cancelled' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manager: get all pending requests for the group
router.get('/pending', verifyToken, async (req, res) => {
  try {
    const user = await User.findOne({ uid: req.user.uid });
    if (!user || !user.groupId) return res.status(404).json({ error: 'No group found' });

    const group = await Group.findById(user.groupId);
    if (!group || String(group.managerId) !== String(req.user.uid)) {
      return res.status(403).json({ error: 'Only manager can view pending cost requests' });
    }

    const currentMonth = getCurrentMonth();
    const requests = await CostRequest.find({
      groupId: group._id,
      month: currentMonth,
      status: 'pending',
    }).sort({ createdAt: -1 });

    res.json({ requests });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manager: get cost request history for a given month (all statuses or filtered)
router.get('/history', verifyToken, async (req, res) => {
  try {
    const user = await User.findOne({ uid: req.user.uid });
    if (!user || !user.groupId) return res.status(404).json({ error: 'No group found' });

    const group = await Group.findById(user.groupId);
    if (!group || String(group.managerId) !== String(req.user.uid)) {
      return res.status(403).json({ error: 'Only manager can view cost request history' });
    }

    const currentMonth = getCurrentMonth();
    const targetMonth = /^\d{4}-\d{2}$/.test(req.query.month) ? req.query.month : currentMonth;
    const filter = { groupId: group._id, month: targetMonth };
    if (['pending', 'approved', 'rejected'].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const requests = await CostRequest.find(filter).sort({ createdAt: -1 });
    res.json({ requests, month: targetMonth });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manager: approve a pending request
router.post('/:id/approve', verifyToken, async (req, res) => {
  try {
    const user = await User.findOne({ uid: req.user.uid });
    if (!user || !user.groupId) return res.status(404).json({ error: 'No group found' });

    const group = await Group.findById(user.groupId);
    if (!group || String(group.managerId) !== String(req.user.uid)) {
      return res.status(403).json({ error: 'Only manager can approve requests' });
    }

    const costRequest = await CostRequest.findById(req.params.id);
    if (!costRequest || String(costRequest.groupId) !== String(group._id)) {
      return res.status(404).json({ error: 'Request not found' });
    }
    if (costRequest.status !== 'pending') {
      return res.status(400).json({ error: 'Request is already processed' });
    }

    const managerMember = group.members.find((m) => String(m.userId) === String(group.managerId));
    const managerName = managerMember?.name || '';

    let finance = await Finance.findOne({ groupId: group._id, month: costRequest.month });
    if (!finance) {
      finance = new Finance({
        groupId: group._id,
        month: costRequest.month,
        managerId: group.managerId,
        managerName,
        deposits: [],
        bazarCosts: [],
      });
    } else if (!finance.managerName) {
      finance.managerId = group.managerId;
      finance.managerName = managerName;
    }

    if (costRequest.type === 'deposit') {
      finance.deposits.push({
        userId: costRequest.userId,
        amount: costRequest.amount,
        date: new Date(),
      });
    } else {
      const desc = costRequest.description
        ? `${costRequest.description} (by ${costRequest.userName})`
        : `Bazar by ${costRequest.userName}`;
      finance.bazarCosts.push({
        amount: costRequest.amount,
        description: desc,
        addedBy: costRequest.userId,
        date: new Date(),
      });
    }

    await finance.save();

    costRequest.status = 'approved';
    costRequest.reviewedBy = req.user.uid;
    costRequest.reviewedAt = new Date();
    await costRequest.save();

    res.json({ request: costRequest, finance });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manager: reject a pending request
router.post('/:id/reject', verifyToken, async (req, res) => {
  try {
    const user = await User.findOne({ uid: req.user.uid });
    if (!user || !user.groupId) return res.status(404).json({ error: 'No group found' });

    const group = await Group.findById(user.groupId);
    if (!group || String(group.managerId) !== String(req.user.uid)) {
      return res.status(403).json({ error: 'Only manager can reject requests' });
    }

    const costRequest = await CostRequest.findById(req.params.id);
    if (!costRequest || String(costRequest.groupId) !== String(group._id)) {
      return res.status(404).json({ error: 'Request not found' });
    }
    if (costRequest.status !== 'pending') {
      return res.status(400).json({ error: 'Request is already processed' });
    }

    costRequest.status = 'rejected';
    costRequest.reviewedBy = req.user.uid;
    costRequest.reviewedAt = new Date();
    await costRequest.save();

    res.json({ request: costRequest });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
