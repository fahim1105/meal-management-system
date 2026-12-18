import express from 'express';
import User from '../models/User.js';
import Group from '../models/Group.js';
import MealSheet from '../models/MealSheet.js';
import Finance from '../models/Finance.js';
import CostRequest from '../models/CostRequest.js';
import SystemConfig from '../models/SystemConfig.js';
import Feedback from '../models/Feedback.js';
import { verifyToken, verifySuperAdmin } from '../middleware/auth.js';

const router = express.Router();

// Public endpoint to read global system config (maintenance, announcement, feature flags)
router.get('/public-config', async (req, res) => {
  try {
    let config = await SystemConfig.findOne({ key: 'global' });
    if (!config) {
      config = await SystemConfig.create({ key: 'global' });
    }
    res.json({ config });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// All routes below require Super Admin
router.use(verifyToken, verifySuperAdmin);

// 1. Dashboard Overview Analytics
router.get('/overview', async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const sevenDaysAgo = new Date(todayStart);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const currentMonthStr = `${todayStart.getFullYear()}-${String(todayStart.getMonth() + 1).padStart(2, '0')}`;

    const [
      totalUsers,
      bannedUsers,
      newUsersToday,
      usersInGroup,
      totalGroups,
      totalMealSheets,
      totalFinances,
      pendingCostRequests,
      approvedCostRequests,
      rejectedCostRequests,
      groupsList,
      recentUsers,
      activeGroupIds,
      openFeedbacks,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isBanned: true }),
      User.countDocuments({ createdAt: { $gte: todayStart } }),
      User.countDocuments({ groupId: { $ne: null } }),
      Group.countDocuments(),
      MealSheet.countDocuments(),
      Finance.countDocuments(),
      CostRequest.countDocuments({ status: 'pending' }),
      CostRequest.countDocuments({ status: 'approved' }),
      CostRequest.countDocuments({ status: 'rejected' }),
      Group.find().select('name members').lean(),
      User.find({ createdAt: { $gte: sevenDaysAgo } }).select('createdAt').lean(),
      MealSheet.distinct('groupId', { month: currentMonthStr }),
      Feedback.countDocuments({ status: 'open' }),
    ]);

    const activeGroups = activeGroupIds.length;
    const dormantGroups = Math.max(0, totalGroups - activeGroups);

    const signupMap = {};
    const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(todayStart);
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      signupMap[key] = { date: `${d.getDate()} ${monthsShort[d.getMonth()]}`, users: 0 };
    }
    recentUsers.forEach((u) => {
      const d = new Date(u.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (signupMap[key]) signupMap[key].users += 1;
    });
    const signupTrend = Object.values(signupMap);

    const topGroups = groupsList
      .map((g) => ({ name: g.name, members: g.members?.length || 0 }))
      .sort((a, b) => b.members - a.members)
      .slice(0, 6);

    res.json({
      stats: {
        totalUsers,
        bannedUsers,
        newUsersToday,
        usersInGroup,
        totalGroups,
        activeGroups,
        dormantGroups,
        totalMealSheets,
        totalFinances,
        pendingCostRequests,
        openFeedbacks,
      },
      charts: {
        userBreakdown: [
          { name: 'In Group', value: usersInGroup },
          { name: 'No Group', value: Math.max(0, totalUsers - usersInGroup) },
          { name: 'Banned', value: bannedUsers },
        ].filter((d) => d.value > 0),
        costRequestBreakdown: [
          { name: 'Pending', count: pendingCostRequests },
          { name: 'Approved', count: approvedCostRequests },
          { name: 'Rejected', count: rejectedCostRequests },
        ],
        topGroups,
        signupTrend,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 2. User Management
router.get('/users', async (req, res) => {
  try {
    const users = await User.find()
      .populate('groupId', 'name groupCode managerId members')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ users });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/users/:uid/ban', async (req, res) => {
  try {
    const target = await User.findOne({ uid: req.params.uid });
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (target.role === 'super_admin') {
      return res.status(400).json({ error: 'Cannot ban a Super Admin' });
    }

    if (!target.isBanned && target.groupId) {
      const group = await Group.findById(target.groupId);
      if (group && group.managerId === target.uid) {
        const otherMembers = group.members.filter((m) => m.userId !== target.uid && !m.hasLeft);
        if (otherMembers.length > 0) {
          const { newManagerId } = req.body || {};
          const validNew = otherMembers.find((m) => m.userId === newManagerId);
          if (!validNew) {
            return res.status(400).json({ error: 'Please assign a new group manager before banning' });
          }
          group.managerId = validNew.userId;
          await group.save();
        }
      }
    }

    target.isBanned = !target.isBanned;
    await target.save();
    res.json({ user: target });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/users/:uid', async (req, res) => {
  try {
    const target = await User.findOne({ uid: req.params.uid });
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (target.role === 'super_admin') {
      return res.status(400).json({ error: 'Cannot delete a Super Admin' });
    }
    if (target.groupId) {
      const group = await Group.findById(target.groupId);
      if (group && group.managerId === target.uid) {
        const otherMembers = group.members.filter((m) => m.userId !== target.uid && !m.hasLeft);
        if (otherMembers.length > 0) {
          const { newManagerId } = req.body || {};
          const validNew = otherMembers.find((m) => m.userId === newManagerId);
          if (!validNew) {
            return res.status(400).json({ error: 'Please assign a new group manager before deleting' });
          }
          group.managerId = validNew.userId;
          await group.save();
        }
      }
      await Group.updateOne(
        { _id: target.groupId },
        { $pull: { members: { userId: target.uid } } }
      );
    }
    await target.deleteOne();
    res.json({ message: 'User deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Group Management
router.get('/groups', async (req, res) => {
  try {
    const groups = await Group.find().sort({ createdAt: -1 });
    res.json({ groups });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/groups/:id/manager', async (req, res) => {
  try {
    const { managerId } = req.body;
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found' });
    const member = group.members.find((m) => m.userId === managerId);
    if (!member) return res.status(404).json({ error: 'Member not found in group' });

    group.managerId = managerId;
    await group.save();
    res.json({ group });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/groups/:id', async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    await Promise.all([
      User.updateMany({ groupId: group._id }, { $set: { groupId: null } }),
      MealSheet.deleteMany({ groupId: group._id }),
      Finance.deleteMany({ groupId: group._id }),
      CostRequest.deleteMany({ groupId: group._id }),
      group.deleteOne(),
    ]);

    res.json({ message: 'Group and related data deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4 & 5. Global Announcement & Feature Flags / Maintenance Mode
router.put('/system-config', async (req, res) => {
  try {
    const {
      maintenanceMode,
      maintenanceMessage,
      announcementEnabled,
      announcementText,
      featureFlags,
    } = req.body;

    let config = await SystemConfig.findOne({ key: 'global' });
    if (!config) {
      config = new SystemConfig({ key: 'global' });
    }

    if (typeof maintenanceMode === 'boolean') config.maintenanceMode = maintenanceMode;
    if (typeof maintenanceMessage === 'string') config.maintenanceMessage = maintenanceMessage;
    if (typeof announcementEnabled === 'boolean') config.announcementEnabled = announcementEnabled;
    if (typeof announcementText === 'string') config.announcementText = announcementText;
    if (featureFlags && typeof featureFlags === 'object') {
      config.featureFlags = {
        ...config.featureFlags,
        ...featureFlags,
      };
    }

    await config.save();
    res.json({ config });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 6. Feedback & Support Inbox
router.get('/feedback', async (req, res) => {
  try {
    const filter = {};
    if (['open', 'in_progress', 'resolved'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    const feedbacks = await Feedback.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ feedbacks });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/feedback/:id', async (req, res) => {
  try {
    const { status, adminReply } = req.body;
    const item = await Feedback.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Feedback not found' });

    if (['open', 'in_progress', 'resolved'].includes(status)) {
      item.status = status;
    }
    if (typeof adminReply === 'string') {
      item.adminReply = adminReply.trim();
      if (adminReply.trim()) item.repliedAt = new Date();
    }
    await item.save();
    res.json({ feedback: item });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/feedback/:id', async (req, res) => {
  try {
    const item = await Feedback.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Feedback not found' });
    await item.deleteOne();
    res.json({ message: 'Feedback deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
