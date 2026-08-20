const roleCheck = (roles) => (req, res, next) => {
  if (!Array.isArray(roles) || !roles.includes(req.user?.role)) {
    return res.status(403).json({ error: 'Permission denied' });
  }
  next();
};

module.exports = roleCheck;
