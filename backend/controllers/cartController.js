// Cart controller manages user cart in MongoDB.

const Cart = require("../models/Cart");

async function getCart(request, response) {
  const cartItems = await Cart.find({ userId: request.user._id }).sort({ createdAt: -1 });
  response.json(cartItems);
}

async function addToCart(request, response) {
  const { productId, productName, productImage, productPrice, quantity } = request.body;

  let cartItem = await Cart.findOne({ userId: request.user._id, productId });

  if (cartItem) {
    cartItem.quantity += Number(quantity || 1);
    await cartItem.save();
  } else {
    cartItem = await Cart.create({
      userId: request.user._id,
      productId,
      productName,
      productImage,
      productPrice,
      quantity: quantity || 1
    });
  }

  response.json({ message: "Product added to cart", cartItem });
}

async function removeFromCart(request, response) {
  await Cart.findOneAndDelete({ userId: request.user._id, productId: request.body.productId });
  response.json({ message: "Product removed from cart" });
}

module.exports = { getCart, addToCart, removeFromCart };
