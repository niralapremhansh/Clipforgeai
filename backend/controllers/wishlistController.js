// Wishlist controller manages saved products.

const Wishlist = require("../models/Wishlist");

async function getWishlist(request, response) {
  const wishlistItems = await Wishlist.find({ userId: request.user._id }).sort({ createdAt: -1 });
  response.json(wishlistItems);
}

async function addToWishlist(request, response) {
  const { productId, productName, productImage, productPrice } = request.body;

  const existingItem = await Wishlist.findOne({ userId: request.user._id, productId });
  if (existingItem) {
    return response.json({ message: "Product already in wishlist" });
  }

  const wishlistItem = await Wishlist.create({
    userId: request.user._id,
    productId,
    productName,
    productImage,
    productPrice
  });

  response.json({ message: "Product added to wishlist", wishlistItem });
}

async function removeFromWishlist(request, response) {
  await Wishlist.findOneAndDelete({ userId: request.user._id, productId: request.body.productId });
  response.json({ message: "Product removed from wishlist" });
}

module.exports = { getWishlist, addToWishlist, removeFromWishlist };
