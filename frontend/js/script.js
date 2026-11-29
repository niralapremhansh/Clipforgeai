// StepLux / KHBD shared frontend behavior.
// The app works as a static demo with localStorage, and also tries backend APIs when available.

const apiBaseUrl = "http://localhost:5000/api";

const products = [
  {
    id: "p1",
    name: "Metro Classic Loafers",
    brand: "Metro",
    category: "Men",
    type: "Shoes",
    price: 2499,
    oldPrice: 3199,
    rating: 4.6,
    color: "Brown",
    sizes: [7, 8, 9, 10],
    image: "https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?auto=format&fit=crop&w=900&q=80",
    secondImage: "https://images.unsplash.com/photo-1614252369475-531eba835eb1?auto=format&fit=crop&w=900&q=80"
  },
  {
    id: "p2",
    name: "Nike Air Sprint",
    brand: "Nike",
    category: "Sports",
    type: "Shoes",
    price: 4999,
    oldPrice: 6299,
    rating: 4.8,
    color: "Red",
    sizes: [6, 7, 8, 9, 10],
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80",
    secondImage: "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=900&q=80"
  },
  {
    id: "p3",
    name: "Adidas Street Runner",
    brand: "Adidas",
    category: "Casual",
    type: "Shoes",
    price: 3999,
    oldPrice: 4599,
    rating: 4.5,
    color: "White",
    sizes: [7, 8, 9, 10],
    image: "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=900&q=80",
    secondImage: "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=900&q=80"
  },
  {
    id: "p4",
    name: "Premium Block Heels",
    brand: "Metro",
    category: "Women",
    type: "Shoes",
    price: 2199,
    oldPrice: 2799,
    rating: 4.4,
    color: "Black",
    sizes: [5, 6, 7, 8],
    image: "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=900&q=80",
    secondImage: "https://images.unsplash.com/photo-1515347619252-60a4bf4fff4f?auto=format&fit=crop&w=900&q=80"
  },
  {
    id: "p5",
    name: "Boys School Comfort",
    brand: "Bata",
    category: "Boys",
    type: "Shoes",
    price: 1299,
    oldPrice: 1699,
    rating: 4.2,
    color: "Black",
    sizes: [1, 2, 3, 4],
    image: "https://images.unsplash.com/photo-1514989940723-e8e51635b782?auto=format&fit=crop&w=900&q=80",
    secondImage: "https://images.unsplash.com/photo-1507464098880-e367bc5d2c08?auto=format&fit=crop&w=900&q=80"
  },
  {
    id: "p6",
    name: "Girls Glitter Sandals",
    brand: "KHBD",
    category: "Girls",
    type: "Shoes",
    price: 1499,
    oldPrice: 1899,
    rating: 4.3,
    color: "Pink",
    sizes: [1, 2, 3, 4, 5],
    image: "https://images.unsplash.com/photo-1575537302964-96cd47c06b1b?auto=format&fit=crop&w=900&q=80",
    secondImage: "https://images.unsplash.com/photo-1551107696-a4b0c5a0d9a2?auto=format&fit=crop&w=900&q=80"
  },
  {
    id: "p7",
    name: "Kids Play Sneakers",
    brand: "Skechers",
    category: "Kids",
    type: "Shoes",
    price: 1799,
    oldPrice: 2299,
    rating: 4.5,
    color: "Blue",
    sizes: [1, 2, 3, 4, 5],
    image: "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=900&q=80",
    secondImage: "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=900&q=80"
  },
  {
    id: "p8",
    name: "Men Formal Shirt",
    brand: "KHBD",
    category: "Clothes",
    type: "Clothes",
    price: 999,
    oldPrice: 1499,
    rating: 4.1,
    color: "White",
    sizes: ["S", "M", "L", "XL"],
    image: "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=900&q=80",
    secondImage: "https://images.unsplash.com/photo-1620012253295-c15cc3e65df4?auto=format&fit=crop&w=900&q=80"
  },
  {
    id: "p9",
    name: "Women Casual Kurti",
    brand: "KHBD",
    category: "Clothes",
    type: "Clothes",
    price: 1199,
    oldPrice: 1699,
    rating: 4.4,
    color: "Red",
    sizes: ["S", "M", "L", "XL"],
    image: "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=80",
    secondImage: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=80"
  },
  {
    id: "p10",
    name: "Woodland Trek Boots",
    brand: "Woodland",
    category: "Men",
    type: "Shoes",
    price: 5499,
    oldPrice: 6799,
    rating: 4.7,
    color: "Brown",
    sizes: [7, 8, 9, 10],
    image: "https://images.unsplash.com/photo-1520639888713-7851133b1ed0?auto=format&fit=crop&w=900&q=80",
    secondImage: "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=900&q=80"
  }
];

