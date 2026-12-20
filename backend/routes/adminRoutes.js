const express = require("express");
const router = express.Router();

const adminAuth = require("../middleware/adminAuth");
const accounts = require("../controllers/adminAuthController");
const review = require("../controllers/reviewController");
const { getAllUsers, deleteUser } = require("../controllers/adminController");

// The only admin route that works without being signed in. There is no sign-up.
router.post("/login", accounts.login);

// Everything below needs an admin session
router.use(adminAuth);

router.get("/me", accounts.me);
router.post("/logout", accounts.logout);
router.put("/password", accounts.changePassword);
router.get("/admins", accounts.list);
router.post("/admins", accounts.create);
router.patch("/admins/:id", accounts.setActive);

router.get("/users", getAllUsers);
router.delete("/users/:id", deleteUser);

router.get("/stats", review.getStats);
router.get("/opportunities", review.list);
router.get("/opportunities/:id/applications", review.getApplications);
router.get("/opportunities/:id/verify", review.verify);
router.put("/opportunities/:id", review.update);
router.patch("/opportunities/:id/approve", review.approve);
router.patch("/opportunities/:id/reject", review.reject);
router.patch("/opportunities/:id/duplicate", review.markDuplicate);
router.delete("/opportunities/:id", review.remove);

module.exports = router;
