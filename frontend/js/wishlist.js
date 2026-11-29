// This file controls the wishlist page.

const wishlistProducts = document.getElementById("wishlist-products");
const message = document.getElementById("message");

async function loadWishlist() {
  // User must login before seeing wishlist.
  if (!getToken()) {
    message.textContent = "Please login to view wishlist.";
    return;
  }

  const response = await fetch(`${apiBaseUrl}/wishlist`, {
    headers: { Authorization: `Bearer ${getToken()}` }
  });

  const wishlist = await response.json();
  wishlistProducts.innerHTML = wishlist.products.map(createWishlistCard).join("");
}

function createWishlistCard(product) {
  // Make product card with remove button.
  return `
    <article class="product-card">
      <img src="${product.images[0]}" alt="${product.name}">
      <div class="product-card-body">
        <h3>${product.name}</h3>
        <p>₹${product.price}</p>
        <button onclick='addToCart(${JSON.stringify(product)})'>Add Cart</button>
        <button onclick='removeFromWishlist("${product._id}")'>Remove</button>
      </div>
    </article>
  `;
}

async function removeFromWishlist(productId) {
  // Remove product from MongoDB wishlist.
  await fetch(`${apiBaseUrl}/wishlist/${productId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${getToken()}` }
  });

  loadWishlist();
}

loadWishlist();