const heroSlides = [
  {
    title: "Walk into the season with premium style.",
    text: "Discover shoes and clothing for men, women, boys, girls, and kids.",
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1600&q=80"
  },
  {
    title: "New arrivals for work, weekends, and celebrations.",
    text: "Shop formal shoes, heels, kids sneakers, and fresh clothing picks.",
    image: "https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?auto=format&fit=crop&w=1600&q=80"
  },
  {
    title: "Every section is ready to shop.",
    text: "Filter by category, brand, price, size, color, and rating.",
    image: "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=1600&q=80"
  }
];

const categories = ["Men", "Women", "Boys", "Girls", "Kids", "Clothes", "Sports", "Casual", "Formal", "Accessories", "Sale"];

const megaMenuData = {
  men: [["Shoes", "Sneakers", "Running Shoes", "Casual Shoes", "Formal Shoes"], ["Clothes", "Shirts", "T-Shirts", "Jeans"], ["Style", "Boots", "Sandals", "Slippers", "Loafers"], ["Offers", "Sale", "Office Edit", "New Arrivals"]],
  women: [["Shoes", "Heels", "Flats", "Sandals", "Sneakers"], ["Clothes", "Kurtis", "Tops", "Dresses"], ["Collections", "Wedding Collection", "Premium Collection"], ["Offers", "Sale", "Party Wear", "New Arrivals"]],
  kids: [["Boys", "Boys Shoes", "Boys Clothes"], ["Girls", "Girls Shoes", "Girls Clothes"], ["Kids", "School Shoes", "Comfort Shoes"], ["Offers", "Kids Sale", "New Arrivals"]],
  brands: [["Global", "Nike", "Adidas", "Puma"], ["Comfort", "Skechers", "Woodland"], ["Indian", "Bata", "Metro", "KHBD"], ["Featured", "Top Rated", "Latest Drops"]]
};

function getToken() {
  return localStorage.getItem("metroToken") || localStorage.getItem("token");
}

function getUser() {
  return JSON.parse(localStorage.getItem("metroUser") || localStorage.getItem("user") || "null");
}

function saveToken(token, user) {
  localStorage.setItem("metroToken", token);
  localStorage.setItem("metroUser", JSON.stringify(user));
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
}

function getLocalCart() {
  return JSON.parse(localStorage.getItem("metroCart") || localStorage.getItem("cart") || "[]");
}

function saveLocalCart(cart) {
  localStorage.setItem("metroCart", JSON.stringify(cart));
  localStorage.setItem("cart", JSON.stringify(cart));
  updateCartBadge();
}

function getLocalWishlist() {
  return JSON.parse(localStorage.getItem("metroWishlist") || "[]");
}

function saveLocalWishlist(wishlist) {
  localStorage.setItem("metroWishlist", JSON.stringify(wishlist));
}

function getRegisteredUsers() {
  return JSON.parse(localStorage.getItem("metroUsers") || "[]");
}

function saveRegisteredUsers(users) {
  localStorage.setItem("metroUsers", JSON.stringify(users));
}

function updateCartBadge() {
  const badge = document.getElementById("cart-count");
  if (!badge) return;
  badge.textContent = getLocalCart().reduce((sum, item) => sum + item.quantity, 0);
}

function formatPrice(price) {
  return `Rs ${price}`;
}

function getProduct(productId) {
  return products.find((item) => item.id === productId || item._id === productId);
}

function productMatchesSearch(product, text) {
  const haystack = `${product.name} ${product.brand} ${product.category} ${product.type}`.toLowerCase();
  return haystack.includes(text.toLowerCase());
}

