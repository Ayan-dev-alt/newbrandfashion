export default function OrderPaymentSummary({ order, className = "" }) {
  const total = Math.max(0, Number(order.total) || 0);
  const advanceConfirmed = order.advanceConfirmed === true || Number(order.advancePaid) > 0;
  const advancePaid = advanceConfirmed
    ? Math.min(total, Math.max(0, Number(order.advancePaid) || 0))
    : 0;
  const balanceDue = total - advancePaid;

  return (
    <dl className={`order-payment-summary ${className}`.trim()}>
      <div>
        <dt>Order total</dt>
        <dd>Rs. {total.toLocaleString()}</dd>
      </div>
      {advanceConfirmed && (
        <div>
          <dt>Advance received</dt>
          <dd>Rs. {advancePaid.toLocaleString()}</dd>
        </div>
      )}
      <div className="order-payment-balance">
        <dt>Balance due on delivery</dt>
        <dd>Rs. {balanceDue.toLocaleString()}</dd>
      </div>
    </dl>
  );
}
