const jwt = require('jsonwebtoken');

exports.identifier = (req, res, next) => {
    let token;

    token = req.headers.authorization || req.cookies['Authorization'];

    if (!token) {
        return res.status(403).json({ success: false, message: 'Unauthorized: No token provided' });
    }

    // ✅ Ensure token has "Bearer <token>" format
    const parts = token.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
        return res.status(400).json({ success: false, message: 'Invalid token format' });
    }

    const userToken = parts[1];

    try {
        const jwtverified = jwt.verify(userToken, process.env.TOKEN_SECRET);
        req.user = jwtverified;
        next();
    } catch (error) {
        console.error(error);
        return res.status(403).json({ success: false, message: 'Invalid or expired token' });
    }
};
