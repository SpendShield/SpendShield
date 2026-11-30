"use strict";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import authRoutes from "./routes/authRoutes.js";
import subscriptionRoutes from "./routes/subscriptionRoutes.js";
import expenseRoutes from "./routes/expenseRoutes.js";
import { startNotificationCron } from "./services/notificationService.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Multi-user authentication routes
app.use("/api/auth", authRoutes);

// Protected expense tracker routes
app.use("/api/expenses", expenseRoutes);

// Protected subscription & dashboard routes
app.use("/api/subscriptions", subscriptionRoutes);

// Also mount at /api for legacy backward-compatible calls
app.use("/api", subscriptionRoutes);

app.get('/', (req, res) => {
  res.send('SubGuard API is running with multi-user authentication & data isolation');
});

// Initialize background notification cron job
startNotificationCron();

const server = app.listen(PORT, () => {
  console.log(`SubGuard server listening on port ${PORT}`);
});

export default server;
