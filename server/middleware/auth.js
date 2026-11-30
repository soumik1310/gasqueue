import jwt from "jsonwebtoken";

// Owner-only guard: checks the cookie token and sets req.supplierId
export default function auth(req, res, next) {
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ message: "No token provided" });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  // old customer tokens (or tokens from before roles existed) must log in again
  if (decoded.role !== "owner") {
    return res.status(401).json({ message: "Please log in again" });
  }

  req.role = "owner";
  req.supplierId = decoded.id;
  next();
}