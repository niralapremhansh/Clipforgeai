// User schema stores customer and admin account details.

const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    // Name shown in profile and admin user list.
    name: {
      type: String,
      required: true,
      trim: true
    },
    // Email is used for login, so it must be unique.
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    // Password is saved as a hashed value, not plain text.
    password: {
      type: String,
      required: true
    },
    // Role helps us protect admin routes.
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user"
    },
    // A user can save many delivery addresses.
    addresses: [
      {
        fullName: String,
        phone: String,
        street: String,
        city: String,
        state: String,
        pinCode: String
      }
    ]
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
