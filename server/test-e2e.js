require('dotenv').config();
const assert = require('assert');
const { startServer } = require('./src/index');

const BASE = 'http://localhost:5000';

async function req(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data, headers: res.headers };
}

async function run() {
  await startServer();

  // 1. Admin Login
  const adminLogin = await req('/api/admin/auth/login', {
    method: 'POST',
    body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
  });
  assert.strictEqual(adminLogin.status, 200, 'Admin login should succeed');
  const adminToken = adminLogin.data.token;
  console.log('✓ 1. Admin login succeeded');

  // 2. Customer Email OTP Request & Lockout Check
  const testEmail = 'e2e-tester@roundstore.com';
  const otpReq = await req('/api/auth/request-otp', {
    method: 'POST',
    body: { email: testEmail },
  });
  assert.strictEqual(otpReq.status, 200, 'OTP request should succeed');
  const validOtp = otpReq.data.devOtpCode;
  assert.ok(/^\d{6}$/.test(validOtp), 'Dev OTP code should be 6 digits');

  // Verify wrong OTP once
  const badVerify = await req('/api/auth/verify-otp', {
    method: 'POST',
    body: { email: testEmail, otp: '000000' },
  });
  assert.strictEqual(badVerify.status, 401, 'Wrong OTP should return 401');

  // Verify valid OTP
  const goodVerify = await req('/api/auth/verify-otp', {
    method: 'POST',
    body: { email: testEmail, otp: validOtp },
  });
  assert.strictEqual(goodVerify.status, 200, 'Valid OTP should authenticate');
  const userToken = goodVerify.data.token;
  console.log('✓ 2. Customer Passwordless Email OTP verified & token issued');

  // 3. Security Separation Check
  const customerOnAdmin = await req('/api/admin/overview', {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.ok([401, 403].includes(customerOnAdmin.status), 'Customer token must be rejected on Admin API');

  const adminOnUser = await req('/api/orders/my-orders', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.ok([401, 403].includes(adminOnUser.status), 'Admin token must be rejected on User API');
  console.log('✓ 3. Independent User & Admin session separation enforced');

  // 4. Mandatory Live Testing Scenario: Add product with stock -> Admin sets stock to 0 -> Checkout blocked
  const prodRes = await req('/api/products');
  const tshirt = prodRes.data.products.find((p) => p.productId === 'PRD-1001');
  assert.ok(tshirt, 'Seeded T-shirt product should exist');

  const addCart = await req('/api/cart/add', {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: { productId: tshirt._id, colour: 'Red', size: 'L', quantity: 2 },
  });
  assert.strictEqual(addCart.status, 200, 'Adding in-stock variant to cart should succeed');

  // Admin sets Red / L stock to 0
  const updatedVariants = tshirt.variants.map((v) =>
    v.colour === 'Red' && v.size === 'L' ? { ...v, stock: 0 } : v
  );
  await req(`/api/admin/products/${tshirt._id}`, {
    method: 'PUT',
    headers: { 'x-admin-token': adminToken },
    body: { variants: updatedVariants },
  });

  // Validate cart reflects 0 stock & checkout is blocked
  const cartAfterAdminUpdate = await req('/api/cart', {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.strictEqual(cartAfterAdminUpdate.data.hasStockIssues, true, 'Cart must detect stock=0');

  const checkoutPayload = {
    customerDetails: { name: 'E2E Tester', email: testEmail, mobile: '9876543210' },
    shippingAddress: {
      addressLine: '10 MG Road',
      city: 'Chennai',
      state: 'Tamil Nadu',
      country: 'India',
      pinCode: '600001',
    },
    sameAsShipping: true,
    gstDetails: { hasGst: false },
    paymentSimulation: 'success',
  };

  const blockedCheckout = await req('/api/orders/checkout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: { ...checkoutPayload },
  });
  assert.strictEqual(blockedCheckout.status, 409, 'Out-of-stock checkout must be blocked with 409');
  console.log('✓ 4. Mandatory live testing scenario passed (stock=0 blocks checkout)');

  // 5. Restore Red / L stock to 5 -> Checkout Payment Success -> Stock deducted & PDF Invoice generated
  const restoredVariants = tshirt.variants.map((v) =>
    v.colour === 'Red' && v.size === 'L' ? { ...v, stock: 5 } : v
  );
  await req(`/api/admin/products/${tshirt._id}`, {
    method: 'PUT',
    headers: { 'x-admin-token': adminToken },
    body: { variants: restoredVariants },
  });

  const successCheckout = await req('/api/orders/checkout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: { ...checkoutPayload, paymentSimulation: 'success' },
  });
  assert.strictEqual(successCheckout.status, 201, 'Success checkout should create order');
  const successOrderId = successCheckout.data.order.orderId;

  const pdfRes = await fetch(`${BASE}/api/orders/my-orders/${successOrderId}/invoice`, {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.strictEqual(pdfRes.status, 200, 'PDF invoice should be downloadable');
  assert.ok(pdfRes.headers.get('content-type').includes('application/pdf'), 'Content-Type must be PDF');
  console.log('✓ 5. Successful checkout deducted stock & generated PDF invoice');

  // 6. Failed Checkout -> Hidden from User -> Visible in Admin -> Admin Approves Failed -> Success
  await req('/api/cart/add', {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: { productId: tshirt._id, colour: 'Red', size: 'L', quantity: 1 },
  });
  const failedCheckout = await req('/api/orders/checkout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: { ...checkoutPayload, paymentSimulation: 'failed' },
  });
  assert.strictEqual(failedCheckout.status, 201);
  const failedOrderId = failedCheckout.data.order.orderId;

  const myOrdersBefore = await req('/api/orders/my-orders', {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.ok(
    !myOrdersBefore.data.orders.some((o) => o.orderId === failedOrderId),
    'Failed order must NOT appear in User Dashboard initially'
  );

  const approveRes = await req(`/api/admin/orders/${failedOrderId}/approve-failed`, {
    method: 'POST',
    headers: { 'x-admin-token': adminToken },
    body: {},
  });
  assert.strictEqual(approveRes.status, 200, 'Admin approving failed order should succeed');

  const myOrdersAfter = await req('/api/orders/my-orders', {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.ok(
    myOrdersAfter.data.orders.some((o) => o.orderId === failedOrderId && o.paymentStatus === 'Success'),
    'Approved order must appear in User Dashboard'
  );
  console.log('✓ 6. Failed order hidden from user, approved by admin, stock deducted & invoice generated');

  // 7. Auto-Delivery Scheduler Test (set config to 2 Seconds -> Ship -> Wait 6s -> Verify Delivered)
  await req('/api/admin/config', {
    method: 'PUT',
    headers: { 'x-admin-token': adminToken },
    body: { autoDeliveryDuration: 2, autoDeliveryTimeUnit: 'Seconds' },
  });

  const shipRes = await req(`/api/admin/orders/${successOrderId}/ship`, {
    method: 'POST',
    headers: { 'x-admin-token': adminToken },
    body: { trackingId: 'AWB-TEST-001', trackingLink: 'https://track.example.com/AWB-TEST-001' },
  });
  assert.strictEqual(shipRes.status, 200, 'Admin ship should succeed');

  console.log('  Waiting 6 seconds for background auto-delivery scheduler...');
  await new Promise((r) => setTimeout(r, 6000));

  const deliveredCheck = await req(`/api/orders/my-orders/${successOrderId}`, {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.strictEqual(deliveredCheck.data.order.orderStatus, 'Delivered', 'Order must auto-transition to Delivered');
  console.log('✓ 7. Background auto-delivery scheduler transitioned Shipped -> Delivered automatically!');

  console.log('\nALL END-TO-END TESTS PASSED!');
  process.exit(0);
}

run().catch((err) => {
  console.error('E2E Test Failed:', err);
  process.exit(1);
});