function makeProductCard(product) {
  const discount = Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100);
  const wished = getLocalWishlist().some((item) => item.productId === product.id);
  return `
    <article class="product-card">
      <div class="product-image-box">
        <span class="discount-badge">${discount}% OFF</span>
        <button class="wishlist-button" onclick="addWishlistItem('${product.id}')" aria-label="Add ${product.name} to wishlist">${wished ? "♥" : "♡"}</button>
        <img src="${product.image}" onmouseover="this.src='${product.secondImage}'" onmouseout="this.src='${product.image}'" alt="${product.name}">
      </div>
      <div class="product-info">
        <p class="eyebrow">${product.brand} / ${product.category}</p>
        <h3>${product.name}</h3>
        <p>Star ${product.rating} | ${product.type}</p>
        <div class="price-line"><strong>${formatPrice(product.price)}</strong><span class="old-price">${formatPrice(product.oldPrice)}</span></div>
        <div class="card-buttons">
          <button onclick="showProductDetails('${product.id}')">Quick View</button>
          <button onclick="addCartItem('${product.id}')">Add Cart</button>
        </div>
      </div>
    </article>
  `;
}

function addCartItem(productId, quantity = 1, size = "") {
  const product = getProduct(productId);
  if (!product) return;

  const selectedQuantity = Math.max(Number(quantity) || 1, 1);
  const selectedSize = size || product.sizes[0];
  const cart = getLocalCart();
  const existingItem = cart.find((item) => item.productId === productId && String(item.size) === String(selectedSize));

  if (existingItem) existingItem.quantity += selectedQuantity;
  else {
    cart.push({
      productId,
      productName: product.name,
      productImage: product.image,
      productPrice: product.price,
      name: product.name,
      image: product.image,
      price: product.price,
      quantity: selectedQuantity,
      size: selectedSize,
      color: product.color
    });
  }

  saveLocalCart(cart);
  alert("Product added to cart");
}

async function addWishlistItem(productId) {
  const product = getProduct(productId);
  if (!product) return;

  const wishlist = getLocalWishlist();
  if (!wishlist.some((item) => item.productId === productId)) {
    wishlist.push({
      productId,
      productName: product.name,
      productImage: product.image,
      productPrice: product.price
    });
    saveLocalWishlist(wishlist);
  }

  if (getToken()) {
    fetch(`${apiBaseUrl}/wishlist/add`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
      body: JSON.stringify({ productId, productName: product.name, productImage: product.image, productPrice: product.price })
    }).catch(() => {});
  }

  renderHomePage();
  renderCatalogPage();
  alert("Product added to wishlist");
}

function showProductDetails(productId) {
  const product = getProduct(productId);
  const details = document.getElementById("product-details");
  if (!details || !product) return;

  details.classList.add("active");
  details.innerHTML = `
    <div>
      <img id="main-detail-image" class="main-detail-image" src="${product.image}" alt="${product.name}">
      <div class="thumbnail-row">
        <img src="${product.image}" onclick="changeDetailImage('${product.image}')" alt="${product.name} front">
        <img src="${product.secondImage}" onclick="changeDetailImage('${product.secondImage}')" alt="${product.name} alternate">
      </div>
    </div>
    <div>
      <p class="eyebrow">${product.brand} / ${product.category}</p>
      <h2>${product.name}</h2>
      <p>Comfortable, durable, and ready for daily shopping demo flows.</p>
      <h3>${formatPrice(product.price)}</h3>
      <p>Rating: Star ${product.rating}</p>
      <h4>Select Size</h4>
      <div class="option-list">${product.sizes.map((size, index) => `<button class="size-option ${index === 0 ? "active" : ""}" type="button" onclick="selectDetailSize(this)">${size}</button>`).join("")}</div>
      <h4>Select Color</h4>
      <div class="option-list"><span>${product.color}</span></div>
      <label>Quantity</label>
      <input id="detail-quantity" type="number" min="1" value="1">
      <br><br>
      <button onclick="addCartFromDetails('${product.id}')">Add To Cart</button>
      <button onclick="addWishlistItem('${product.id}')">Add To Wishlist</button>
    </div>
  `;

  details.scrollIntoView({ behavior: "smooth" });
}

function changeDetailImage(imageUrl) {
  const image = document.getElementById("main-detail-image");
  if (image) image.src = imageUrl;
}

function selectDetailSize(button) {
  document.querySelectorAll(".size-option").forEach((item) => item.classList.remove("active"));
  button.classList.add("active");
}

