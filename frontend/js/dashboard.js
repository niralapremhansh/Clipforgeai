// This file controls the user dashboard page.

const profileBox = document.getElementById("profile-box");
const orderHistory = document.getElementById("order-history");
const logoutButton = document.getElementById("logout-button");

logoutButton.addEventListener("click", logoutUser);

async function loadProfile() {
  // Send user to login if token is missing.
  if (!getToken()) {
    window.location.href = "login.html";
    return;
  }

  const response = await fetch(`${apiBaseUrl}/auth/profile`, {
    headers: { Authorization: `Bearer ${getToken()}` }
  });

  const user = await response.json();
  profileBox.innerHTML = `
    <p><strong>Name:</strong> ${user.name}</p>
    <p><strong>Email:</strong> ${user.email}</p>
    <p><strong>Role:</strong> ${user.role}</p>
  `;
}

async function loadOrders() {
  // Ask backend for current user's order history.
  const response = await fetch(`${apiBaseUrl}/orders/my-orders`, {
    headers: { Authorization: `Bearer ${getToken()}` }
  });

  const orders = await response.json();

  orderHistory.innerHTML = orders.length
    ? orders.map((order) => `<div class="order-row"><p>${order._id}</p><p>₹${order.totalAmount}</p><p>${order.status}</p></div>`).join("")
    : "<p>No orders yet.</p>";
}

loadProfile();
loadOrders();
