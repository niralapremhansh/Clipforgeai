// This file has helper functions used by many pages.

const apiBaseUrl = "http://localhost:5000/api";

function getToken() {
  // Read login token from browser storage.
  return localStorage.getItem("token");
}

function getUser() {
  // Convert saved user text back into a JavaScript object.
  return JSON.parse(localStorage.getItem("user") || "null");
}

function saveLogin(token, user) {
  // Save token and user after login or register.
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
}

function logoutUser() {
  // Remove login details and send user to login page.
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.location.href = "login.html";
}

function getCart() {
  // Cart is saved in browser storage to keep frontend simple.
  return JSON.parse(localStorage.getItem("cart") || "[]");
}

function saveCart(cart) {
  // Save the latest cart and refresh the cart count.
  localStorage.setItem("cart", JSON.stringify(cart));
  updateCartCount();
}

function updateCartCount() {
  // Show total cart quantity in the navbar.
  const cartCount = document.getElementById("cart-count");
  const totalItems = getCart().reduce((sum, item) => sum + item.quantity, 0);

  if (cartCount) {
    cartCount.textContent = totalItems;
  }
}

function addToCart(product) {
  // Add a product to cart or increase quantity if it already exists.
  const cart = getCart();
  const existingItem = cart.find((item) => item.productId === product._id);

  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({
      productId: product._id,
      name: product.name,
      image: product.images[0],
      price: product.price,
      quantity: 1,
      size: product.sizes[0],
      color: product.colors[0]
    });
  }

  saveCart(cart);
  alert("Product added to cart");
}

async function addToWishlist(productId) {
  // Save a product to the user's wishlist in MongoDB.
  if (!getToken()) {
    alert("Please login to use wishlist");
    window.location.href = "login.html";
    return;
  }

  const response = await fetch(`${apiBaseUrl}/wishlist/${productId}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getToken()}` }
  });

  const data = await response.json();
  alert(data.message);
}

function createProductCard(product) {
  // Make a reusable product card for home, catalog, and wishlist pages.
  return `
    <article class="product-card">
      <a href="product-details.html?id=${product._id}">
        <img src="${product.images[0]}" alt="${product.name}">
      </a>
      <div class="product-card-body">
        <p class="small-title">${product.brand}</p>
        <h3>${product.name}</h3>
        <p>Rating: ${product.rating} / 5</p>
        <div class="price-row">
          <strong>₹${product.price}</strong>
          ${product.oldPrice ? `<span class="old-price">₹${product.oldPrice}</span>` : ""}
        </div>
        <div class="card-actions">
          <button onclick='addToCart(${JSON.stringify(product)})'>Add Cart</button>
          <button onclick='addToWishlist("${product._id}")'>Wishlist</button>
        </div>
      </div>
    </article>
  `;
}

function setupHeader() {
  // Change login link into logout text when user is logged in.
  const loginLink = document.getElementById("login-link");
  const user = getUser();

  if (loginLink && user) {
    loginLink.textContent = "Logout";
    loginLink.href = "#";
    loginLink.addEventListener("click", logoutUser);
  }
}

updateCartCount();
setupHeader();