function addCartFromDetails(productId) {
  const quantity = document.getElementById("detail-quantity")?.value || 1;
  const size = document.querySelector(".size-option.active")?.textContent || "";
  addCartItem(productId, quantity, size);
}

function renderHomePage() {
  const newProducts = document.getElementById("new-products");
  const allProducts = document.getElementById("all-products");
  const bestProducts = document.getElementById("best-products");
  const categoryGrid = document.getElementById("category-grid");

  if (!newProducts) return;

  newProducts.innerHTML = products.slice(0, 4).map(makeProductCard).join("");
  if (bestProducts) bestProducts.innerHTML = products.slice(4, 8).map(makeProductCard).join("");
  if (allProducts) allProducts.innerHTML = products.map(makeProductCard).join("");
  if (categoryGrid) {
    categoryGrid.innerHTML = categories
      .map((name) => `<button class="category-card" onclick="filterByCategory('${name}')">${name}</button>`)
      .join("");
  }

  fillFilterOptions();
  applyFilters();
}

function renderCatalogPage() {
  const productList = document.getElementById("product-list");
  if (!productList) return;

  fillFilterOptions();

  const searchText = document.getElementById("search-input")?.value || "";
  const category = document.getElementById("category-filter")?.value || "";
  const brand = document.getElementById("brand-filter")?.value || "";
  const sort = document.getElementById("sort-select")?.value || "newest";

  let visibleProducts = products.filter((product) => {
    return (!searchText || productMatchesSearch(product, searchText)) &&
      (!category || product.category === category || product.type === category) &&
      (!brand || product.brand === brand);
  });

  if (sort === "price-low") visibleProducts.sort((a, b) => a.price - b.price);
  if (sort === "price-high") visibleProducts.sort((a, b) => b.price - a.price);
  if (sort === "rating") visibleProducts.sort((a, b) => b.rating - a.rating);

  productList.innerHTML = visibleProducts.length ? visibleProducts.map(makeProductCard).join("") : "<p>No products found.</p>";
  const pageInfo = document.getElementById("page-info");
  if (pageInfo) pageInfo.textContent = `Showing ${visibleProducts.length} products`;
}

function fillFilterOptions() {
  const categoryFilter = document.getElementById("category-filter");
  const brandFilter = document.getElementById("brand-filter");
  if (categoryFilter && categoryFilter.options.length <= 1) {
    categoryFilter.innerHTML += categories.map((item) => `<option value="${item}">${item}</option>`).join("");
    const urlCategory = new URLSearchParams(window.location.search).get("category");
    if (urlCategory) categoryFilter.value = urlCategory;
  }
  if (brandFilter && brandFilter.options.length <= 1) {
    const brands = [...new Set(products.map((product) => product.brand))];
    brandFilter.innerHTML += brands.map((item) => `<option value="${item}">${item}</option>`).join("");
  }
}

function applyFilters() {
  const allProducts = document.getElementById("all-products");
  if (!allProducts) return;

  const category = document.getElementById("category-filter")?.value || "";
  const brand = document.getElementById("brand-filter")?.value || "";
  const price = document.getElementById("price-filter")?.value || "";
  const size = document.getElementById("size-filter")?.value || "";
  const color = document.getElementById("color-filter")?.value || "";
  const rating = document.getElementById("rating-filter")?.value || "";

  const filteredProducts = products.filter((product) => {
    const categoryOk = !category || product.category === category || product.type === category;
    const brandOk = !brand || product.brand === brand;
    const priceOk = !price || (price === "under2000" ? product.price < 2000 : product.price >= 2000);
    const sizeOk = !size || product.sizes.map(String).includes(String(size));
    const colorOk = !color || product.color === color;
    const ratingOk = !rating || product.rating >= Number(rating);
    return categoryOk && brandOk && priceOk && sizeOk && colorOk && ratingOk;
  });

  allProducts.innerHTML = filteredProducts.length ? filteredProducts.map(makeProductCard).join("") : "<p>No products found.</p>";
}

function filterByCategory(category) {
  const filter = document.getElementById("category-filter");
  if (filter) filter.value = category;
  applyFilters();
  renderCatalogPage();
  document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
}

