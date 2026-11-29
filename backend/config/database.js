// This file connects Express with MongoDB using Mongoose.

const mongoose = require("mongoose");

async function connectDatabase() {
  try {
    // MONGO_URI comes from the .env file.
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected");
  } catch (error) {
    console.log("MongoDB connection error:", error.message);
    process.exit(1);
  }
}

module.exports = connectDatabase;
