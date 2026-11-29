// This file controls the simple admin panel.

const adminStats = document.getElementById("admin-stats");
const productForm = document.getElementById("product-form");
const adminOrders = document.getElementById("admin-orders");
const message = document.getElementById("message");

async function loadAdminStats() {
  // Get dashboard numbers from protected admin API.
  const response = await fetch(`${apiBaseUrl}/admin/dashboard`, {
    headers: { Authorization: `Bearer ${getToken()}` }
  });

  const data = await response.json();

  if (!response.ok) {
    adminStats.innerHTML = `<p>${data.message}</p>`;
    return;
  }

  adminStats.innerHTML = `
    <div class="stat-card"><strong>${data.totalProducts}</strong><p>Products</p></div>
    <div class="stat-card"><strong>${data.totalOrders}</strong><p>Orders</p></div>
    <div class="stat-card"><strong>${data.totalUsers}</strong><p>Users</p></div>
    <div class="stat-card"><strong>₹${data.totalSales}</strong><p>Sales</p></div>
  `;
}

async function loadAdminOrders() {
  // Show all orders for admin.
  const response = await fetch(`${apiBaseUrl}/admin/orders`, {
    headers: { Authorization: `Bearer ${getToken()}` }
  });

  const orders = await response.json();

  if (!Array.isArray(orders)) {
    adminOrders.innerHTML = "<p>Login as admin to view orders.</p>";
    return;
  }

  adminOrders.innerHTML = orders
    .map((order) => `<div class="order-row"><p>${order.user.name}</p><p>₹${order.totalAmount}</p><p>${order.status}</p></div>`)
    .join("");
}

productForm.addEventListener("submit", async (event) => {
  // Add a new product from admin form.
  event.preventDefault();

  const product = {
    name: document.getElementById("product-name").value,
    brand: document.getElementById("product-brand").value,
    category: document.getElementById("product-category").value,
    price: Number(document.getElementById("product-price").value),
    stock: Number(document.getElementById("product-stock").value),
    description: document.getElementById("product-description").value,
    images: [document.getElementById("product-image").value],
    colors: ["Black"],
    sizes: [7, 8, 9],
    isFeatured: false
  };

  const response = await fetch(`${apiBaseUrl}/admin/products`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`
    },
    body: JSON.stringify(product)
  });

  const data = await response.json();
  message.textContent = data.message;

  if (response.ok) {
    productForm.reset();
    loadAdminStats();
  }
});

loadAdminStats();
loadAdminOrders();
