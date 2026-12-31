
// CHECK USER LOGIN
function requireLogin(req, res, next) {

    if (!req.session.userId) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    next();
}


// CHECK ADMIN ROLE
function requireAdmin(req, res, next) {

    if (!req.session.userId) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    if (req.session.role !== "Admin") {
        return res.status(403).json({
            success: false,
            message: "Admin access required."
        });
    }

    next();
}

module.exports = {
    requireLogin,
    requireAdmin
};
