// User collection stores account, profile, and address information.

const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    role: {
      // customer | seller | admin
      type: String,
      enum: ["customer", "seller", "admin"],
      default: "customer",
      index: true
    },

    // If user is a seller, this references the seller/store entity later.
    // Kept optional to stay compatible with existing customer auth.
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },

    fullName: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      required: true,
      trim: true
    },
    password: {
      type: String,
      required: true
    },

    // Signup OTP (hashed) + expiry
    signupOtpHash: { type: String, default: null },
    signupOtpExpiresAt: { type: Date, default: null },
    signupOtpAttempts: { type: Number, default: 0 },
    signupOtpUsedAt: { type: Date, default: null },

    // Forgot password OTP (hashed) + expiry
    forgotOtpHash: { type: String, default: null },
    forgotOtpExpiresAt: { type: Date, default: null },
    forgotOtpAttempts: { type: Number, default: 0 },
    forgotOtpUsedAt: { type: Date, default: null },

    profileImage: {
      type: String,
      default: ""
    },
    address: {
      street: { type: String, default: "" },
      city: { type: String, default: "" },
      state: { type: String, default: "" },
      pinCode: { type: String, default: "" }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);


