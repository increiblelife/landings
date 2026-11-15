// Capa común de pasarelas. Para sumar otra (Payku, Lemon Squeezy, Paddle…) se agrega un archivo
// con las mismas funciones que mercadopago.mjs y se registra aquí. El resto del sistema no cambia.
//
// Cada pasarela expone:
//   configured()                    → ¿están puestas sus claves?
//   createPayment({ order, … })     → { redirect, preferenceId }
//   verifyWebhook({ url, headers, body }) → { ok, paymentId } o { ok:false, status }
//   fetchPayment(id) / findPayments(ref)  → pago en formato común (ver normalize)
//   refund(paymentId, clave)        → devuelve el dinero
import * as mercadopago from './mercadopago.mjs';

export const gateways = { mercadopago };

// Qué hacer con una orden según el pago que informa la pasarela. Función pura: no toca la base.
// Devuelve { action: 'paid' | 'failed' | 'refunded' | 'none' | 'alert', reason? }.
export function decide(order, payment, { live }) {
  if (payment.reference !== order.access_code) return { action: 'alert', reason: 'El pago no corresponde a esta orden' };
  if (payment.currency !== order.currency) return { action: 'alert', reason: `Moneda distinta: la orden es ${order.currency} y el pago ${payment.currency}` };
  if (payment.amount !== order.total) return { action: 'alert', reason: `Monto distinto: la orden es ${order.total} y el pago ${payment.amount}` };
  if (live && !payment.live) return { action: 'alert', reason: 'Pago de prueba recibido en modo real' };
  // Al revés no se puede comprobar: con las credenciales de prueba actuales (las de un vendedor de prueba)
  // Mercado Pago también informa live_mode = true. Ahí el modo lo garantiza el token: solo ve sus propios pagos.
  const s = order.payment_status;
  if (payment.status === 'approved') return s === 'paid' || s === 'refunded' ? { action: 'none' } : { action: 'paid' };
  if (payment.status === 'refunded') return s === 'paid' ? { action: 'refunded' } : { action: 'none' };
  if (payment.status === 'rejected' || payment.status === 'cancelled') return s === 'pending' ? { action: 'failed' } : { action: 'none' };
  return { action: 'none' };
}
