import jwt from "jsonwebtoken";

const optionalCustomerMiddleware = (req, res, next) => {
  let token = null;

  if (req.cookies?.customer_token) {
    token = req.cookies.customer_token;
  } else {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.split(" ")[1];
    } else if (authHeader) {
      return res.status(401).json({
        success: false,
        message: "Invalid authorization format.",
      });
    }
  }

  if (!token) {
    req.customer = null;
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (decoded.role !== "customer" || !decoded.id) {
      req.customer = null;
      return next();
    }

    req.customer = {
      id: decoded.id,
      email: decoded.email,
    };
    next();
  } catch (error) {
    req.customer = null;
    return next();
  }
};

export default optionalCustomerMiddleware;