function setupMegaMenu() {
  const megaMenu = document.getElementById("mega-menu");
  if (!megaMenu) return;

  document.querySelectorAll(".nav-item").forEach((item) => {
    item.addEventListener("mouseenter", () => showMegaMenu(item.dataset.menu));
    item.addEventListener("click", (event) => {
      event.preventDefault();
      showMegaMenu(item.dataset.menu);
    });
  });

  megaMenu.addEventListener("mouseleave", () => megaMenu.classList.remove("active"));
}

function showMegaMenu(menuName) {
  const megaMenu = document.getElementById("mega-menu");
  const columns = megaMenuData[menuName] || [];
  megaMenu.innerHTML = columns
    .map((column) => `<div><h3>${column[0]}</h3>${column.slice(1).map((link) => `<a href="#products" onclick="filterByCategory('${link.includes("Clothes") || ["Shirts", "T-Shirts", "Jeans", "Kurtis", "Tops", "Dresses"].includes(link) ? "Clothes" : link.includes("Boys") ? "Boys" : link.includes("Girls") ? "Girls" : link.includes("Kids") ? "Kids" : link}')">${link}</a>`).join("")}</div>`)
    .join("") + `
      <div>
        <img src="https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=900&q=80" alt="Shoes collection">
        <div class="mega-banner"><h3>New Arrival Edit</h3><p>Fresh styles for every section.</p></div>
      </div>
    `;
  megaMenu.classList.add("active");
}

function setupSearch() {
  const input = document.getElementById("search-input");
  const dropdown = document.getElementById("search-dropdown") || document.getElementById("suggestions");
  if (!input || !dropdown) return;

  input.addEventListener("input", () => {
    const text = input.value.trim();
    const matched = products.filter((product) => !text || productMatchesSearch(product, text)).slice(0, 6);
    dropdown.classList.add("active");
    dropdown.innerHTML = matched
      .map((product) => `<p onclick="useSearchSuggestion('${product.name}')">${product.name}</p>`)
      .join("") || "<p>No suggestions</p>";
    renderCatalogPage();
  });
}

function useSearchSuggestion(text) {
  const input = document.getElementById("search-input");
  if (input) input.value = text;
  saveSearch(text);
  renderCatalogPage();
}

function saveSearch(text) {
  const recent = JSON.parse(localStorage.getItem("recentSearches") || "[]");
  const updated = [text, ...recent.filter((item) => item !== text)].slice(0, 5);
  localStorage.setItem("recentSearches", JSON.stringify(updated));
}

function setupMobileMenu() {
  const menuButton = document.getElementById("menu-button");
  const closeButton = document.getElementById("close-menu");
  const mobileMenu = document.getElementById("mobile-menu");
  if (!menuButton || !closeButton || !mobileMenu) return;

  menuButton.addEventListener("click", () => mobileMenu.classList.add("active"));
  closeButton.addEventListener("click", () => mobileMenu.classList.remove("active"));

  document.querySelectorAll(".mobile-dropdown-button").forEach((button) => {
    button.addEventListener("click", () => button.nextElementSibling.classList.toggle("active"));
  });
}

function setupHeroSlider() {
  const hero = document.getElementById("hero-slider");
  const dots = document.getElementById("slider-dots");
  if (!hero || !dots) return;

  let activeIndex = 0;
  dots.innerHTML = heroSlides.map((slide, index) => `<button class="slider-dot" onclick="changeSlide(${index})" aria-label="Slide ${index + 1}"></button>`).join("");

  window.changeSlide = function (index) {
    activeIndex = index;
    const slide = heroSlides[activeIndex];
    hero.style.background = `linear-gradient(90deg, rgba(0,0,0,.78), rgba(0,0,0,.1)), url('${slide.image}') center/cover`;
    document.getElementById("hero-title").textContent = slide.title;
    document.getElementById("hero-text").textContent = slide.text;
    document.querySelectorAll(".slider-dot").forEach((dot, dotIndex) => dot.classList.toggle("active", dotIndex === activeIndex));
  };

  changeSlide(0);
  setInterval(() => changeSlide((activeIndex + 1) % heroSlides.length), 4500);
}

function setupFilterEvents() {
  ["category-filter", "brand-filter", "price-filter", "size-filter", "color-filter", "rating-filter", "sort-select"].forEach((id) => {
    const input = document.getElementById(id);
    if (input) input.addEventListener("change", () => {
      applyFilters();
      renderCatalogPage();
    });
  });

  document.getElementById("prev-page")?.addEventListener("click", renderCatalogPage);
  document.getElementById("next-page")?.addEventListener("click", renderCatalogPage);
}

