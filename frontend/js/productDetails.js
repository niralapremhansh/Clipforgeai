// This file controls the product details page.

const productDetail = document.getElementById("product-detail");
const relatedProducts = document.getElementById("related-products");
const productId = new URLSearchParams(window.location.search).get("id");

async function loadProductDetails() {
  // Ask backend for one product, reviews, and related products.
  const response = await fetch(`${apiBaseUrl}/products/${productId}`);
  const data = await response.json();
  const product = data.product;

  productDetail.innerHTML = `
    <div>
      <img class="details-image" src="${product.images[0]}" alt="${product.name}">
    </div>
    <div>
      <p class="small-title">${product.brand}</p>
      <h1>${product.name}</h1>
      <p>${product.description}</p>
      <h2>₹${product.price}</h2>
      <p>Stock: ${product.stock > 0 ? "Available" : "Out of stock"}</p>
      <p>Rating: ${product.rating} / 5</p>
      <h3>Sizes</h3>
      <div class="option-row">${product.sizes.map((size) => `<span class="option-pill">${size}</span>`).join("")}</div>
      <h3>Colors</h3>
      <div class="option-row">${product.colors.map((color) => `<span class="option-pill">${color}</span>`).join("")}</div>
      <button onclick='addToCart(${JSON.stringify(product)})'>Add To Cart</button>
      <button onclick='addToWishlist("${product._id}")'>Add To Wishlist</button>
      <h3>Reviews</h3>
      ${data.reviews.length ? data.reviews.map((review) => `<p><strong>${review.user.name}:</strong> ${review.comment}</p>`).join("") : "<p>No reviews yet.</p>"}
    </div>
  `;

  relatedProducts.innerHTML = data.relatedProducts.map(createProductCard).join("");
}

loadProductDetails();
