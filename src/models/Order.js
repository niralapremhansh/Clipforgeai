// Order schema stores checkout and order history information.

const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true
        },
        name: String,
        image: String,
        price: Number,
        quantity: Number,
        size: Number,
        color: String
      }
    ],
    address: {
      fullName: String,
      phone: String,
      street: String,
      city: String,
      state: String,
      pinCode: String
    },
    paymentMethod: {
      type: String,
      default: "Cash on Delivery"
    },
    totalAmount: {
      type: Number,
      required: true
    },
    status: {
      type: String,
      enum: ["Placed", "Packed", "Shipped", "Delivered", "Cancelled"],
      default: "Placed"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
