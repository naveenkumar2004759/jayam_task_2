const Order = require('../models/Order');
const { sendOrderDeliveredEmail } = require('./emailService');

let intervalHandle = null;
let isRunningTick = false;

function computeAutoDeliverDate(shippedAt, duration, unit) {
  const msMap = {
    Seconds: 1000,
    Minutes: 60 * 1000,
    Hours: 60 * 60 * 1000,
    Days: 24 * 60 * 60 * 1000,
  };
  const multiplier = msMap[unit] || msMap.Days;
  return new Date(shippedAt.getTime() + Number(duration) * multiplier);
}

async function processDueDeliveries() {
  if (isRunningTick) return;
  isRunningTick = true;

  try {
    const now = new Date();
    const dueOrders = await Order.find({
      paymentStatus: 'Success',
      orderStatus: 'Shipped',
      'shipment.deliveredAt': null,
      'shipment.autoDeliverAt': { $lte: now },
    }).select('_id orderId');

    for (const candidate of dueOrders) {
      // Atomic update prevents duplicate processing or repeated emails
      const updatedOrder = await Order.findOneAndUpdate(
        {
          _id: candidate._id,
          paymentStatus: 'Success',
          orderStatus: 'Shipped',
          'shipment.deliveredAt': null,
        },
        {
          $set: {
            orderStatus: 'Delivered',
            'shipment.deliveredAt': now,
          },
          $push: {
            statusHistory: {
              status: 'Delivered',
              paymentStatus: 'Success',
              note: 'Automatically marked as Delivered by background scheduler',
              updatedByType: 'System',
              updatedByName: 'Auto-Delivery Scheduler',
              timestamp: now,
            },
          },
        },
        { new: true }
      );

      if (updatedOrder) {
        console.log(`[SCHEDULER] Order ${updatedOrder.orderId} automatically transitioned to Delivered.`);
        const emailResult = await sendOrderDeliveredEmail(updatedOrder);
        await Order.updateOne(
          { _id: updatedOrder._id },
          { $push: { emailLog: emailResult } }
        );
      }
    }
  } catch (err) {
    console.error('[SCHEDULER] Error processing automatic deliveries:', err.message);
  } finally {
    isRunningTick = false;
  }
}

function startDeliveryScheduler() {
  if (intervalHandle) return;
  // Poll every 5 seconds so Seconds/Minutes/Hours/Days configurations all trigger promptly
  intervalHandle = setInterval(processDueDeliveries, 5000);
  // Also run once immediately on startup (handles orders that expired while server was down)
  processDueDeliveries();
  console.log('Auto-delivery background scheduler started (5s interval).');
}

function stopDeliveryScheduler() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}

module.exports = {
  computeAutoDeliverDate,
  processDueDeliveries,
  startDeliveryScheduler,
  stopDeliveryScheduler,
};
