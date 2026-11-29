// This file loads home page products and categories.

async function loadFeaturedProducts() {
  // Ask backend for featured products.
  const response = await fetch(`${apiBaseUrl}/products/featured`);
  const products = await response.json();

  const box = document.getElementById("featured-products");
  box.innerHTML = products.map(createProductCard).join("");
}

async function loadCategories() {
  // Ask backend for all categories.
  const response = await fetch(`${apiBaseUrl}/products/categories`);
  const categories = await response.json();

  const box = document.getElementById("category-list");
  box.innerHTML = categories
    .map((category) => `<a class="category-card" href="products.html?category=${category.name}">${category.name}</a>`)
    .join("");
}

function setupNewsletter() {
  // Show a simple success message for demo newsletter form.
  const form = document.getElementById("newsletter-form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    alert("Thank you for subscribing");
    form.reset();
  });
}

loadFeaturedProducts();
loadCategories();
setupNewsletter();