function setupNewsletter() {
  const form = document.getElementById("newsletter-form");
  if (!form) return;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    alert("Thank you for subscribing");
    form.reset();
  });
}

function setupAuthForms() {
  const signupForm = document.getElementById("signup-form") || document.getElementById("register-form");
  const loginForm = document.getElementById("login-form");
  const forgotForm = document.getElementById("forgot-form");

  if (signupForm) signupForm.addEventListener("submit", submitSignup);
  if (loginForm) loginForm.addEventListener("submit", submitLogin);
  if (forgotForm) forgotForm.addEventListener("submit", submitForgotPassword);
}

async function submitSignup(event) {
  event.preventDefault();
  const message = document.getElementById("signup-message") || document.getElementById("message");
  const password = document.getElementById("signup-password")?.value || document.getElementById("password")?.value || "";
  const confirmPassword = document.getElementById("signup-confirm-password")?.value || password;
  const email = document.getElementById("signup-email")?.value || document.getElementById("email")?.value || "";
  const fullName = document.getElementById("signup-name")?.value || document.getElementById("name")?.value || "Demo User";
  const phone = document.getElementById("signup-phone")?.value || "";

  if (password !== confirmPassword) {
    message.textContent = "Passwords do not match";
    return;
  }

  const users = getRegisteredUsers().filter((user) => user.email !== email);
  const user = { id: `u${Date.now()}`, fullName, name: fullName, email, phone, role: email.includes("admin") ? "admin" : "customer" };
  users.push({ ...user, password });
  saveRegisteredUsers(users);

  try {
    const response = await fetch(`${apiBaseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, name: fullName, email, phone, password, confirmPassword })
    });
    const data = await response.json();
    if (data.token) {
      saveToken(data.token, data.user || user);
      window.location.href = "profile.html";
      return;
    }
  } catch (error) {
    // Static demo fallback continues below.
  }

  saveToken("demo-token", user);
  message.textContent = "Registration successful";
  setTimeout(() => { window.location.href = "profile.html"; }, 500);
}

async function submitLogin(event) {
  event.preventDefault();
  const message = document.getElementById("login-message") || document.getElementById("message");
  const email = document.getElementById("login-email")?.value || document.getElementById("email")?.value || "";
  const password = document.getElementById("login-password")?.value || document.getElementById("password")?.value || "";

  try {
    const response = await fetch(`${apiBaseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    const data = await response.json();
    if (data.token) {
      saveToken(data.token, data.user);
      window.location.href = "profile.html";
      return;
    }
  } catch (error) {
    // Static demo fallback continues below.
  }

  const savedUser = getRegisteredUsers().find((user) => user.email === email && user.password === password);
  const user = savedUser || { id: "demo-user", fullName: "Demo User", name: "Demo User", email, role: email.includes("admin") ? "admin" : "customer" };
  saveToken("demo-token", user);
  message.textContent = "Login successful";
  setTimeout(() => { window.location.href = "profile.html"; }, 500);
}

async function submitForgotPassword(event) {
  event.preventDefault();
  const message = document.getElementById("forgot-message");
  if (message) message.textContent = "Password reset link sent in demo mode.";
}

function setupProfilePage() {
  const profileForm = document.getElementById("profile-form");
  const passwordForm = document.getElementById("password-form");
  const logoutButton = document.getElementById("logout-button");
  if (!profileForm) return;

  const user = getUser();
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  document.getElementById("profile-name").value = user.fullName || user.name || "";
  document.getElementById("profile-phone").value = user.phone || "";
  document.getElementById("profile-street").value = user.address?.street || "";
  document.getElementById("profile-city").value = user.address?.city || "";
  document.getElementById("profile-state").value = user.address?.state || "";
  document.getElementById("profile-pin").value = user.address?.pinCode || "";

  profileForm.addEventListener("submit", submitProfileUpdate);
  passwordForm?.addEventListener("submit", submitPasswordChange);
  logoutButton?.addEventListener("click", logoutUser);
}

function submitProfileUpdate(event) {
  event.preventDefault();
  const user = getUser() || {};
  const updatedUser = {
    ...user,
    fullName: document.getElementById("profile-name").value,
    name: document.getElementById("profile-name").value,
    phone: document.getElementById("profile-phone").value,
    address: {
      street: document.getElementById("profile-street").value,
      city: document.getElementById("profile-city").value,
      state: document.getElementById("profile-state").value,
      pinCode: document.getElementById("profile-pin").value
    }
  };
  saveToken(getToken() || "demo-token", updatedUser);
  document.getElementById("profile-message").textContent = "Profile updated";
}

function submitPasswordChange(event) {
  event.preventDefault();
  document.getElementById("password-message").textContent = "Password changed in demo mode";
}

function logoutUser(event) {
  if (event) event.preventDefault();
  localStorage.removeItem("metroToken");
  localStorage.removeItem("metroUser");
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.location.href = "index.html";
}

function renderCartPage() {
  const cartItems = document.getElementById("cart-items");
  const totalBox = document.getElementById("cart-total");
  if (!cartItems || !totalBox) return;

  const cart = getLocalCart();
  let total = 0;
  cartItems.innerHTML = cart.map((item, index) => {
    const name = item.productName || item.name;
    const image = item.productImage || item.image;
    const price = item.productPrice || item.price;
    total += price * item.quantity;
    return `<div class="cart-row"><img src="${image}" alt="${name}"><div><h3>${name}</h3><p>${formatPrice(price)} | Size: ${item.size || "Default"}</p><input type="number" min="1" value="${item.quantity}" onchange="changeCartQuantity(${index}, this.value)"></div><button onclick="removeCartItem(${index})">Remove</button></div>`;
  }).join("") || "<p>Your cart is empty.</p>";
  totalBox.textContent = total;
}

function changeCartQuantity(index, quantity) {
  const cart = getLocalCart();
  cart[index].quantity = Math.max(Number(quantity) || 1, 1);
  saveLocalCart(cart);
  renderCartPage();
}

function removeCartItem(index) {
  const cart = getLocalCart();
  cart.splice(index, 1);
  saveLocalCart(cart);
  renderCartPage();
}

function renderWishlistPage() {
  const wishlistBox = document.getElementById("wishlist-items") || document.getElementById("wishlist-products");
  if (!wishlistBox) return;

  const wishlist = getLocalWishlist();
  wishlistBox.innerHTML = wishlist.map((item) => {
    const product = getProduct(item.productId);
    if (!product) return "";
    return `<article class="product-card"><div class="product-image-box"><img src="${product.image}" alt="${product.name}"></div><div class="product-info"><h3>${product.name}</h3><p>${formatPrice(product.price)}</p><div class="card-buttons"><button onclick="addCartItem('${product.id}')">Add Cart</button><button onclick="removeWishlistItem('${product.id}')">Remove</button></div></div></article>`;
  }).join("") || "<p>Your wishlist is empty.</p>";
}

function removeWishlistItem(productId) {
  saveLocalWishlist(getLocalWishlist().filter((item) => item.productId !== productId));
  renderWishlistPage();
  renderHomePage();
  renderCatalogPage();
}

function setupAccountLinks() {
  const user = getUser();
  document.querySelectorAll('a[href="login.html"]').forEach((link) => {
    if (!user) return;
    link.textContent = link.title === "Account" ? "Profile" : "Logout";
    link.href = link.title === "Account" ? "profile.html" : "#";
    if (link.textContent === "Logout") link.addEventListener("click", logoutUser);
  });
}

function setupAdminPage() {
  const stats = document.getElementById("admin-stats");
  const orders = document.getElementById("admin-orders");
  const form = document.getElementById("product-form");
  if (!stats || !orders || !form) return;

  const totalSales = getLocalCart().reduce((sum, item) => sum + (item.productPrice || item.price) * item.quantity, 0);
  stats.innerHTML = `
    <div class="stat-card"><strong>${products.length}</strong><p>Products</p></div>
    <div class="stat-card"><strong>${getRegisteredUsers().length}</strong><p>Users</p></div>
    <div class="stat-card"><strong>${getLocalWishlist().length}</strong><p>Wishlist</p></div>
    <div class="stat-card"><strong>${formatPrice(totalSales)}</strong><p>Cart Value</p></div>
  `;
  orders.innerHTML = getLocalCart().length
    ? getLocalCart().map((item) => `<div class="order-row"><p>${item.productName || item.name}</p><p>${formatPrice((item.productPrice || item.price) * item.quantity)}</p><p>Demo cart</p></div>`).join("")
    : "<p>No demo orders yet. Add products to cart first.</p>";

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    document.getElementById("message").textContent = "Product form is functional in demo mode. Add it to backend to persist new products.";
    form.reset();
  });
}

