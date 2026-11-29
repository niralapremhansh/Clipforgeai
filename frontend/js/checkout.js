// This file controls the checkout page.

const checkoutItems = document.getElementById("checkout-items");
const checkoutTotal = document.getElementById("checkout-total");
const checkoutForm = document.getElementById("checkout-form");
const message = document.getElementById("message");

function renderCheckoutSummary() {
  // Show cart items in order summary.
  const cart = getCart();
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  checkoutItems.innerHTML = cart.map((item) => `<p>${item.name} x ${item.quantity}</p>`).join("");
  checkoutTotal.textContent = total;
}

checkoutForm.addEventListener("submit", async (event) => {
  // Place the order when address form is submitted.
  event.preventDefault();

  if (!getToken()) {
    alert("Please login before checkout");
    window.location.href = "login.html";
    return;
  }

  const cart = getCart();

  const response = await fetch(`${apiBaseUrl}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`
    },
    body: JSON.stringify({
      items: cart,
      paymentMethod: document.getElementById("paymentMethod").value,
      address: {
        fullName: document.getElementById("fullName").value,
        phone: document.getElementById("phone").value,
        street: document.getElementById("street").value,
        city: document.getElementById("city").value,
        state: document.getElementById("state").value,
        pinCode: document.getElementById("pinCode").value
      }
    })
  });

  const data = await response.json();
  message.textContent = data.message;

  if (response.ok) {
    saveCart([]);
    checkoutForm.reset();
    renderCheckoutSummary();
  }
});

renderCheckoutSummary();
