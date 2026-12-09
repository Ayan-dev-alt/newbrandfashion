export default function OrderPaymentSummary({ order, className = "" }) {
  const total = Math.max(0, Number(order.total) || 0);
  const deliveryCharge = Math.max(0, Number(order.deliveryCharge) || 0);
  const subtotal = Number.isFinite(Number(order.subtotal))
    ? Math.max(0, Number(order.subtotal))
    : Math.max(0, total - deliveryCharge);
  const advanceConfirmed = order.advanceConfirmed === true || Number(order.advancePaid) > 0;
  const advancePaid = advanceConfirmed
    ? Math.min(total, Math.max(0, Number(order.advancePaid) || 0))
    : 0;

  return (
    <dl className={`order-payment-summary ${className}`.trim()}>
      <div>
        <dt>Your Order</dt>
        <dd>Rs. {subtotal.toLocaleString()}</dd>
      </div>
      <div>
        <dt>Delivery Charges</dt>
        <dd>Rs. {deliveryCharge.toLocaleString()}</dd>
      </div>
      {advanceConfirmed && (
        <div>
          <dt>Advance received</dt>
          <dd>Rs. {advancePaid.toLocaleString()}</dd>
        </div>
      )}
      <div className="order-payment-balance">
        <dt>Total Amount</dt>
        <dd>Rs. {total.toLocaleString()}</dd>
      </div>
    </dl>
  );
}