function setupStandaloneProductDetailsPage() {
  const detail = document.getElementById("product-detail");
  const related = document.getElementById("related-products");
  if (!detail) return;

  const productId = new URLSearchParams(window.location.search).get("id") || products[0].id;
  const product = getProduct(productId) || products[0];
  detail.classList.add("details-section", "active");
  detail.innerHTML = `
    <div>
      <img id="main-detail-image" class="main-detail-image" src="${product.image}" alt="${product.name}">
      <div class="thumbnail-row">
        <img src="${product.image}" onclick="changeDetailImage('${product.image}')" alt="${product.name} front">
        <img src="${product.secondImage}" onclick="changeDetailImage('${product.secondImage}')" alt="${product.name} alternate">
      </div>
    </div>
    <div>
      <p class="eyebrow">${product.brand} / ${product.category}</p>
      <h1>${product.name}</h1>
      <p>${product.type} item available in ${product.color} with size selection.</p>
      <h2>${formatPrice(product.price)}</h2>
      <div class="option-list">${product.sizes.map((size, index) => `<button class="size-option ${index === 0 ? "active" : ""}" type="button" onclick="selectDetailSize(this)">${size}</button>`).join("")}</div>
      <input id="detail-quantity" type="number" min="1" value="1">
      <button onclick="addCartFromDetails('${product.id}')">Add To Cart</button>
      <button onclick="addWishlistItem('${product.id}')">Add To Wishlist</button>
    </div>
  `;

  if (related) {
    related.innerHTML = products
      .filter((item) => item.id !== product.id && (item.category === product.category || item.type === product.type))
      .slice(0, 4)
      .map(makeProductCard)
      .join("");
  }
}

