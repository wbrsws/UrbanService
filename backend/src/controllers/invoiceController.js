import { query } from '../config/db.js';

export async function getBookingInvoices(req, res, next) {
  try {
    const bookingId = Number.parseInt(req.params.bookingId, 10);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ error: 'Valid bookingId is required.' });
    }

    const bookingRes = await query(
      `
      SELECT
        b.id,
        b.booking_code,
        b.customer_id,
        b.partner_id,
        b.zone_id,
        b.quantity,
        b.address_line,
        TO_CHAR(b.scheduled_date, 'YYYY-MM-DD') AS scheduled_date,
        b.scheduled_slot,
        b.gross_amount,
        COALESCE(b.is_sec_9_5, FALSE) AS is_sec_9_5,
        COALESCE(b.taxable_service_amount, b.gross_amount) AS taxable_service_amount,
        COALESCE(b.service_gst_rate, 0) AS service_gst_rate,
        COALESCE(b.service_gst_amount, 0) AS service_gst_amount,
        COALESCE(b.commission_rate, 10) AS commission_rate,
        COALESCE(b.commission_amount, 0) AS commission_amount,
        COALESCE(b.commission_gst_rate, 18) AS commission_gst_rate,
        COALESCE(b.commission_gst_amount, 0) AS commission_gst_amount,
        COALESCE(b.platform_fee, 0) AS platform_fee,
        COALESCE(b.partner_earning, b.gross_amount) AS partner_earning,
        b.status,
        b.completed_at,
        s.title AS service_title,
        s.category AS service_category,
        sz.zone_name,
        sz.city,
        'West Bengal'::text AS zone_state,
        cu.full_name AS customer_name,
        cu.phone AS customer_phone,
        pu.full_name AS partner_name,
        pu.phone AS partner_phone,
        pay.payment_method,
        pay.status AS payment_status
      FROM bookings b
      JOIN services s ON s.id = b.service_id
      JOIN service_zones sz ON sz.id = b.zone_id
      JOIN users cu ON cu.id = b.customer_id
      LEFT JOIN partner_profiles pp ON pp.id = b.partner_id
      LEFT JOIN users pu ON pu.id = pp.user_id
      LEFT JOIN payments pay ON pay.booking_id = b.id
      WHERE b.id = $1;
      `,
      [bookingId]
    );

    if (bookingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    const booking = bookingRes.rows[0];
    const role = req.user?.role;
    const authUserId = Number(req.user?.id ?? req.user?.sub);

    if (role === 'CUSTOMER' && Number(booking.customer_id) !== authUserId) {
      return res.status(403).json({ error: 'Access denied for this booking.' });
    }

    if (role === 'ZONAL_ADMIN') {
      const isGlobal = req.zoneScope?.isGlobal === true;
      const zoneIds = Array.isArray(req.zoneScope?.zoneIds) ? req.zoneScope.zoneIds : [];
      if (!isGlobal && !zoneIds.includes(Number(booking.zone_id))) {
        return res.status(403).json({ error: 'Booking is outside your allotted zones.' });
      }
    }

    const invRes = await query(
      `
      SELECT
        id,
        invoice_number,
        series_code,
        financial_year,
        booking_id,
        issuer_type,
        issuer_gstin,
        recipient_name,
        recipient_gstin,
        place_of_supply_state,
        sac_code,
        taxable_amount,
        cgst_rate,
        cgst_amount,
        sgst_rate,
        sgst_amount,
        igst_rate,
        igst_amount,
        total_amount,
        issued_at
      FROM public.invoices
      WHERE booking_id = $1
      ORDER BY CASE series_code WHEN 'CUST' THEN 1 ELSE 2 END, id ASC;
      `,
      [bookingId]
    );

    const canViewCommission = role === 'ADMIN';
    const visibleInvoices = invRes.rows.filter(
      (row) => row.series_code === 'CUST' || (canViewCommission && row.series_code === 'COMM')
    );

    return res.status(200).json({
      booking: {
        ...booking,
        viewer_role: role,
      },
      invoices: visibleInvoices,
    });
  } catch (err) {
    next(err);
  }
}