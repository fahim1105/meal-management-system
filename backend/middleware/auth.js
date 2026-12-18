import admin from '../config/firebase.js';
import User from '../models/User.js';
import SystemConfig from '../models/SystemConfig.js';

export const verifyToken = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split('Bearer ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    // Check if Firebase Admin is initialized
    if (admin.apps.length === 0) {
      console.error('Firebase Admin not initialized');
      return res.status(500).json({ error: 'Authentication service unavailable' });
    }

    const decodedToken = await admin.auth().verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error('Token verification error:', error.message);
    return res.status(401).json({ 
      error: 'Invalid token',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

export const verifySuperAdmin = async (req, res, next) => {
  try {
    const user = await User.findOne({ uid: req.user.uid });
    if (!user || user.role !== 'super_admin') {
      return res.status(403).json({ error: 'Super Admin access required' });
    }
    req.superAdmin = user;
    next();
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

export const requireFeatureFlag = (flagName) => async (req, res, next) => {
  try {
    const config = await SystemConfig.findOne({ key: 'global' }).lean();
    if (config?.featureFlags && config.featureFlags[flagName] === false) {
      return res.status(403).json({ error: 'This feature is currently disabled by Super Admin' });
    }
    next();
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