function setupCheckoutPage() {
  const form = document.getElementById("checkout-form");
  const checkoutItems = document.getElementById("checkout-items");
  const totalBox = document.getElementById("checkout-total");
  if (!form || !checkoutItems || !totalBox) return;

  const cart = getLocalCart();
  let total = 0;
  checkoutItems.innerHTML = cart.map((item) => {
    const name = item.productName || item.name;
    const price = item.productPrice || item.price;
    total += price * item.quantity;
    return `<p>${name} x ${item.quantity} - ${formatPrice(price * item.quantity)}</p>`;
  }).join("") || "<p>Your cart is empty.</p>";
  totalBox.textContent = total;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!cart.length) {
      document.getElementById("message").textContent = "Please add products to cart first.";
      return;
    }
    localStorage.setItem("metroLastOrder", JSON.stringify({ items: cart, total, date: new Date().toLocaleString() }));
    saveLocalCart([]);
    document.getElementById("message").textContent = "Order placed successfully in demo mode.";
    setupCheckoutPage();
  });
}

function setupDashboardPage() {
  const profileBox = document.getElementById("profile-box");
  const orderHistory = document.getElementById("order-history");
  if (!profileBox || !orderHistory) return;

  const user = getUser() || { fullName: "Guest User", email: "Not logged in" };
  const lastOrder = JSON.parse(localStorage.getItem("metroLastOrder") || "null");
  profileBox.innerHTML = `<p><strong>Name:</strong> ${user.fullName || user.name}</p><p><strong>Email:</strong> ${user.email}</p>`;
  orderHistory.innerHTML = lastOrder
    ? `<p>${lastOrder.date}</p><p>Total: ${formatPrice(lastOrder.total)}</p>`
    : "<p>No orders yet.</p>";
  document.getElementById("logout-button")?.addEventListener("click", logoutUser);
}

updateCartBadge();
renderHomePage();
renderCatalogPage();
setupMegaMenu();
setupSearch();
setupMobileMenu();
setupHeroSlider();
setupFilterEvents();
setupNewsletter();
setupAuthForms();
setupProfilePage();
renderCartPage();
renderWishlistPage();
setupAccountLinks();
setupAdminPage();
setupStandaloneProductDetailsPage();
setupCheckoutPage();
setupDashboardPage();
