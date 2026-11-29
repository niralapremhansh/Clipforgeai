// This file controls the product catalog page.

let currentPage = 1;
let totalPages = 1;

const searchInput = document.getElementById("search-input");
const categoryFilter = document.getElementById("category-filter");
const brandFilter = document.getElementById("brand-filter");
const sortSelect = document.getElementById("sort-select");
const productList = document.getElementById("product-list");
const pageInfo = document.getElementById("page-info");
const suggestionsBox = document.getElementById("suggestions");

async function loadCategoryOptions() {
  // Fill category dropdown from MongoDB categories.
  const response = await fetch(`${apiBaseUrl}/products/categories`);
  const categories = await response.json();

  categoryFilter.innerHTML += categories
    .map((category) => `<option value="${category.name}">${category.name}</option>`)
    .join("");

  const urlCategory = new URLSearchParams(window.location.search).get("category");
  if (urlCategory) {
    categoryFilter.value = urlCategory;
  }
}

async function loadProducts() {
  // Build query string from filters.
  const params = new URLSearchParams({
    page: currentPage,
    search: searchInput.value,
    category: categoryFilter.value,
    brand: brandFilter.value,
    sort: sortSelect.value
  });

  const response = await fetch(`${apiBaseUrl}/products?${params.toString()}`);
  const data = await response.json();

  totalPages = data.totalPages || 1;
  pageInfo.textContent = `Page ${data.currentPage} of ${totalPages}`;

  productList.innerHTML = data.products.length
    ? data.products.map(createProductCard).join("")
    : "<p>No products found.</p>";
}

async function loadSuggestions() {
  // Show search suggestions under the search box.
  if (!searchInput.value) {
    suggestionsBox.innerHTML = "";
    return;
  }

  const response = await fetch(`${apiBaseUrl}/products/search-suggestions?text=${searchInput.value}`);
  const suggestions = await response.json();
  suggestionsBox.innerHTML = suggestions.map((text) => `<p>${text}</p>`).join("");
}

function setupFilters() {
  // Reload products whenever filters change.
  [searchInput, categoryFilter, brandFilter, sortSelect].forEach((input) => {
    input.addEventListener("input", () => {
      currentPage = 1;
      loadProducts();
    });
  });

  searchInput.addEventListener("input", loadSuggestions);

  document.getElementById("prev-page").addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage -= 1;
      loadProducts();
    }
  });

  document.getElementById("next-page").addEventListener("click", () => {
    if (currentPage < totalPages) {
      currentPage += 1;
      loadProducts();
    }
  });
}

async function startProductsPage() {
  await loadCategoryOptions();
  setupFilters();
  loadProducts();
}

startProductsPage();
