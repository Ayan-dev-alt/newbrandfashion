import { CalendarDays } from "lucide-react";
import { formatOrderDate } from "../utils/orderDate";

export default function OrderDateBadge({ date, label = "ORDER DATE", fallback = "Date unavailable", className = "" }) {
  return (
    <span className={`order-date-highlight${className ? ` ${className}` : ""}`}>
      <CalendarDays size={15} aria-hidden="true" />
      <span>
        <small>{label}</small>
        <strong>{date ? formatOrderDate(date) : fallback}</strong>
      </span>
    </span>
  );
}
